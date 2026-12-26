import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, RefreshCw, Sparkles, Trash2, TrendingUp } from 'lucide-react';
import { compareSalaryScenarios, type CalculatorInput } from '../engine';
import {
  formatEur,
  formatEurCompact,
  formatPct,
  formatSignedEur,
  formatSignedPct,
} from '../utils/format';
import { EuroInput } from './ui/FieldPrimitives';

interface SalaryRaiseSimulatorProps {
  baseInput: CalculatorInput;
  isDark: boolean;
}

interface ScenarioDraft {
  id: string;
  label: string;
  grossAnnual: number;
}

export const SalaryRaiseSimulator: React.FC<SalaryRaiseSimulatorProps> = ({
  baseInput,
  isDark,
}) => {
  const [scenarios, setScenarios] = useState<ScenarioDraft[]>([
    { id: 'sc-1', label: 'Salario actual', grossAnnual: baseInput.grossAnnualSalary },
    {
      id: 'sc-2',
      label: 'Salario futuro (+5.000 €)',
      grossAnnual: baseInput.grossAnnualSalary + 5000,
    },
    {
      id: 'sc-3',
      label: 'Alternativa (+10.000 €)',
      grossAnnual: baseInput.grossAnnualSalary + 10000,
    },
  ]);

  const compared = useMemo(
    () => compareSalaryScenarios(baseInput, scenarios),
    [baseInput, scenarios],
  );

  const chartData = useMemo(
    () =>
      compared.map((sc) => ({
        name: sc.label,
        NetoAnual: sc.result.netAnnualPayroll,
        IRPF: sc.result.withholding.withholdingAnnual,
        SeguridadSocial: sc.result.socialSecurity.totalWorkerAnnual,
      })),
    [compared],
  );

  const handleSyncWithCurrent = () => {
    const base = baseInput.grossAnnualSalary;
    setScenarios([
      { id: 'sc-1', label: 'Salario actual', grossAnnual: base },
      { id: 'sc-2', label: 'Subida moderada (+5k)', grossAnnual: base + 5000 },
      { id: 'sc-3', label: 'Subida ambiciosa (+10k)', grossAnnual: base + 10000 },
    ]);
  };

  const handleExamplePreset = () => {
    setScenarios([
      { id: 'ex-1', label: 'Salario actual', grossAnnual: 25000 },
      { id: 'ex-2', label: 'Salario futuro', grossAnnual: 30000 },
      { id: 'ex-3', label: 'Salario alternativo', grossAnnual: 35000 },
    ]);
  };

  const handleAddScenario = () => {
    if (scenarios.length >= 5) return;
    const last = scenarios[scenarios.length - 1];
    setScenarios([
      ...scenarios,
      {
        id: `sc-${Date.now()}`,
        label: `Escenario ${scenarios.length + 1}`,
        grossAnnual: (last?.grossAnnual ?? 30000) + 5000,
      },
    ]);
  };

  const handleRemoveScenario = (id: string) => {
    if (scenarios.length <= 2) return;
    setScenarios((prev) => prev.filter((s) => s.id !== id));
  };

  const gridColor = isDark ? '#1c1c1c' : '#e2e8f0';
  const axisColor = isDark ? '#a3a3a3' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#000000' : '#ffffff',
    border: `1px solid ${isDark ? '#262626' : '#e2e8f0'}`,
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#ffffff' : '#0f172a',
  };

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Simulador de subidas salariales
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Compara 2 o más salarios brutos manteniendo tu situación personal, familiar y comunidad autónoma ({baseInput.fiscalYear})
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSyncWithCurrent}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-neutral-800 dark:bg-black dark:text-neutral-200 dark:hover:bg-neutral-900"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sincronizar con mi salario
          </button>
          <button
            type="button"
            onClick={handleExamplePreset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 transition hover:bg-teal-100 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Ejemplo 25k / 30k / 35k
          </button>
          {scenarios.length < 5 && (
            <button
              type="button"
              onClick={handleAddScenario}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Añadir salario
            </button>
          )}
        </div>
      </div>

      {/* Editor de escenarios */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {scenarios.map((sc, idx) => (
          <div
            key={sc.id}
            className={`rounded-2xl border p-4 shadow-xs transition ${
              idx === 0
                ? 'border-teal-300 bg-teal-50/40 dark:border-teal-800 dark:bg-black'
                : 'border-slate-200/90 bg-white dark:border-neutral-800 dark:bg-black'
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <input
                type="text"
                value={sc.label}
                onChange={(e) =>
                  setScenarios((prev) =>
                    prev.map((item) =>
                      item.id === sc.id ? { ...item, label: e.target.value } : item,
                    ),
                  )
                }
                aria-label={`Nombre del escenario ${idx + 1}`}
                className="w-full rounded-lg border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-bold text-slate-900 hover:border-slate-200 focus:border-teal-500 focus:bg-white focus:outline-none dark:text-white dark:hover:border-slate-700 dark:focus:bg-slate-900"
              />
              {idx === 0 ? (
                <span className="shrink-0 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                  Base
                </span>
              ) : (
                scenarios.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveScenario(sc.id)}
                    aria-label="Eliminar escenario"
                    className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )
              )}
            </div>

            <EuroInput
              label="Salario bruto anual"
              value={sc.grossAnnual}
              onChange={(val) =>
                setScenarios((prev) =>
                  prev.map((item) =>
                    item.id === sc.id ? { ...item, grossAnnual: val } : item,
                  ),
                )
              }
            />
          </div>
        ))}
      </div>

      {/* Tarjetas de resultados de aprovechamiento por cada subida */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {compared.slice(1).map((item) => {
          const eff = Math.max(0, Math.min(100, item.realTakeHomeEfficiencyPct));
          return (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Comparado frente a {compared[0].label}
                  </span>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {item.label} ·{' '}
                    <span className="font-numeric text-teal-600 dark:text-teal-400">
                      {formatEur(item.grossAnnual, 0)}
                    </span>
                  </h2>
                </div>
                <div className="rounded-xl bg-emerald-50 px-3 py-1.5 text-right dark:bg-emerald-950/60">
                  <p className="text-[10px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                    Aprovechamiento real
                  </p>
                  <p className="font-numeric text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                    {formatPct(item.realTakeHomeEfficiencyPct, 1)}
                  </p>
                </div>
              </div>

              {/* Barra visual de aprovechamiento */}
              <div className="mt-3">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-neutral-900">
                  <div
                    style={{ width: `${eff}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-500"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  De cada <strong className="text-slate-700 dark:text-slate-200">100 €</strong> de
                  subida bruta,{' '}
                  <strong className="font-numeric text-emerald-600 dark:text-emerald-400">
                    {formatEur(eff, 1)}
                  </strong>{' '}
                  llegan realmente a tu bolsillo neto.
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3 dark:border dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Diferencia bruta</p>
                  <p className="font-numeric mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    {formatSignedEur(item.grossDiff, 0)}
                  </p>
                  <p className="font-numeric text-[11px] text-slate-400">
                    {formatSignedPct(item.grossDiffPct, 1)}
                  </p>
                </div>

                <div className="rounded-xl bg-emerald-50/70 p-3 dark:bg-emerald-950/30">
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    Diferencia neta anual
                  </p>
                  <p className="font-numeric mt-0.5 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                    {formatSignedEur(item.netAnnualDiff)}
                  </p>
                  <p className="font-numeric text-[11px] text-emerald-600/80 dark:text-emerald-400/80">
                    Neto: {formatEur(item.result.netAnnualPayroll, 0)}
                  </p>
                </div>

                <div className="rounded-xl bg-teal-50/70 p-3 dark:bg-teal-950/30">
                  <p className="text-[11px] text-teal-700 dark:text-teal-300">
                    Extra neto por paga ({baseInput.numberOfPayments})
                  </p>
                  <p className="font-numeric mt-0.5 text-sm font-bold text-teal-700 dark:text-teal-300">
                    {formatSignedEur(item.netPerPaymentDiff)}
                  </p>
                  <p className="font-numeric text-[11px] text-teal-600/80 dark:text-teal-400/80">
                    {formatSignedEur(item.netMonthly12Diff)}/mes (12)
                  </p>
                </div>

                <div className="rounded-xl bg-sky-50/70 p-3 dark:bg-sky-950/30">
                  <p className="text-[11px] text-sky-700 dark:text-sky-300">Incremento IRPF</p>
                  <p className="font-numeric mt-0.5 text-sm font-bold text-sky-700 dark:text-sky-300">
                    {formatSignedEur(item.withholdingAnnualDiff)}
                  </p>
                  <p className="font-numeric text-[11px] text-sky-600/80 dark:text-sky-400/80">
                    Tipo: {formatPct(item.result.withholding.withholdingRate)} (
                    {formatSignedPct(item.withholdingRateDiff)})
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50/70 p-3 dark:bg-amber-950/30">
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Incremento Seg. Social
                  </p>
                  <p className="font-numeric mt-0.5 text-sm font-bold text-amber-700 dark:text-amber-300">
                    {formatSignedEur(item.socialSecurityAnnualDiff)}
                  </p>
                  <p className="text-[11px] text-amber-600/80 dark:text-amber-400/80">
                    {item.result.socialSecurity.cappedAtMax ? 'Base máxima topada' : 'Cotización activa'}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-3 dark:border dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Neto por paga</p>
                  <p className="font-numeric mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    {formatEur(item.result.netPerPayment)}
                  </p>
                  <p className="font-numeric text-[11px] text-slate-400">
                    {formatEur(item.result.netMonthly12)}/mes (12)
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Gráfica comparativa de escenarios */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
            <TrendingUp className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Comparativa visual de escenarios salariales
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Salario neto anual, retención de IRPF y cotización a la Seguridad Social por escenario
            </p>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fill: axisColor, fontSize: 11 }}
                tickFormatter={formatEurCompact}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(value: number, name: string) => [
                  formatEur(value),
                  name === 'NetoAnual'
                    ? 'Salario neto anual'
                    : name === 'IRPF'
                      ? 'IRPF retenido'
                      : 'Seguridad Social',
                ]}
              />
              <Legend
                wrapperStyle={{ fontSize: '12px' }}
                formatter={(v) =>
                  v === 'NetoAnual'
                    ? 'Salario neto anual'
                    : v === 'IRPF'
                      ? 'IRPF retenido'
                      : 'Seguridad Social'
                }
              />
              <Bar dataKey="NetoAnual" stackId="a" fill="#10b981" maxBarSize={56} />
              <Bar dataKey="IRPF" stackId="a" fill="#0ea5e9" maxBarSize={56} />
              <Bar dataKey="SeguridadSocial" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
