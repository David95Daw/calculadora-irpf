import { describe, expect, it } from 'vitest';
import { calculateSalary, DEFAULT_CALCULATOR_INPUT } from '../../index';
import {
  buildPreviewFromGrid,
  calculateCryptoTaxes,
  createDemoCryptoTransactions,
  deduplicateTransactions,
  parseCsvToGrid,
  parseTextLinesToPreview,
  type CryptoTransaction,
} from '../index';

describe('Motor fiscal cripto AEAT — FIFO global, permutas, staking y premios', () => {
  it('aplica FIFO global unificado entre Bit2Me y Coinbase con trazabilidad de lotes', () => {
    const txs: CryptoTransaction[] = [
      {
        id: 'b1',
        timestamp: '2025-02-01T10:00:00Z',
        exchange: 'bit2me',
        type: 'buy',
        asset: 'BTC',
        quantity: 0.1,
        totalEur: 6000,
        feeEur: 20, // coste unitario = 60.200 €/BTC
      },
      {
        id: 'b2',
        timestamp: '2025-07-01T10:00:00Z',
        exchange: 'coinbase',
        type: 'buy',
        asset: 'BTC',
        quantity: 0.1,
        totalEur: 8000,
        feeEur: 20, // coste unitario = 80.200 €/BTC
      },
      {
        id: 's1',
        timestamp: '2026-03-15T12:00:00Z',
        exchange: 'coinbase',
        type: 'sell',
        asset: 'BTC',
        quantity: 0.15,
        totalEur: 15000,
        feeEur: 30, // transmisión neta = 14.970 €
      },
    ];

    const report = calculateCryptoTaxes(txs, { fiscalYear: 2026 });

    expect(report.disposals).toHaveLength(1);
    const d = report.disposals[0];
    expect(d.consumptions).toHaveLength(2);
    // Lote 1 completo (Bit2Me): 0.1 BTC -> 6.020 €
    expect(d.consumptions[0].exchange).toBe('bit2me');
    expect(d.consumptions[0].costBasisEur).toBeCloseTo(6020, 2);
    // Lote 2 parcial (Coinbase): 0.05 BTC -> 4.010 €
    expect(d.consumptions[1].exchange).toBe('coinbase');
    expect(d.consumptions[1].costBasisEur).toBeCloseTo(4010, 2);

    expect(d.proceedsEur).toBeCloseTo(14970, 2);
    expect(d.costBasisEur).toBeCloseTo(10030, 2);
    expect(d.gainLossEur).toBeCloseTo(4940, 2);

    // Base ahorro 4.940 € -> tramo 19 % -> 938,60 €
    expect(report.taxableSavingsBaseEur).toBeCloseTo(4940, 2);
    expect(report.savingsTaxEur).toBeCloseTo(938.6, 2);

    // Cartera remanente: 0.05 BTC con coste 4.010 €
    expect(report.remainingPortfolio).toHaveLength(1);
    expect(report.remainingPortfolio[0].quantity).toBeCloseTo(0.05, 6);
    expect(report.remainingPortfolio[0].totalCostBasisEur).toBeCloseTo(4010, 2);
  });

  it('trata las permutas cripto-a-cripto como doble operación (venta + nuevo lote FIFO)', () => {
    const txs: CryptoTransaction[] = [
      {
        id: 'buy-eth',
        timestamp: '2025-05-01T10:00:00Z',
        exchange: 'bit2me',
        type: 'buy',
        asset: 'ETH',
        quantity: 1,
        totalEur: 2000,
        feeEur: 0,
      },
      {
        id: 'swap-eth-sol',
        timestamp: '2026-01-20T10:00:00Z',
        exchange: 'bit2me',
        type: 'swap',
        asset: 'ETH',
        quantity: 1,
        totalEur: 3000,
        feeEur: 10,
        receivedAsset: 'SOL',
        receivedQuantity: 20,
      },
      {
        id: 'sell-sol',
        timestamp: '2026-06-10T10:00:00Z',
        exchange: 'bit2me',
        type: 'sell',
        asset: 'SOL',
        quantity: 10,
        totalEur: 1800,
        feeEur: 0,
      },
    ];

    const report = calculateCryptoTaxes(txs, { fiscalYear: 2026 });
    expect(report.disposals).toHaveLength(2);

    // 1) Permuta ETH -> SOL: transmisión 2.990 € - coste 2.000 € = +990 €
    expect(report.disposals[0].isSwap).toBe(true);
    expect(report.disposals[0].counterpartyType).toBe('otra_moneda_virtual');
    expect(report.disposals[0].gainLossEur).toBeCloseTo(990, 2);

    // 2) Venta posterior de 10 SOL (mitad del lote de 3.000 € -> coste 1.500 €): 1.800 - 1.500 = +300 €
    expect(report.disposals[1].costBasisEur).toBeCloseTo(1500, 2);
    expect(report.disposals[1].gainLossEur).toBeCloseTo(300, 2);
    expect(report.netDisposalsBeforeOffsetEur).toBeCloseTo(1290, 2);
  });

  it('asigna staking a casilla 0027 y airdrops/premios a casilla 0304 creando lotes FIFO', () => {
    const salary = calculateSalary({ ...DEFAULT_CALCULATOR_INPUT, fiscalYear: 2026 });
    const txs: CryptoTransaction[] = [
      {
        id: 'stk-1',
        timestamp: '2026-02-01T10:00:00Z',
        exchange: 'bit2me',
        type: 'staking',
        asset: 'SOL',
        quantity: 2,
        totalEur: 300,
        feeEur: 0,
      },
      {
        id: 'air-1',
        timestamp: '2026-03-01T10:00:00Z',
        exchange: 'coinbase',
        type: 'airdrop',
        asset: 'OP',
        quantity: 100,
        totalEur: 200,
        feeEur: 0,
      },
      {
        id: 'sell-stk',
        timestamp: '2026-09-01T10:00:00Z',
        exchange: 'bit2me',
        type: 'sell',
        asset: 'SOL',
        quantity: 2,
        totalEur: 380,
        feeEur: 0,
      },
    ];

    const report = calculateCryptoTaxes(txs, { fiscalYear: 2026, salaryResult: salary });

    expect(report.casillas.casilla0027Code).toBe('0027');
    expect(report.casillas.casilla0027Amount).toBe(300);
    expect(report.casillas.casilla0304Code).toBe('0304');
    expect(report.casillas.casilla0304Amount).toBe(200);

    // Venta posterior del SOL recibido por staking: 380 - 300 = +80 € (no tributa doble!)
    expect(report.disposals[0].costBasisEur).toBe(300);
    expect(report.disposals[0].gainLossEur).toBe(80);

    // Base ahorro = 80 (plusvalía) + 300 (staking) = 380 € -> 19 % = 72,20 €
    expect(report.taxableSavingsBaseEur).toBe(380);
    expect(report.savingsTaxEur).toBeCloseTo(72.2, 2);

    // Base general: 200 € de airdrop impacta según marginal del salario del contribuyente
    expect(report.estimatedGeneralTaxImpactEur).toBeGreaterThan(40);
    expect(report.combinedRenta).toBeDefined();
    expect(report.combinedRenta!.cryptoTotalTaxEur).toBeCloseTo(
      report.savingsTaxEur + report.estimatedGeneralTaxImpactEur,
      2,
    );
  });

  it('mantiene las transferencias internas fiscalmente neutras y aplica compensación del 25 % en pérdidas', () => {
    const txs: CryptoTransaction[] = [
      {
        id: 'b',
        timestamp: '2025-10-01T10:00:00Z',
        exchange: 'coinbase',
        type: 'buy',
        asset: 'ETH',
        quantity: 1,
        totalEur: 3000,
        feeEur: 0,
      },
      {
        id: 'tr-out',
        timestamp: '2026-01-05T10:00:00Z',
        exchange: 'coinbase',
        type: 'transfer_out',
        asset: 'ETH',
        quantity: 1,
        totalEur: 0,
        feeEur: 2,
      },
      {
        id: 'tr-in',
        timestamp: '2026-01-05T10:05:00Z',
        exchange: 'bit2me',
        type: 'transfer_in',
        asset: 'ETH',
        quantity: 1,
        totalEur: 0,
        feeEur: 0,
      },
      {
        id: 'stk',
        timestamp: '2026-04-01T10:00:00Z',
        exchange: 'bit2me',
        type: 'staking',
        asset: 'USDC',
        quantity: 1000,
        totalEur: 1000,
        feeEur: 0,
      },
      {
        id: 'sell-loss',
        timestamp: '2026-06-01T10:00:00Z',
        exchange: 'bit2me',
        type: 'sell',
        asset: 'ETH',
        quantity: 1,
        totalEur: 2000,
        feeEur: 0, // pérdida de -1.000 €
      },
    ];

    const report = calculateCryptoTaxes(txs, { fiscalYear: 2026 });
    expect(report.disposals).toHaveLength(1);
    expect(report.netDisposalsBeforeOffsetEur).toBe(-1000);
    // Compensa hasta 25 % de 1.000 € de staking = 250 €; quedan 750 € para los próximos 4 ejercicios
    expect(report.lossOffsetAgainstStakingEur).toBe(250);
    expect(report.carryforwardLossEur).toBe(750);
    expect(report.taxableSavingsBaseEur).toBe(750);
  });

  it('detecta recompras en menos de 2 meses y permite diferir la pérdida en modo conservador', () => {
    const txs: CryptoTransaction[] = [
      {
        id: 'b1',
        timestamp: '2025-01-01T10:00:00Z',
        exchange: 'coinbase',
        type: 'buy',
        asset: 'BTC',
        quantity: 0.1,
        totalEur: 9000,
        feeEur: 0,
      },
      {
        id: 's-loss',
        timestamp: '2026-03-01T10:00:00Z',
        exchange: 'coinbase',
        type: 'sell',
        asset: 'BTC',
        quantity: 0.1,
        totalEur: 7500,
        feeEur: 0, // -1.500 € pérdida
      },
      {
        id: 'rebuy',
        timestamp: '2026-03-20T10:00:00Z', // 19 días después (< 60 días)
        exchange: 'bit2me',
        type: 'buy',
        asset: 'BTC',
        quantity: 0.1,
        totalEur: 7600,
        feeEur: 0,
      },
    ];

    const normal = calculateCryptoTaxes(txs, { fiscalYear: 2026, applyTwoMonthRule: false });
    const conservative = calculateCryptoTaxes(txs, { fiscalYear: 2026, applyTwoMonthRule: true });

    expect(normal.washSaleAlerts).toHaveLength(1);
    expect(normal.totalLossesEur).toBe(1500);
    expect(normal.deferredLossesEur).toBe(0);

    expect(conservative.washSaleAlerts).toHaveLength(1);
    expect(conservative.totalLossesEur).toBe(0);
    expect(conservative.deferredLossesEur).toBe(1500);
  });

  it('aplica los 5 tramos de la escala del ahorro 2026 (19 % a 30 %)', () => {
    const txs: CryptoTransaction[] = [
      {
        id: 'b',
        timestamp: '2025-01-01T00:00:00Z',
        exchange: 'bit2me',
        type: 'buy',
        asset: 'BTC',
        quantity: 5,
        totalEur: 100000,
        feeEur: 0,
      },
      {
        id: 's',
        timestamp: '2026-05-01T00:00:00Z',
        exchange: 'bit2me',
        type: 'sell',
        asset: 'BTC',
        quantity: 5,
        totalEur: 450000, // +350.000 € ganancia neta
        feeEur: 0,
      },
    ];

    const report = calculateCryptoTaxes(txs, { fiscalYear: 2026 });
    // 6.000*19% (1.140) + 44.000*21% (9.240) + 150.000*23% (34.500) + 100.000*27% (27.000) + 50.000*30% (15.000) = 86.880 €
    expect(report.savingsTaxEur).toBeCloseTo(86880, 2);
  });
});

describe('Parsers Bit2Me, Coinbase, PDF texto y deduplicación', () => {
  it('parsea CSV oficial de Coinbase (con cabeceras de metadatos y notas Convert)', () => {
    const coinbaseCsv = [
      'Transactions',
      'User,David,test@example.com',
      'ID,Timestamp,Transaction Type,Asset,Quantity Transacted,Price Currency,Price at Transaction,Subtotal,Total (inclusive of fees and/or spread),Fees and/or Spread,Notes',
      'cb-1,2026-01-10 14:22:00 UTC,Buy,ETH,1.5,EUR,2800.00,4200.00,4225.00,25.00,Bought 1.5 ETH',
      'cb-2,2026-04-12 09:00:00 UTC,Convert,ETH,0.5,EUR,3200.00,1600.00,1600.00,0.00,Converted 0.5 ETH to 10.25 SOL',
      'cb-3,2026-06-01 08:00:00 UTC,Staking Income,ETH,0.03,EUR,3100.00,93.00,93.00,0.00,Staking reward',
      'cb-4,2026-07-05 11:00:00 UTC,Learning Reward,OP,20,EUR,2.10,42.00,42.00,0.00,Learn and earn',
    ].join('\n');

    const preview = buildPreviewFromGrid(parseCsvToGrid(coinbaseCsv), 'coinbase_2026.csv', 'csv');
    expect(preview.detectedExchange).toBe('coinbase');
    expect(preview.needsManualMapping).toBe(false);
    expect(preview.transactions).toHaveLength(4);

    expect(preview.transactions[0].type).toBe('buy');
    expect(preview.transactions[0].totalEur).toBe(4200);
    expect(preview.transactions[0].feeEur).toBe(25);

    expect(preview.transactions[1].type).toBe('swap');
    expect(preview.transactions[1].receivedAsset).toBe('SOL');
    expect(preview.transactions[1].receivedQuantity).toBeCloseTo(10.25, 2);

    expect(preview.transactions[2].type).toBe('staking');
    expect(preview.transactions[3].type).toBe('airdrop');
  });

  it('parsea CSV/Excel en español de Bit2Me con punto y coma y decimales europeos', () => {
    const bit2meCsv = [
      'Fecha;Tipo;Moneda;Cantidad;Importe EUR;Comision EUR;Moneda Destino;Cantidad Destino;Notas',
      '14/02/2026 10:30:00;Compra;BTC;0,05;4.500,50 €;12,30 €;;;Compra spot Bit2Me',
      '20/05/2026 16:00:00;Staking;SOL;0,80;120,40 €;0,00 €;;;Bit2Me Earn',
    ].join('\n');

    const preview = buildPreviewFromGrid(parseCsvToGrid(bit2meCsv), 'bit2me_actividad_2026.csv', 'csv');
    expect(preview.detectedExchange).toBe('bit2me');
    expect(preview.transactions).toHaveLength(2);
    expect(preview.transactions[0].quantity).toBeCloseTo(0.05, 4);
    expect(preview.transactions[0].totalEur).toBeCloseTo(4500.5, 2);
    expect(preview.transactions[0].feeEur).toBeCloseTo(12.3, 2);
    expect(preview.transactions[1].type).toBe('staking');
  });

  it('extrae líneas de informe PDF/Word, deduplica correctamente y ejecuta el dataset demo', () => {
    const pdfLines = [
      'Bit2Me Tax - Resumen de Operaciones 2026',
      '15/03/2026  Compra  0,10 BTC  8.200,00 €',
      '10/08/2026  Venta   0,05 BTC  4.650,00 €',
    ];
    const pdfPreview = parseTextLinesToPreview(pdfLines, 'bit2me_tax_2026.pdf', 'pdf');
    expect(pdfPreview.detectedExchange).toBe('bit2me');
    expect(pdfPreview.transactions).toHaveLength(2);

    const demo = createDemoCryptoTransactions(2026);
    const deduped = deduplicateTransactions(demo, demo.slice(0, 4));
    expect(deduped.addedCount).toBe(0);
    expect(deduped.skippedDuplicates).toBe(4);

    const report = calculateCryptoTaxes(demo, { fiscalYear: 2026 });
    expect(report.disposals).toHaveLength(3);
    expect(report.casillas.casilla0027Amount).toBeCloseTo(258.65, 2);
    expect(report.casillas.casilla0304Amount).toBeCloseTo(140, 2);
    expect(report.savingsTaxEur).toBeGreaterThan(0);
  });
});
