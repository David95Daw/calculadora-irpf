import { clamp, round2 } from './scales';
import type {
  CalculatorInput,
  FiscalYearConfig,
  SocialSecurityBreakdown,
  SolidarityTierDetail,
} from './types';

export function calculateSocialSecurity(
  input: CalculatorInput,
  config: FiscalYearConfig,
): SocialSecurityBreakdown {
  const ss = config.socialSecurity;
  const group =
    ss.groups.find((g) => g.id === input.contributionGroup) ?? ss.groups[0];

  const annualMinBase =
    group.period === 'monthly'
      ? round2(group.minBase * 12)
      : round2(group.minBase * ss.dailyDaysPerYear);
  const annualMaxBase =
    group.period === 'monthly'
      ? round2(group.maxBase * 12)
      : round2(group.maxBase * ss.dailyDaysPerYear);

  const grossAnnual = Math.max(0, input.grossAnnualSalary);
  const monthlyGrossReference = round2(grossAnnual / 12);

  // Caso 1: Pensionista — no cotiza a la Seguridad Social
  if (input.employmentStatus === 'pensionista' || grossAnnual === 0) {
    return {
      applies: false,
      reason:
        input.employmentStatus === 'pensionista'
          ? 'Los pensionistas no cotizan a la Seguridad Social por sus pensiones.'
          : 'Sin retribución bruta sujeta a cotización.',
      groupId: group.id,
      groupName: group.name,
      annualMinBase,
      annualMaxBase,
      monthlyGrossReference,
      annualContributionBase: 0,
      cappedAtMax: false,
      flooredAtMin: false,
      contingenciasComunes: 0,
      contingenciasComunesRate: 0,
      desempleo: 0,
      desempleoRate: 0,
      formacionProfesional: 0,
      formacionProfesionalRate: 0,
      mei: 0,
      meiRate: 0,
      solidarityTotal: 0,
      solidarityTiers: [],
      totalWorkerAnnual: 0,
      totalWorkerPerPayment: 0,
      totalWorkerMonthly12: 0,
      effectiveWorkerRate: 0,
      employerTotalAnnual: 0,
      totalCompanyCostAnnual: grossAnnual,
    };
  }

  // Caso 2: Desempleado (prestación contributiva SEPE)
  // El beneficiario aporta únicamente Contingencias Comunes (4,70 %) + MEI sobre su base.
  if (input.employmentStatus === 'desempleado') {
    const generalGroup = ss.groups.find((g) => g.id === 7) ?? group;
    const unempMinBase = round2(generalGroup.minBase * 12);
    const unempMaxBase = round2(generalGroup.maxBase * 12);
    const annualContributionBase = round2(clamp(grossAnnual, unempMinBase, unempMaxBase));

    const ccRate = ss.unemployedRates.contingenciasComunes;
    const meiRate = ss.unemployedRates.mei;

    const contingenciasComunes = round2(annualContributionBase * ccRate);
    const mei = round2(annualContributionBase * meiRate);
    const totalWorkerAnnual = round2(contingenciasComunes + mei);

    return {
      applies: true,
      reason:
        'En prestación contributiva por desempleo (SEPE) el beneficiario cotiza únicamente por contingencias comunes y MEI.',
      groupId: generalGroup.id,
      groupName: 'Prestación por desempleo (SEPE)',
      annualMinBase: unempMinBase,
      annualMaxBase: unempMaxBase,
      monthlyGrossReference,
      annualContributionBase,
      cappedAtMax: grossAnnual > unempMaxBase,
      flooredAtMin: grossAnnual < unempMinBase,
      contingenciasComunes,
      contingenciasComunesRate: ccRate,
      desempleo: 0,
      desempleoRate: 0,
      formacionProfesional: 0,
      formacionProfesionalRate: 0,
      mei,
      meiRate,
      solidarityTotal: 0,
      solidarityTiers: [],
      totalWorkerAnnual,
      totalWorkerPerPayment: round2(totalWorkerAnnual / input.numberOfPayments),
      totalWorkerMonthly12: round2(totalWorkerAnnual / 12),
      effectiveWorkerRate: round2((totalWorkerAnnual / grossAnnual) * 100),
      employerTotalAnnual: 0,
      totalCompanyCostAnnual: grossAnnual,
    };
  }

  // Caso 3: Trabajador en activo (Régimen General)
  const annualContributionBase = round2(clamp(grossAnnual, annualMinBase, annualMaxBase));
  const cappedAtMax = grossAnnual > annualMaxBase;
  const flooredAtMin = grossAnnual < annualMinBase;

  const isTemporary =
    input.contractType === 'temporal_mas_1_anio' ||
    input.contractType === 'temporal_menos_1_anio';

  const ccRate = ss.workerRates.contingenciasComunes;
  const desempleoRate = isTemporary
    ? ss.workerRates.desempleoTemporal
    : ss.workerRates.desempleoIndefinido;
  const fpRate = ss.workerRates.formacionProfesional;
  const meiRate = ss.workerRates.mei;

  const contingenciasComunes = round2(annualContributionBase * ccRate);
  const desempleo = round2(annualContributionBase * desempleoRate);
  const formacionProfesional = round2(annualContributionBase * fpRate);
  const mei = round2(annualContributionBase * meiRate);

  // Cotización adicional de solidaridad (DT 42ª LGSS) sobre exceso de la base máxima
  const solidarityTiers: SolidarityTierDetail[] = [];
  let solidarityTotal = 0;
  let employerSolidarityTotal = 0;

  if (ss.solidarity.enabled && grossAnnual > annualMaxBase) {
    const totalExcess = grossAnnual - annualMaxBase;

    ss.solidarity.brackets.forEach((b, idx) => {
      const lowerExcess = annualMaxBase * b.minExcessRatio;
      const upperExcess =
        b.maxExcessRatio === null ? Infinity : annualMaxBase * b.maxExcessRatio;

      const tierExcess =
        totalExcess > lowerExcess
          ? Math.min(totalExcess - lowerExcess, upperExcess - lowerExcess)
          : 0;

      if (tierExcess > 0) {
        const workerAmount = round2(tierExcess * b.workerRate);
        const employerAmount = round2(tierExcess * b.employerRate);
        solidarityTotal = round2(solidarityTotal + workerAmount);
        employerSolidarityTotal = round2(employerSolidarityTotal + employerAmount);

        const label =
          idx === 0
            ? 'Tramo 1 (hasta +10 % sobre base máxima)'
            : idx === 1
              ? 'Tramo 2 (+10 % a +50 % sobre base máxima)'
              : 'Tramo 3 (exceso superior al +50 %)';

        solidarityTiers.push({
          tier: idx + 1,
          label,
          excessAmount: round2(tierExcess),
          workerRate: b.workerRate,
          workerAmount,
          employerRate: b.employerRate,
          employerAmount,
        });
      }
    });
  }

  const totalWorkerAnnual = round2(
    contingenciasComunes + desempleo + formacionProfesional + mei + solidarityTotal,
  );

  // Cotización orientativa a cargo de la empresa (sin AT/EP, que depende del CNAE)
  const empDesempleoRate = isTemporary
    ? ss.employerRates.desempleoTemporal
    : ss.employerRates.desempleoIndefinido;
  const employerBaseTotal = round2(
    annualContributionBase *
      (ss.employerRates.contingenciasComunes +
        empDesempleoRate +
        ss.employerRates.formacionProfesional +
        ss.employerRates.fogasa +
        ss.employerRates.mei),
  );
  const employerTotalAnnual = round2(employerBaseTotal + employerSolidarityTotal);

  return {
    applies: true,
    groupId: group.id,
    groupName: group.name,
    annualMinBase,
    annualMaxBase,
    monthlyGrossReference,
    annualContributionBase,
    cappedAtMax,
    flooredAtMin,
    contingenciasComunes,
    contingenciasComunesRate: ccRate,
    desempleo,
    desempleoRate,
    formacionProfesional,
    formacionProfesionalRate: fpRate,
    mei,
    meiRate,
    solidarityTotal,
    solidarityTiers,
    totalWorkerAnnual,
    totalWorkerPerPayment: round2(totalWorkerAnnual / input.numberOfPayments),
    totalWorkerMonthly12: round2(totalWorkerAnnual / 12),
    effectiveWorkerRate: round2((totalWorkerAnnual / grossAnnual) * 100),
    employerTotalAnnual,
    totalCompanyCostAnnual: round2(grossAnnual + employerTotalAnnual),
  };
}
