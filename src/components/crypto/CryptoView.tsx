import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookMarked,
  FileDown,
  FileSpreadsheet,
  ListChecks,
  UploadCloud,
} from 'lucide-react';
import type { CalculationResult } from '../../engine';
import {
  calculateCryptoTaxes,
  createDemoCryptoTransactions,
  deduplicateTransactions,
  exportTransactionsToExcel,
  type CryptoTransaction,
} from '../../engine/crypto';
import { exportCryptoReportToPdf } from '../../utils/cryptoPdfExport';
import { CryptoChartsPanel } from './CryptoChartsPanel';
import { CryptoImportPanel } from './CryptoImportPanel';
import { CryptoLedgerPanel } from './CryptoLedgerPanel';
import { CryptoRentaGuide } from './CryptoRentaGuide';

type CryptoSubTab = 'renta' | 'import' | 'ledger' | 'charts';

interface CryptoViewProps {
  salaryResult: CalculationResult;
  transactions: CryptoTransaction[];
  onChangeTransactions: (updater: (prev: CryptoTransaction[]) => CryptoTransaction[]) => void;
  isDark: boolean;
  onNotify: (msg: string) => void;
}

export const CryptoView: React.FC<CryptoViewProps> = ({
  salaryResult,
  transactions,
  onChangeTransactions,
  isDark,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<CryptoSubTab>('renta');
  const [applyTwoMonthRule, setApplyTwoMonthRule] = useState(false);

  const report = useMemo(
    () =>
      calculateCryptoTaxes(transactions, {
        fiscalYear: salaryResult.fiscalYear,
        applyTwoMonthRule,
        salaryResult,
      }),
    [transactions, salaryResult, applyTwoMonthRule],
  );

  const handleConfirmImport = (incoming: CryptoTransaction[]) => {
    let added = 0;
    let skipped = 0;
    onChangeTransactions((prev) => {
      const res = deduplicateTransactions(prev, incoming);
      added = res.addedCount;
      skipped = res.skippedDuplicates;
      return res.merged;
    });
    setSubTab('renta');
    onNotify(
      skipped > 0
        ? `Importados ${added} movimientos nuevos (${skipped} duplicados omitidos)`
        : `Importados ${added} movimientos correctamente`,
    );
  };

  const handleLoadDemo = () => {
    const demo = createDemoCryptoTransactions(salaryResult.fiscalYear);
    onChangeTransactions((prev) => deduplicateTransactions(prev, demo).merged);
    setSubTab('renta');
    onNotify(`Ejemplo Bit2Me + Coinbase (${salaryResult.fiscalYear}) cargado correctamente`);
  };

  const handleExportPdf = () => {
    exportCryptoReportToPdf(report);
    onNotify('Informe Fiscal Cripto PDF descargado');
  };

  const handleExportExcel = () => {
    const rows = report.disposals.map((d) => ({
      'Fecha Transmisión': d.timestamp.slice(0, 10),
      Moneda: d.asset,
      Cantidad: d.quantity,
      Exchange: d.exchange.toUpperCase(),
      Contraprestación: d.counterpartyLabel,
      'Fecha Adquisición FIFO': d.firstAcquisitionDate?.slice(0, 10) ?? '',
      'Valor Transmisión (EUR)': d.proceedsEur,
      'Valor Adquisición FIFO (EUR)': d.costBasisEur,
      'Ganancia / Pérdida (EUR)': d.gainLossEur,
    }));
    exportTransactionsToExcel(
      rows.length > 0
        ? rows
        : [{ Mensaje: `Sin transmisiones en el ejercicio ${report.fiscalYear}` }],
      `casillas-1800-cripto-${report.fiscalYear}.xlsx`,
    );
    onNotify('Archivo Excel de casillas 1800 descargado');
  };

  const handleExportJsonBackup = () => {
    const blob = new Blob([JSON.stringify(transactions, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-cripto-${salaryResult.fiscalYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Copia de seguridad JSON descargada');
  };

  const handleImportJsonBackup = (file: File) => {
    void file.text().then((txt) => {
      try {
        const parsed = JSON.parse(txt);
        if (Array.isArray(parsed)) {
          handleConfirmImport(parsed as CryptoTransaction[]);
        } else {
          onNotify('El archivo JSON no contiene un listado válido de movimientos');
        }
      } catch {
        onNotify('Error al leer la copia JSON');
      }
    });
  };

  const tabs: Array<{ id: CryptoSubTab; label: string; icon: React.ReactNode; badge?: number }> = [
    {
      id: 'renta',
      label: 'Casillas Renta WEB',
      icon: <BookMarked className="h-3.5 w-3.5" />,
    },
    {
      id: 'import',
      label: 'Importar archivos',
      icon: <UploadCloud className="h-3.5 w-3.5" />,
    },
    {
      id: 'ledger',
      label: 'Libro de operaciones',
      icon: <ListChecks className="h-3.5 w-3.5" />,
      badge: transactions.length > 0 ? transactions.length : undefined,
    },
    {
      id: 'charts',
      label: 'Gráficas y Cartera FIFO',
      icon: <BarChart3 className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <div className="animate-fade-up space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Fiscalidad de Criptomonedas · Renta {salaryResult.fiscalYear}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
            Agregador Bit2Me y Coinbase con método FIFO global AEAT, staking (casilla 0027), premios (casilla 0304) y transmisiones (casillas 1800–1814).
          </p>
        </div>

        {transactions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-400 dark:border-neutral-800 dark:bg-black dark:text-neutral-200"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Excel 1800
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-teal-500"
            >
              <FileDown className="h-3.5 w-3.5" />
              Informe PDF Cripto
            </button>
          </div>
        )}
      </div>

      {/* Sub-navegación */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/90 bg-white p-1.5 dark:border-neutral-800 dark:bg-black">
        {tabs.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-teal-50 text-teal-800 dark:bg-neutral-900 dark:text-teal-400 dark:ring-1 dark:ring-teal-500/30'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-neutral-400 dark:hover:bg-neutral-950 dark:hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.badge !== undefined && (
                <span className="font-numeric rounded-full bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Vistas internas */}
      {subTab === 'renta' && (
        <CryptoRentaGuide
          report={report}
          applyTwoMonthRule={applyTwoMonthRule}
          onToggleTwoMonthRule={setApplyTwoMonthRule}
          onOpenImport={() => setSubTab('import')}
          onLoadDemo={handleLoadDemo}
        />
      )}

      {subTab === 'import' && (
        <CryptoImportPanel
          fiscalYear={salaryResult.fiscalYear}
          onConfirmImport={handleConfirmImport}
          onLoadDemo={handleLoadDemo}
          onExportJsonBackup={handleExportJsonBackup}
          onImportJsonBackup={handleImportJsonBackup}
        />
      )}

      {subTab === 'ledger' && (
        <CryptoLedgerPanel
          transactions={transactions}
          fiscalYear={salaryResult.fiscalYear}
          onAddTransaction={(tx) => {
            onChangeTransactions((prev) => [...prev, tx]);
            onNotify(`Movimiento ${tx.asset} añadido`);
          }}
          onUpdateTransaction={(id, patch) => {
            onChangeTransactions((prev) =>
              prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
            );
          }}
          onDeleteTransaction={(id) => {
            onChangeTransactions((prev) => prev.filter((item) => item.id !== id));
            onNotify('Movimiento eliminado');
          }}
          onClearAll={() => {
            onChangeTransactions(() => []);
            onNotify('Todos los movimientos cripto han sido borrados');
          }}
        />
      )}

      {subTab === 'charts' && <CryptoChartsPanel report={report} isDark={isDark} />}
    </div>
  );
};
