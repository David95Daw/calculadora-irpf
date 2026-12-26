import { calculateAnnualIrpf } from './irpfAnnual';
import { calculateWithholding } from './irpfWithholding';
import { getDefaultFiscalYear, getFiscalYearConfig } from './registry';
import { round2 } from './scales';
import { calculateSocialSecurity } from './socialSecurity';
import type {
  CalculationResult,
  CalculatorInput,
  SalaryComparisonScenario,
} from './types';
import { validateInput } from './validation';

export const DEFAULT_CALCULATOR_INPUT: CalculatorInput = {
  grossAnnualSalary: 32000,
  numberOfPayments: 14,
  fiscalYear: getDefaultFiscalYear(),
  familySituation: 'situacion_3',
  contributionGroup: 1,
  age: 32,
  employmentStatus: 'activo',
  geographicMobility: false,
  contractType: 'indefinido',
  region: 'madrid',
  childrenUnder25: 0,
  childrenUnder3: 0,
  childrenExclusive: false,
  ascendantsUnder65Disabled: 0,
  ascendants65to74: 0,
  ascendants75Plus: 0,
  ascendantsTaxpayersCount: 1,
  taxpayerDisability: 'ninguna',
  taxpayerReducedMobilityOrAssistance: false,
  childrenDisability: {
    grade33to64NoAssistance: 0,
    grade33to64WithAssistance: 0,
    grade65Plus: 0,
  },
  ascendantsDisability: {
    grade33to64NoAssistance: 0,
    grade33to64WithAssistance: 0,
    grade65Plus: 0,
  },
};

export function sanitizeInputForCalculation(input: CalculatorInput): CalculatorInput {
  const grossAnnualSalary = Number.isFinite(input.grossAnnualSalary)
    ? Math.max(0, Math.min(5_000_000, input.grossAnnualSalary))
    : 0;
  const numberOfPayments = Number.isFinite(input.numberOfPayments)
    ? Math.max(1, Math.min(24, Math.round(input.numberOfPayments)))
    : 12;
  const age = Number.isFinite(input.age) ? Math.max(16, Math.min(110, Math.round(input.age))) : 30;
  const childrenUnder25 = Math.max(0, Math.min(20, Math.round(input.childrenUnder25 || 0)));
  const childrenUnder3 = Math.max(0, Math.min(childrenUnder25, Math.round(input.childrenUnder3 || 0)));

  const cD33 = Math.max(0, Math.min(childrenUnder25, Math.round(input.childrenDisability.grade33to64NoAssistance || 0)));
  const cD33A = Math.max(
    0,
    Math.min(childrenUnder25 - cD33, Math.round(input.childrenDisability.grade33to64WithAssistance || 0)),
  );
  const cD65 = Math.max(
    0,
    Math.min(childrenUnder25 - cD33 - cD33A, Math.round(input.childrenDisability.grade65Plus || 0)),
  );

  const ascUnder65 = Math.max(0, Math.min(10, Math.round(input.ascendantsUnder65Disabled || 0)));
  const asc65to74 = Math.max(0, Math.min(10, Math.round(input.ascendants65to74 || 0)));
  const asc75 = Math.max(0, Math.min(10, Math.round(input.ascendants75Plus || 0)));
  const totalAsc = ascUnder65 + asc65to74 + asc75;

  const aD33 = Math.max(0, Math.min(totalAsc, Math.round(input.ascendantsDisability.grade33to64NoAssistance || 0)));
  const aD33A = Math.max(
    0,
    Math.min(totalAsc - aD33, Math.round(input.ascendantsDisability.grade33to64WithAssistance || 0)),
  );
  const aD65 = Math.max(
    0,
    Math.min(totalAsc - aD33 - aD33A, Math.round(input.ascendantsDisability.grade65Plus || 0)),
  );

  return {
    ...input,
    grossAnnualSalary,
    numberOfPayments,
    age,
    childrenUnder25,
    childrenUnder3,
    ascendantsUnder65Disabled: ascUnder65,
    ascendants65to74: asc65to74,
    ascendants75Plus: asc75,
    ascendantsTaxpayersCount: Math.max(1, Math.min(10, Math.round(input.ascendantsTaxpayersCount || 1))),
    childrenDisability: {
      grade33to64NoAssistance: cD33,
      grade33to64WithAssistance: cD33A,
      grade65Plus: cD65,
    },
    ascendantsDisability: {
      grade33to64NoAssistance: aD33,
      grade33to64WithAssistance: aD33A,
      grade65Plus: aD65,
    },
  };
}

export function calculateSalary(rawInput: CalculatorInput): CalculationResult {
  const config = getFiscalYearConfig(rawInput.fiscalYear);
  const validation = validateInput(rawInput, config);
  const safeInput = sanitizeInputForCalculation(rawInput);

  const socialSecurity = calculateSocialSecurity(safeInput, config);
  const withholding = calculateWithholding(safeInput, socialSecurity, config);
  const annualIrpf = calculateAnnualIrpf(safeInput, socialSecurity, withholding, config);

  const grossAnnual = round2(safeInput.grossAnnualSalary);
  const grossPerPayment = round2(grossAnnual / safeInput.numberOfPayments);
  const grossMonthly12 = round2(grossAnnual / 12);

  const totalDeductionsAnnual = round2(
    socialSecurity.totalWorkerAnnual + withholding.withholdingAnnual,
  );
  const totalDeductionsPerPayment = round2(
    totalDeductionsAnnual / safeInput.numberOfPayments,
  );

  const netAnnualPayroll = round2(Math.max(0, grossAnnual - totalDeductionsAnnual));
  const netPerPayment = round2(netAnnualPayroll / safeInput.numberOfPayments);
  const netMonthly12 = round2(netAnnualPayroll / 12);
  const netAnnualAfterRenta = round2(
    Math.max(0, grossAnnual - socialSecurity.totalWorkerAnnual - annualIrpf.estimatedAnnualTaxQuota),
  );

  const effectiveTotalDeductionRate =
    grossAnnual > 0 ? round2((totalDeductionsAnnual / grossAnnual) * 100) : 0;

  const limitations: string[] = [
    'Estimación basada exclusivamente en rendimientos del trabajo de un único pagador y tributación individual.',
    'No incluye otras rentas (capital mobiliario, alquileres, actividades económicas) ni reducciones o deducciones personales adicionales (planes de pensiones, cuotas sindicales, maternidad, alquiler o deducciones autonómicas específicas).',
    'En trabajadores a tiempo parcial, la base mínima de cotización real se ajusta proporcionalmente a las horas trabajadas.',
    'El coste de empresa mostrado excluye la cotización por Accidentes de Trabajo y Enfermedades Profesionales (AT/EP), cuyo porcentaje depende del CNAE de cada empresa.',
    'Este cálculo tiene carácter orientativo y no sustituye al Servicio de Cálculo de Retenciones ni a Renta WEB de la Agencia Tributaria o de las Haciendas Forales.',
  ];

  return {
    fiscalYear: config.year,
    fiscalYearLabel: config.label,
    fiscalYearStatus: config.status,
    lastUpdated: config.lastUpdated,
    input: safeInput,
    validation,
    grossAnnual,
    grossPerPayment,
    grossMonthly12,
    netAnnualPayroll,
    netPerPayment,
    netMonthly12,
    netAnnualAfterRenta,
    socialSecurity,
    withholding,
    annualIrpf,
    totalDeductionsAnnual,
    totalDeductionsPerPayment,
    effectiveTotalDeductionRate,
    limitations,
  };
}

export interface SalaryCurvePoint {
  grossAnnual: number;
  netAnnual: number;
  irpfAnnual: number;
  ssAnnual: number;
  withholdingRate: number;
  effectiveAnnualIrpfRate: number;
  totalDeductionRate: number;
}

export function generateSalaryCurve(
  baseInput: CalculatorInput,
  maxSalaryOverride?: number,
): SalaryCurvePoint[] {
  const maxSal = Math.max(
    120_000,
    maxSalaryOverride ?? Math.ceil((baseInput.grossAnnualSalary * 1.6) / 10_000) * 10_000,
  );
  const points: number[] = [];

  for (let s = 12_000; s <= Math.min(maxSal, 180_000); s += s < 60_000 ? 4_000 : 10_000) {
    points.push(s);
  }
  if (
    baseInput.grossAnnualSalary >= 10_000 &&
    !points.includes(Math.round(baseInput.grossAnnualSalary))
  ) {
    points.push(Math.round(baseInput.grossAnnualSalary));
    points.sort((a, b) => a - b);
  }

  return points.map((gross) => {
    const res = calculateSalary({ ...baseInput, grossAnnualSalary: gross });
    return {
      grossAnnual: gross,
      netAnnual: res.netAnnualPayroll,
      irpfAnnual: res.withholding.withholdingAnnual,
      ssAnnual: res.socialSecurity.totalWorkerAnnual,
      withholdingRate: res.withholding.withholdingRate,
      effectiveAnnualIrpfRate: res.annualIrpf.effectiveAnnualIrpfRate,
      totalDeductionRate: res.effectiveTotalDeductionRate,
    };
  });
}

export function compareSalaryScenarios(
  baseInput: CalculatorInput,
  scenarios: Array<{ id: string; label: string; grossAnnual: number }>,
): SalaryComparisonScenario[] {
  if (scenarios.length === 0) return [];

  const computed = scenarios.map((sc) => ({
    ...sc,
    result: calculateSalary({ ...baseInput, grossAnnualSalary: sc.grossAnnual }),
  }));

  const baseline = computed[0];

  return computed.map((item, index) => {
    const grossDiff = round2(item.grossAnnual - baseline.grossAnnual);
    const grossDiffPct =
      baseline.grossAnnual > 0 ? round2((grossDiff / baseline.grossAnnual) * 100) : 0;
    const netAnnualDiff = round2(
      item.result.netAnnualPayroll - baseline.result.netAnnualPayroll,
    );
    const netPerPaymentDiff = round2(
      item.result.netPerPayment - baseline.result.netPerPayment,
    );
    const netMonthly12Diff = round2(
      item.result.netMonthly12 - baseline.result.netMonthly12,
    );
    const withholdingAnnualDiff = round2(
      item.result.withholding.withholdingAnnual -
        baseline.result.withholding.withholdingAnnual,
    );
    const withholdingRateDiff = round2(
      item.result.withholding.withholdingRate - baseline.result.withholding.withholdingRate,
    );
    const socialSecurityAnnualDiff = round2(
      item.result.socialSecurity.totalWorkerAnnual -
        baseline.result.socialSecurity.totalWorkerAnnual,
    );
    const effectiveAnnualTaxDiff = round2(
      item.result.annualIrpf.estimatedAnnualTaxQuota -
        baseline.result.annualIrpf.estimatedAnnualTaxQuota,
    );

    const realTakeHomeEfficiencyPct =
      index === 0 || grossDiff === 0 ? 100 : round2((netAnnualDiff / grossDiff) * 100);

    return {
      id: item.id,
      label: item.label,
      grossAnnual: item.grossAnnual,
      result: item.result,
      grossDiff,
      grossDiffPct,
      netAnnualDiff,
      netPerPaymentDiff,
      netMonthly12Diff,
      withholdingAnnualDiff,
      withholdingRateDiff,
      socialSecurityAnnualDiff,
      effectiveAnnualTaxDiff,
      realTakeHomeEfficiencyPct,
    };
  });
}
