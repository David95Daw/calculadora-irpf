import {
  calculateDeductibleWorkExpenses,
  calculateForalNavarraQuotaDeductions,
  calculateForalPaisVascoQuotaDeductions,
} from './irpfWithholding';
import {
  applyProgressiveScale,
  calculatePersonalFamilyMinimums,
  calculateSmiDeduction,
  calculateWorkIncomeReduction,
  resolveRegionalMinimums,
  round2,
} from './scales';
import type {
  AnnualIrpfBreakdown,
  CalculatorInput,
  FiscalYearConfig,
  MinimumsBreakdown,
  SocialSecurityBreakdown,
  WithholdingBreakdown,
} from './types';

function emptyMinimums(): MinimumsBreakdown {
  return {
    taxpayer: 0,
    descendants: 0,
    ascendants: 0,
    disabilityTaxpayer: 0,
    disabilityDescendants: 0,
    disabilityAscendants: 0,
    total: 0,
  };
}

function classifyRenta(diff: number): 'a_devolver' | 'a_ingresar' | 'neutro' {
  if (diff < -1) return 'a_devolver';
  if (diff > 1) return 'a_ingresar';
  return 'neutro';
}

export function calculateAnnualIrpf(
  input: CalculatorInput,
  ss: SocialSecurityBreakdown,
  withholding: WithholdingBreakdown,
  config: FiscalYearConfig,
): AnnualIrpfBreakdown {
  const gross = Math.max(0, input.grossAnnualSalary);
  const region = config.irpf.regions[input.region];
  const explanationNotes: string[] = [];

  if (gross === 0) {
    return {
      regime: region.regime,
      regionName: region.name,
      taxableBaseGeneral: 0,
      stateMinimums: emptyMinimums(),
      regionalMinimums: emptyMinimums(),
      stateGrossQuota: 0,
      stateMinimumsQuota: 0,
      stateNetQuota: 0,
      regionalGrossQuota: 0,
      regionalMinimumsQuota: 0,
      regionalNetQuota: 0,
      totalGrossQuota: 0,
      ceutaMelillaDeduction: 0,
      smiDeductionAmount: 0,
      foralQuotaDeductions: 0,
      estimatedAnnualTaxQuota: 0,
      effectiveAnnualIrpfRate: 0,
      marginalCombinedRate: 0,
      estimatedRentaDifference: 0,
      rentaOutcome: 'neutro',
      obligationThresholdSinglePayer: config.irpf.declarationThresholds.singlePayerCommon,
      likelyObligedToFileSinglePayer: false,
      stateSlices: [],
      regionalSlices: [],
      explanationNotes: ['Sin ingresos computables en el ejercicio.'],
    };
  }

  // =========================================================================
  // RÉGIMEN FORAL: PAÍS VASCO
  // =========================================================================
  if (region.regime === 'foral_pais_vasco' && region.foralPaisVasco) {
    const pv = region.foralPaisVasco;
    const priorNet = round2(Math.max(0, gross - ss.totalWorkerAnnual));

    let workBonus = pv.workBonus.generalAmount;
    if (priorNet <= pv.workBonus.tier1Limit) {
      workBonus = pv.workBonus.tier1Amount;
    } else if (priorNet < pv.workBonus.tier2Limit) {
      workBonus = round2(
        Math.max(
          pv.workBonus.generalAmount,
          pv.workBonus.tier1Amount - pv.workBonus.tier2Slope * (priorNet - pv.workBonus.tier1Limit),
        ),
      );
    }
    workBonus = round2(Math.min(priorNet, workBonus));

    const taxableBaseGeneral = round2(Math.max(0, priorNet - workBonus));
    const scaleRes = applyProgressiveScale(taxableBaseGeneral, pv.scale);
    const ded = calculateForalPaisVascoQuotaDeductions(input, taxableBaseGeneral, config);
    const estimatedAnnualTaxQuota = round2(Math.max(0, scaleRes.totalTax - ded.total));
    const diff = round2(estimatedAnnualTaxQuota - withholding.withholdingAnnual);

    explanationNotes.push(
      `Liquidación foral estimada del País Vasco con escala única de 8 tramos (tipo marginal ${(scaleRes.marginalRate * 100).toFixed(2)} %) y minoración + deducciones familiares en cuota de ${ded.total.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €.`,
    );
    if (gross <= pv.declarationThreshold) {
      explanationNotes.push(
        `Con un único pagador y rendimientos íntegros ≤ ${pv.declarationThreshold.toLocaleString('es-ES')} €, con carácter general no existe obligación de declarar en el País Vasco.`,
      );
    }

    return {
      regime: 'foral_pais_vasco',
      regionName: region.name,
      taxableBaseGeneral,
      stateMinimums: emptyMinimums(),
      regionalMinimums: emptyMinimums(),
      stateGrossQuota: 0,
      stateMinimumsQuota: 0,
      stateNetQuota: 0,
      regionalGrossQuota: scaleRes.totalTax,
      regionalMinimumsQuota: ded.total,
      regionalNetQuota: estimatedAnnualTaxQuota,
      totalGrossQuota: scaleRes.totalTax,
      ceutaMelillaDeduction: 0,
      smiDeductionAmount: 0,
      foralQuotaDeductions: ded.total,
      estimatedAnnualTaxQuota,
      effectiveAnnualIrpfRate: round2((estimatedAnnualTaxQuota / gross) * 100),
      marginalCombinedRate: round2(scaleRes.marginalRate * 100),
      estimatedRentaDifference: diff,
      rentaOutcome: classifyRenta(diff),
      obligationThresholdSinglePayer: pv.declarationThreshold,
      likelyObligedToFileSinglePayer: gross > pv.declarationThreshold,
      stateSlices: [],
      regionalSlices: scaleRes.slices,
      explanationNotes,
    };
  }

  // =========================================================================
  // RÉGIMEN FORAL: NAVARRA
  // =========================================================================
  if (region.regime === 'foral_navarra' && region.foralNavarra) {
    const nav = region.foralNavarra;
    const priorNet = round2(Math.max(0, gross - ss.totalWorkerAnnual));

    let workRed = nav.workReduction.generalAmount;
    if (priorNet <= nav.workReduction.tier1Limit) {
      workRed = nav.workReduction.tier1Amount;
    } else if (priorNet < nav.workReduction.tier2Limit) {
      workRed = round2(
        Math.max(
          nav.workReduction.generalAmount,
          nav.workReduction.tier2Base - nav.workReduction.tier2Slope * (priorNet - nav.workReduction.tier1Limit),
        ),
      );
    }
    workRed = round2(Math.min(priorNet, workRed));

    const taxableBaseGeneral = round2(Math.max(0, priorNet - workRed));
    const scaleRes = applyProgressiveScale(taxableBaseGeneral, nav.scale);
    const quotaDeds = calculateForalNavarraQuotaDeductions(input, priorNet, config);
    const estimatedAnnualTaxQuota = round2(Math.max(0, scaleRes.totalTax - quotaDeds));
    const diff = round2(estimatedAnnualTaxQuota - withholding.withholdingAnnual);

    explanationNotes.push(
      `Liquidación foral estimada de Navarra con 11 tramos (tipo marginal ${(scaleRes.marginalRate * 100).toFixed(2)} %) y deducciones personales/familiares en cuota de ${quotaDeds.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €.`,
    );

    return {
      regime: 'foral_navarra',
      regionName: region.name,
      taxableBaseGeneral,
      stateMinimums: emptyMinimums(),
      regionalMinimums: emptyMinimums(),
      stateGrossQuota: 0,
      stateMinimumsQuota: 0,
      stateNetQuota: 0,
      regionalGrossQuota: scaleRes.totalTax,
      regionalMinimumsQuota: quotaDeds,
      regionalNetQuota: estimatedAnnualTaxQuota,
      totalGrossQuota: scaleRes.totalTax,
      ceutaMelillaDeduction: 0,
      smiDeductionAmount: 0,
      foralQuotaDeductions: quotaDeds,
      estimatedAnnualTaxQuota,
      effectiveAnnualIrpfRate: round2((estimatedAnnualTaxQuota / gross) * 100),
      marginalCombinedRate: round2(scaleRes.marginalRate * 100),
      estimatedRentaDifference: diff,
      rentaOutcome: classifyRenta(diff),
      obligationThresholdSinglePayer: nav.declarationThreshold,
      likelyObligedToFileSinglePayer: gross > nav.declarationThreshold,
      stateSlices: [],
      regionalSlices: scaleRes.slices,
      explanationNotes,
    };
  }

  // =========================================================================
  // RÉGIMEN COMÚN Y CEUTA / MELILLA (Declaración anual Modelo 100 AEAT)
  // =========================================================================
  const expenses = calculateDeductibleWorkExpenses(input, ss.totalWorkerAnnual, config);
  const workReduction = calculateWorkIncomeReduction(expenses.priorNetWorkIncome, config);

  // Nota técnica: en la declaración anual NO existe la reducción de 600 € del art. 83.3.e RIRPF
  // (que solo opera en el cálculo de retenciones en nómina).
  const taxableBaseGeneral = round2(
    Math.max(0, gross - expenses.totalDeductible - workReduction),
  );

  // Cuota íntegra estatal (art. 63 LIRPF)
  const stateMinimums = calculatePersonalFamilyMinimums(input, config.irpf.stateMinimums);
  const stateGrossRes = applyProgressiveScale(taxableBaseGeneral, config.irpf.stateScale);
  const stateMinsRes = applyProgressiveScale(stateMinimums.total, config.irpf.stateScale);
  const stateNetQuota = round2(Math.max(0, stateGrossRes.totalTax - stateMinsRes.totalTax));

  // Cuota íntegra autonómica (art. 74 LIRPF) con tarifa y mínimos propios de la CCAA
  const regionalScale = region.scale ?? config.irpf.stateScale;
  const regionalMinConfig = resolveRegionalMinimums(
    config.irpf.stateMinimums,
    region.minimumsOverride,
  );
  const regionalMinimums = calculatePersonalFamilyMinimums(input, regionalMinConfig);
  const regGrossRes = applyProgressiveScale(taxableBaseGeneral, regionalScale);
  const regMinsRes = applyProgressiveScale(regionalMinimums.total, regionalScale);
  const regionalNetQuota = round2(Math.max(0, regGrossRes.totalTax - regMinsRes.totalTax));

  const totalGrossQuota = round2(stateNetQuota + regionalNetQuota);

  // Deducción Ceuta y Melilla (60 % art. 68.4 LIRPF)
  let ceutaMelillaDeduction = 0;
  let quotaAfterTerritory = totalGrossQuota;
  if (region.regime === 'ceuta_melilla') {
    const dedRate = region.quotaDeductionRate ?? 0.6;
    ceutaMelillaDeduction = round2(totalGrossQuota * dedRate);
    quotaAfterTerritory = round2(Math.max(0, totalGrossQuota - ceutaMelillaDeduction));
    explanationNotes.push(
      `Deducción del 60 % por rentas obtenidas en ${region.name} (art. 68.4 LIRPF): −${ceutaMelillaDeduction.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €.`,
    );
  }

  // Deducción por rendimientos del trabajo SMI (DA 61ª LIRPF)
  const smiDeductionAmount = calculateSmiDeduction(
    gross,
    input.employmentStatus,
    quotaAfterTerritory,
    config,
  );

  const estimatedAnnualTaxQuota = round2(Math.max(0, quotaAfterTerritory - smiDeductionAmount));
  const diff = round2(estimatedAnnualTaxQuota - withholding.withholdingAnnual);
  const marginalCombinedRate = round2(
    (stateGrossRes.marginalRate + regGrossRes.marginalRate) * 100,
  );

  // Explicación clara de la diferencia entre retención de nómina y cuota definitiva anual
  explanationNotes.push(
    `La retención en nómina aplica la escala única estatal del art. 85 RIRPF, mientras que tu declaración anual combina la tarifa estatal (${(stateGrossRes.marginalRate * 100).toFixed(2)} % marginal) y la tarifa autonómica de ${region.name} (${(regGrossRes.marginalRate * 100).toFixed(2)} % marginal).`,
  );

  if (region.minimumsOverride) {
    explanationNotes.push(
      `${region.name} aplica mínimos personales y familiares autonómicos propios (${regionalMinimums.total.toLocaleString('es-ES', { minimumFractionDigits: 2 })} € frente a ${stateMinimums.total.toLocaleString('es-ES', { minimumFractionDigits: 2 })} € estatales).`,
    );
  }

  if (smiDeductionAmount > 0) {
    explanationNotes.push(
      `Aplicada deducción por rendimientos del trabajo (${config.irpf.smiDeduction.legalRef}): −${smiDeductionAmount.toLocaleString('es-ES', { minimumFractionDigits: 2 })} € en la cuota líquida.`,
    );
  }

  if (withholding.minimumRateEnforced !== null) {
    explanationNotes.push(
      `Tu contrato aplica un tipo mínimo de retención (${withholding.minimumRateEnforced.toFixed(2)} %), lo que suele generar un ajuste en la declaración anual si el tipo real del impuesto difiere.`,
    );
  }

  const singleThreshold = config.irpf.declarationThresholds.singlePayerCommon;
  const likelyObliged = gross > singleThreshold;

  return {
    regime: region.regime,
    regionName: region.name,
    taxableBaseGeneral,
    stateMinimums,
    regionalMinimums,
    stateGrossQuota: stateGrossRes.totalTax,
    stateMinimumsQuota: stateMinsRes.totalTax,
    stateNetQuota,
    regionalGrossQuota: regGrossRes.totalTax,
    regionalMinimumsQuota: regMinsRes.totalTax,
    regionalNetQuota,
    totalGrossQuota,
    ceutaMelillaDeduction,
    smiDeductionAmount,
    foralQuotaDeductions: 0,
    estimatedAnnualTaxQuota,
    effectiveAnnualIrpfRate: round2((estimatedAnnualTaxQuota / gross) * 100),
    marginalCombinedRate,
    estimatedRentaDifference: diff,
    rentaOutcome: classifyRenta(diff),
    obligationThresholdSinglePayer: singleThreshold,
    likelyObligedToFileSinglePayer: likelyObliged,
    stateSlices: stateGrossRes.slices,
    regionalSlices: regGrossRes.slices,
    explanationNotes,
  };
}
