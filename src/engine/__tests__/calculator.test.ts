import { describe, expect, it } from 'vitest';
import {
  calculateSalary,
  compareSalaryScenarios,
  DEFAULT_CALCULATOR_INPUT,
  generateSalaryCurve,
  getAvailableFiscalYears,
  getContributionGroups,
  getFiscalYearConfig,
  getRegionsList,
  type CalculatorInput,
  type RegionId,
} from '../index';

function makeInput(overrides: Partial<CalculatorInput> = {}): CalculatorInput {
  return {
    ...DEFAULT_CALCULATOR_INPUT,
    ...overrides,
    childrenDisability: {
      ...DEFAULT_CALCULATOR_INPUT.childrenDisability,
      ...(overrides.childrenDisability ?? {}),
    },
    ascendantsDisability: {
      ...DEFAULT_CALCULATOR_INPUT.ascendantsDisability,
      ...(overrides.ascendantsDisability ?? {}),
    },
  };
}

describe('Registro fiscal dinámico (fiscal/*.json)', () => {
  it('carga automáticamente 2025, 2026 y 2027 con las 19 comunidades y 11 grupos', () => {
    const years = getAvailableFiscalYears().map((y) => y.year);
    expect(years).toEqual([2025, 2026, 2027]);

    for (const year of years) {
      expect(getRegionsList(year)).toHaveLength(19);
      expect(getContributionGroups(year)).toHaveLength(11);
      const cfg = getFiscalYearConfig(year);
      expect(cfg.sources.length).toBeGreaterThanOrEqual(3);
      expect(cfg.lastUpdated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe('Cotizaciones a la Seguridad Social (Orden PJC y DT 42ª LGSS)', () => {
  it('calcula correctamente tipos trabajador en contrato indefinido vs temporal (2026)', () => {
    const indef = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 30000, contractType: 'indefinido' }),
    );
    const temp = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 30000, contractType: 'temporal_mas_1_anio' }),
    );

    // 2026 indefinido: 4,70 % + 1,55 % + 0,10 % + 0,15 % (MEI) = 6,50 %
    expect(indef.socialSecurity.contingenciasComunes).toBeCloseTo(1410, 2);
    expect(indef.socialSecurity.desempleo).toBeCloseTo(465, 2);
    expect(indef.socialSecurity.formacionProfesional).toBeCloseTo(30, 2);
    expect(indef.socialSecurity.mei).toBeCloseTo(45, 2);
    expect(indef.socialSecurity.totalWorkerAnnual).toBeCloseTo(1950, 2);
    expect(indef.socialSecurity.solidarityTotal).toBe(0);

    // 2026 temporal: desempleo 1,60 % -> +15 € anuales sobre 30.000 €
    expect(temp.socialSecurity.desempleo).toBeCloseTo(480, 2);
    expect(temp.socialSecurity.totalWorkerAnnual).toBeCloseTo(1965, 2);
  });

  it('aplica MEI creciente por ejercicio (2025: 0,13 %, 2026: 0,15 %, 2027: 0,17 %)', () => {
    const y2025 = calculateSalary(makeInput({ fiscalYear: 2025, grossAnnualSalary: 40000 }));
    const y2026 = calculateSalary(makeInput({ fiscalYear: 2026, grossAnnualSalary: 40000 }));
    const y2027 = calculateSalary(makeInput({ fiscalYear: 2027, grossAnnualSalary: 40000 }));

    expect(y2025.socialSecurity.mei).toBeCloseTo(52, 2);
    expect(y2026.socialSecurity.mei).toBeCloseTo(60, 2);
    expect(y2027.socialSecurity.mei).toBeCloseTo(68, 2);
  });

  it('topa la base máxima y aplica los 3 tramos de la cuota adicional de solidaridad (2026)', () => {
    // Base máxima anual 2026 = 5.101,20 * 12 = 61.214,40 €
    // Salario 110.000 € -> exceso = 48.785,60 €
    // Tramo 1 (0 a 10 %): 6.121,44 € * 0,19 % = 11,63 €
    // Tramo 2 (10 % a 50 %): 24.485,76 € * 0,21 % = 51,42 €
    // Tramo 3 (> 50 %): 18.178,40 € * 0,24 % = 43,63 €
    const res = calculateSalary(makeInput({ fiscalYear: 2026, grossAnnualSalary: 110000 }));

    expect(res.socialSecurity.cappedAtMax).toBe(true);
    expect(res.socialSecurity.annualContributionBase).toBeCloseTo(61214.4, 2);
    expect(res.socialSecurity.solidarityTiers).toHaveLength(3);
    expect(res.socialSecurity.solidarityTiers[0].workerAmount).toBeCloseTo(11.63, 2);
    expect(res.socialSecurity.solidarityTiers[1].workerAmount).toBeCloseTo(51.42, 2);
    expect(res.socialSecurity.solidarityTiers[2].workerAmount).toBeCloseTo(43.63, 2);
    expect(res.socialSecurity.solidarityTotal).toBeCloseTo(106.68, 2);
  });

  it('aplica base mínima de grupo y bases diarias en grupos 8 a 11', () => {
    const g1Low = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 18000, contributionGroup: 1 }),
    );
    // Grupo 1 base mínima 2026: 1.989,30 * 12 = 23.871,60 €
    expect(g1Low.socialSecurity.flooredAtMin).toBe(true);
    expect(g1Low.socialSecurity.annualContributionBase).toBeCloseTo(23871.6, 2);

    const g8 = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 25000, contributionGroup: 8 }),
    );
    // Grupo 8 diario: 47,48 * 365 = 17.330,20 € min; 170,04 * 365 = 62.064,60 € max
    expect(g8.socialSecurity.annualMinBase).toBeCloseTo(17330.2, 2);
    expect(g8.socialSecurity.annualMaxBase).toBeCloseTo(62064.6, 2);
    expect(g8.socialSecurity.flooredAtMin).toBe(false);
  });

  it('calcula 0 € de SS para pensionistas y CC+MEI (4,85 %) para desempleados en 2026', () => {
    const pens = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 24000, employmentStatus: 'pensionista' }),
    );
    expect(pens.socialSecurity.applies).toBe(false);
    expect(pens.socialSecurity.totalWorkerAnnual).toBe(0);

    const unemp = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 20000, employmentStatus: 'desempleado' }),
    );
    expect(unemp.socialSecurity.applies).toBe(true);
    expect(unemp.socialSecurity.desempleo).toBe(0);
    expect(unemp.socialSecurity.formacionProfesional).toBe(0);
    // 20.000 * (4,70 % + 0,15 %) = 970 €
    expect(unemp.socialSecurity.totalWorkerAnnual).toBeCloseTo(970, 2);
  });
});

describe('Algoritmo oficial de retenciones AEAT (arts. 80-87 RIRPF)', () => {
  it('respeta los límites excluyentes del art. 81 RIRPF (situación familiar, pensionista y desempleado)', () => {
    // Situación 3, 0 hijos: límite 15.876 €
    const sit3 = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 15876, familySituation: 'situacion_3' }),
    );
    expect(sit3.withholding.exemptByArt81).toBe(true);
    expect(sit3.withholding.withholdingRate).toBe(0);

    // Situación 2, 2 hijos: límite 19.262 €
    const sit2 = calculateSalary(
      makeInput({
        fiscalYear: 2026,
        grossAnnualSalary: 19200,
        familySituation: 'situacion_2',
        childrenUnder25: 2,
      }),
    );
    expect(sit2.withholding.exemptByArt81).toBe(true);
    expect(sit2.withholding.withholdingRate).toBe(0);

    // Pensionista: +600 € -> 15.876 + 600 = 16.476 €
    const pens = calculateSalary(
      makeInput({
        fiscalYear: 2026,
        grossAnnualSalary: 16400,
        employmentStatus: 'pensionista',
        familySituation: 'situacion_3',
      }),
    );
    expect(pens.withholding.exclusionLimitApplied).toBe(16476);
    expect(pens.withholding.exemptByArt81).toBe(true);

    // Desempleado: +1.200 € -> 15.876 + 1.200 = 17.076 €
    const unemp = calculateSalary(
      makeInput({
        fiscalYear: 2026,
        grossAnnualSalary: 17000,
        employmentStatus: 'desempleado',
        familySituation: 'situacion_3',
      }),
    );
    expect(unemp.withholding.exclusionLimitApplied).toBe(17076);
    expect(unemp.withholding.exemptByArt81).toBe(true);
  });

  it('aplica el tope del 43 % contra el error de salto (art. 85.3 RIRPF)', () => {
    // Salario justo por encima de 15.876 € -> 16.000 €
    const res = calculateSalary(
      makeInput({
        fiscalYear: 2026,
        grossAnnualSalary: 16000,
        familySituation: 'situacion_3',
        contributionGroup: 7,
      }),
    );
    // Exceso sobre 15.876 € = 124 € -> tope cuota = 124 * 0,43 = 53,32 €
    expect(res.withholding.jumpErrorCapValue).toBeCloseTo(53.32, 2);
    expect(res.withholding.withholdingAnnual).toBeLessThanOrEqual(53.32 + 0.5);
  });

  it('impone el tipo mínimo del 2 % en contratos temporales < 1 año y 15 % en relación especial', () => {
    const tempShort = calculateSalary(
      makeInput({
        fiscalYear: 2026,
        grossAnnualSalary: 15000,
        contractType: 'temporal_menos_1_anio',
      }),
    );
    expect(tempShort.withholding.withholdingRate).toBe(2);
    expect(tempShort.withholding.minimumRateEnforced).toBe(2);

    const special = calculateSalary(
      makeInput({
        fiscalYear: 2026,
        grossAnnualSalary: 25000,
        contractType: 'relacion_especial',
      }),
    );
    expect(special.withholding.withholdingRate).toBeGreaterThanOrEqual(15);
  });

  it('aplica reducción art. 20 LIRPF, movilidad geográfica (+2.000 €) y discapacidad trabajador activo (+3.500 / +7.750 €)', () => {
    const base = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 35000, geographicMobility: false }),
    );
    const mob = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 35000, geographicMobility: true }),
    );
    const dis33 = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 35000, taxpayerDisability: '33_64' }),
    );
    const dis65 = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 35000, taxpayerDisability: '65_mas' }),
    );

    expect(mob.withholding.deductibleMobilityExtra).toBe(2000);
    expect(mob.withholding.withholdingAnnual).toBeLessThan(base.withholding.withholdingAnnual);

    expect(dis33.withholding.deductibleActiveDisabilityExtra).toBe(3500);
    expect(dis33.withholding.minimums.disabilityTaxpayer).toBe(3000);
    expect(dis33.withholding.withholdingAnnual).toBeLessThan(base.withholding.withholdingAnnual);

    expect(dis65.withholding.deductibleActiveDisabilityExtra).toBe(7750);
    expect(dis65.withholding.minimums.disabilityTaxpayer).toBe(12000); // 9.000 + 3.000 asistencia
    expect(dis65.withholding.withholdingAnnual).toBeLessThan(dis33.withholding.withholdingAnnual);
  });

  it('diferencia la deducción DA 61ª SMI entre 2025, 2026 (en Renta) y 2027 (también en nómina)', () => {
    const y2025 = calculateSalary(
      makeInput({ fiscalYear: 2025, grossAnnualSalary: 16576, contributionGroup: 7 }),
    );
    const y2026 = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 17094, contributionGroup: 7 }),
    );
    const y2027 = calculateSalary(
      makeInput({ fiscalYear: 2027, grossAnnualSalary: 18004, contributionGroup: 7 }),
    );

    expect(y2025.withholding.smiDeductionInWithholding).toBe(0);
    expect(y2025.annualIrpf.smiDeductionAmount).toBeGreaterThan(0);

    expect(y2026.withholding.smiDeductionInWithholding).toBe(0);
    expect(y2026.annualIrpf.smiDeductionAmount).toBeGreaterThan(0);

    // En 2027 (RDL 38/2026) la deducción se integra directamente en la retención mensual
    expect(y2027.withholding.smiDeductionInWithholding).toBeGreaterThan(0);
    expect(y2027.withholding.withholdingRate).toBe(0);
    expect(y2027.annualIrpf.estimatedAnnualTaxQuota).toBe(0);
  });

  it('aplica 600 € adicionales en base de retención (art. 83.3.e) cuando hay más de 2 hijos, sin incluirlo en base anual', () => {
    const res = calculateSalary(
      makeInput({
        fiscalYear: 2026,
        grossAnnualSalary: 45000,
        childrenUnder25: 3,
        childrenExclusive: true,
      }),
    );
    expect(res.withholding.moreThanTwoChildrenReduction).toBe(600);
    expect(res.annualIrpf.taxableBaseGeneral - res.withholding.withholdingBase).toBeCloseTo(600, 2);
  });
});

describe('Diferenciación entre retención en nómina y declaración anual por territorio', () => {
  it('calcula igual retención en nómina en CCAA de régimen común pero distinta cuota definitiva anual', () => {
    const madrid = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 45000, region: 'madrid' }),
    );
    const cataluna = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 45000, region: 'cataluna' }),
    );
    const valencia = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 45000, region: 'comunidad_valenciana' }),
    );

    // Misma retención en nómina (art. 85 RIRPF escala estatal única)
    expect(madrid.withholding.withholdingRate).toBe(cataluna.withholding.withholdingRate);
    expect(madrid.withholding.withholdingRate).toBe(valencia.withholding.withholdingRate);

    // Distinta cuota definitiva anual por escalas y mínimos autonómicos
    expect(madrid.annualIrpf.estimatedAnnualTaxQuota).toBeLessThan(
      cataluna.annualIrpf.estimatedAnnualTaxQuota,
    );
    expect(madrid.annualIrpf.rentaOutcome).toBe('a_devolver');
    expect(cataluna.annualIrpf.rentaOutcome).toBe('a_ingresar');
  });

  it('aplica la deducción y reducción del 60 % en Ceuta y Melilla', () => {
    const pen = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 40000, region: 'castilla_la_mancha' }),
    );
    const ceuta = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 40000, region: 'ceuta' }),
    );
    const melilla = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 40000, region: 'melilla' }),
    );

    expect(ceuta.withholding.ceutaMelillaReductionAmount).toBeGreaterThan(0);
    expect(ceuta.annualIrpf.ceutaMelillaDeduction).toBeGreaterThan(0);
    expect(ceuta.annualIrpf.estimatedAnnualTaxQuota).toBeCloseTo(
      pen.annualIrpf.estimatedAnnualTaxQuota * 0.4,
      1,
    );
    expect(melilla.annualIrpf.estimatedAnnualTaxQuota).toBeCloseTo(
      ceuta.annualIrpf.estimatedAnnualTaxQuota,
      2,
    );
  });

  it('aplica las particularidades forales del País Vasco y Navarra (2025 vs 2026)', () => {
    // País Vasco: exento de retención hasta 20.000 €
    const pv20k = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 20000, region: 'pais_vasco' }),
    );
    expect(pv20k.withholding.withholdingRate).toBe(0);

    // País Vasco 2026 deflactado paga menos que 2025 a igual salario (45.000 €)
    const pv2025 = calculateSalary(
      makeInput({ fiscalYear: 2025, grossAnnualSalary: 45000, region: 'pais_vasco' }),
    );
    const pv2026 = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 45000, region: 'pais_vasco' }),
    );
    expect(pv2026.annualIrpf.estimatedAnnualTaxQuota).toBeLessThan(
      pv2025.annualIrpf.estimatedAnnualTaxQuota,
    );

    // Navarra: umbral exento sube de 14.500 € (2025) a 17.000 € (2026, DF 148/2025)
    const nav2025 = calculateSalary(
      makeInput({ fiscalYear: 2025, grossAnnualSalary: 16500, region: 'navarra' }),
    );
    const nav2026 = calculateSalary(
      makeInput({ fiscalYear: 2026, grossAnnualSalary: 16500, region: 'navarra' }),
    );
    expect(nav2025.withholding.withholdingRate).toBeGreaterThan(0);
    expect(nav2026.withholding.withholdingRate).toBe(0);
  });

  it('calcula sin errores ni NaN en las 19 comunidades y ciudades autónomas', () => {
    const regions = getRegionsList(2026).map((r) => r.id as RegionId);
    for (const region of regions) {
      const res = calculateSalary(makeInput({ fiscalYear: 2026, grossAnnualSalary: 38000, region }));
      expect(Number.isFinite(res.netAnnualPayroll)).toBe(true);
      expect(res.netAnnualPayroll).toBeGreaterThan(20000);
      expect(res.netAnnualPayroll).toBeLessThan(38000);
    }
  });
});

describe('Pagas, mínimos familiares, comparador de subidas y validaciones', () => {
  it('calcula correctamente 12, 14 y pagas personalizadas + neto mensual equivalente', () => {
    const p12 = calculateSalary(makeInput({ grossAnnualSalary: 36000, numberOfPayments: 12 }));
    const p14 = calculateSalary(makeInput({ grossAnnualSalary: 36000, numberOfPayments: 14 }));
    const p15 = calculateSalary(makeInput({ grossAnnualSalary: 36000, numberOfPayments: 15 }));

    expect(p12.netAnnualPayroll).toBeCloseTo(p14.netAnnualPayroll, 2);
    expect(p14.netMonthly12).toBeCloseTo(p12.netPerPayment, 2);
    expect(p15.netPerPayment).toBeCloseTo(p15.netAnnualPayroll / 15, 2);
  });

  it('prorratea ascendientes entre contribuyentes e hijos en exclusiva vs compartidos', () => {
    const shared = calculateSalary(
      makeInput({
        grossAnnualSalary: 40000,
        childrenUnder25: 2,
        childrenUnder3: 1,
        childrenExclusive: false,
        ascendants75Plus: 1,
        ascendantsTaxpayersCount: 2,
      }),
    );
    const excl = calculateSalary(
      makeInput({
        grossAnnualSalary: 40000,
        childrenUnder25: 2,
        childrenUnder3: 1,
        childrenExclusive: true,
        ascendants75Plus: 1,
        ascendantsTaxpayersCount: 1,
      }),
    );

    // Hijos: (2400 + 2700 + 2800) = 7900 en exclusiva vs 3950 al 50 %
    expect(excl.withholding.minimums.descendants).toBe(7900);
    expect(shared.withholding.minimums.descendants).toBe(3950);
    // Ascendiente >75: 2550 entre 1 vs 1275 entre 2
    expect(excl.withholding.minimums.ascendants).toBe(2550);
    expect(shared.withholding.minimums.ascendants).toBe(1275);
  });

  it('simula subidas salariales (25k vs 30k vs 35k) con porcentaje real de aprovechamiento', () => {
    const comparison = compareSalaryScenarios(makeInput({ fiscalYear: 2026 }), [
      { id: 's1', label: 'Actual', grossAnnual: 25000 },
      { id: 's2', label: 'Propuesta', grossAnnual: 30000 },
      { id: 's3', label: 'Alternativa', grossAnnual: 35000 },
    ]);

    expect(comparison).toHaveLength(3);
    expect(comparison[1].grossDiff).toBe(5000);
    expect(comparison[1].netAnnualDiff).toBeGreaterThan(2500);
    expect(comparison[1].netAnnualDiff).toBeLessThan(5000);
    expect(comparison[1].realTakeHomeEfficiencyPct).toBeGreaterThan(50);
    expect(comparison[1].realTakeHomeEfficiencyPct).toBeLessThan(85);
    expect(comparison[2].grossDiff).toBe(10000);
    expect(comparison[2].netAnnualDiff).toBeGreaterThan(comparison[1].netAnnualDiff);
  });

  it('genera curva salarial creciente y detecta errores de validación', () => {
    const curve = generateSalaryCurve(makeInput({ fiscalYear: 2026 }));
    expect(curve.length).toBeGreaterThan(10);
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i].netAnnual).toBeGreaterThan(curve[i - 1].netAnnual);
    }

    const invalid = calculateSalary(
      makeInput({
        childrenUnder25: 1,
        childrenUnder3: 3,
        familySituation: 'situacion_1',
        age: 14,
      }),
    );
    expect(invalid.validation.valid).toBe(false);
    expect(invalid.validation.errors.length).toBeGreaterThanOrEqual(2);
    expect(Number.isFinite(invalid.netAnnualPayroll)).toBe(true);
  });
});
