import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Layers, Percent, PieChart as PieIcon, Wallet } from 'lucide-react';
import {
  calculateSalary,
  generateSalaryCurve,
  type CalculationResult,
} from '../engine';
import { formatEur, formatEurCompact, formatPct } from '../utils/format';

interface AnalyticsChartsProps {
  result: CalculationResult;
  isDark: boolean;
}

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({ result, isDark }) => {
  const curveData = useMemo(
    () => generateSalaryCurve(result.input),
    [result.input],
  );

  const distributionData = useMemo(
    () => [
      { name: 'Salario neto', value: result.netAnnualPayroll, color: '#10b981' },
      { name: 'IRPF retenido', value: result.withholding.withholdingAnnual, color: '#0ea5e9' },
      { name: 'Seguridad Social', value: result.socialSecurity.totalWorkerAnnual, color: '#f59e0b' },
    ],
    [result],
  );

  const paymentsComparison = useMemo(() => {
    const counts = new Set<number>([12, 14, result.input.numberOfPayments]);
    return Array.from(counts)
      .sort((a, b) => a - b)
      .map((n) => {
        const sim = calculateSalary({ ...result.input, numberOfPayments: n });
        return {
          name: `${n} pagas${n === result.input.numberOfPayments ? ' (actual)' : ''}`,
          BrutoPorPaga: sim.grossPerPayment,
          NetoPorPaga: sim.netPerPayment,
          DeduccionesPorPaga: sim.totalDeductionsPerPayment,
        };
      });
  }, [result.input]);

  const gridColor = isDark ? '#1c1c1c' : '#e2e8f0';
  const axisColor = isDark ? '#a3a3a3' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#000000' : '#ffffff',
    border: `1px solid ${isDark ? '#262626' : '#e2e8f0'}`,
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#ffffff' : '#0f172a',
    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25)',
  };

  return (
    <div className="animate-fade-up space-y-6">
      {/* Cabecera de sección */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Análisis visual y gráficas interactivas
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Proyecciones calculadas dinámicamente con tu perfil fiscal ({result.annualIrpf.regionName},{' '}
            {result.fiscalYearLabel})
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs dark:border-neutral-800 dark:bg-black">
          Salario analizado:{' '}
          <span className="font-numeric font-bold text-teal-600 dark:text-teal-400">
            {formatEur(result.grossAnnual)}
          </span>
        </div>
      </div>

      {/* Fila 1: Distribución del Bruto + Comparativa de Pagas */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Gráfica 1: Donut de distribución del salario bruto */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              <PieIcon className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Distribución del salario bruto anual
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Reparto exacto entre salario neto, retención de IRPF y Seguridad Social
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distributionData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={68}
                  outerRadius={102}
                  paddingAngle={3}
                  stroke="none"
                >
                  {distributionData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name: string) => [
                    `${formatEur(value)} (${formatPct((value / Math.max(1, result.grossAnnual)) * 100)})`,
                    name,
                  ]}
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  wrapperStyle={{ fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center dark:border-slate-800">
            {distributionData.map((d) => (
              <div key={d.name}>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {d.name}
                </p>
                <p className="font-numeric mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
                  {formatEur(d.value, 0)}
                </p>
                <p className="font-numeric text-[11px]" style={{ color: d.color }}>
                  {formatPct((d.value / Math.max(1, result.grossAnnual)) * 100, 1)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Gráfica 4: Diferencia entre pagas y salario mensual */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
              <Wallet className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Diferencia por número de pagas (12 vs. 14 pagas)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                El neto anual es idéntico ({formatEur(result.netAnnualPayroll, 0)}), pero cambia tu liquidez por paga
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={paymentsComparison} margin={{ top: 10, right: 20, left: 0, bottom: 4 }} barGap={4} barCategoryGap="22%">
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(v)} €`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name: string) => [
                    formatEur(value),
                    name === 'BrutoPorPaga'
                      ? 'Bruto / paga'
                      : name === 'NetoPorPaga'
                        ? 'Neto / paga'
                        : 'Deducciones / paga',
                  ]}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px' }}
                  formatter={(v) =>
                    v === 'BrutoPorPaga'
                      ? 'Bruto por paga'
                      : v === 'NetoPorPaga'
                        ? 'Neto por paga'
                        : 'Deducciones por paga'
                  }
                />
                <Bar dataKey="BrutoPorPaga" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="NetoPorPaga" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="DeduccionesPorPaga" fill="#0ea5e9" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Fila 2: Evolución del salario neto + Evolución del tipo efectivo IRPF */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Gráfica 2: Evolución Neto / IRPF / SS según Salario Bruto */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
              <BarChart3 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Evolución del salario neto según salario bruto
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Descomposición acumulada de neto, IRPF y Seguridad Social para tu perfil
              </p>
            </div>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={curveData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                <defs>
                  <linearGradient id="gradNet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="gradIrpf" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="gradSs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="grossAnnual"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickFormatter={formatEurCompact}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickFormatter={formatEurCompact}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelFormatter={(label) => `Salario bruto: ${formatEur(Number(label), 0)}`}
                  formatter={(value: number, name: string) => [
                    formatEur(value),
                    name === 'netAnnual'
                      ? 'Salario neto anual'
                      : name === 'irpfAnnual'
                        ? 'IRPF retenido'
                        : 'Seguridad Social',
                  ]}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px' }}
                  formatter={(v) =>
                    v === 'netAnnual'
                      ? 'Salario neto'
                      : v === 'irpfAnnual'
                        ? 'IRPF retenido'
                        : 'Seguridad Social'
                  }
                />
                <ReferenceLine
                  x={Math.round(result.grossAnnual)}
                  stroke="#0d9488"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="netAnnual"
                  stackId="1"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#gradNet)"
                />
                <Area
                  type="monotone"
                  dataKey="irpfAnnual"
                  stackId="1"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  fill="url(#gradIrpf)"
                />
                <Area
                  type="monotone"
                  dataKey="ssAnnual"
                  stackId="1"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  fill="url(#gradSs)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfica 3: Evolución del tipo efectivo de IRPF y retención */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
              <Percent className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Evolución del tipo efectivo de IRPF y carga total
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compara el % de retención en nómina, el % efectivo real de Renta y el % total de deducciones
              </p>
            </div>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curveData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="grossAnnual"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickFormatter={formatEurCompact}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickFormatter={(v) => `${v}%`}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelFormatter={(label) => `Salario bruto: ${formatEur(Number(label), 0)}`}
                  formatter={(value: number, name: string) => [
                    formatPct(value),
                    name === 'withholdingRate'
                      ? 'Retención nómina'
                      : name === 'effectiveAnnualIrpfRate'
                        ? `Tipo efectivo IRPF (${result.annualIrpf.regionName})`
                        : 'Total deducciones (IRPF + SS)',
                  ]}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px' }}
                  formatter={(v) =>
                    v === 'withholdingRate'
                      ? 'Retención nómina'
                      : v === 'effectiveAnnualIrpfRate'
                        ? 'Tipo efectivo IRPF anual'
                        : 'Total deducciones'
                  }
                />
                <ReferenceLine
                  x={Math.round(result.grossAnnual)}
                  stroke="#0d9488"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="withholdingRate"
                  stroke="#0ea5e9"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="effectiveAnnualIrpfRate"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  strokeDasharray="5 3"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="totalDeductionRate"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tabla desglose por tramos de base liquidable */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-neutral-900 dark:text-neutral-300">
            <Layers className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Desglose progresivo por tramos del IRPF anual ({result.annualIrpf.regionName})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Base liquidable general estimada:{' '}
              <span className="font-numeric font-semibold text-slate-800 dark:text-slate-200">
                {formatEur(result.annualIrpf.taxableBaseGeneral)}
              </span>{' '}
              (antes de minorar por mínimo personal/familiar o deducciones forales)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {result.annualIrpf.stateSlices.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Tarifa Estatal (art. 63 LIRPF)
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 dark:bg-neutral-950 dark:text-neutral-400">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Tramo</th>
                      <th className="px-3 py-2 text-right font-semibold">Tipo</th>
                      <th className="px-3 py-2 text-right font-semibold">Base gravada</th>
                      <th className="px-3 py-2 text-right font-semibold">Cuota</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                    {result.annualIrpf.stateSlices.map((s, idx) => (
                      <tr
                        key={idx}
                        className={
                          s.taxableAmount > 0
                            ? 'bg-white dark:bg-black'
                            : 'bg-slate-50/40 text-slate-400 dark:bg-black dark:text-neutral-600'
                        }
                      >
                        <td className="font-numeric px-3 py-2">
                          {formatEur(s.from, 0)} – {s.to === null ? '∞' : formatEur(s.to, 0)}
                        </td>
                        <td className="font-numeric px-3 py-2 text-right font-semibold">
                          {formatPct(s.rate * 100)}
                        </td>
                        <td className="font-numeric px-3 py-2 text-right">
                          {formatEur(s.taxableAmount)}
                        </td>
                        <td className="font-numeric px-3 py-2 text-right font-semibold">
                          {formatEur(s.taxAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className={result.annualIrpf.stateSlices.length === 0 ? 'lg:col-span-2' : ''}>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {result.annualIrpf.stateSlices.length > 0
                ? `Tarifa Autonómica (${result.annualIrpf.regionName})`
                : `Tarifa Foral (${result.annualIrpf.regionName})`}
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 dark:bg-neutral-950 dark:text-neutral-400">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Tramo</th>
                    <th className="px-3 py-2 text-right font-semibold">Tipo</th>
                    <th className="px-3 py-2 text-right font-semibold">Base gravada</th>
                    <th className="px-3 py-2 text-right font-semibold">Cuota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                  {result.annualIrpf.regionalSlices.map((s, idx) => (
                    <tr
                      key={idx}
                      className={
                        s.taxableAmount > 0
                          ? 'bg-white dark:bg-black'
                          : 'bg-slate-50/40 text-slate-400 dark:bg-black dark:text-neutral-600'
                      }
                    >
                      <td className="font-numeric px-3 py-2">
                        {formatEur(s.from, 0)} – {s.to === null ? '∞' : formatEur(s.to, 0)}
                      </td>
                      <td className="font-numeric px-3 py-2 text-right font-semibold">
                        {formatPct(s.rate * 100)}
                      </td>
                      <td className="font-numeric px-3 py-2 text-right">
                        {formatEur(s.taxableAmount)}
                      </td>
                      <td className="font-numeric px-3 py-2 text-right font-semibold">
                        {formatEur(s.taxAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
