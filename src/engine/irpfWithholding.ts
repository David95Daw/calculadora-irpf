import {
  applyProgressiveScale,
  calculatePersonalFamilyMinimums,
  calculateSmiDeduction,
  calculateWorkIncomeReduction,
  round2,
  truncate2,
} from './scales';
import type {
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

export function calculateDeductibleWorkExpenses(
  input: CalculatorInput,
  ssWorkerAnnual: number,
  config: FiscalYearConfig,
): {
  priorNetWorkIncome: number;
  otherExpenses: number;
  mobilityExtra: number;
  activeDisabilityExtra: number;
  totalArt19_2_f: number;
  totalDeductible: number;
} {
  const gross = Math.max(0, input.grossAnnualSalary);
  const priorNetWorkIncome = round2(Math.max(0, gross - ssWorkerAnnual));
  const expCfg = config.irpf.deductibleExpenses;

  let rawOther = expCfg.general;
  let rawMobility = 0;
  let rawActiveDisability = 0;

  if (input.employmentStatus === 'activo') {
    if (input.geographicMobility) {
      rawMobility = expCfg.geographicMobility;
    }
    if (input.taxpayerDisability === '65_mas') {
      rawActiveDisability = expCfg.activeDisability65PlusOrMobility;
    } else if (input.taxpayerDisability === '33_64') {
      rawActiveDisability = input.taxpayerReducedMobilityOrAssistance
        ? expCfg.activeDisability65PlusOrMobility
        : expCfg.activeDisability33to64;
    }
  }

  // Art. 19.2.f LIRPF: el conjunto de otros gastos e incrementos tiene como límite
  // el rendimiento íntegro minorado en el resto de gastos deducibles (SS).
  const rawTotalF = rawOther + rawMobility + rawActiveDisability;
  const totalArt19_2_f = round2(Math.min(priorNetWorkIncome, rawTotalF));

  // Desglose respetando el tope en orden: general -> movilidad -> discapacidad activa
  const otherExpenses = round2(Math.min(priorNetWorkIncome, rawOther));
  const remAfterOther = Math.max(0, priorNetWorkIncome - otherExpenses);
  const mobilityExtra = round2(Math.min(remAfterOther, rawMobility));
  const remAfterMobility = Math.max(0, remAfterOther - mobilityExtra);
  const activeDisabilityExtra = round2(Math.min(remAfterMobility, rawActiveDisability));

  return {
    priorNetWorkIncome,
    otherExpenses,
    mobilityExtra,
    activeDisabilityExtra,
    totalArt19_2_f,
    totalDeductible: round2(ssWorkerAnnual + totalArt19_2_f),
  };
}

export function getMinimumContractRate(
  input: CalculatorInput,
  config: FiscalYearConfig,
): number | null {
  if (input.employmentStatus !== 'activo') return null;
  const minRates = config.irpf.withholding.minimumRates;
  if (input.contractType === 'temporal_menos_1_anio') return minRates.temporal_menos_1_anio;
  if (input.contractType === 'practicas_formacion') return minRates.practicas_formacion;
  if (input.contractType === 'relacion_especial') return minRates.relacion_especial;
  return null;
}

export function calculateForalPaisVascoQuotaDeductions(
  input: CalculatorInput,
  taxableBase: number,
  config: FiscalYearConfig,
): { minoracion: number; familyAndPersonalDeductions: number; total: number } {
  const pv = config.irpf.regions.pais_vasco.foralPaisVasco!;
  const qd = pv.quotaDeductions;

  let total = pv.quotaMinoracion;
  let familyAndPersonal = 0;

  // Deducción por edad (sujeta a límite de base imponible 20.000 - 30.000 €)
  if (input.age >= 65) {
    const fullAgeDed = input.age >= 75 ? qd.age75PlusTotal : qd.age65Plus;
    if (taxableBase <= 20000) {
      familyAndPersonal += fullAgeDed;
    } else if (taxableBase < 30000) {
      familyAndPersonal += fullAgeDed * ((30000 - taxableBase) / 10000);
    }
  }

  // Descendientes (Bizkaia art. 79 NF 13/2013)
  const childFactor = input.childrenExclusive ? 1 : 0.5;
  let descDed = 0;
  for (let i = 0; i < input.childrenUnder25; i++) {
    const idx = Math.min(i, 4);
    descDed += qd.descendants[idx];
  }
  const safeUnder3 = Math.min(input.childrenUnder3, input.childrenUnder25);
  descDed += safeUnder3 * qd.descendantUnder6;
  familyAndPersonal += descDed * childFactor;

  // Ascendientes
  const totalAsc =
    input.ascendantsUnder65Disabled + input.ascendants65to74 + input.ascendants75Plus;
  const ascDivisor = Math.max(1, input.ascendantsTaxpayersCount);
  familyAndPersonal += (totalAsc * qd.ascendant65Plus) / ascDivisor;

  // Discapacidad contribuyente
  if (input.taxpayerDisability === '33_64') {
    familyAndPersonal += input.taxpayerReducedMobilityOrAssistance
      ? qd.disability65Plus
      : qd.disability33to64;
  } else if (input.taxpayerDisability === '65_mas') {
    familyAndPersonal += input.taxpayerReducedMobilityOrAssistance
      ? qd.disability65PlusDependence
      : qd.disability65Plus;
  }

  // Discapacidad hijos
  const dChildTotal =
    input.childrenDisability.grade33to64NoAssistance * qd.disability33to64 +
    input.childrenDisability.grade33to64WithAssistance * qd.disability65Plus +
    input.childrenDisability.grade65Plus * qd.disability65PlusDependence;
  familyAndPersonal += dChildTotal * childFactor;

  // Discapacidad ascendientes
  const specifiedAscD =
    input.ascendantsDisability.grade33to64NoAssistance +
    input.ascendantsDisability.grade33to64WithAssistance +
    input.ascendantsDisability.grade65Plus;
  const impliedAsc33 = Math.max(0, input.ascendantsUnder65Disabled - specifiedAscD);
  const dAscTotal =
    (input.ascendantsDisability.grade33to64NoAssistance + impliedAsc33) * qd.disability33to64 +
    input.ascendantsDisability.grade33to64WithAssistance * qd.disability65Plus +
    input.ascendantsDisability.grade65Plus * qd.disability65PlusDependence;
  familyAndPersonal += dAscTotal / ascDivisor;

  familyAndPersonal = round2(familyAndPersonal);
  total = round2(total + familyAndPersonal);
  return {
    minoracion: pv.quotaMinoracion,
    familyAndPersonalDeductions: familyAndPersonal,
    total,
  };
}

export function calculateForalNavarraQuotaDeductions(
  input: CalculatorInput,
  netWorkIncome: number,
  config: FiscalYearConfig,
): number {
  const nav = config.irpf.regions.navarra.foralNavarra!;
  const qd = nav.quotaDeductions;

  // Deducción personal general (con refuerzo rentas bajas Ley Foral 17/2025 en 2026)
  let personal = qd.personalGeneral;
  if (qd.personalLowIncome > qd.personalGeneral) {
    if (netWorkIncome <= qd.lowIncomeFullLimit) {
      personal = qd.personalLowIncome;
    } else if (netWorkIncome < qd.lowIncomePhaseOutEnd) {
      const ratio =
        (qd.lowIncomePhaseOutEnd - netWorkIncome) /
        (qd.lowIncomePhaseOutEnd - qd.lowIncomeFullLimit);
      personal = qd.personalGeneral + (qd.personalLowIncome - qd.personalGeneral) * ratio;
    }
  }

  let total = personal;

  if (input.age >= 75) {
    total += qd.age75PlusTotal;
  } else if (input.age >= 65) {
    total += qd.age65Plus;
  }

  // Descendientes
  const childFactor = input.childrenExclusive ? 1 : 0.5;
  let desc = 0;
  for (let i = 0; i < input.childrenUnder25; i++) {
    const idx = Math.min(i, 3);
    desc += qd.descendants[idx];
  }
  const safeUnder3 = Math.min(input.childrenUnder3, input.childrenUnder25);
  desc += safeUnder3 * qd.descendantUnder3;
  total += desc * childFactor;

  // Ascendientes
  const ascDivisor = Math.max(1, input.ascendantsTaxpayersCount);
  const asc65Count = input.ascendantsUnder65Disabled + input.ascendants65to74;
  total +=
    (asc65Count * qd.ascendant65Plus + input.ascendants75Plus * qd.ascendant75PlusTotal) /
    ascDivisor;

  // Discapacidad contribuyente
  if (input.taxpayerDisability === '33_64') {
    total += qd.disability33to64 + (input.taxpayerReducedMobilityOrAssistance ? qd.disabilityAssistance : 0);
  } else if (input.taxpayerDisability === '65_mas') {
    total += qd.disability65Plus + qd.disabilityAssistance;
  }

  // Discapacidad descendientes
  total +=
    (input.childrenDisability.grade33to64NoAssistance * qd.disability33to64 +
      input.childrenDisability.grade33to64WithAssistance * (qd.disability33to64 + qd.disabilityAssistance) +
      input.childrenDisability.grade65Plus * (qd.disability65Plus + qd.disabilityAssistance)) *
    childFactor;

  // Discapacidad ascendientes
  const specifiedAscD =
    input.ascendantsDisability.grade33to64NoAssistance +
    input.ascendantsDisability.grade33to64WithAssistance +
    input.ascendantsDisability.grade65Plus;
  const impliedAsc33 = Math.max(0, input.ascendantsUnder65Disabled - specifiedAscD);
  total +=
    ((input.ascendantsDisability.grade33to64NoAssistance + impliedAsc33) * qd.disability33to64 +
      input.ascendantsDisability.grade33to64WithAssistance * (qd.disability33to64 + qd.disabilityAssistance) +
      input.ascendantsDisability.grade65Plus * (qd.disability65Plus + qd.disabilityAssistance)) /
    ascDivisor;

  return round2(total);
}

export function calculateWithholding(
  input: CalculatorInput,
  ss: SocialSecurityBreakdown,
  config: FiscalYearConfig,
): WithholdingBreakdown {
  const gross = Math.max(0, input.grossAnnualSalary);
  const region = config.irpf.regions[input.region];
  const notes: string[] = [];

  if (gross === 0) {
    return {
      regime: region.regime,
      exclusionLimitApplied: 0,
      exemptByArt81: true,
      deductibleSocialSecurity: 0,
      deductibleOtherExpenses: 0,
      deductibleMobilityExtra: 0,
      deductibleActiveDisabilityExtra: 0,
      totalDeductibleExpenses: 0,
      priorNetWorkIncome: 0,
      workIncomeReductionArt20: 0,
      moreThanTwoChildrenReduction: 0,
      withholdingBase: 0,
      minimums: emptyMinimums(),
      grossQuotaBeforeMinimums: 0,
      minimumsQuota: 0,
      rawWithholdingQuota: 0,
      jumpErrorCapApplied: false,
      jumpErrorCapValue: null,
      smiDeductionInWithholding: 0,
      ceutaMelillaReductionAmount: 0,
      finalWithholdingQuota: 0,
      minimumRateEnforced: null,
      withholdingRate: 0,
      withholdingAnnual: 0,
      withholdingPerPayment: 0,
      withholdingMonthly12: 0,
      notes: ['Salario bruto igual a 0 €.'],
    };
  }

  const minContractRate = getMinimumContractRate(input, config);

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

    const withholdingBase = round2(Math.max(0, priorNet - workBonus));
    const exempt = gross <= pv.withholdingExemptLimit && minContractRate === null;

    const scaled = applyProgressiveScale(withholdingBase, pv.scale);
    const ded = calculateForalPaisVascoQuotaDeductions(input, withholdingBase, config);
    const rawQuota = round2(Math.max(0, scaled.totalTax - ded.total));
    const finalQuota = exempt ? 0 : rawQuota;

    let ratePct = finalQuota > 0 ? truncate2((finalQuota / gross) * 100) : 0;
    let enforcedMin: number | null = null;
    if (minContractRate !== null && ratePct < minContractRate * 100) {
      ratePct = round2(minContractRate * 100);
      enforcedMin = ratePct;
    }
    ratePct = Math.min(ratePct, 49);

    const withholdingAnnual = round2(gross * (ratePct / 100));
    notes.push(
      `Retención calculada bajo el Régimen Foral del País Vasco (umbral exento ${pv.withholdingExemptLimit.toLocaleString('es-ES')} €, minoración de cuota ${pv.quotaMinoracion.toLocaleString('es-ES')} €).`,
    );

    return {
      regime: 'foral_pais_vasco',
      exclusionLimitApplied: pv.withholdingExemptLimit,
      exemptByArt81: exempt,
      deductibleSocialSecurity: ss.totalWorkerAnnual,
      deductibleOtherExpenses: 0,
      deductibleMobilityExtra: 0,
      deductibleActiveDisabilityExtra: 0,
      totalDeductibleExpenses: ss.totalWorkerAnnual,
      priorNetWorkIncome: priorNet,
      workIncomeReductionArt20: workBonus,
      moreThanTwoChildrenReduction: 0,
      withholdingBase,
      minimums: emptyMinimums(),
      grossQuotaBeforeMinimums: scaled.totalTax,
      minimumsQuota: ded.total,
      rawWithholdingQuota: rawQuota,
      jumpErrorCapApplied: false,
      jumpErrorCapValue: null,
      smiDeductionInWithholding: 0,
      ceutaMelillaReductionAmount: 0,
      finalWithholdingQuota: finalQuota,
      minimumRateEnforced: enforcedMin,
      withholdingRate: ratePct,
      withholdingAnnual,
      withholdingPerPayment: round2(withholdingAnnual / input.numberOfPayments),
      withholdingMonthly12: round2(withholdingAnnual / 12),
      notes,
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

    const withholdingBase = round2(Math.max(0, priorNet - workRed));
    const exempt = gross <= nav.withholdingExemptLimit && minContractRate === null;

    const scaled = applyProgressiveScale(withholdingBase, nav.scale);
    const quotaDeds = calculateForalNavarraQuotaDeductions(input, priorNet, config);
    const rawQuota = round2(Math.max(0, scaled.totalTax - quotaDeds));
    const finalQuota = exempt ? 0 : rawQuota;

    let ratePct = finalQuota > 0 ? truncate2((finalQuota / gross) * 100) : 0;
    let enforcedMin: number | null = null;
    if (minContractRate !== null && ratePct < minContractRate * 100) {
      ratePct = round2(minContractRate * 100);
      enforcedMin = ratePct;
    }
    ratePct = Math.min(ratePct, round2(nav.withholdingMaxRate * 100));

    const withholdingAnnual = round2(gross * (ratePct / 100));
    notes.push(
      `Retención calculada bajo el Régimen Foral de Navarra (umbral exento ${nav.withholdingExemptLimit.toLocaleString('es-ES')} €, tipo máximo en tabla ${(nav.withholdingMaxRate * 100).toFixed(0)} %).`,
    );

    return {
      regime: 'foral_navarra',
      exclusionLimitApplied: nav.withholdingExemptLimit,
      exemptByArt81: exempt,
      deductibleSocialSecurity: ss.totalWorkerAnnual,
      deductibleOtherExpenses: 0,
      deductibleMobilityExtra: 0,
      deductibleActiveDisabilityExtra: 0,
      totalDeductibleExpenses: ss.totalWorkerAnnual,
      priorNetWorkIncome: priorNet,
      workIncomeReductionArt20: workRed,
      moreThanTwoChildrenReduction: 0,
      withholdingBase,
      minimums: emptyMinimums(),
      grossQuotaBeforeMinimums: scaled.totalTax,
      minimumsQuota: quotaDeds,
      rawWithholdingQuota: rawQuota,
      jumpErrorCapApplied: false,
      jumpErrorCapValue: null,
      smiDeductionInWithholding: 0,
      ceutaMelillaReductionAmount: 0,
      finalWithholdingQuota: finalQuota,
      minimumRateEnforced: enforcedMin,
      withholdingRate: ratePct,
      withholdingAnnual,
      withholdingPerPayment: round2(withholdingAnnual / input.numberOfPayments),
      withholdingMonthly12: round2(withholdingAnnual / 12),
      notes,
    };
  }

  // =========================================================================
  // RÉGIMEN COMÚN Y CEUTA / MELILLA (Algoritmo oficial AEAT arts. 80-87 RIRPF)
  // =========================================================================
  const whCfg = config.irpf.withholding;

  // Paso 1: Límite excluyente de la obligación de retener (art. 81.1 y 81.2 RIRPF)
  const effectiveSituation =
    input.familySituation === 'situacion_1' && input.childrenUnder25 === 0
      ? 'situacion_3'
      : input.familySituation;

  const childBracketIndex = Math.min(input.childrenUnder25, 2) as 0 | 1 | 2;
  let exclusionLimit = whCfg.exclusionLimitsArt81[effectiveSituation][childBracketIndex];

  if (input.employmentStatus === 'pensionista') {
    exclusionLimit += whCfg.exclusionIncrementsArt81.pensionista;
  } else if (input.employmentStatus === 'desempleado') {
    exclusionLimit += whCfg.exclusionIncrementsArt81.desempleado;
  }

  // Paso 2: Gastos deducibles (art. 19.2 LIRPF) y reducción art. 20 LIRPF
  const expenses = calculateDeductibleWorkExpenses(input, ss.totalWorkerAnnual, config);
  const workIncomeReductionArt20 = calculateWorkIncomeReduction(
    expenses.priorNetWorkIncome,
    config,
  );

  // Art. 83.3.e RIRPF: reducción adicional de 600 € en retenciones si > 2 descendientes
  const moreThanTwoChildrenReduction =
    input.childrenUnder25 > 2 ? whCfg.moreThanTwoChildrenReductionArt83 : 0;

  // Paso 3: Base para calcular el tipo de retención (art. 83 RIRPF)
  const withholdingBase = round2(
    Math.max(
      0,
      gross -
        expenses.totalDeductible -
        workIncomeReductionArt20 -
        moreThanTwoChildrenReduction,
    ),
  );

  // Paso 4: Mínimo personal y familiar estatal (art. 84 RIRPF)
  const minimums = calculatePersonalFamilyMinimums(input, config.irpf.stateMinimums);

  // Paso 5: Cuota de retención por escala estatal única art. 85.1 RIRPF
  const grossScaleResult = applyProgressiveScale(withholdingBase, whCfg.scale);
  const minsScaleResult = applyProgressiveScale(minimums.total, whCfg.scale);
  const rawWithholdingQuota = round2(
    Math.max(0, grossScaleResult.totalTax - minsScaleResult.totalTax),
  );

  // Paso 6: Comprobación límite excluyente art. 81 y tope del 43 % ("error de salto" art. 85.3 RIRPF)
  const exemptByArt81 = gross <= exclusionLimit && minContractRate === null;
  let quotaAfterCap = exemptByArt81 ? 0 : rawWithholdingQuota;
  let jumpErrorCapApplied = false;
  let jumpErrorCapValue: number | null = null;

  if (!exemptByArt81 && gross <= whCfg.jumpErrorLimitArt85.maxGrossThreshold) {
    const cap = round2(
      Math.max(0, gross - exclusionLimit) * whCfg.jumpErrorLimitArt85.marginalCapRate,
    );
    jumpErrorCapValue = cap;
    if (quotaAfterCap > cap) {
      quotaAfterCap = cap;
      jumpErrorCapApplied = true;
      notes.push(
        `Aplicado límite corrector del error de salto (art. 85.3 RIRPF: 43 % sobre el exceso de ${exclusionLimit.toLocaleString('es-ES')} €).`,
      );
    }
  }

  // Paso 7: Minoración directa por deducción SMI DA 61ª en nómina (si aplica en el ejercicio, ej. 2027)
  let smiDeductionInWithholding = 0;
  if (config.irpf.smiDeduction.applyInWithholding && quotaAfterCap > 0) {
    smiDeductionInWithholding = calculateSmiDeduction(
      gross,
      input.employmentStatus,
      quotaAfterCap,
      config,
    );
    if (smiDeductionInWithholding > 0) {
      quotaAfterCap = round2(Math.max(0, quotaAfterCap - smiDeductionInWithholding));
      notes.push(
        `Minoración directa en nómina de ${smiDeductionInWithholding.toLocaleString('es-ES', { minimumFractionDigits: 2 })} € (${config.irpf.smiDeduction.legalRef}).`,
      );
    }
  }

  // Paso 8: Reducción del 60 % para Ceuta y Melilla (art. 86.2 RIRPF)
  let ceutaMelillaReductionAmount = 0;
  let finalWithholdingQuota = quotaAfterCap;
  if (region.regime === 'ceuta_melilla') {
    const cmRate = region.withholdingReductionRate ?? whCfg.ceutaMelillaReduction;
    ceutaMelillaReductionAmount = round2(quotaAfterCap * cmRate);
    finalWithholdingQuota = round2(Math.max(0, quotaAfterCap - ceutaMelillaReductionAmount));
    notes.push(
      `Aplicada reducción del ${(cmRate * 100).toFixed(0)} % en las retenciones por residencia y obtención de rentas en ${region.name} (art. 86.2 RIRPF).`,
    );
  }

  // Paso 9: Tipo de retención expresado con 2 decimales (art. 86.1 RIRPF) y tipos mínimos
  let withholdingRate =
    finalWithholdingQuota > 0 ? truncate2((finalWithholdingQuota / gross) * 100) : 0;

  let minimumRateEnforced: number | null = null;
  if (minContractRate !== null) {
    const adjustedMin =
      region.regime === 'ceuta_melilla'
        ? minContractRate * (1 - (region.withholdingReductionRate ?? whCfg.ceutaMelillaReduction))
        : minContractRate;
    const adjustedMinPct = round2(adjustedMin * 100);
    if (withholdingRate < adjustedMinPct) {
      withholdingRate = adjustedMinPct;
      minimumRateEnforced = adjustedMinPct;
      notes.push(
        `Aplicado tipo mínimo legal de retención del ${adjustedMinPct.toFixed(2)} % por tipo de contrato (art. 86.2 RIRPF).`,
      );
    }
  }

  const maxAllowedPct =
    region.regime === 'ceuta_melilla'
      ? round2(whCfg.maxRate * (1 - (region.withholdingReductionRate ?? whCfg.ceutaMelillaReduction)) * 100)
      : round2(whCfg.maxRate * 100);

  withholdingRate = Math.min(withholdingRate, maxAllowedPct);

  const withholdingAnnual = round2(gross * (withholdingRate / 100));

  if (exemptByArt81) {
    notes.push(
      `Retribución inferior o igual al límite excluyente de retención (${exclusionLimit.toLocaleString('es-ES')} €, art. 81 RIRPF): tipo de retención 0,00 %.`,
    );
  }

  if (moreThanTwoChildrenReduction > 0) {
    notes.push(
      `Aplicada reducción adicional de ${moreThanTwoChildrenReduction.toLocaleString('es-ES')} € en base de retención por tener más de dos descendientes (art. 83.3.e RIRPF).`,
    );
  }

  return {
    regime: region.regime,
    exclusionLimitApplied: exclusionLimit,
    exemptByArt81,
    deductibleSocialSecurity: ss.totalWorkerAnnual,
    deductibleOtherExpenses: expenses.otherExpenses,
    deductibleMobilityExtra: expenses.mobilityExtra,
    deductibleActiveDisabilityExtra: expenses.activeDisabilityExtra,
    totalDeductibleExpenses: expenses.totalDeductible,
    priorNetWorkIncome: expenses.priorNetWorkIncome,
    workIncomeReductionArt20,
    moreThanTwoChildrenReduction,
    withholdingBase,
    minimums,
    grossQuotaBeforeMinimums: grossScaleResult.totalTax,
    minimumsQuota: minsScaleResult.totalTax,
    rawWithholdingQuota,
    jumpErrorCapApplied,
    jumpErrorCapValue,
    smiDeductionInWithholding,
    ceutaMelillaReductionAmount,
    finalWithholdingQuota,
    minimumRateEnforced,
    withholdingRate,
    withholdingAnnual,
    withholdingPerPayment: round2(withholdingAnnual / input.numberOfPayments),
    withholdingMonthly12: round2(withholdingAnnual / 12),
    notes,
  };
}
