import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Layers, PieChart as PieIcon, Wallet } from 'lucide-react';
import type { CryptoTaxReport } from '../../engine/crypto';
import { formatEur, formatEurCompact } from '../../utils/format';

interface CryptoChartsPanelProps {
  report: CryptoTaxReport;
  isDark: boolean;
}

export const CryptoChartsPanel: React.FC<CryptoChartsPanelProps> = ({ report, isDark }) => {
  const assetChartData = useMemo(
    () =>
      report.casillas.disposalsGroupedByAsset.map((g) => ({
        asset: g.asset,
        Resultado: g.netGainLossEur,
      })),
    [report],
  );

  const originDonutData = useMemo(() => {
    const items = [
      { name: 'Ganancias ventas/permutas', value: report.totalGainsEur, color: '#10b981' },
      { name: 'Staking / Earn (0027)', value: report.totalStakingEur, color: '#0ea5e9' },
      { name: 'Airdrops / Premios (0304)', value: report.totalAirdropsEur, color: '#6366f1' },
    ].filter((x) => x.value > 0);
    return items;
  }, [report]);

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
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Ganancia / pérdida por moneda */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-neutral-800 dark:bg-black">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-4.5 w-4.5 text-teal-600 dark:text-teal-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Resultado neto por criptomoneda ({report.fiscalYear})
            </h3>
          </div>
          {assetChartData.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">
              Sin transmisiones en {report.fiscalYear}.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={assetChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="asset" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 11 }} tickFormatter={formatEurCompact} axisLine={false} tickLine={false} />
                  <ReferenceLine y={0} stroke={axisColor} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v: number) => [formatEur(v), 'Ganancia / Pérdida']}
                  />
                  <Bar dataKey="Resultado" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {assetChartData.map((entry) => (
                      <Cell
                        key={entry.asset}
                        fill={entry.Resultado >= 0 ? '#10b981' : '#f43f5e'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Composición por origen de rendimientos */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-neutral-800 dark:bg-black">
          <div className="mb-4 flex items-center gap-2">
            <PieIcon className="h-4.5 w-4.5 text-sky-600 dark:text-sky-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Origen de los rendimientos cripto positivos
            </h3>
          </div>
          {originDonutData.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">
              Sin rendimientos positivos registrados en {report.fiscalYear}.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={originDonutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={90}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {originDonutData.map((e) => (
                      <Cell key={e.name} fill={e.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v: number, name: string) => [formatEur(v), name]}
                  />
                  <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Evolución mensual */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-neutral-800 dark:bg-black">
        <div className="mb-4 flex items-center gap-2">
          <Layers className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Evolución mensual de resultados realizados ({report.fiscalYear})
          </h3>
        </div>
        <div className="h-68 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={report.monthlySummary} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: axisColor, fontSize: 11 }} tickFormatter={formatEurCompact} axisLine={false} tickLine={false} />
              <ReferenceLine y={0} stroke={axisColor} />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(v: number, name: string) => [
                  formatEur(v),
                  name === 'disposalsNetEur'
                    ? 'Ventas/Permutas (1800)'
                    : name === 'stakingEur'
                      ? 'Staking (0027)'
                      : 'Airdrops/Premios (0304)',
                ]}
              />
              <Legend
                wrapperStyle={{ fontSize: '11px' }}
                formatter={(v) =>
                  v === 'disposalsNetEur'
                    ? 'Ventas y permutas'
                    : v === 'stakingEur'
                      ? 'Staking (0027)'
                      : 'Airdrops / Premios (0304)'
                }
              />
              <Bar dataKey="disposalsNetEur" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={26} />
              <Bar dataKey="stakingEur" fill="#0ea5e9" radius={[4, 4, 0, 0]} maxBarSize={26} />
              <Bar dataKey="airdropsEur" fill="#6366f1" radius={[4, 4, 0, 0]} maxBarSize={26} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Cartera remanente FIFO */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-neutral-800 dark:bg-black">
        <div className="mb-3 flex items-center gap-2">
          <Wallet className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Cartera remanente FIFO a 31/12/{report.fiscalYear} (coste de adquisición pendiente)
          </h3>
        </div>
        {report.remainingPortfolio.length === 0 ? (
          <p className="text-xs text-slate-400">Sin saldo remanente en lotes FIFO.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 dark:bg-neutral-950 dark:text-neutral-400">
                <tr>
                  <th className="px-3 py-2">Moneda</th>
                  <th className="px-3 py-2 text-right">Cantidad remanente</th>
                  <th className="px-3 py-2 text-right">Coste medio unitario FIFO</th>
                  <th className="px-3 py-2 text-right">Coste total pendiente</th>
                  <th className="px-3 py-2">Exchanges origen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                {report.remainingPortfolio.map((h) => (
                  <tr key={h.asset} className="bg-white dark:bg-black">
                    <td className="px-3 py-2 font-bold text-slate-900 dark:text-white">{h.asset}</td>
                    <td className="font-numeric px-3 py-2 text-right">{h.quantity.toFixed(6)}</td>
                    <td className="font-numeric px-3 py-2 text-right">
                      {formatEur(h.averageUnitCostEur)}
                    </td>
                    <td className="font-numeric px-3 py-2 text-right font-bold text-teal-700 dark:text-teal-400">
                      {formatEur(h.totalCostBasisEur)}
                    </td>
                    <td className="px-3 py-2 uppercase text-slate-500 dark:text-neutral-400">
                      {h.exchanges.join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
