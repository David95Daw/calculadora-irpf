export type FiscalRegime = 'comun' | 'ceuta_melilla' | 'foral_pais_vasco' | 'foral_navarra';

export type RegionId =
  | 'andalucia'
  | 'aragon'
  | 'asturias'
  | 'baleares'
  | 'canarias'
  | 'cantabria'
  | 'castilla_y_leon'
  | 'castilla_la_mancha'
  | 'cataluna'
  | 'comunidad_valenciana'
  | 'extremadura'
  | 'galicia'
  | 'la_rioja'
  | 'madrid'
  | 'murcia'
  | 'navarra'
  | 'pais_vasco'
  | 'ceuta'
  | 'melilla';

export type FamilySituation = 'situacion_1' | 'situacion_2' | 'situacion_3';

export type EmploymentStatus = 'activo' | 'pensionista' | 'desempleado';

export type ContractType =
  | 'indefinido'
  | 'temporal_mas_1_anio'
  | 'temporal_menos_1_anio'
  | 'practicas_formacion'
  | 'relacion_especial';

export type DisabilityGrade = 'ninguna' | '33_64' | '65_mas';

export type ContributionGroupId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export type SalaryInputMode = 'annual' | 'monthly_per_payment' | 'monthly_12';

export interface TaxBracket {
  from: number;
  to: number | null;
  rate: number;
}

export interface FiscalSource {
  name: string;
  reference: string;
  url: string;
}

export interface ContributionGroupConfig {
  id: ContributionGroupId;
  name: string;
  period: 'monthly' | 'daily';
  minBase: number;
  maxBase: number;
}

export interface SolidarityBracket {
  minExcessRatio: number;
  maxExcessRatio: number | null;
  workerRate: number;
  employerRate: number;
  totalRate: number;
}

export interface PersonalMinimums {
  taxpayer: number;
  age65Plus: number;
  age75PlusExtra: number;
  descendants: [number, number, number, number];
  descendantUnder3: number;
  ascendant65Plus: number;
  ascendant75PlusExtra: number;
  disability33to64: number;
  disability65Plus: number;
  disabilityAssistance: number;
}

export interface ForalPaisVascoConfig {
  scale: TaxBracket[];
  withholdingExemptLimit: number;
  declarationThreshold: number;
  quotaMinoracion: number;
  workBonus: {
    tier1Limit: number;
    tier1Amount: number;
    tier2Limit: number;
    tier2Slope: number;
    generalAmount: number;
  };
  quotaDeductions: {
    age65Plus: number;
    age75PlusTotal: number;
    descendants: [number, number, number, number, number];
    descendantUnder6: number;
    ascendant65Plus: number;
    disability33to64: number;
    disability65Plus: number;
    disability65PlusDependence: number;
  };
}

export interface ForalNavarraConfig {
  scale: TaxBracket[];
  withholdingExemptLimit: number;
  withholdingMaxRate: number;
  declarationThreshold: number;
  workReduction: {
    tier1Limit: number;
    tier1Amount: number;
    tier2Limit: number;
    tier2Base: number;
    tier2Slope: number;
    generalAmount: number;
  };
  quotaDeductions: {
    personalGeneral: number;
    personalLowIncome: number;
    lowIncomeFullLimit: number;
    lowIncomePhaseOutEnd: number;
    age65Plus: number;
    age75PlusTotal: number;
    descendants: [number, number, number, number];
    descendantUnder3: number;
    ascendant65Plus: number;
    ascendant75PlusTotal: number;
    disability33to64: number;
    disability65Plus: number;
    disabilityAssistance: number;
  };
}

export interface RegionFiscalConfig {
  id: RegionId;
  name: string;
  regime: FiscalRegime;
  legalReference: string;
  particularities: string;
  scale?: TaxBracket[];
  minimumsOverride?: Partial<PersonalMinimums>;
  quotaDeductionRate?: number;
  withholdingReductionRate?: number;
  foralPaisVasco?: ForalPaisVascoConfig;
  foralNavarra?: ForalNavarraConfig;
}

export interface FiscalYearConfig {
  year: number;
  label: string;
  status: 'oficial' | 'vigente_pendiente_orden';
  statusNote: string;
  lastUpdated: string;
  smiAnnual: number;
  sources: FiscalSource[];
  notes: string[];
  socialSecurity: {
    dailyDaysPerYear: number;
    workerRates: {
      contingenciasComunes: number;
      desempleoIndefinido: number;
      desempleoTemporal: number;
      formacionProfesional: number;
      mei: number;
    };
    employerRates: {
      contingenciasComunes: number;
      desempleoIndefinido: number;
      desempleoTemporal: number;
      formacionProfesional: number;
      fogasa: number;
      mei: number;
    };
    unemployedRates: {
      contingenciasComunes: number;
      mei: number;
    };
    groups: ContributionGroupConfig[];
    solidarity: {
      enabled: boolean;
      brackets: SolidarityBracket[];
    };
  };
  irpf: {
    declarationThresholds: {
      singlePayerCommon: number;
      multiPayerCommon: number;
    };
    deductibleExpenses: {
      general: number;
      geographicMobility: number;
      activeDisability33to64: number;
      activeDisability65PlusOrMobility: number;
    };
    workIncomeReduction: {
      tier1Limit: number;
      tier1Amount: number;
      tier2Limit: number;
      tier2Slope: number;
      tier3Limit: number;
      tier3Base: number;
      tier3Slope: number;
    };
    smiDeduction: {
      enabled: boolean;
      applyInWithholding: boolean;
      maxAmount: number;
      fullThreshold: number;
      phaseOutEnd: number;
      slope: number;
      legalRef: string;
    };
    withholding: {
      scale: TaxBracket[];
      exclusionLimitsArt81: Record<FamilySituation, [number, number, number]>;
      exclusionIncrementsArt81: {
        pensionista: number;
        desempleado: number;
      };
      moreThanTwoChildrenReductionArt83: number;
      jumpErrorLimitArt85: {
        maxGrossThreshold: number;
        marginalCapRate: number;
      };
      minimumRates: {
        temporal_menos_1_anio: number;
        practicas_formacion: number;
        relacion_especial: number;
      };
      maxRate: number;
      ceutaMelillaReduction: number;
    };
    stateScale: TaxBracket[];
    savingsScale: TaxBracket[];
    cryptoRentaCasillas: {
      disposalsHeader: string;
      disposalsRange: string;
      stakingCapitalMobiliario: string;
      airdropsBaseGeneral: string;
      modelo721Threshold: number;
      lossOffsetCapitalMobiliarioLimit: number;
      lossCarryforwardYears: number;
    };
    stateMinimums: PersonalMinimums;
    regions: Record<RegionId, RegionFiscalConfig>;
  };
}

export interface ChildrenDisabilityInput {
  grade33to64NoAssistance: number;
  grade33to64WithAssistance: number;
  grade65Plus: number;
}

export interface AscendantsDisabilityInput {
  grade33to64NoAssistance: number;
  grade33to64WithAssistance: number;
  grade65Plus: number;
}

export interface CalculatorInput {
  // 1. Datos económicos
  grossAnnualSalary: number;
  numberOfPayments: number; // 12, 14 o personalizado (1..24)
  fiscalYear: number;

  // 2. Situación familiar
  familySituation: FamilySituation;

  // 3. Categoría profesional (solo activo)
  contributionGroup: ContributionGroupId;

  // 4. Datos personales y laborales
  age: number;
  employmentStatus: EmploymentStatus;
  geographicMobility: boolean;
  contractType: ContractType;
  region: RegionId;

  // 5. Datos familiares
  childrenUnder25: number;
  childrenUnder3: number;
  childrenExclusive: boolean;
  ascendantsUnder65Disabled: number;
  ascendants65to74: number;
  ascendants75Plus: number;
  ascendantsTaxpayersCount: number;

  // 6. Discapacidad
  taxpayerDisability: DisabilityGrade;
  taxpayerReducedMobilityOrAssistance: boolean;
  childrenDisability: ChildrenDisabilityInput;
  ascendantsDisability: AscendantsDisabilityInput;
}

export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface SolidarityTierDetail {
  tier: number;
  label: string;
  excessAmount: number;
  workerRate: number;
  workerAmount: number;
  employerRate: number;
  employerAmount: number;
}

export interface SocialSecurityBreakdown {
  applies: boolean;
  reason?: string;
  groupId: ContributionGroupId;
  groupName: string;
  annualMinBase: number;
  annualMaxBase: number;
  monthlyGrossReference: number;
  annualContributionBase: number;
  cappedAtMax: boolean;
  flooredAtMin: boolean;
  contingenciasComunes: number;
  contingenciasComunesRate: number;
  desempleo: number;
  desempleoRate: number;
  formacionProfesional: number;
  formacionProfesionalRate: number;
  mei: number;
  meiRate: number;
  solidarityTotal: number;
  solidarityTiers: SolidarityTierDetail[];
  totalWorkerAnnual: number;
  totalWorkerPerPayment: number;
  totalWorkerMonthly12: number;
  effectiveWorkerRate: number;
  employerTotalAnnual: number;
  totalCompanyCostAnnual: number;
}

export interface MinimumsBreakdown {
  taxpayer: number;
  descendants: number;
  ascendants: number;
  disabilityTaxpayer: number;
  disabilityDescendants: number;
  disabilityAscendants: number;
  total: number;
}

export interface BracketSlice {
  from: number;
  to: number | null;
  rate: number;
  taxableAmount: number;
  taxAmount: number;
}

export interface WithholdingBreakdown {
  regime: FiscalRegime;
  exclusionLimitApplied: number;
  exemptByArt81: boolean;
  deductibleSocialSecurity: number;
  deductibleOtherExpenses: number;
  deductibleMobilityExtra: number;
  deductibleActiveDisabilityExtra: number;
  totalDeductibleExpenses: number;
  priorNetWorkIncome: number;
  workIncomeReductionArt20: number;
  moreThanTwoChildrenReduction: number;
  withholdingBase: number;
  minimums: MinimumsBreakdown;
  grossQuotaBeforeMinimums: number;
  minimumsQuota: number;
  rawWithholdingQuota: number;
  jumpErrorCapApplied: boolean;
  jumpErrorCapValue: number | null;
  smiDeductionInWithholding: number;
  ceutaMelillaReductionAmount: number;
  finalWithholdingQuota: number;
  minimumRateEnforced: number | null;
  withholdingRate: number; // % e.g. 16.42
  withholdingAnnual: number;
  withholdingPerPayment: number;
  withholdingMonthly12: number;
  notes: string[];
}

export interface AnnualIrpfBreakdown {
  regime: FiscalRegime;
  regionName: string;
  taxableBaseGeneral: number;
  stateMinimums: MinimumsBreakdown;
  regionalMinimums: MinimumsBreakdown;
  stateGrossQuota: number;
  stateMinimumsQuota: number;
  stateNetQuota: number;
  regionalGrossQuota: number;
  regionalMinimumsQuota: number;
  regionalNetQuota: number;
  totalGrossQuota: number;
  ceutaMelillaDeduction: number;
  smiDeductionAmount: number;
  foralQuotaDeductions: number;
  estimatedAnnualTaxQuota: number;
  effectiveAnnualIrpfRate: number;
  marginalCombinedRate: number;
  estimatedRentaDifference: number; // cuotaLiquida - retenido (>0 a pagar, <0 a devolver)
  rentaOutcome: 'a_devolver' | 'a_ingresar' | 'neutro';
  obligationThresholdSinglePayer: number;
  likelyObligedToFileSinglePayer: boolean;
  stateSlices: BracketSlice[];
  regionalSlices: BracketSlice[];
  explanationNotes: string[];
}

export interface CalculationResult {
  fiscalYear: number;
  fiscalYearLabel: string;
  fiscalYearStatus: 'oficial' | 'vigente_pendiente_orden';
  lastUpdated: string;
  input: CalculatorInput;
  validation: ValidationResult;
  grossAnnual: number;
  grossPerPayment: number;
  grossMonthly12: number;
  netAnnualPayroll: number;
  netPerPayment: number;
  netMonthly12: number;
  netAnnualAfterRenta: number;
  socialSecurity: SocialSecurityBreakdown;
  withholding: WithholdingBreakdown;
  annualIrpf: AnnualIrpfBreakdown;
  totalDeductionsAnnual: number;
  totalDeductionsPerPayment: number;
  effectiveTotalDeductionRate: number; // % sobre bruto
  limitations: string[];
}

export interface SalaryComparisonScenario {
  id: string;
  label: string;
  grossAnnual: number;
  result: CalculationResult;
  grossDiff: number;
  grossDiffPct: number;
  netAnnualDiff: number;
  netPerPaymentDiff: number;
  netMonthly12Diff: number;
  withholdingAnnualDiff: number;
  withholdingRateDiff: number;
  socialSecurityAnnualDiff: number;
  effectiveAnnualTaxDiff: number;
  realTakeHomeEfficiencyPct: number; // % de la subida bruta que llega al bolsillo neto
}

export interface SavedSimulation {
  id: string;
  name: string;
  createdAt: string;
  input: CalculatorInput;
  summary: {
    fiscalYear: number;
    regionName: string;
    grossAnnual: number;
    netAnnualPayroll: number;
    netPerPayment: number;
    withholdingRate: number;
    socialSecurityAnnual: number;
    estimatedRentaDifference: number;
  };
}
