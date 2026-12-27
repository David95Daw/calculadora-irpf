import type { BracketSlice } from '../types';

export type CryptoExchange = 'bit2me' | 'coinbase' | 'manual' | 'otro';

export type CryptoTxType =
  | 'buy'
  | 'sell'
  | 'swap'
  | 'staking'
  | 'airdrop'
  | 'transfer_in'
  | 'transfer_out';

export interface CryptoTransaction {
  id: string;
  externalId?: string;
  timestamp: string; // ISO 8601 (YYYY-MM-DDTHH:mm:ss.sssZ)
  exchange: CryptoExchange;
  type: CryptoTxType;
  asset: string; // Ticker en mayúsculas (BTC, ETH, SOL, USDC...)
  quantity: number; // Siempre positivo
  totalEur: number; // Valor total de mercado en EUR (sin sumar/restar comisiones)
  feeEur: number; // Comisión en EUR (siempre >= 0)
  receivedAsset?: string; // Solo para swap (activo recibido)
  receivedQuantity?: number; // Solo para swap (cantidad recibida)
  notes?: string;
  sourceFile?: string;
  needsEurReview?: boolean;
}

export interface FifoLot {
  id: string;
  acquiredAt: string;
  exchange: CryptoExchange;
  asset: string;
  initialQuantity: number;
  remainingQuantity: number;
  unitCostEur: number;
  originType: 'buy' | 'swap' | 'staking' | 'airdrop';
}

export interface FifoConsumption {
  lotId: string;
  acquiredAt: string;
  exchange: CryptoExchange;
  originType: 'buy' | 'swap' | 'staking' | 'airdrop';
  quantityConsumed: number;
  unitCostEur: number;
  costBasisEur: number;
}

export interface CryptoDisposalResult {
  txId: string;
  timestamp: string;
  exchange: CryptoExchange;
  asset: string;
  quantity: number;
  isSwap: boolean;
  counterpartyType: 'dinero' | 'otra_moneda_virtual';
  counterpartyLabel: string;
  receivedAsset?: string;
  receivedQuantity?: number;
  proceedsEur: number; // Valor de transmisión (neto de comisiones)
  costBasisEur: number; // Valor de adquisición FIFO (incluyendo comisiones de compra)
  gainLossEur: number;
  consumptions: FifoConsumption[];
  firstAcquisitionDate: string | null;
  missingQuantity: number;
  twoMonthWashAlert: boolean;
  deferredByTwoMonthRule: boolean;
}

export interface CryptoIncomeItem {
  txId: string;
  timestamp: string;
  exchange: CryptoExchange;
  asset: string;
  quantity: number;
  eurValue: number;
  type: 'staking' | 'airdrop';
  notes?: string;
}

export interface CryptoAssetRentaGroup {
  asset: string;
  operationsCount: number;
  totalProceedsEur: number;
  totalCostBasisEur: number;
  netGainLossEur: number;
  gainsEur: number;
  lossesEur: number;
  earliestAcquisitionDate: string | null;
  latestDisposalDate: string;
}

export interface CryptoExchangeBreakdown {
  exchange: CryptoExchange;
  asset: string;
  count: number;
  totalEur: number;
}

export interface CryptoRentaCasillas {
  disposalsHeader: string; // "1800"
  disposalsRange: string; // "1800–1814"
  disposalsRows: CryptoDisposalResult[];
  disposalsGroupedByAsset: CryptoAssetRentaGroup[];
  casilla0027Code: string; // "0027"
  casilla0027Amount: number;
  casilla0027Breakdown: CryptoExchangeBreakdown[];
  casilla0304Code: string; // "0304"
  casilla0304Amount: number;
  casilla0304Breakdown: CryptoExchangeBreakdown[];
}

export interface CryptoWashSaleAlert {
  disposalTxId: string;
  asset: string;
  disposalDate: string;
  lossEur: number;
  repurchaseDate: string;
  repurchaseExchange: CryptoExchange;
  daysApart: number;
  deferred: boolean;
}

export interface CryptoPortfolioHolding {
  asset: string;
  quantity: number;
  totalCostBasisEur: number;
  averageUnitCostEur: number;
  exchanges: CryptoExchange[];
}

export interface CryptoMonthlyPoint {
  month: string; // "Ene", "Feb", ...
  monthIndex: number;
  disposalsNetEur: number;
  stakingEur: number;
  airdropsEur: number;
  totalEur: number;
}

export interface CryptoModelo721Alert {
  foreignExchangesCostEur: number;
  spainExchangesCostEur: number;
  thresholdEur: number;
  exceedsThreshold: boolean;
  note: string;
}

export interface CryptoCombinedRentaSummary {
  salaryRentaDifference: number;
  cryptoSavingsTaxEur: number;
  cryptoGeneralTaxImpactEur: number;
  cryptoTotalTaxEur: number;
  combinedRentaDifference: number;
  combinedOutcome: 'a_devolver' | 'a_ingresar' | 'neutro';
  marginalGeneralRatePct: number;
}

export interface CryptoTaxReport {
  fiscalYear: number;
  applyTwoMonthRule: boolean;
  totalHistoricalTransactions: number;
  totalTransactionsInYear: number;
  disposals: CryptoDisposalResult[];
  totalGainsEur: number;
  totalLossesEur: number;
  deferredLossesEur: number;
  netDisposalsBeforeOffsetEur: number;
  stakingItems: CryptoIncomeItem[];
  totalStakingEur: number;
  airdropItems: CryptoIncomeItem[];
  totalAirdropsEur: number;
  lossOffsetAgainstStakingEur: number;
  carryforwardLossEur: number;
  lossCarryforwardYears: number;
  taxableSavingsBaseEur: number;
  savingsTaxEur: number;
  savingsSlices: BracketSlice[];
  effectiveSavingsRate: number;
  generalBaseAdditionEur: number;
  estimatedGeneralTaxImpactEur: number;
  totalEstimatedCryptoTaxEur: number;
  combinedRenta?: CryptoCombinedRentaSummary;
  casillas: CryptoRentaCasillas;
  washSaleAlerts: CryptoWashSaleAlert[];
  missingCostBasisWarnings: string[];
  needsReviewCount: number;
  modelo721Alert: CryptoModelo721Alert;
  remainingPortfolio: CryptoPortfolioHolding[];
  monthlySummary: CryptoMonthlyPoint[];
  foralNotice: string | null;
}

export interface CryptoColumnMapping {
  dateCol: string;
  typeCol: string;
  assetCol: string;
  quantityCol: string;
  totalEurCol: string;
  unitPriceCol?: string;
  feeEurCol?: string;
  receivedAssetCol?: string;
  receivedQuantityCol?: string;
  notesCol?: string;
  idCol?: string;
}

export interface ParsedFilePreview {
  fileName: string;
  fileType: 'csv' | 'xlsx' | 'pdf' | 'docx';
  detectedExchange: CryptoExchange;
  headers: string[];
  rawRows: Record<string, string>[];
  mapping: CryptoColumnMapping | null;
  needsManualMapping: boolean;
  transactions: CryptoTransaction[];
  warnings: string[];
}
