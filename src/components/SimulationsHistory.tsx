import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckSquare,
  GitCompareArrows,
  Square,
  Trash2,
} from 'lucide-react';
import { calculateSalary, type CalculationResult, type SavedSimulation } from '../engine';
import { formatEur, formatPct, formatSignedEur } from '../utils/format';

interface SimulationsHistoryProps {
  currentResult: CalculationResult;
  simulations: SavedSimulation[];
  onSaveCurrent: (customName?: string) => void;
  onLoadSimulation: (sim: SavedSimulation) => void;
  onDeleteSimulation: (id: string) => void;
  onClearAll: () => void;
}

export const SimulationsHistory: React.FC<SimulationsHistoryProps> = ({
  currentResult,
  simulations,
  onSaveCurrent,
  onLoadSimulation,
  onDeleteSimulation,
  onClearAll,
}) => {
  const [nameDraft, setNameDraft] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const comparedResults = useMemo(() => {
    return simulations
      .filter((s) => selectedIds.includes(s.id))
      .map((sim) => ({
        sim,
        calc: calculateSalary(sim.input),
      }));
  }, [simulations, selectedIds]);

  const bestNetId = useMemo(() => {
    if (comparedResults.length < 2) return null;
    const sorted = [...comparedResults].sort(
      (a, b) =>
        b.calc.netAnnualAfterRenta - a.calc.netAnnualAfterRenta ||
        b.calc.netAnnualPayroll - a.calc.netAnnualPayroll,
    );
    if (
      Math.abs(sorted[0].calc.netAnnualAfterRenta - sorted[1].calc.netAnnualAfterRenta) < 0.01
    ) {
      return null;
    }
    return sorted[0].sim.id;
  }, [comparedResults]);

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCurrent(nameDraft.trim() || undefined);
    setNameDraft('');
  };

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Historial y comparador de simulaciones
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Todas tus simulaciones se almacenan localmente en tu navegador (LocalStorage), sin enviar ningún dato a servidores externos.
          </p>
        </div>

        {simulations.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setSelectedIds([]);
              onClearAll();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Vaciar historial
          </button>
        )}
      </div>

      {/* Barra para guardar la simulación actual */}
      <form
        onSubmit={handleSaveSubmit}
        className="flex flex-col gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/50 p-4 sm:flex-row sm:items-center dark:border-teal-900/60 dark:bg-teal-950/20"
      >
        <div className="flex-1">
          <label
            htmlFor="save-sim-name"
            className="mb-1 block text-xs font-bold text-teal-900 dark:text-teal-200"
          >
            Guardar cálculo actual ({formatEur(currentResult.grossAnnual, 0)} ·{' '}
            {currentResult.annualIrpf.regionName} · {currentResult.fiscalYear})
          </label>
          <input
            id="save-sim-name"
            type="text"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder={`Ej.: Oferta ${currentResult.annualIrpf.regionName} ${Math.round(currentResult.grossAnnual / 1000)}k €`}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-teal-500 sm:self-end"
        >
          <BookmarkPlus className="h-4 w-4" />
          Guardar simulación
        </button>
      </form>

      {/* Lista de simulaciones guardadas */}
      {simulations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <BookmarkCheck className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h2 className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-200">
            Aún no tienes simulaciones guardadas
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Guarda diferentes escenarios (distintas comunidades autónomas, ofertas salariales, cambios familiares o ejercicios fiscales) para recargarlos o compararlos lado a lado.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {simulations.length} simulación{simulations.length === 1 ? '' : 'es'} guardada
              {simulations.length === 1 ? '' : 's'}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-700 dark:text-teal-400">
              <GitCompareArrows className="h-3.5 w-3.5" />
              Selecciona de 2 a 4 para comparar ({selectedIds.length}/4)
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {simulations.map((sim) => {
              const checked = selectedIds.includes(sim.id);
              const dateLabel = new Date(sim.createdAt).toLocaleDateString('es-ES', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={sim.id}
                  className={`rounded-2xl border p-4 transition ${
                    checked
                      ? 'border-teal-500 bg-teal-50/40 dark:border-teal-500 dark:bg-teal-950/20'
                      : 'border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleSelect(sim.id)}
                      className="flex items-start gap-2.5 text-left"
                    >
                      {checked ? (
                        <CheckSquare className="mt-0.5 h-4.5 w-4.5 shrink-0 text-teal-600 dark:text-teal-400" />
                      ) : (
                        <Square className="mt-0.5 h-4.5 w-4.5 shrink-0 text-slate-400" />
                      )}
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {sim.name}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {sim.summary.regionName} · {sim.summary.fiscalYear} · {sim.input.numberOfPayments} pagas · {dateLabel}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onLoadSimulation(sim)}
                        title="Cargar en la calculadora"
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-teal-600 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-teal-600"
                      >
                        Cargar
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedIds((prev) => prev.filter((id) => id !== sim.id));
                          onDeleteSimulation(sim.id);
                        }}
                        aria-label={`Eliminar ${sim.name}`}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <div>
                      <span className="text-[10px] text-slate-400">Bruto anual</span>
                      <p className="font-numeric font-bold text-slate-800 dark:text-slate-200">
                        {formatEur(sim.summary.grossAnnual, 0)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Neto / paga</span>
                      <p className="font-numeric font-bold text-emerald-600 dark:text-emerald-400">
                        {formatEur(sim.summary.netPerPayment)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">IRPF nómina</span>
                      <p className="font-numeric font-bold text-sky-600 dark:text-sky-400">
                        {formatPct(sim.summary.withholdingRate)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TABLA COMPARATIVA DE SIMULACIONES SELECCIONADAS */}
      {comparedResults.length >= 2 && (
        <div className="animate-fade-up rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
          <div className="mb-4 flex items-center gap-2">
            <GitCompareArrows className="h-4.5 w-4.5 text-teal-600 dark:text-teal-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Comparativa lado a lado ({comparedResults.length} simulaciones)
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 pr-4 font-semibold text-slate-500 dark:text-slate-400">
                    Concepto
                  </th>
                  {comparedResults.map(({ sim }) => (
                    <th key={sim.id} className="px-3 py-2.5 text-right font-bold text-slate-900 dark:text-white">
                      <div className="flex flex-col items-end">
                        <span>{sim.name}</span>
                        {bestNetId === sim.id && (
                          <span className="mt-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                            Mayor neto
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {[
                  {
                    label: 'Ejercicio y Territorio',
                    render: (c: CalculationResult) => `${c.fiscalYear} · ${c.annualIrpf.regionName}`,
                  },
                  {
                    label: 'Salario bruto anual',
                    render: (c: CalculationResult) => formatEur(c.grossAnnual),
                  },
                  {
                    label: 'Salario neto anual (nómina)',
                    render: (c: CalculationResult) => formatEur(c.netAnnualPayroll),
                    highlight: true,
                  },
                  {
                    label: 'Salario neto por paga',
                    render: (c: CalculationResult) =>
                      `${formatEur(c.netPerPayment)} (${c.input.numberOfPayments} pagas)`,
                  },
                  {
                    label: 'Neto mensual equiv. (12 meses)',
                    render: (c: CalculationResult) => formatEur(c.netMonthly12),
                  },
                  {
                    label: 'Retención IRPF en nómina',
                    render: (c: CalculationResult) =>
                      `${formatPct(c.withholding.withholdingRate)} (${formatEur(c.withholding.withholdingAnnual)})`,
                  },
                  {
                    label: 'Cuota definitiva IRPF anual',
                    render: (c: CalculationResult) =>
                      `${formatPct(c.annualIrpf.effectiveAnnualIrpfRate)} (${formatEur(c.annualIrpf.estimatedAnnualTaxQuota)})`,
                  },
                  {
                    label: 'Estimación Declaración Renta',
                    render: (c: CalculationResult) => formatSignedEur(c.annualIrpf.estimatedRentaDifference),
                  },
                  {
                    label: 'Salario neto anual real (tras Renta)',
                    render: (c: CalculationResult) => formatEur(c.netAnnualAfterRenta),
                    highlight: true,
                  },
                  {
                    label: 'Seguridad Social trabajador',
                    render: (c: CalculationResult) => formatEur(c.socialSecurity.totalWorkerAnnual),
                  },
                  {
                    label: 'Total deducciones (% s/ bruto)',
                    render: (c: CalculationResult) =>
                      `${formatEur(c.totalDeductionsAnnual)} (${formatPct(c.effectiveTotalDeductionRate)})`,
                  },
                ].map((row) => (
                  <tr
                    key={row.label}
                    className={
                      row.highlight ? 'bg-emerald-50/40 font-bold dark:bg-emerald-950/20' : ''
                    }
                  >
                    <td className="py-2.5 pr-4 font-medium text-slate-600 dark:text-slate-300">
                      {row.label}
                    </td>
                    {comparedResults.map(({ sim, calc }) => (
                      <td
                        key={sim.id}
                        className="font-numeric px-3 py-2.5 text-right text-slate-900 dark:text-slate-100"
                      >
                        {row.render(calc)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
