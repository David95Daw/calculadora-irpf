import React from 'react';
import {
  BookOpen,
  CalendarCheck,
  ExternalLink,
  FileJson,
  Info,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import {
  getAvailableFiscalYears,
  getFiscalYearConfig,
  type CalculationResult,
} from '../engine';
import { formatEur, formatPct } from '../utils/format';

interface RegulationsViewProps {
  result: CalculationResult;
  onSelectYear: (year: number) => void;
}

export const RegulationsView: React.FC<RegulationsViewProps> = ({
  result,
  onSelectYear,
}) => {
  const years = getAvailableFiscalYears();
  const cfg = getFiscalYearConfig(result.fiscalYear);
  const region = cfg.irpf.regions[result.input.region];

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Normativa fiscal, parámetros y fuentes oficiales
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Transparencia total: cada parámetro fiscal se lee de archivos JSON versionados por ejercicio ({`fiscal/${cfg.year}.json`}).
          </p>
        </div>

        <div className="flex gap-1.5 rounded-xl border border-slate-200 bg-white p-1 dark:border-neutral-800 dark:bg-black">
          {years.map((y) => (
            <button
              key={y.year}
              type="button"
              onClick={() => onSelectYear(y.year)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                y.year === cfg.year
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {y.year}
            </button>
          ))}
        </div>
      </div>

      {/* Estado del ejercicio y fuentes */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarCheck className="h-4.5 w-4.5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">{cfg.label}</h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                cfg.status === 'oficial'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
              }`}
            >
              {cfg.status === 'oficial' ? 'Normativa oficial' : 'Vigente · Pend. Orden'}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {cfg.statusNote}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-slate-50 p-3 dark:border dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">SMI anual referencia</p>
              <p className="font-numeric mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                {formatEur(cfg.smiAnnual, 0)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:border dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Última revisión JSON</p>
              <p className="font-numeric mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                {cfg.lastUpdated}
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            {cfg.notes.map((n, i) => (
              <li key={i} className="flex items-start gap-2">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                <span>{n}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
          <div className="mb-3 flex items-center gap-2">
            <BookOpen className="h-4.5 w-4.5 text-sky-600 dark:text-sky-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Fuentes oficiales consultadas
            </h2>
          </div>

          <div className="space-y-2.5">
            {cfg.sources.map((src, i) => (
              <a
                key={i}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 transition hover:border-teal-400 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-teal-600"
              >
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{src.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {src.reference}
                  </p>
                </div>
                <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              </a>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-sky-200/80 bg-sky-50/60 p-3 text-xs text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200">
            <div className="flex items-center gap-1.5 font-bold">
              <FileJson className="h-3.5 w-3.5" />
              <span>Actualización anual sin modificar el motor</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed">
              Para incorporar el ejercicio 2028 o actualizar una tarifa autonómica, añade o edita el archivo{' '}
              <code className="rounded bg-white/70 px-1 py-0.5 font-mono dark:bg-neutral-900">
                fiscal/2028.json
              </code>
              ; el motor detecta automáticamente cualquier JSON nuevo al compilar.
            </p>
          </div>
        </div>
      </div>

      {/* Tabla bases de cotización SS + Cuota de solidaridad */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Bases y tipos de Seguridad Social ({cfg.year})
            </h2>
          </div>
          <span className="font-numeric text-xs font-semibold text-amber-700 dark:text-amber-400">
            MEI trabajador: {formatPct(cfg.socialSecurity.workerRates.mei * 100)} · Empresa:{' '}
            {formatPct(cfg.socialSecurity.employerRates.mei * 100)}
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 dark:bg-neutral-950 dark:text-neutral-400">
              <tr>
                <th className="px-3 py-2 font-semibold">Grupo</th>
                <th className="px-3 py-2 font-semibold">Categoría profesional</th>
                <th className="px-3 py-2 text-right font-semibold">Base mínima</th>
                <th className="px-3 py-2 text-right font-semibold">Base máxima</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {cfg.socialSecurity.groups.map((g) => (
                <tr
                  key={g.id}
                  className={
                    g.id === result.input.contributionGroup
                      ? 'bg-teal-50/50 font-semibold dark:bg-teal-950/30'
                      : ''
                  }
                >
                  <td className="font-numeric px-3 py-2">Grupo {g.id}</td>
                  <td className="px-3 py-2 text-slate-800 dark:text-slate-200">{g.name}</td>
                  <td className="font-numeric px-3 py-2 text-right">
                    {formatEur(g.minBase)} / {g.period === 'monthly' ? 'mes' : 'día'}
                  </td>
                  <td className="font-numeric px-3 py-2 text-right">
                    {formatEur(g.maxBase)} / {g.period === 'monthly' ? 'mes' : 'día'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Cuota de solidaridad */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {cfg.socialSecurity.solidarity.brackets.map((b, i) => (
            <div
              key={i}
              className="rounded-xl border border-amber-200/70 bg-amber-50/50 p-3 text-xs dark:border-amber-900/40 dark:bg-amber-950/20"
            >
              <p className="font-bold text-amber-900 dark:text-amber-200">
                Solidaridad Tramo {i + 1}
              </p>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                {i === 0
                  ? 'Hasta +10 % sobre base máxima'
                  : i === 1
                    ? 'Del +10 % al +50 % sobre base máxima'
                    : 'Superior al +50 % sobre base máxima'}
              </p>
              <p className="font-numeric mt-1.5 font-bold text-slate-900 dark:text-white">
                Total {formatPct(b.totalRate * 100)} · Trabajador {formatPct(b.workerRate * 100)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Particularidades del territorio activo + Limitaciones */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Territorio seleccionado: {region.name}
          </h2>
          <p className="mt-1 text-xs font-medium text-teal-700 dark:text-teal-400">
            {region.legalReference}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {region.particularities}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/70 bg-rose-50/40 p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
          <div className="mb-2 flex items-center gap-2 text-rose-800 dark:text-rose-300">
            <ShieldAlert className="h-4.5 w-4.5" />
            <h2 className="text-sm font-bold">Limitaciones de la estimación</h2>
          </div>
          <ul className="space-y-1.5 text-xs leading-relaxed text-rose-900/90 dark:text-rose-200/90">
            {result.limitations.map((lim, i) => (
              <li key={i}>• {lim}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
