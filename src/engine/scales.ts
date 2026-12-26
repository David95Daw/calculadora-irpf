import type {
  BracketSlice,
  CalculatorInput,
  FiscalYearConfig,
  MinimumsBreakdown,
  PersonalMinimums,
  TaxBracket,
} from './types';

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function truncate2(value: number): number {
  return Math.floor((value + 1e-9) * 100) / 100;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function applyProgressiveScale(
  base: number,
  brackets: TaxBracket[],
): { totalTax: number; slices: BracketSlice[]; marginalRate: number } {
  const positiveBase = Math.max(0, base);
  let totalTax = 0;
  let marginalRate = brackets.length > 0 ? brackets[0].rate : 0;
  const slices: BracketSlice[] = [];

  for (const bracket of brackets) {
    const upper = bracket.to === null ? Infinity : bracket.to;
    const width = upper - bracket.from;
    const taxableAmount =
      positiveBase > bracket.from ? Math.min(positiveBase - bracket.from, width) : 0;
    const taxAmount = taxableAmount * bracket.rate;

    if (positiveBase > bracket.from) {
      marginalRate = bracket.rate;
    }

    totalTax += taxAmount;
    slices.push({
      from: bracket.from,
      to: bracket.to,
      rate: bracket.rate,
      taxableAmount: round2(taxableAmount),
      taxAmount: round2(taxAmount),
    });
  }

  return {
    totalTax: round2(totalTax),
    slices,
    marginalRate,
  };
}

export function resolveRegionalMinimums(
  stateMinimums: PersonalMinimums,
  override?: Partial<PersonalMinimums>,
): PersonalMinimums {
  if (!override) return stateMinimums;
  return {
    ...stateMinimums,
    ...override,
    descendants: override.descendants ?? stateMinimums.descendants,
  };
}

export function calculatePersonalFamilyMinimums(
  input: CalculatorInput,
  m: PersonalMinimums,
): MinimumsBreakdown {
  // 1. Mínimo del contribuyente (art. 57 LIRPF)
  let taxpayer = m.taxpayer;
  if (input.age >= 65) taxpayer += m.age65Plus;
  if (input.age >= 75) taxpayer += m.age75PlusExtra;

  // 2. Mínimo por descendientes (art. 58 LIRPF)
  // Factor de prorrateo: 100 % si en exclusiva, 50 % en caso contrario (art. 61 LIRPF)
  const childrenFactor = input.childrenExclusive ? 1 : 0.5;
  let descendantsRaw = 0;
  for (let i = 0; i < input.childrenUnder25; i++) {
    const idx = Math.min(i, 3);
    descendantsRaw += m.descendants[idx];
  }
  const safeChildrenUnder3 = Math.min(input.childrenUnder3, input.childrenUnder25);
  descendantsRaw += safeChildrenUnder3 * m.descendantUnder3;
  const descendants = round2(descendantsRaw * childrenFactor);

  // 3. Mínimo por ascendientes (art. 59 LIRPF)
  const totalAscendants =
    input.ascendantsUnder65Disabled + input.ascendants65to74 + input.ascendants75Plus;
  const ascDivisor = Math.max(1, input.ascendantsTaxpayersCount);
  const ascendantsRaw =
    totalAscendants * m.ascendant65Plus + input.ascendants75Plus * m.ascendant75PlusExtra;
  const ascendants = round2(ascendantsRaw / ascDivisor);

  // 4. Mínimo por discapacidad del contribuyente (art. 60.1 LIRPF)
  let disabilityTaxpayer = 0;
  if (input.taxpayerDisability === '33_64') {
    disabilityTaxpayer += m.disability33to64;
    if (input.taxpayerReducedMobilityOrAssistance) {
      disabilityTaxpayer += m.disabilityAssistance;
    }
  } else if (input.taxpayerDisability === '65_mas') {
    // Art. 60.1 LIRPF: el grado >= 65 % acredita automáticamente los 3.000 € de asistencia
    disabilityTaxpayer += m.disability65Plus + m.disabilityAssistance;
  }

  // 5. Mínimo por discapacidad de descendientes (art. 60.2 LIRPF)
  const dChild33 = Math.max(0, input.childrenDisability.grade33to64NoAssistance);
  const dChild33Assist = Math.max(0, input.childrenDisability.grade33to64WithAssistance);
  const dChild65 = Math.max(0, input.childrenDisability.grade65Plus);
  const disabilityDescendantsRaw =
    dChild33 * m.disability33to64 +
    dChild33Assist * (m.disability33to64 + m.disabilityAssistance) +
    dChild65 * (m.disability65Plus + m.disabilityAssistance);
  const disabilityDescendants = round2(disabilityDescendantsRaw * childrenFactor);

  // 6. Mínimo por discapacidad de ascendientes (art. 60.2 LIRPF)
  // Si hay ascendientes <65 con discapacidad y el usuario no rellenó los grados,
  // imputamos automáticamente el grado mínimo del 33 % a la diferencia.
  const specifiedAscDisabled =
    input.ascendantsDisability.grade33to64NoAssistance +
    input.ascendantsDisability.grade33to64WithAssistance +
    input.ascendantsDisability.grade65Plus;
  const impliedAsc33 = Math.max(0, input.ascendantsUnder65Disabled - specifiedAscDisabled);

  const dAsc33 = Math.max(0, input.ascendantsDisability.grade33to64NoAssistance) + impliedAsc33;
  const dAsc33Assist = Math.max(0, input.ascendantsDisability.grade33to64WithAssistance);
  const dAsc65 = Math.max(0, input.ascendantsDisability.grade65Plus);
  const disabilityAscendantsRaw =
    dAsc33 * m.disability33to64 +
    dAsc33Assist * (m.disability33to64 + m.disabilityAssistance) +
    dAsc65 * (m.disability65Plus + m.disabilityAssistance);
  const disabilityAscendants = round2(disabilityAscendantsRaw / ascDivisor);

  const total = round2(
    taxpayer +
      descendants +
      ascendants +
      disabilityTaxpayer +
      disabilityDescendants +
      disabilityAscendants,
  );

  return {
    taxpayer: round2(taxpayer),
    descendants,
    ascendants,
    disabilityTaxpayer: round2(disabilityTaxpayer),
    disabilityDescendants,
    disabilityAscendants,
    total,
  };
}

/**
 * Reducción por obtención de rendimientos del trabajo (art. 20 LIRPF).
 * Se calcula sobre el rendimiento neto previo (bruto - Seguridad Social),
 * SIN restar los 2.000 € de otros gastos del art. 19.2.f).
 */
export function calculateWorkIncomeReduction(
  priorNetWorkIncome: number,
  config: FiscalYearConfig,
): number {
  const r = config.irpf.workIncomeReduction;
  if (priorNetWorkIncome <= 0) return 0;

  if (priorNetWorkIncome <= r.tier1Limit) {
    return round2(r.tier1Amount);
  }
  if (priorNetWorkIncome <= r.tier2Limit) {
    return round2(Math.max(0, r.tier1Amount - r.tier2Slope * (priorNetWorkIncome - r.tier1Limit)));
  }
  if (priorNetWorkIncome < r.tier3Limit) {
    return round2(Math.max(0, r.tier3Base - r.tier3Slope * (priorNetWorkIncome - r.tier2Limit)));
  }
  return 0;
}

/**
 * Deducción por obtención de rendimientos del trabajo (DA 61ª LIRPF) para proteger el SMI.
 * Aplicable a rendimientos derivados de prestación efectiva de servicios en relación laboral
 * (trabajadores en activo), topada a la cuota íntegra proporcional.
 */
export function calculateSmiDeduction(
  grossAnnualSalary: number,
  employmentStatus: CalculatorInput['employmentStatus'],
  quotaCeiling: number,
  config: FiscalYearConfig,
): number {
  const d = config.irpf.smiDeduction;
  if (!d.enabled || employmentStatus !== 'activo' || grossAnnualSalary <= 0 || quotaCeiling <= 0) {
    return 0;
  }

  let rawDeduction = 0;
  if (grossAnnualSalary <= d.fullThreshold) {
    rawDeduction = d.maxAmount;
  } else if (grossAnnualSalary < d.phaseOutEnd) {
    rawDeduction = Math.max(0, d.maxAmount - d.slope * (grossAnnualSalary - d.fullThreshold));
  }

  return round2(Math.min(rawDeduction, Math.max(0, quotaCeiling)));
}
