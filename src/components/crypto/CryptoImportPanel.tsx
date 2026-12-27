import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  buildCsvTemplateContent,
  mapRowsToTransactions,
  parseCryptoFile,
  type CryptoColumnMapping,
  type CryptoExchange,
  type CryptoTransaction,
  type ParsedFilePreview,
} from '../../engine/crypto';
import { formatEur } from '../../utils/format';

interface CryptoImportPanelProps {
  fiscalYear: number;
  onConfirmImport: (txs: CryptoTransaction[]) => void;
  onLoadDemo: () => void;
  onExportJsonBackup: () => void;
  onImportJsonBackup: (file: File) => void;
}

const EXCHANGE_LABELS: Record<CryptoExchange, string> = {
  bit2me: 'Bit2Me',
  coinbase: 'Coinbase',
  manual: 'Manual',
  otro: 'Genérico / Otro',
};

export const CryptoImportPanel: React.FC<CryptoImportPanelProps> = ({
  fiscalYear,
  onConfirmImport,
  onLoadDemo,
  onExportJsonBackup,
  onImportJsonBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [previews, setPreviews] = useState<ParsedFilePreview[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const results: ParsedFilePreview[] = [];
      for (const file of Array.from(fileList)) {
        const parsed = await parseCryptoFile(file);
        results.push(parsed);
      }
      setPreviews((prev) => [...prev, ...results]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Error al leer el archivo: ${err.message}`
          : 'No se pudo procesar alguno de los archivos seleccionados.',
      );
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownloadTemplate = () => {
    const csv = buildCsvTemplateContent();
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plantilla-cripto-${fiscalYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updatePreviewExchange = (idx: number, exchange: CryptoExchange) => {
    setPreviews((prev) =>
      prev.map((p, i) => {
        if (i !== idx) return p;
        const nextTxs = p.transactions.map((t) => ({ ...t, exchange }));
        return { ...p, detectedExchange: exchange, transactions: nextTxs };
      }),
    );
  };

  const updatePreviewMapping = (idx: number, patch: Partial<CryptoColumnMapping>) => {
    setPreviews((prev) =>
      prev.map((p, i) => {
        if (i !== idx) return p;
        const nextMap: CryptoColumnMapping = {
          dateCol: p.mapping?.dateCol ?? p.headers[0] ?? '',
          typeCol: p.mapping?.typeCol ?? p.headers[1] ?? '',
          assetCol: p.mapping?.assetCol ?? p.headers[2] ?? '',
          quantityCol: p.mapping?.quantityCol ?? p.headers[3] ?? '',
          totalEurCol: p.mapping?.totalEurCol ?? '',
          feeEurCol: p.mapping?.feeEurCol,
          receivedAssetCol: p.mapping?.receivedAssetCol,
          receivedQuantityCol: p.mapping?.receivedQuantityCol,
          notesCol: p.mapping?.notesCol,
          ...patch,
        };
        const mapped = mapRowsToTransactions(
          p.rawRows,
          nextMap,
          p.detectedExchange,
          p.fileName,
        );
        return {
          ...p,
          mapping: nextMap,
          transactions: mapped.transactions,
          warnings: mapped.warnings,
        };
      }),
    );
  };

  const updatePreviewTxEur = (previewIdx: number, txId: string, newEur: number) => {
    setPreviews((prev) =>
      prev.map((p, i) => {
        if (i !== previewIdx) return p;
        return {
          ...p,
          transactions: p.transactions.map((t) =>
            t.id === txId
              ? { ...t, totalEur: Math.max(0, newEur), needsEurReview: newEur <= 0 }
              : t,
          ),
        };
      }),
    );
  };

  const removePreview = (idx: number) => {
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const totalPendingTxs = previews.reduce((acc, p) => acc + p.transactions.length, 0);

  const handleConfirmAll = () => {
    const all = previews.flatMap((p) => p.transactions);
    if (all.length === 0) return;
    onConfirmImport(all);
    setPreviews([]);
  };

  return (
    <div className="space-y-5">
      {/* Guías rápidas Bit2Me y Coinbase */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-neutral-800 dark:bg-black">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <FileSpreadsheet className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              Bit2Me (.xlsx, .csv, .pdf)
            </span>
            <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-neutral-900 dark:text-sky-400">
              España · 172/173
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-neutral-400">
            Entra en <strong>Bit2Me → Actividad → Descarga tu actividad</strong> (.xlsx por año) o
            en <strong>Bit2Me Tax</strong> (.csv / .pdf). Sube también años anteriores si vendes
            monedas compradas antes de {fiscalYear}.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-neutral-800 dark:bg-black">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <FileText className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Coinbase (.csv, .pdf)
            </span>
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-neutral-900 dark:text-indigo-400">
              Extranjero · Mod. 721
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-neutral-400">
            Entra en <strong>Coinbase → Cuentas → Extractos (Statements)</strong> →{' '}
            <em>Generate custom statement</em> → Todos los activos y transacciones en formato{' '}
            <strong>CSV</strong> (recomendado) o PDF.
          </p>
        </div>
      </div>

      {/* Zona Drag & Drop */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
          dragging
            ? 'border-teal-500 bg-teal-50/60 dark:border-teal-400 dark:bg-neutral-950'
            : 'border-slate-300 bg-white hover:border-teal-400 dark:border-neutral-800 dark:bg-black dark:hover:border-neutral-600'
        }`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-neutral-900 dark:text-teal-400">
          <UploadCloud className="h-6 w-6" />
        </div>
        <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
          Arrastra aquí tus informes de Bit2Me o Coinbase
        </h3>
        <p className="mt-1 max-w-lg text-xs text-slate-500 dark:text-neutral-400">
          Admite <strong>CSV</strong>, <strong>Excel (.xlsx / .xls)</strong>, <strong>PDF</strong> y{' '}
          <strong>Word (.docx)</strong>. Puedes subir varios archivos y ejercicios a la vez; todo se
          procesa localmente en tu navegador sin enviar datos fuera.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".csv,.txt,.xlsx,.xls,.pdf,.docx"
          onChange={(e) => void handleFiles(e.target.files)}
          className="hidden"
        />
        <input
          ref={backupInputRef}
          type="file"
          accept=".json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImportJsonBackup(f);
            e.target.value = '';
          }}
          className="hidden"
        />

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-teal-500 disabled:opacity-50"
          >
            <UploadCloud className="h-4 w-4" />
            {loading ? 'Analizando archivos...' : 'Seleccionar archivos'}
          </button>

          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-teal-400 dark:hover:border-teal-600"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Cargar ejemplo Bit2Me + Coinbase
          </button>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-neutral-800 dark:bg-black dark:text-neutral-300 dark:hover:bg-neutral-900"
          >
            <Download className="h-3.5 w-3.5" />
            Plantilla CSV
          </button>

          <button
            type="button"
            onClick={onExportJsonBackup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-neutral-800 dark:bg-black dark:text-neutral-300 dark:hover:bg-neutral-900"
          >
            Copia JSON
          </button>

          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-neutral-800 dark:bg-black dark:text-neutral-300 dark:hover:bg-neutral-900"
          >
            Restaurar JSON
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Vista previa de archivos subidos antes de confirmar */}
      {previews.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/60 px-4 py-3 dark:border-neutral-800 dark:bg-neutral-950">
            <div className="flex items-center gap-2 text-xs font-bold text-teal-900 dark:text-teal-300">
              <CheckCircle2 className="h-4.5 w-4.5" />
              <span>
                {previews.length} archivo(s) listos · {totalPendingTxs} movimiento(s) detectados
                (se deduplicarán automáticamente al confirmar)
              </span>
            </div>
            <button
              type="button"
              onClick={handleConfirmAll}
              disabled={totalPendingTxs === 0}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-teal-500 disabled:opacity-40"
            >
              Confirmar e importar ({totalPendingTxs})
            </button>
          </div>

          {previews.map((p, idx) => (
            <div
              key={`${p.fileName}-${idx}`}
              className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-neutral-800 dark:bg-black"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-neutral-800">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {p.fileName}{' '}
                    <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-500 dark:bg-neutral-900 dark:text-neutral-400">
                      {p.fileType}
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                    {p.transactions.length} movimientos válidos detectados
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    Exchange:
                    <select
                      value={p.detectedExchange}
                      onChange={(e) =>
                        updatePreviewExchange(idx, e.target.value as CryptoExchange)
                      }
                      className="ml-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800 dark:border-neutral-800 dark:bg-black dark:text-white"
                    >
                      {(Object.keys(EXCHANGE_LABELS) as CryptoExchange[]).map((ex) => (
                        <option key={ex} value={ex}>
                          {EXCHANGE_LABELS[ex]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    onClick={() => removePreview(idx)}
                    aria-label="Descartar archivo"
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-neutral-900"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Avisos del parser */}
              {p.warnings.length > 0 && (
                <div className="mt-3 space-y-1 rounded-xl border border-amber-200/80 bg-amber-50/70 p-2.5 text-[11px] text-amber-900 dark:border-neutral-800 dark:bg-neutral-950 dark:text-amber-300">
                  {p.warnings.slice(0, 5).map((w, wi) => (
                    <div key={wi} className="flex items-start gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Asistente de mapeo manual si el archivo tiene columnas personalizadas */}
              {p.rawRows.length > 0 && p.headers.length > 0 && p.needsManualMapping && (
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-3 dark:border-neutral-800 dark:bg-neutral-950">
                  {(
                    [
                      ['dateCol', 'Columna Fecha'],
                      ['typeCol', 'Columna Tipo'],
                      ['assetCol', 'Columna Moneda'],
                      ['quantityCol', 'Columna Cantidad'],
                      ['totalEurCol', 'Columna Importe EUR'],
                      ['feeEurCol', 'Columna Comisión EUR'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="block">
                      <span className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-neutral-400">
                        {label}
                      </span>
                      <select
                        value={p.mapping?.[key] ?? ''}
                        onChange={(e) =>
                          updatePreviewMapping(idx, { [key]: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-neutral-800 dark:bg-black dark:text-white"
                      >
                        <option value="">— Sin asignar —</option>
                        {p.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              )}

              {/* Tabla vista previa (hasta 8 filas + edición rápida EUR si falta) */}
              {p.transactions.length > 0 && (
                <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 dark:bg-neutral-950 dark:text-neutral-400">
                      <tr>
                        <th className="px-2.5 py-2">Fecha</th>
                        <th className="px-2.5 py-2">Tipo</th>
                        <th className="px-2.5 py-2">Activo</th>
                        <th className="px-2.5 py-2 text-right">Cantidad</th>
                        <th className="px-2.5 py-2 text-right">Valor EUR</th>
                        <th className="px-2.5 py-2 text-right">Comisión</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                      {p.transactions.slice(0, 10).map((tx) => (
                        <tr key={tx.id}>
                          <td className="font-numeric px-2.5 py-1.5">
                            {tx.timestamp.slice(0, 10)}
                          </td>
                          <td className="px-2.5 py-1.5 font-semibold uppercase">{tx.type}</td>
                          <td className="px-2.5 py-1.5 font-bold">
                            {tx.asset}
                            {tx.receivedAsset ? ` → ${tx.receivedAsset}` : ''}
                          </td>
                          <td className="font-numeric px-2.5 py-1.5 text-right">
                            {tx.quantity.toFixed(6)}
                          </td>
                          <td className="font-numeric px-2.5 py-1.5 text-right">
                            {tx.needsEurReview ? (
                              <input
                                type="number"
                                step="0.01"
                                value={tx.totalEur}
                                onChange={(e) =>
                                  updatePreviewTxEur(idx, tx.id, Number(e.target.value) || 0)
                                }
                                className="w-24 rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-right text-xs dark:bg-neutral-900 dark:text-amber-300"
                              />
                            ) : (
                              formatEur(tx.totalEur)
                            )}
                          </td>
                          <td className="font-numeric px-2.5 py-1.5 text-right text-slate-500 dark:text-neutral-400">
                            {formatEur(tx.feeEur)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {p.transactions.length > 10 && (
                    <p className="border-t border-slate-100 px-3 py-1.5 text-[11px] text-slate-500 dark:border-neutral-800 dark:text-neutral-400">
                      Mostrando 10 de {p.transactions.length} movimientos detectados en este archivo.
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
