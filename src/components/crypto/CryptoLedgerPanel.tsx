import React, { useMemo, useState } from 'react';
import { Filter, Plus, Trash2 } from 'lucide-react';
import type { CryptoExchange, CryptoTransaction, CryptoTxType } from '../../engine/crypto';
import { formatEur } from '../../utils/format';

interface CryptoLedgerPanelProps {
  transactions: CryptoTransaction[];
  fiscalYear: number;
  onAddTransaction: (tx: CryptoTransaction) => void;
  onUpdateTransaction: (id: string, patch: Partial<CryptoTransaction>) => void;
  onDeleteTransaction: (id: string) => void;
  onClearAll: () => void;
}

const TX_TYPE_LABELS: Record<CryptoTxType, string> = {
  buy: 'Compra',
  sell: 'Venta',
  swap: 'Permuta (Swap)',
  staking: 'Staking / Earn (0027)',
  airdrop: 'Airdrop / Premio (0304)',
  transfer_in: 'Transferencia entrada',
  transfer_out: 'Transferencia salida',
};

const EXCHANGE_LABELS: Record<CryptoExchange, string> = {
  bit2me: 'Bit2Me',
  coinbase: 'Coinbase',
  manual: 'Manual',
  otro: 'Otro',
};

export const CryptoLedgerPanel: React.FC<CryptoLedgerPanelProps> = ({
  transactions,
  fiscalYear,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onClearAll,
}) => {
  const [filterExchange, setFilterExchange] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterYear, setFilterYear] = useState<string>('all');
  const [searchAsset, setSearchAsset] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Estado para nueva operación manual
  const [draftDate, setDraftDate] = useState(`${fiscalYear}-06-15`);
  const [draftExchange, setDraftExchange] = useState<CryptoExchange>('bit2me');
  const [draftType, setDraftType] = useState<CryptoTxType>('buy');
  const [draftAsset, setDraftAsset] = useState('BTC');
  const [draftQty, setDraftQty] = useState('0.05');
  const [draftEur, setDraftEur] = useState('4500');
  const [draftFee, setDraftFee] = useState('10');
  const [draftRecAsset, setDraftRecAsset] = useState('ETH');
  const [draftRecQty, setDraftRecQty] = useState('1.5');
  const [draftNotes, setDraftNotes] = useState('');

  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const tx of transactions) {
      const y = new Date(tx.timestamp).getUTCFullYear();
      if (Number.isFinite(y)) set.add(y);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [transactions]);

  const filtered = useMemo(() => {
    return [...transactions]
      .filter((tx) => {
        if (filterExchange !== 'all' && tx.exchange !== filterExchange) return false;
        if (filterType !== 'all' && tx.type !== filterType) return false;
        if (
          filterYear !== 'all' &&
          String(new Date(tx.timestamp).getUTCFullYear()) !== filterYear
        ) {
          return false;
        }
        if (
          searchAsset.trim() &&
          !tx.asset.toLowerCase().includes(searchAsset.trim().toLowerCase()) &&
          !(tx.receivedAsset ?? '').toLowerCase().includes(searchAsset.trim().toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [transactions, filterExchange, filterType, filterYear, searchAsset]);

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(0, Number.parseFloat(draftQty.replace(',', '.')) || 0);
    const eur = Math.max(0, Number.parseFloat(draftEur.replace(',', '.')) || 0);
    const fee = Math.max(0, Number.parseFloat(draftFee.replace(',', '.')) || 0);
    const recQty = Math.max(0, Number.parseFloat(draftRecQty.replace(',', '.')) || 0);
    const asset = draftAsset.trim().toUpperCase();
    if (!asset || qty <= 0) return;

    const tx: CryptoTransaction = {
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: `${draftDate}T12:00:00.000Z`,
      exchange: draftExchange,
      type: draftType,
      asset,
      quantity: qty,
      totalEur: eur,
      feeEur: fee,
      receivedAsset:
        draftType === 'swap' && draftRecAsset.trim()
          ? draftRecAsset.trim().toUpperCase()
          : undefined,
      receivedQuantity: draftType === 'swap' && recQty > 0 ? recQty : undefined,
      notes: draftNotes.trim() || undefined,
      needsEurReview: eur <= 0 && draftType !== 'transfer_in' && draftType !== 'transfer_out',
    };

    onAddTransaction(tx);
    setDraftNotes('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-4">
      {/* Barra superior de acciones y filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-neutral-800 dark:bg-black">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Filter className="h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchAsset}
            onChange={(e) => setSearchAsset(e.target.value)}
            placeholder="Filtrar moneda (BTC, ETH...)"
            className="w-48 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-neutral-800 dark:bg-neutral-950 dark:text-white"
          />
          <select
            value={filterExchange}
            onChange={(e) => setFilterExchange(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium dark:border-neutral-800 dark:bg-black dark:text-white"
          >
            <option value="all">Todos los exchanges</option>
            {(Object.keys(EXCHANGE_LABELS) as CryptoExchange[]).map((ex) => (
              <option key={ex} value={ex}>
                {EXCHANGE_LABELS[ex]}
              </option>
            ))}
          </select>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium dark:border-neutral-800 dark:bg-black dark:text-white"
          >
            <option value="all">Todos los tipos</option>
            {(Object.keys(TX_TYPE_LABELS) as CryptoTxType[]).map((t) => (
              <option key={t} value={t}>
                {TX_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium dark:border-neutral-800 dark:bg-black dark:text-white"
          >
            <option value="all">Todos los años</option>
            {availableYears.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-teal-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Añadir movimiento
          </button>
          {transactions.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Borrar todo
            </button>
          )}
        </div>
      </div>

      {/* Formulario de alta manual */}
      {showAddForm && (
        <form
          onSubmit={handleManualAdd}
          className="animate-fade-up grid grid-cols-2 gap-3 rounded-2xl border border-teal-200 bg-teal-50/40 p-4 text-xs sm:grid-cols-4 dark:border-neutral-800 dark:bg-black"
        >
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700 dark:text-neutral-300">
              Fecha
            </span>
            <input
              type="date"
              required
              value={draftDate}
              onChange={(e) => setDraftDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-neutral-800 dark:bg-neutral-950 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700 dark:text-neutral-300">
              Exchange
            </span>
            <select
              value={draftExchange}
              onChange={(e) => setDraftExchange(e.target.value as CryptoExchange)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-neutral-800 dark:bg-black dark:text-white"
            >
              {(Object.keys(EXCHANGE_LABELS) as CryptoExchange[]).map((ex) => (
                <option key={ex} value={ex}>
                  {EXCHANGE_LABELS[ex]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700 dark:text-neutral-300">
              Tipo de operación
            </span>
            <select
              value={draftType}
              onChange={(e) => setDraftType(e.target.value as CryptoTxType)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-neutral-800 dark:bg-black dark:text-white"
            >
              {(Object.keys(TX_TYPE_LABELS) as CryptoTxType[]).map((t) => (
                <option key={t} value={t}>
                  {TX_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700 dark:text-neutral-300">
              Moneda (ticker)
            </span>
            <input
              type="text"
              required
              value={draftAsset}
              onChange={(e) => setDraftAsset(e.target.value.toUpperCase())}
              placeholder="BTC"
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 uppercase dark:border-neutral-800 dark:bg-neutral-950 dark:text-white"
            />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700 dark:text-neutral-300">
              Cantidad
            </span>
            <input
              type="text"
              required
              value={draftQty}
              onChange={(e) => setDraftQty(e.target.value)}
              className="font-numeric w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-neutral-800 dark:bg-neutral-950 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700 dark:text-neutral-300">
              Importe EUR (sin comisión)
            </span>
            <input
              type="text"
              value={draftEur}
              onChange={(e) => setDraftEur(e.target.value)}
              className="font-numeric w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-neutral-800 dark:bg-neutral-950 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700 dark:text-neutral-300">
              Comisión EUR
            </span>
            <input
              type="text"
              value={draftFee}
              onChange={(e) => setDraftFee(e.target.value)}
              className="font-numeric w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-neutral-800 dark:bg-neutral-950 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700 dark:text-neutral-300">
              Notas
            </span>
            <input
              type="text"
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              placeholder="Opcional"
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-neutral-800 dark:bg-neutral-950 dark:text-white"
            />
          </label>

          {draftType === 'swap' && (
            <>
              <label className="block">
                <span className="mb-1 block font-semibold text-teal-700 dark:text-teal-400">
                  Moneda recibida (permuta)
                </span>
                <input
                  type="text"
                  required
                  value={draftRecAsset}
                  onChange={(e) => setDraftRecAsset(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-teal-300 bg-white px-2.5 py-1.5 uppercase dark:border-teal-800 dark:bg-neutral-950 dark:text-white"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-teal-700 dark:text-teal-400">
                  Cantidad recibida
                </span>
                <input
                  type="text"
                  required
                  value={draftRecQty}
                  onChange={(e) => setDraftRecQty(e.target.value)}
                  className="font-numeric w-full rounded-lg border border-teal-300 bg-white px-2.5 py-1.5 dark:border-teal-800 dark:bg-neutral-950 dark:text-white"
                />
              </label>
            </>
          )}

          <div className="col-span-2 flex items-end justify-end gap-2 sm:col-span-4">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600 dark:border-neutral-800 dark:bg-black dark:text-neutral-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-4 py-1.5 font-bold text-white hover:bg-teal-500"
            >
              Guardar operación
            </button>
          </div>
        </form>
      )}

      {/* Tabla editable del libro */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white dark:border-neutral-800 dark:bg-black">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 dark:bg-neutral-950 dark:text-neutral-400">
            <tr>
              <th className="px-3 py-2.5">Fecha</th>
              <th className="px-3 py-2.5">Exchange</th>
              <th className="px-3 py-2.5">Tipo</th>
              <th className="px-3 py-2.5">Activo</th>
              <th className="px-3 py-2.5 text-right">Cantidad</th>
              <th className="px-3 py-2.5 text-right">Importe EUR</th>
              <th className="px-3 py-2.5 text-right">Comisión</th>
              <th className="px-3 py-2.5 text-center">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-xs text-slate-400 dark:text-neutral-500"
                >
                  No hay movimientos que coincidan con los filtros seleccionados.
                </td>
              </tr>
            ) : (
              filtered.map((tx) => (
                <tr key={tx.id} className="bg-white dark:bg-black">
                  <td className="font-numeric px-3 py-2 whitespace-nowrap">
                    {tx.timestamp.slice(0, 10)}
                  </td>
                  <td className="px-3 py-2 font-semibold uppercase text-slate-600 dark:text-neutral-300">
                    {EXCHANGE_LABELS[tx.exchange]}
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={tx.type}
                      aria-label="Cambiar tipo de operación"
                      onChange={(e) =>
                        onUpdateTransaction(tx.id, { type: e.target.value as CryptoTxType })
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium dark:border-neutral-800 dark:bg-black dark:text-white"
                    >
                      {(Object.keys(TX_TYPE_LABELS) as CryptoTxType[]).map((t) => (
                        <option key={t} value={t}>
                          {TX_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2 font-bold text-slate-900 dark:text-white">
                    {tx.asset}
                    {tx.receivedAsset ? (
                      <span className="ml-1 font-normal text-teal-600 dark:text-teal-400">
                        → {tx.receivedQuantity?.toFixed(4)} {tx.receivedAsset}
                      </span>
                    ) : null}
                  </td>
                  <td className="font-numeric px-3 py-2 text-right">{tx.quantity.toFixed(6)}</td>
                  <td className="font-numeric px-3 py-2 text-right">
                    <input
                      type="number"
                      step="0.01"
                      aria-label="Editar importe en euros"
                      value={tx.totalEur}
                      onChange={(e) => {
                        const val = Math.max(0, Number.parseFloat(e.target.value) || 0);
                        onUpdateTransaction(tx.id, {
                          totalEur: val,
                          needsEurReview:
                            val <= 0 &&
                            tx.type !== 'transfer_in' &&
                            tx.type !== 'transfer_out',
                        });
                      }}
                      className={`font-numeric w-24 rounded-lg border px-2 py-1 text-right text-xs ${
                        tx.needsEurReview
                          ? 'border-amber-400 bg-amber-50 dark:bg-neutral-900 dark:text-amber-300'
                          : 'border-slate-200 bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:text-white'
                      }`}
                    />
                  </td>
                  <td className="font-numeric px-3 py-2 text-right text-slate-500 dark:text-neutral-400">
                    {formatEur(tx.feeEur)}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx.id)}
                      aria-label="Eliminar movimiento"
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-neutral-900"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
