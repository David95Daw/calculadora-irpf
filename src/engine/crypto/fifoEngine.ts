import { getFiscalYearConfig } from '../registry';
import { applyProgressiveScale, resolveRegionalMinimums, calculatePersonalFamilyMinimums, round2 } from '../scales';
import type { CalculationResult, FiscalYearConfig } from '../types';
import type {
  CryptoAssetRentaGroup,
  CryptoCombinedRentaSummary,
  CryptoDisposalResult,
  CryptoExchange,
  CryptoExchangeBreakdown,
  CryptoIncomeItem,
  CryptoMonthlyPoint,
  CryptoPortfolioHolding,
  CryptoTaxReport,
  CryptoTransaction,
  CryptoWashSaleAlert,
  FifoConsumption,
  FifoLot,
} from './types';

const FIAT_CURRENCIES = new Set(['EUR', 'USD', 'GBP', 'CHF', 'JPY']);
const MONTHS_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function typeOrderPriority(type: CryptoTransaction['type']): number {
  // Ante la misma marca temporal exacta, procesamos adquisiciones antes que ventas
  switch (type) {
    case 'buy':
    case 'staking':
    case 'airdrop':
    case 'transfer_in':
      return 0;
    case 'swap':
      return 1;
    case 'sell':
    case 'transfer_out':
      return 2;
    default:
      return 1;
  }
}

function daysBetween(isoA: string, isoB: string): number {
  const a = new Date(isoA).getTime();
  const b = new Date(isoB).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return Infinity;
  return Math.abs(a - b) / (1000 * 60 * 60 * 24);
}

function yearOf(iso: string): number {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 0 : d.getUTCFullYear();
}

function monthOf(iso: string): number {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 0 : d.getUTCMonth();
}

/**
 * Calcula el incremento exacto en la cuota de la base general del IRPF
 * al añadir ganancias patrimoniales no derivadas de transmisión (casilla 0304: airdrops/premios)
 * a la base liquidable general del trabajador.
 */
function estimateGeneralBaseTaxImpact(
  additionEur: number,
  salaryResult: CalculationResult | undefined,
  config: FiscalYearConfig,
): { taxImpactEur: number; marginalRatePct: number } {
  if (additionEur <= 0) return { taxImpactEur: 0, marginalRatePct: 0 };

  if (!salaryResult) {
    // Sin nómina vinculada, aplicamos escala combinada de referencia (estatal + estatal como referencia)
    const state = applyProgressiveScale(additionEur, config.irpf.stateScale);
    const refTax = round2(state.totalTax * 2);
    return {
      taxImpactEur: refTax,
      marginalRatePct: round2(state.marginalRate * 2 * 100),
    };
  }

  const baseBefore = salaryResult.annualIrpf.taxableBaseGeneral;
  const baseAfter = round2(baseBefore + additionEur);
  const region = config.irpf.regions[salaryResult.input.region];

  if (region.regime === 'foral_pais_vasco' && region.foralPaisVasco) {
    const before = applyProgressiveScale(baseBefore, region.foralPaisVasco.scale);
    const after = applyProgressiveScale(baseAfter, region.foralPaisVasco.scale);
    return {
      taxImpactEur: round2(Math.max(0, after.totalTax - before.totalTax)),
      marginalRatePct: round2(after.marginalRate * 100),
    };
  }

  if (region.regime === 'foral_navarra' && region.foralNavarra) {
    const before = applyProgressiveScale(baseBefore, region.foralNavarra.scale);
    const after = applyProgressiveScale(baseAfter, region.foralNavarra.scale);
    return {
      taxImpactEur: round2(Math.max(0, after.totalTax - before.totalTax)),
      marginalRatePct: round2(after.marginalRate * 100),
    };
  }

  // Régimen común y Ceuta/Melilla
  const stateMins = calculatePersonalFamilyMinimums(salaryResult.input, config.irpf.stateMinimums);
  const regScale = region.scale ?? config.irpf.stateScale;
  const regMinCfg = resolveRegionalMinimums(config.irpf.stateMinimums, region.minimumsOverride);
  const regMins = calculatePersonalFamilyMinimums(salaryResult.input, regMinCfg);

  const stMinQuota = applyProgressiveScale(stateMins.total, config.irpf.stateScale).totalTax;
  const rgMinQuota = applyProgressiveScale(regMins.total, regScale).totalTax;

  const quotaBefore =
    Math.max(0, applyProgressiveScale(baseBefore, config.irpf.stateScale).totalTax - stMinQuota) +
    Math.max(0, applyProgressiveScale(baseBefore, regScale).totalTax - rgMinQuota);

  const stAfter = applyProgressiveScale(baseAfter, config.irpf.stateScale);
  const rgAfter = applyProgressiveScale(baseAfter, regScale);
  const quotaAfter =
    Math.max(0, stAfter.totalTax - stMinQuota) + Math.max(0, rgAfter.totalTax - rgMinQuota);

  let diff = Math.max(0, quotaAfter - quotaBefore);
  let marginal = (stAfter.marginalRate + rgAfter.marginalRate) * 100;

  if (region.regime === 'ceuta_melilla') {
    const factor = 1 - (region.quotaDeductionRate ?? 0.6);
    diff *= factor;
    marginal *= factor;
  }

  return {
    taxImpactEur: round2(diff),
    marginalRatePct: round2(marginal),
  };
}

export interface CalculateCryptoTaxesOptions {
  fiscalYear: number;
  applyTwoMonthRule?: boolean;
  salaryResult?: CalculationResult;
}

export function calculateCryptoTaxes(
  transactions: CryptoTransaction[],
  options: CalculateCryptoTaxesOptions,
): CryptoTaxReport {
  const { fiscalYear, applyTwoMonthRule = false, salaryResult } = options;
  const config = getFiscalYearConfig(fiscalYear);
  const casillaCfg = config.irpf.cryptoRentaCasillas;

  // Orden cronológico estricto (procesamos también años anteriores para construir los lotes FIFO)
  const sorted = [...transactions]
    .filter((tx) => tx.quantity > 0 && yearOf(tx.timestamp) <= fiscalYear)
    .sort((a, b) => {
      const tDiff = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
      if (tDiff !== 0) return tDiff;
      return typeOrderPriority(a.type) - typeOrderPriority(b.type);
    });

  // Cola FIFO global por activo (criterio AEAT unificado entre todos los exchanges)
  const pools = new Map<string, FifoLot[]>();
  const addLot = (lot: FifoLot) => {
    const ticker = lot.asset.toUpperCase();
    if (FIAT_CURRENCIES.has(ticker) || lot.initialQuantity <= 0) return;
    const queue = pools.get(ticker) ?? [];
    queue.push({ ...lot, asset: ticker });
    pools.set(ticker, queue);
  };

  // Adquisiciones por activo para detectar recompras en ±60 días (regla de los 2 meses)
  const acquisitionsByAsset = new Map<
    string,
    Array<{ txId: string; timestamp: string; exchange: CryptoExchange }>
  >();
  const registerAcquisition = (asset: string, txId: string, timestamp: string, exchange: CryptoExchange) => {
    const ticker = asset.toUpperCase();
    if (FIAT_CURRENCIES.has(ticker)) return;
    const list = acquisitionsByAsset.get(ticker) ?? [];
    list.push({ txId, timestamp, exchange });
    acquisitionsByAsset.set(ticker, list);
  };

  for (const tx of sorted) {
    if (tx.type === 'buy' || tx.type === 'staking' || tx.type === 'airdrop') {
      registerAcquisition(tx.asset, tx.id, tx.timestamp, tx.exchange);
    } else if (tx.type === 'swap' && tx.receivedAsset && (tx.receivedQuantity ?? 0) > 0) {
      registerAcquisition(tx.receivedAsset, tx.id, tx.timestamp, tx.exchange);
    }
  }

  const disposals: CryptoDisposalResult[] = [];
  const stakingItems: CryptoIncomeItem[] = [];
  const airdropItems: CryptoIncomeItem[] = [];
  const washSaleAlerts: CryptoWashSaleAlert[] = [];
  const missingCostBasisWarnings: string[] = [];

  let totalTransactionsInYear = 0;
  let needsReviewCount = 0;

  for (const tx of sorted) {
    const txYear = yearOf(tx.timestamp);
    const inTargetYear = txYear === fiscalYear;
    if (inTargetYear) {
      totalTransactionsInYear += 1;
      if (tx.needsEurReview) needsReviewCount += 1;
    }

    const asset = tx.asset.toUpperCase();
    const qty = Math.max(0, tx.quantity);
    const totalEur = Math.max(0, tx.totalEur);
    const feeEur = Math.max(0, tx.feeEur);

    // 1. COMPRA (buy): crea lote FIFO con coste = totalEur + feeEur
    if (tx.type === 'buy') {
      const totalCost = totalEur + feeEur;
      addLot({
        id: `lot-${tx.id}`,
        acquiredAt: tx.timestamp,
        exchange: tx.exchange,
        asset,
        initialQuantity: qty,
        remainingQuantity: qty,
        unitCostEur: qty > 0 ? totalCost / qty : 0,
        originType: 'buy',
      });
      continue;
    }

    // 2. STAKING / EARN / LENDING: rendimiento capital mobiliario (0027) + crea lote FIFO
    if (tx.type === 'staking') {
      addLot({
        id: `lot-${tx.id}`,
        acquiredAt: tx.timestamp,
        exchange: tx.exchange,
        asset,
        initialQuantity: qty,
        remainingQuantity: qty,
        unitCostEur: qty > 0 ? totalEur / qty : 0,
        originType: 'staking',
      });
      if (inTargetYear) {
        stakingItems.push({
          txId: tx.id,
          timestamp: tx.timestamp,
          exchange: tx.exchange,
          asset,
          quantity: qty,
          eurValue: round2(totalEur),
          type: 'staking',
          notes: tx.notes,
        });
      }
      continue;
    }

    // 3. AIRDROP / LEARN & EARN / PREMIOS: ganancia no derivada de transmisión (0304) + crea lote FIFO
    if (tx.type === 'airdrop') {
      addLot({
        id: `lot-${tx.id}`,
        acquiredAt: tx.timestamp,
        exchange: tx.exchange,
        asset,
        initialQuantity: qty,
        remainingQuantity: qty,
        unitCostEur: qty > 0 ? totalEur / qty : 0,
        originType: 'airdrop',
      });
      if (inTargetYear) {
        airdropItems.push({
          txId: tx.id,
          timestamp: tx.timestamp,
          exchange: tx.exchange,
          asset,
          quantity: qty,
          eurValue: round2(totalEur),
          type: 'airdrop',
          notes: tx.notes,
        });
      }
      continue;
    }

    // 4. TRANSFERENCIAS INTERNAS: neutras fiscalmente (conservan FIFO global intacto)
    if (tx.type === 'transfer_in' || tx.type === 'transfer_out') {
      continue;
    }

    // 5. VENTA (sell) o PERMUTA (swap): consume lotes FIFO del activo entregado
    if (tx.type === 'sell' || tx.type === 'swap') {
      const isSwap = tx.type === 'swap';
      const receivedAsset = isSwap ? tx.receivedAsset?.toUpperCase() : undefined;
      const receivedQty = isSwap ? Math.max(0, tx.receivedQuantity ?? 0) : 0;

      // Si es venta o permuta de un activo no fiat, consumimos FIFO
      if (!FIAT_CURRENCIES.has(asset)) {
        const queue = pools.get(asset) ?? [];
        let remainingToDispose = qty;
        const consumptions: FifoConsumption[] = [];
        let costBasisRaw = 0;

        while (remainingToDispose > 1e-10 && queue.length > 0) {
          const lot = queue[0];
          const take = Math.min(remainingToDispose, lot.remainingQuantity);
          const costPart = take * lot.unitCostEur;
          costBasisRaw += costPart;

          consumptions.push({
            lotId: lot.id,
            acquiredAt: lot.acquiredAt,
            exchange: lot.exchange,
            originType: lot.originType,
            quantityConsumed: take,
            unitCostEur: lot.unitCostEur,
            costBasisEur: round2(costPart),
          });

          lot.remainingQuantity -= take;
          remainingToDispose -= take;
          if (lot.remainingQuantity <= 1e-10) {
            queue.shift();
          }
        }
        pools.set(asset, queue);

        const missingQuantity = remainingToDispose > 1e-8 ? remainingToDispose : 0;
        const proceedsEur = round2(Math.max(0, totalEur - feeEur));
        const costBasisEur = round2(costBasisRaw);
        const gainLossEur = round2(proceedsEur - costBasisEur);

        if (inTargetYear) {
          if (missingQuantity > 0) {
            missingCostBasisWarnings.push(
              `Venta/permuta de ${qty.toFixed(6)} ${asset} (${tx.timestamp.slice(0, 10)}, ${tx.exchange}): faltan ${missingQuantity.toFixed(6)} ${asset} en el historial de compras previas (se asigna coste 0 € a la parte sin historial). Importa también ejercicios anteriores.`,
            );
          }

          // Comprobar regla de recompra en ±2 meses (60 días) si hay pérdida
          let twoMonthWashAlert = false;
          if (gainLossEur < -0.01) {
            const acqs = acquisitionsByAsset.get(asset) ?? [];
            const matching = acqs.find(
              (a) => a.txId !== tx.id && daysBetween(a.timestamp, tx.timestamp) <= 60,
            );
            if (matching) {
              twoMonthWashAlert = true;
              washSaleAlerts.push({
                disposalTxId: tx.id,
                asset,
                disposalDate: tx.timestamp,
                lossEur: Math.abs(gainLossEur),
                repurchaseDate: matching.timestamp,
                repurchaseExchange: matching.exchange,
                daysApart: Math.round(daysBetween(matching.timestamp, tx.timestamp)),
                deferred: applyTwoMonthRule,
              });
            }
          }

          const counterpartyType = isSwap ? 'otra_moneda_virtual' : 'dinero';
          const counterpartyLabel =
            isSwap && receivedAsset
              ? `Otra moneda virtual (${asset} → ${receivedAsset})`
              : 'Dinero de curso legal (EUR)';

          disposals.push({
            txId: tx.id,
            timestamp: tx.timestamp,
            exchange: tx.exchange,
            asset,
            quantity: qty,
            isSwap,
            counterpartyType,
            counterpartyLabel,
            receivedAsset,
            receivedQuantity: isSwap ? receivedQty : undefined,
            proceedsEur,
            costBasisEur,
            gainLossEur,
            consumptions,
            firstAcquisitionDate: consumptions[0]?.acquiredAt ?? null,
            missingQuantity,
            twoMonthWashAlert,
            deferredByTwoMonthRule: twoMonthWashAlert && applyTwoMonthRule,
          });
        }
      }

      // En permuta, además nace un nuevo lote FIFO para el activo recibido
      if (isSwap && receivedAsset && receivedQty > 0 && !FIAT_CURRENCIES.has(receivedAsset)) {
        addLot({
          id: `lot-swap-${tx.id}`,
          acquiredAt: tx.timestamp,
          exchange: tx.exchange,
          asset: receivedAsset,
          initialQuantity: receivedQty,
          remainingQuantity: receivedQty,
          unitCostEur: totalEur / receivedQty,
          originType: 'swap',
        });
      }
    }
  }

  // =========================================================================
  // TOTALES, COMPENSACIÓN Y ESCALA DEL AHORRO
  // =========================================================================
  let totalGainsEur = 0;
  let totalLossesEur = 0;
  let deferredLossesEur = 0;

  for (const d of disposals) {
    if (d.gainLossEur >= 0) {
      totalGainsEur += d.gainLossEur;
    } else if (d.deferredByTwoMonthRule) {
      deferredLossesEur += Math.abs(d.gainLossEur);
    } else {
      totalLossesEur += Math.abs(d.gainLossEur);
    }
  }

  totalGainsEur = round2(totalGainsEur);
  totalLossesEur = round2(totalLossesEur);
  deferredLossesEur = round2(deferredLossesEur);

  const netDisposalsBeforeOffsetEur = round2(totalGainsEur - totalLossesEur);
  const totalStakingEur = round2(stakingItems.reduce((acc, i) => acc + i.eurValue, 0));
  const totalAirdropsEur = round2(airdropItems.reduce((acc, i) => acc + i.eurValue, 0));

  // Regla de compensación en base del ahorro (art. 49 LIRPF):
  // Si el saldo de ganancias/pérdidas patrimoniales es negativo, compensa hasta el 25 %
  // del saldo positivo de rendimientos del capital mobiliario (staking); el resto se arrastra 4 años.
  let lossOffsetAgainstStakingEur = 0;
  let carryforwardLossEur = 0;
  let taxableSavingsBaseEur = 0;

  if (netDisposalsBeforeOffsetEur >= 0) {
    taxableSavingsBaseEur = round2(netDisposalsBeforeOffsetEur + totalStakingEur);
  } else {
    const netLossAbs = Math.abs(netDisposalsBeforeOffsetEur);
    const maxOffset = round2(totalStakingEur * casillaCfg.lossOffsetCapitalMobiliarioLimit);
    lossOffsetAgainstStakingEur = round2(Math.min(netLossAbs, maxOffset));
    carryforwardLossEur = round2(Math.max(0, netLossAbs - lossOffsetAgainstStakingEur));
    taxableSavingsBaseEur = round2(Math.max(0, totalStakingEur - lossOffsetAgainstStakingEur));
  }

  const savingsScaleRes = applyProgressiveScale(
    taxableSavingsBaseEur,
    config.irpf.savingsScale,
  );
  let savingsTaxEur = savingsScaleRes.totalTax;

  // Deducción del 60 % en Ceuta/Melilla si la residencia seleccionada es Ceuta o Melilla
  if (salaryResult) {
    const region = config.irpf.regions[salaryResult.input.region];
    if (region.regime === 'ceuta_melilla') {
      savingsTaxEur = round2(savingsTaxEur * (1 - (region.quotaDeductionRate ?? 0.6)));
    }
  }

  const effectiveSavingsRate =
    taxableSavingsBaseEur > 0 ? round2((savingsTaxEur / taxableSavingsBaseEur) * 100) : 0;

  // Impacto de casilla 0304 (airdrops/premios) en base general
  const generalImpact = estimateGeneralBaseTaxImpact(totalAirdropsEur, salaryResult, config);
  const totalEstimatedCryptoTaxEur = round2(savingsTaxEur + generalImpact.taxImpactEur);

  let combinedRenta: CryptoCombinedRentaSummary | undefined;
  if (salaryResult) {
    const salaryDiff = salaryResult.annualIrpf.estimatedRentaDifference;
    const combinedDiff = round2(salaryDiff + totalEstimatedCryptoTaxEur);
    combinedRenta = {
      salaryRentaDifference: salaryDiff,
      cryptoSavingsTaxEur: savingsTaxEur,
      cryptoGeneralTaxImpactEur: generalImpact.taxImpactEur,
      cryptoTotalTaxEur: totalEstimatedCryptoTaxEur,
      combinedRentaDifference: combinedDiff,
      combinedOutcome:
        combinedDiff < -1 ? 'a_devolver' : combinedDiff > 1 ? 'a_ingresar' : 'neutro',
      marginalGeneralRatePct: generalImpact.marginalRatePct,
    };
  }

  // =========================================================================
  // AGRUPACIÓN PARA CASILLAS RENTA WEB (1800-1814, 0027, 0304)
  // =========================================================================
  const groupMap = new Map<string, CryptoAssetRentaGroup>();
  for (const d of disposals) {
    const existing = groupMap.get(d.asset);
    const effectiveGL = d.deferredByTwoMonthRule ? 0 : d.gainLossEur;
    if (!existing) {
      groupMap.set(d.asset, {
        asset: d.asset,
        operationsCount: 1,
        totalProceedsEur: d.proceedsEur,
        totalCostBasisEur: d.costBasisEur,
        netGainLossEur: effectiveGL,
        gainsEur: effectiveGL > 0 ? effectiveGL : 0,
        lossesEur: effectiveGL < 0 ? Math.abs(effectiveGL) : 0,
        earliestAcquisitionDate: d.firstAcquisitionDate,
        latestDisposalDate: d.timestamp,
      });
    } else {
      existing.operationsCount += 1;
      existing.totalProceedsEur = round2(existing.totalProceedsEur + d.proceedsEur);
      existing.totalCostBasisEur = round2(existing.totalCostBasisEur + d.costBasisEur);
      existing.netGainLossEur = round2(existing.netGainLossEur + effectiveGL);
      if (effectiveGL > 0) existing.gainsEur = round2(existing.gainsEur + effectiveGL);
      if (effectiveGL < 0) existing.lossesEur = round2(existing.lossesEur + Math.abs(effectiveGL));
      if (
        d.firstAcquisitionDate &&
        (!existing.earliestAcquisitionDate ||
          d.firstAcquisitionDate < existing.earliestAcquisitionDate)
      ) {
        existing.earliestAcquisitionDate = d.firstAcquisitionDate;
      }
      if (d.timestamp > existing.latestDisposalDate) {
        existing.latestDisposalDate = d.timestamp;
      }
    }
  }

  const buildIncomeBreakdown = (items: CryptoIncomeItem[]): CryptoExchangeBreakdown[] => {
    const map = new Map<string, CryptoExchangeBreakdown>();
    for (const item of items) {
      const key = `${item.exchange}::${item.asset}`;
      const prev = map.get(key);
      if (!prev) {
        map.set(key, {
          exchange: item.exchange,
          asset: item.asset,
          count: 1,
          totalEur: item.eurValue,
        });
      } else {
        prev.count += 1;
        prev.totalEur = round2(prev.totalEur + item.eurValue);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalEur - a.totalEur);
  };

  // =========================================================================
  // CARTERA REMANENTE FIFO Y ALERTA MODELO 721
  // =========================================================================
  const remainingPortfolio: CryptoPortfolioHolding[] = [];
  let foreignExchangesCostEur = 0;
  let spainExchangesCostEur = 0;

  for (const [asset, queue] of pools.entries()) {
    let totalQty = 0;
    let totalCost = 0;
    const exSet = new Set<CryptoExchange>();

    for (const lot of queue) {
      if (lot.remainingQuantity <= 1e-9) continue;
      const lotCost = lot.remainingQuantity * lot.unitCostEur;
      totalQty += lot.remainingQuantity;
      totalCost += lotCost;
      exSet.add(lot.exchange);

      // Bit2Me está registrada en España (informa mediante Modelos 172/173);
      // Coinbase y otros exchanges extranjeros computan para el umbral del Modelo 721.
      if (lot.exchange === 'bit2me') {
        spainExchangesCostEur += lotCost;
      } else if (lot.exchange === 'coinbase' || lot.exchange === 'otro') {
        foreignExchangesCostEur += lotCost;
      }
    }

    if (totalQty > 1e-8) {
      remainingPortfolio.push({
        asset,
        quantity: Number(totalQty.toFixed(8)),
        totalCostBasisEur: round2(totalCost),
        averageUnitCostEur: round2(totalCost / totalQty),
        exchanges: Array.from(exSet),
      });
    }
  }
  remainingPortfolio.sort((a, b) => b.totalCostBasisEur - a.totalCostBasisEur);
  foreignExchangesCostEur = round2(foreignExchangesCostEur);
  spainExchangesCostEur = round2(spainExchangesCostEur);

  const exceeds721 = foreignExchangesCostEur > casillaCfg.modelo721Threshold;
  const modelo721Note = exceeds721
    ? `El coste FIFO estimado en exchanges extranjeros (Coinbase/otros) supera los ${casillaCfg.modelo721Threshold.toLocaleString('es-ES')} €. Comprueba tu valoración real de mercado a 31/12/${fiscalYear}: si supera 50.000 €, existe obligación de presentar el Modelo 721 entre enero y marzo del año siguiente.`
    : `Bit2Me opera con entidad registrada en España (sujeta a Modelos 172/173). Los saldos custodiados en el extranjero (ej. Coinbase) solo obligan a presentar el Modelo 721 si su valoración de mercado a 31 de diciembre supera conjuntamente los ${casillaCfg.modelo721Threshold.toLocaleString('es-ES')} €.`;

  // =========================================================================
  // EVOLUCIÓN MENSUAL PARA GRÁFICAS
  // =========================================================================
  const monthlySummary: CryptoMonthlyPoint[] = MONTHS_ES.map((m, idx) => ({
    month: m,
    monthIndex: idx,
    disposalsNetEur: 0,
    stakingEur: 0,
    airdropsEur: 0,
    totalEur: 0,
  }));

  for (const d of disposals) {
    const idx = monthOf(d.timestamp);
    const val = d.deferredByTwoMonthRule ? 0 : d.gainLossEur;
    monthlySummary[idx].disposalsNetEur = round2(monthlySummary[idx].disposalsNetEur + val);
  }
  for (const s of stakingItems) {
    const idx = monthOf(s.timestamp);
    monthlySummary[idx].stakingEur = round2(monthlySummary[idx].stakingEur + s.eurValue);
  }
  for (const a of airdropItems) {
    const idx = monthOf(a.timestamp);
    monthlySummary[idx].airdropsEur = round2(monthlySummary[idx].airdropsEur + a.eurValue);
  }
  for (const m of monthlySummary) {
    m.totalEur = round2(m.disposalsNetEur + m.stakingEur + m.airdropsEur);
  }

  // Aviso específico para regímenes forales
  let foralNotice: string | null = null;
  if (salaryResult) {
    const regime = config.irpf.regions[salaryResult.input.region].regime;
    if (regime === 'foral_pais_vasco') {
      foralNotice =
        'Residencia fiscal seleccionada: País Vasco (Régimen Foral). El cálculo FIFO y los importes en euros son igualmente válidos, pero la numeración de casillas (1800, 0027, 0304) corresponde a Renta WEB estatal; en Bizkaia, Gipuzkoa y Álava deberás introducir estos mismos importes en los apartados equivalentes de tu Hacienda Foral.';
    } else if (regime === 'foral_navarra') {
      foralNotice =
        'Residencia fiscal seleccionada: Navarra (Régimen Foral). Los importes FIFO y clasificaciones son aplicables, pero deberás trasladarlos a los apartados de la declaración de la Hacienda Tributaria de Navarra en lugar de la numeración estatal (1800, 0027, 0304).';
    }
  }

  return {
    fiscalYear,
    applyTwoMonthRule,
    totalHistoricalTransactions: sorted.length,
    totalTransactionsInYear,
    disposals,
    totalGainsEur,
    totalLossesEur,
    deferredLossesEur,
    netDisposalsBeforeOffsetEur,
    stakingItems,
    totalStakingEur,
    airdropItems,
    totalAirdropsEur,
    lossOffsetAgainstStakingEur,
    carryforwardLossEur,
    lossCarryforwardYears: casillaCfg.lossCarryforwardYears,
    taxableSavingsBaseEur,
    savingsTaxEur,
    savingsSlices: savingsScaleRes.slices,
    effectiveSavingsRate,
    generalBaseAdditionEur: totalAirdropsEur,
    estimatedGeneralTaxImpactEur: generalImpact.taxImpactEur,
    totalEstimatedCryptoTaxEur,
    combinedRenta,
    casillas: {
      disposalsHeader: casillaCfg.disposalsHeader,
      disposalsRange: casillaCfg.disposalsRange,
      disposalsRows: disposals,
      disposalsGroupedByAsset: Array.from(groupMap.values()).sort(
        (a, b) => Math.abs(b.netGainLossEur) - Math.abs(a.netGainLossEur),
      ),
      casilla0027Code: casillaCfg.stakingCapitalMobiliario,
      casilla0027Amount: totalStakingEur,
      casilla0027Breakdown: buildIncomeBreakdown(stakingItems),
      casilla0304Code: casillaCfg.airdropsBaseGeneral,
      casilla0304Amount: totalAirdropsEur,
      casilla0304Breakdown: buildIncomeBreakdown(airdropItems),
    },
    washSaleAlerts,
    missingCostBasisWarnings,
    needsReviewCount,
    modelo721Alert: {
      foreignExchangesCostEur,
      spainExchangesCostEur,
      thresholdEur: casillaCfg.modelo721Threshold,
      exceedsThreshold: exceeds721,
      note: modelo721Note,
    },
    remainingPortfolio,
    monthlySummary,
    foralNotice,
  };
}
