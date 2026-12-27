import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Copy,
  Gift,
  Globe,
  Info,
  Scale,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { CryptoTaxReport } from '../../engine/crypto';
import { formatEur, formatPct, formatSignedEur } from '../../utils/format';
import { ToggleSwitch } from '../ui/FieldPrimitives';

interface CryptoRentaGuideProps {
  report: CryptoTaxReport;
  applyTwoMonthRule: boolean;
  onToggleTwoMonthRule: (val: boolean) => void;
  onOpenImport: () => void;
  onLoadDemo: () => void;
}

function CopyBadgeButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // noop
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={`Copiar ${value}`}
      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-teal-400 hover:text-teal-700 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:border-teal-500"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-500" />
          <span className="text-emerald-600 dark:text-emerald-400">Copiado</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          {label && <span>{label}</span>}
        </>
      )}
    </button>
  );
}

export const CryptoRentaGuide: React.FC<CryptoRentaGuideProps> = ({
  report,
  applyTwoMonthRule,
  onToggleTwoMonthRule,
  onOpenImport,
  onLoadDemo,
}) => {
  const [viewMode, setViewMode] = useState<'detailed' | 'grouped'>('detailed');
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);

  if (report.totalHistoricalTransactions === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-neutral-800 dark:bg-black">
        <Coins className="mx-auto h-11 w-11 text-teal-500" />
        <h2 className="mt-3 text-base font-extrabold text-slate-900 dark:text-white">
          Aún no has cargado movimientos de criptomonedas
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
          Importa tus informes de <strong>Bit2Me</strong> (Excel .xlsx, CSV o PDF) y{' '}
          <strong>Coinbase</strong> (CSV o PDF) para calcular tus ganancias/pérdidas por método{' '}
          <strong>FIFO global</strong>, staking, airdrops y qué poner exactamente en las{' '}
          <strong>casillas 1800–1814, 0027 y 0304</strong> de Renta WEB.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={onOpenImport}
            className="rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-500"
          >
            Importar archivos Bit2Me / Coinbase
          </button>
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800 transition hover:bg-teal-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-teal-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Probar con ejemplo Bit2Me + Coinbase
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KPIs principales */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-neutral-800 dark:bg-black">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
            Ganancia / pérdida neta (Casillas {report.casillas.disposalsRange})
          </p>
          <p
            className={`font-numeric mt-1.5 text-2xl font-extrabold ${
              report.netDisposalsBeforeOffsetEur >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatSignedEur(report.netDisposalsBeforeOffsetEur)}
          </p>
          <p className="font-numeric mt-1 text-[11px] text-slate-500 dark:text-neutral-400">
            Ganancias: {formatEur(report.totalGainsEur)} · Pérdidas: −{formatEur(report.totalLossesEur)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-neutral-800 dark:bg-black">
          <p className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
            Staking / Earn / Lending (Casilla {report.casillas.casilla0027Code})
          </p>
          <p className="font-numeric mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatEur(report.totalStakingEur)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-neutral-400">
            {report.stakingItems.length} abono(s) · Base imponible del ahorro
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-neutral-800 dark:bg-black">
          <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-400">
            Airdrops y Premios (Casilla {report.casillas.casilla0304Code})
          </p>
          <p className="font-numeric mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatEur(report.totalAirdropsEur)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-neutral-400">
            {report.airdropItems.length} abono(s) · Base imponible general
          </p>
        </div>

        <div className="rounded-2xl border border-teal-200/90 bg-teal-50/40 p-4 dark:border-neutral-800 dark:bg-black">
          <p className="text-[11px] font-semibold text-teal-800 dark:text-teal-400">
            Impuesto IRPF estimado cripto ({report.fiscalYear})
          </p>
          <p className="font-numeric mt-1.5 text-2xl font-extrabold text-teal-700 dark:text-emerald-400">
            {formatEur(report.totalEstimatedCryptoTaxEur)}
          </p>
          <p className="font-numeric mt-1 text-[11px] text-slate-600 dark:text-neutral-400">
            Ahorro: {formatEur(report.savingsTaxEur)} ({formatPct(report.effectiveSavingsRate)}) ·
            General: {formatEur(report.estimatedGeneralTaxImpactEur)}
          </p>
        </div>
      </div>

      {/* Tarjeta de impacto combinado con tu nómina */}
      {report.combinedRenta && (
        <div className="rounded-2xl border border-indigo-200/80 bg-white p-5 dark:border-neutral-800 dark:bg-black">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Impacto combinado en tu Declaración de la Renta (Nómina + Criptomonedas)
              </h3>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                report.combinedRenta.combinedOutcome === 'a_devolver'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                  : report.combinedRenta.combinedOutcome === 'a_ingresar'
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                    : 'bg-slate-100 text-slate-700 dark:bg-neutral-900 dark:text-neutral-300'
              }`}
            >
              {report.combinedRenta.combinedOutcome === 'a_devolver'
                ? `Renta conjunta estimada: A devolver ${formatEur(Math.abs(report.combinedRenta.combinedRentaDifference))}`
                : report.combinedRenta.combinedOutcome === 'a_ingresar'
                  ? `Renta conjunta estimada: A ingresar ${formatEur(report.combinedRenta.combinedRentaDifference)}`
                  : 'Resultado conjunto ajustado'}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl bg-slate-50 p-3 dark:border dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-slate-500 dark:text-neutral-400">Resultado Renta solo nómina</p>
              <p className="font-numeric mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                {formatSignedEur(report.combinedRenta.salaryRentaDifference)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:border dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-slate-500 dark:text-neutral-400">
                Impuesto añadido por cripto (marginal general {formatPct(report.combinedRenta.marginalGeneralRatePct)})
              </p>
              <p className="font-numeric mt-0.5 text-base font-bold text-amber-600 dark:text-amber-400">
                +{formatEur(report.combinedRenta.cryptoTotalTaxEur)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:border dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-slate-500 dark:text-neutral-400">Resultado Renta conjunta estimada</p>
              <p className="font-numeric mt-0.5 text-base font-bold text-indigo-700 dark:text-indigo-400">
                {formatSignedEur(report.combinedRenta.combinedRentaDifference)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Aviso foral si País Vasco / Navarra */}
      {report.foralNotice && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-neutral-800 dark:bg-neutral-950 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{report.foralNotice}</span>
        </div>
      )}

      {/* Avisos de historial incompleto / precios pendientes */}
      {(report.missingCostBasisWarnings.length > 0 || report.needsReviewCount > 0) && (
        <div className="space-y-1.5 rounded-2xl border border-rose-200 bg-rose-50/60 p-4 text-xs text-rose-900 dark:border-neutral-800 dark:bg-neutral-950 dark:text-rose-300">
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldAlert className="h-4 w-4" />
            <span>Revisión recomendada antes de presentar la Renta:</span>
          </div>
          {report.needsReviewCount > 0 && (
            <p>
              • Hay <strong>{report.needsReviewCount}</strong> movimiento(s) en {report.fiscalYear}{' '}
              sin importe en euros; edítalos en la pestaña «Libro de operaciones».
            </p>
          )}
          {report.missingCostBasisWarnings.slice(0, 4).map((w, i) => (
            <p key={i}>• {w}</p>
          ))}
        </div>
      )}

      {/* =====================================================================
          GUÍA CASILLA A CASILLA PARA RENTA WEB (MODELO 100)
         ===================================================================== */}

      {/* BLOQUE 1: CASILLAS 1800–1814 (TRANSMISIONES Y PERMUTAS) */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-neutral-800 dark:bg-black">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-numeric rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-extrabold text-white">
                Casillas {report.casillas.disposalsRange}
              </span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Ganancias y pérdidas por transmisiones o permutas de monedas virtuales
              </h3>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-neutral-400">
              En Renta WEB, pulsa el icono del lápiz en la <strong>casilla {report.casillas.disposalsHeader}</strong> e
              introduce cada transmisión con los importes exactos calculados mediante <strong>FIFO global</strong>:
            </p>
          </div>

          <div className="flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-xs dark:border-neutral-800 dark:bg-neutral-950">
            <button
              type="button"
              onClick={() => setViewMode('detailed')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                viewMode === 'detailed'
                  ? 'bg-white text-teal-700 shadow-2xs dark:bg-neutral-800 dark:text-teal-300'
                  : 'text-slate-500 dark:text-neutral-400'
              }`}
            >
              Por operación ({report.disposals.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                viewMode === 'grouped'
                  ? 'bg-white text-teal-700 shadow-2xs dark:bg-neutral-800 dark:text-teal-300'
                  : 'text-slate-500 dark:text-neutral-400'
              }`}
            >
              Agrupado por moneda ({report.casillas.disposalsGroupedByAsset.length})
            </button>
          </div>
        </div>

        {report.disposals.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500 dark:bg-neutral-950 dark:text-neutral-400">
            No tienes ventas ni permutas computables en el ejercicio {report.fiscalYear}. No hace falta
            rellenar las casillas {report.casillas.disposalsRange}.
          </p>
        ) : viewMode === 'detailed' ? (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 dark:bg-neutral-950 dark:text-neutral-400">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Moneda</th>
                  <th className="px-3 py-2.5 font-semibold">Contraprestación</th>
                  <th className="px-3 py-2.5 font-semibold">F. Transmisión</th>
                  <th className="px-3 py-2.5 font-semibold">F. Adquisición FIFO</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Valor transmisión</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Valor adquisición</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Ganancia / Pérdida</th>
                  <th className="px-3 py-2.5 text-center font-semibold">Lotes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                {report.disposals.map((d) => {
                  const isOpen = expandedTxId === d.txId;
                  return (
                    <React.Fragment key={d.txId}>
                      <tr className="bg-white dark:bg-black">
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900 dark:text-white">{d.asset}</div>
                          <div className="font-numeric text-[10px] text-slate-400">
                            {d.quantity.toFixed(5)} · {d.exchange.toUpperCase()}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 dark:text-neutral-300">
                          {d.counterpartyLabel}
                        </td>
                        <td className="font-numeric px-3 py-2.5">{d.timestamp.slice(0, 10)}</td>
                        <td className="font-numeric px-3 py-2.5">
                          {d.firstAcquisitionDate ? d.firstAcquisitionDate.slice(0, 10) : 'Sin historial'}
                          {d.consumptions.length > 1 && (
                            <span className="ml-1 text-[10px] text-teal-600 dark:text-teal-400">
                              ({d.consumptions.length} lotes)
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-numeric font-semibold">
                              {formatEur(d.proceedsEur)}
                            </span>
                            <CopyBadgeButton value={d.proceedsEur.toFixed(2).replace('.', ',')} />
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-numeric font-semibold">
                              {formatEur(d.costBasisEur)}
                            </span>
                            <CopyBadgeButton value={d.costBasisEur.toFixed(2).replace('.', ',')} />
                          </div>
                        </td>
                        <td
                          className={`font-numeric px-3 py-2.5 text-right font-bold ${
                            d.deferredByTwoMonthRule
                              ? 'text-amber-600 line-through dark:text-amber-400'
                              : d.gainLossEur >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatSignedEur(d.gainLossEur)}
                          {d.deferredByTwoMonthRule && (
                            <span className="block text-[10px] no-underline">Diferida (2m)</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => setExpandedTxId(isOpen ? null : d.txId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-teal-400 dark:border-neutral-800 dark:text-neutral-300"
                          >
                            FIFO
                            {isOpen ? (
                              <ChevronUp className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-50/70 dark:bg-neutral-950">
                          <td colSpan={8} className="px-4 py-3">
                            <p className="mb-1.5 text-[11px] font-bold text-slate-700 dark:text-neutral-300">
                              Trazabilidad FIFO exacta (lotes históricos consumidos):
                            </p>
                            <div className="space-y-1 text-[11px]">
                              {d.consumptions.map((c, ci) => (
                                <div
                                  key={ci}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-1.5 dark:border dark:border-neutral-800 dark:bg-black"
                                >
                                  <span>
                                    Lote #{ci + 1} · Adquirido el{' '}
                                    <strong className="font-numeric">
                                      {c.acquiredAt.slice(0, 10)}
                                    </strong>{' '}
                                    en <strong>{c.exchange.toUpperCase()}</strong> ({c.originType})
                                  </span>
                                  <span className="font-numeric">
                                    {c.quantityConsumed.toFixed(6)} {d.asset} ×{' '}
                                    {formatEur(c.unitCostEur)} ={' '}
                                    <strong className="text-teal-700 dark:text-teal-400">
                                      {formatEur(c.costBasisEur)}
                                    </strong>
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 dark:bg-neutral-950 dark:text-neutral-400">
                  <tr>
                    <th className="px-3 py-2.5">Moneda</th>
                    <th className="px-3 py-2.5 text-center">Operaciones</th>
                    <th className="px-3 py-2.5 text-right">Total transmisión</th>
                    <th className="px-3 py-2.5 text-right">Total adquisición FIFO</th>
                    <th className="px-3 py-2.5 text-right">Saldo neto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                  {report.casillas.disposalsGroupedByAsset.map((g) => (
                    <tr key={g.asset} className="bg-white dark:bg-black">
                      <td className="px-3 py-2.5 font-bold text-slate-900 dark:text-white">
                        {g.asset}
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-center">{g.operationsCount}</td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-numeric font-semibold">
                            {formatEur(g.totalProceedsEur)}
                          </span>
                          <CopyBadgeButton value={g.totalProceedsEur.toFixed(2).replace('.', ',')} />
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-numeric font-semibold">
                            {formatEur(g.totalCostBasisEur)}
                          </span>
                          <CopyBadgeButton value={g.totalCostBasisEur.toFixed(2).replace('.', ',')} />
                        </div>
                      </td>
                      <td
                        className={`font-numeric px-3 py-2.5 text-right font-bold ${
                          g.netGainLossEur >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatSignedEur(g.netGainLossEur)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-neutral-400">
              Nota: Renta WEB admite agrupar por criptomoneda cuando el volumen de operaciones es muy alto,
              conservando siempre el informe PDF con el desglose FIFO operación a operación ante una eventual comprobación.
            </p>
          </div>
        )}

        {/* Compensación de pérdidas si saldo negativo */}
        {report.netDisposalsBeforeOffsetEur < 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-neutral-800 dark:bg-neutral-950 dark:text-amber-300">
            <p className="font-bold">Compensación de pérdidas patrimoniales (art. 49 LIRPF):</p>
            <p className="mt-1">
              Tus pérdidas netas ({formatEur(Math.abs(report.netDisposalsBeforeOffsetEur))}) compensan{' '}
              <strong className="font-numeric">{formatEur(report.lossOffsetAgainstStakingEur)}</strong>{' '}
              de tus rendimientos de staking (límite del 25 %). Te quedan{' '}
              <strong className="font-numeric">{formatEur(report.carryforwardLossEur)}</strong>{' '}
              pendientes de compensar durante los próximos{' '}
              <strong>{report.lossCarryforwardYears} ejercicios</strong>.
            </p>
          </div>
        )}
      </div>

      {/* BLOQUES 2 Y 3: CASILLA 0027 (STAKING) Y CASILLA 0304 (AIRDROPS / PREMIOS) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Casilla 0027 */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-neutral-800 dark:bg-black">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-numeric rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-extrabold text-white">
                Casilla {report.casillas.casilla0027Code}
              </span>
              <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                Staking, Earn, Lending e intereses cripto
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                Rendimientos del capital mobiliario (base del ahorro) por valor en € a fecha de cobro.
              </p>
            </div>
            <CopyBadgeButton
              value={report.casillas.casilla0027Amount.toFixed(2).replace('.', ',')}
              label="Copiar importe"
            />
          </div>

          <div className="font-numeric mt-4 rounded-xl bg-slate-50 px-4 py-3 text-2xl font-extrabold text-slate-900 dark:border dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            {formatEur(report.casillas.casilla0027Amount)}
          </div>

          {report.casillas.casilla0027Breakdown.length > 0 && (
            <div className="mt-3 space-y-1.5 text-xs">
              {report.casillas.casilla0027Breakdown.map((b, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-slate-600 dark:text-neutral-300"
                >
                  <span>
                    <strong>{b.asset}</strong> · {b.exchange.toUpperCase()} ({b.count} abono
                    {b.count === 1 ? '' : 's'})
                  </span>
                  <span className="font-numeric font-semibold">{formatEur(b.totalEur)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Casilla 0304 */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-neutral-800 dark:bg-black">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-numeric rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-extrabold text-white">
                Casilla {report.casillas.casilla0304Code}
              </span>
              <h3 className="mt-2 flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Gift className="h-4 w-4 text-indigo-500" />
                Airdrops, Learn & Earn, referidos y premios
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                Ganancias patrimoniales NO derivadas de transmisión (se suman a tu base general).
              </p>
            </div>
            <CopyBadgeButton
              value={report.casillas.casilla0304Amount.toFixed(2).replace('.', ',')}
              label="Copiar importe"
            />
          </div>

          <div className="font-numeric mt-4 rounded-xl bg-slate-50 px-4 py-3 text-2xl font-extrabold text-slate-900 dark:border dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            {formatEur(report.casillas.casilla0304Amount)}
          </div>

          {report.casillas.casilla0304Breakdown.length > 0 && (
            <div className="mt-3 space-y-1.5 text-xs">
              {report.casillas.casilla0304Breakdown.map((b, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-slate-600 dark:text-neutral-300"
                >
                  <span>
                    <strong>{b.asset}</strong> · {b.exchange.toUpperCase()} ({b.count} abono
                    {b.count === 1 ? '' : 's'})
                  </span>
                  <span className="font-numeric font-semibold">{formatEur(b.totalEur)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Regla de los 2 meses + Modelo 721 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-neutral-800 dark:bg-black">
          <ToggleSwitch
            label="Modo conservador: diferir pérdidas con recompra en ±2 meses"
            description="Aunque las criptos no son valores negociados tradicionales (art. 33.5.f LIRPF), la AEAT revisa ventas en pérdidas con recompra inmediata del mismo activo."
            checked={applyTwoMonthRule}
            onChange={onToggleTwoMonthRule}
          />
          {report.washSaleAlerts.length > 0 ? (
            <div className="mt-3 space-y-1.5 text-xs text-amber-800 dark:text-amber-300">
              <p className="font-bold">
                Detectadas {report.washSaleAlerts.length} venta(s) en pérdidas con recompra en ≤ 60 días:
              </p>
              {report.washSaleAlerts.map((a, i) => (
                <p key={i}>
                  • {a.asset}: venta el {a.disposalDate.slice(0, 10)} (pérdida {formatEur(a.lossEur)}) y
                  recompra el {a.repurchaseDate.slice(0, 10)} ({a.daysApart} días).
                </p>
              ))}
            </div>
          ) : (
            <p className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400">
              <Info className="h-3.5 w-3.5 text-teal-500" />
              Sin ventas en pérdidas con recompra en ±60 días en {report.fiscalYear}.
            </p>
          )}
        </div>

        <div
          className={`rounded-2xl border p-5 text-xs ${
            report.modelo721Alert.exceedsThreshold
              ? 'border-amber-300 bg-amber-50/60 text-amber-900 dark:border-amber-800 dark:bg-black dark:text-amber-300'
              : 'border-slate-200/90 bg-white text-slate-600 dark:border-neutral-800 dark:bg-black dark:text-neutral-300'
          }`}
        >
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
            <Globe className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <span>Control orientativo Modelo 721 (Exchanges en el extranjero)</span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-slate-50 p-2.5 dark:border dark:border-neutral-800 dark:bg-neutral-950">
              <span className="text-[10px] text-slate-500 dark:text-neutral-400">
                Coste FIFO en extranjero (Coinbase/otros)
              </span>
              <p className="font-numeric mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                {formatEur(report.modelo721Alert.foreignExchangesCostEur)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5 dark:border dark:border-neutral-800 dark:bg-neutral-950">
              <span className="text-[10px] text-slate-500 dark:text-neutral-400">
                Coste FIFO en España (Bit2Me)
              </span>
              <p className="font-numeric mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                {formatEur(report.modelo721Alert.spainExchangesCostEur)}
              </p>
            </div>
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed">{report.modelo721Alert.note}</p>
        </div>
      </div>
    </div>
  );
};
