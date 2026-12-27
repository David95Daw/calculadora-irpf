import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileDown,
  Info,
  Landmark,
  Scale,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { CalculationResult } from '../engine';
import { formatEur, formatPct, formatSignedEur } from '../utils/format';

interface ResultsDashboardProps {
  result: CalculationResult;
  highlightPulse: boolean;
  onSaveSimulation: () => void;
  onExportPdf: () => void;
  onNavigate: (tab: 'charts' | 'raises' | 'history' | 'regulations') => void;
}

export const ResultsDashboard: React.FC<ResultsDashboardProps> = ({
  result,
  highlightPulse,
  onSaveSimulation,
  onExportPdf,
  onNavigate,
}) => {
  const [auditOpen, setAuditOpen] = useState(false);

  const grossSafe = Math.max(1, result.grossAnnual);
  const netShare = Math.min(100, (result.netAnnualPayroll / grossSafe) * 100);
  const irpfShare = Math.min(100, (result.withholding.withholdingAnnual / grossSafe) * 100);
  const ssShare = Math.min(100, (result.socialSecurity.totalWorkerAnnual / grossSafe) * 100);

  const rentaTone =
    result.annualIrpf.rentaOutcome === 'a_devolver'
      ? {
          badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300',
          border: 'border-emerald-200 dark:border-neutral-800',
          label: 'Estimación: A devolver',
          amountText: formatEur(Math.abs(result.annualIrpf.estimatedRentaDifference)),
        }
      : result.annualIrpf.rentaOutcome === 'a_ingresar'
        ? {
            badge: 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300',
            border: 'border-rose-200 dark:border-neutral-800',
            label: 'Estimación: A ingresar',
            amountText: formatEur(result.annualIrpf.estimatedRentaDifference),
          }
        : {
            badge: 'bg-slate-100 text-slate-700 dark:bg-neutral-900 dark:text-neutral-300',
            border: 'border-slate-200 dark:border-neutral-800',
            label: 'Resultado ajustado / neutro',
            amountText: formatSignedEur(result.annualIrpf.estimatedRentaDifference),
          };

  return (
    <div id="results-anchor" className="space-y-4">
      {/* HERO CARD PRINCIPAL (claro en modo claro, negro puro OLED en modo oscuro) */}
      <div
        className={`relative overflow-hidden rounded-3xl border border-teal-200/80 bg-gradient-to-br from-white via-teal-50/40 to-sky-50/50 p-6 text-slate-900 shadow-sm dark:border-neutral-800 dark:bg-black dark:from-black dark:via-black dark:to-black dark:text-white ${
          highlightPulse ? 'pulse-highlight' : ''
        }`}
      >
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-teal-400/15 blur-3xl dark:bg-teal-500/10" />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-200/80 bg-teal-50 px-3 py-1 text-[11px] font-semibold text-teal-800 dark:border-neutral-800 dark:bg-neutral-950 dark:text-teal-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {result.fiscalYearLabel} · {result.annualIrpf.regionName}
            </div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              Salario neto por paga ({result.input.numberOfPayments} pagas)
            </p>
            <div className="font-numeric mt-1 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl dark:text-white">
              {formatEur(result.netPerPayment)}
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-neutral-400">
              Equivalente en 12 meses:{' '}
              <span className="font-numeric font-bold text-teal-700 dark:text-emerald-400">
                {formatEur(result.netMonthly12)}/mes
              </span>{' '}
              · Neto anual:{' '}
              <span className="font-numeric font-bold text-slate-900 dark:text-white">
                {formatEur(result.netAnnualPayroll)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onSaveSimulation}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-teal-400 hover:text-teal-700 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-200 dark:hover:border-neutral-600"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Guardar
            </button>
            <button
              type="button"
              onClick={onExportPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-500 dark:bg-teal-500 dark:text-black dark:hover:bg-teal-400"
            >
              <FileDown className="h-3.5 w-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/* Barra visual de distribución del salario bruto */}
        <div className="relative mt-6">
          <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600 dark:text-neutral-400">
            <span>Distribución del salario bruto ({formatEur(result.grossAnnual)})</span>
            <span className="font-numeric font-bold text-teal-700 dark:text-emerald-400">
              {formatPct(netShare, 1)} neto
            </span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-neutral-900">
            <div
              style={{ width: `${netShare}%` }}
              className="bg-emerald-500 transition-all duration-500 dark:bg-emerald-400"
              title={`Salario neto: ${formatEur(result.netAnnualPayroll)}`}
            />
            <div
              style={{ width: `${irpfShare}%` }}
              className="bg-sky-500 transition-all duration-500 dark:bg-sky-400"
              title={`IRPF retenido: ${formatEur(result.withholding.withholdingAnnual)}`}
            />
            <div
              style={{ width: `${ssShare}%` }}
              className="bg-amber-500 transition-all duration-500 dark:bg-amber-400"
              title={`Seguridad Social: ${formatEur(result.socialSecurity.totalWorkerAnnual)}`}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-600 dark:text-neutral-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
              Neto ({formatPct(netShare, 1)})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-500 dark:bg-sky-400" />
              IRPF retenido ({formatPct(irpfShare, 2)})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400" />
              Seguridad Social ({formatPct(ssShare, 2)})
            </span>
          </div>
        </div>
      </div>

      {/* GRID DE TARJETAS KPI COMPLETAS (SECCIÓN 8) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Tarjeta Bruto */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-black">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
              Salario bruto
            </span>
            <Wallet className="h-4 w-4 text-slate-400 dark:text-neutral-500" />
          </div>
          <div className="font-numeric mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatEur(result.grossAnnual)}
            <span className="ml-1 text-xs font-medium text-slate-400 dark:text-neutral-500">/año</span>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-600 dark:border-neutral-800 dark:text-neutral-300">
            <span>Por paga ({result.input.numberOfPayments})</span>
            <span className="font-numeric font-semibold">{formatEur(result.grossPerPayment)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-neutral-400">
            <span>Mensual (12 meses)</span>
            <span className="font-numeric font-semibold">{formatEur(result.grossMonthly12)}</span>
          </div>
        </div>

        {/* Tarjeta Retención IRPF en nómina */}
        <div className="rounded-2xl border border-sky-200/80 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-black">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sky-700 dark:text-sky-400">
              Retención IRPF (nómina)
            </span>
            <span className="font-numeric rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700 dark:bg-neutral-900 dark:text-sky-400">
              {formatPct(result.withholding.withholdingRate)}
            </span>
          </div>
          <div className="font-numeric mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            −{formatEur(result.withholding.withholdingAnnual)}
            <span className="ml-1 text-xs font-medium text-slate-400 dark:text-neutral-500">/año</span>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-600 dark:border-neutral-800 dark:text-neutral-300">
            <span>IRPF por paga ({result.input.numberOfPayments})</span>
            <span className="font-numeric font-semibold text-sky-700 dark:text-sky-400">
              −{formatEur(result.withholding.withholdingPerPayment)}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-neutral-400">
            <span>Mensual equiv. (12)</span>
            <span className="font-numeric font-semibold">
              −{formatEur(result.withholding.withholdingMonthly12)}
            </span>
          </div>
        </div>

        {/* Tarjeta Seguridad Social */}
        <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-black">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              Seguridad Social trabajador
            </span>
            <span className="font-numeric rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:bg-neutral-900 dark:text-amber-400">
              {formatPct(result.socialSecurity.effectiveWorkerRate)}
            </span>
          </div>
          <div className="font-numeric mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            −{formatEur(result.socialSecurity.totalWorkerAnnual)}
            <span className="ml-1 text-xs font-medium text-slate-400 dark:text-neutral-500">/año</span>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-600 dark:border-neutral-800 dark:text-neutral-300">
            <span>Cotización por paga</span>
            <span className="font-numeric font-semibold text-amber-700 dark:text-amber-400">
              −{formatEur(result.socialSecurity.totalWorkerPerPayment)}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-neutral-400">
            <span>MEI + Solidaridad</span>
            <span className="font-numeric font-semibold">
              {formatEur(result.socialSecurity.mei + result.socialSecurity.solidarityTotal)}/año
            </span>
          </div>
        </div>

        {/* Tarjeta Total Deducciones */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-black">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
              Total deducciones
            </span>
            <span className="font-numeric rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-neutral-900 dark:text-neutral-300">
              {formatPct(result.effectiveTotalDeductionRate)}
            </span>
          </div>
          <div className="font-numeric mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            −{formatEur(result.totalDeductionsAnnual)}
            <span className="ml-1 text-xs font-medium text-slate-400 dark:text-neutral-500">/año</span>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-600 dark:border-neutral-800 dark:text-neutral-300">
            <span>Deducciones por paga</span>
            <span className="font-numeric font-semibold">
              −{formatEur(result.totalDeductionsPerPayment)}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-neutral-400">
            <span>Tipo marginal combinado IRPF</span>
            <span className="font-numeric font-semibold">
              {formatPct(result.annualIrpf.marginalCombinedRate)}
            </span>
          </div>
        </div>
      </div>

      {/* BLOQUE CRÍTICO: RETENCIÓN EN NÓMINA VS DECLARACIÓN ANUAL DE LA RENTA */}
      <div
        className={`rounded-2xl border bg-white p-5 shadow-xs dark:bg-black ${rentaTone.border}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-neutral-900 dark:text-indigo-400">
              <Scale className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Retención de nómina vs. Declaración de la Renta estimada
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                La retención es un anticipo mensual; la cuota anual definitiva aplica tu tarifa de{' '}
                <strong className="text-slate-700 dark:text-neutral-200">
                  {result.annualIrpf.regionName}
                </strong>
                .
              </p>
            </div>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${rentaTone.badge}`}>
            {rentaTone.label}: <span className="font-numeric">{rentaTone.amountText}</span>
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3 dark:border dark:border-neutral-800 dark:bg-neutral-950">
            <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
              IRPF retenido en nómina
            </p>
            <p className="font-numeric mt-1 text-lg font-bold text-sky-700 dark:text-sky-400">
              {formatEur(result.withholding.withholdingAnnual)}
            </p>
            <p className="font-numeric whitespace-nowrap text-[11px] text-slate-500 dark:text-neutral-400">
              Tipo nómina: {formatPct(result.withholding.withholdingRate)}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-3 dark:border dark:border-neutral-800 dark:bg-neutral-950">
            <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
              Cuota definitiva IRPF anual
            </p>
            <p className="font-numeric mt-1 text-lg font-bold text-indigo-700 dark:text-indigo-400">
              {formatEur(result.annualIrpf.estimatedAnnualTaxQuota)}
            </p>
            <p className="font-numeric whitespace-nowrap text-[11px] text-slate-500 dark:text-neutral-400">
              Tipo efectivo: {formatPct(result.annualIrpf.effectiveAnnualIrpfRate)}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-3 dark:border dark:border-neutral-800 dark:bg-neutral-950">
            <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
              Neto anual tras la Renta
            </p>
            <p className="font-numeric mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400">
              {formatEur(result.netAnnualAfterRenta)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-neutral-400">
              {result.annualIrpf.likelyObligedToFileSinglePayer
                ? `Obligado (> ${formatEur(result.annualIrpf.obligationThresholdSinglePayer, 0)})`
                : `Umbral 1 pagador: ${formatEur(result.annualIrpf.obligationThresholdSinglePayer, 0)}`}
            </p>
          </div>
        </div>

        {/* Explicaciones de la diferencia */}
        <div className="mt-3.5 space-y-1.5 rounded-xl bg-slate-50/80 p-3 text-xs leading-relaxed text-slate-600 dark:border dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
          {result.annualIrpf.explanationNotes.map((note, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
              <span>{note}</span>
            </div>
          ))}
        </div>
      </div>

      {/* DESGLOSE SEGURIDAD SOCIAL */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-black">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Desglose de Seguridad Social ({result.fiscalYear})
            </h3>
          </div>
          {result.socialSecurity.cappedAtMax && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              Base topada al máximo
            </span>
          )}
          {result.socialSecurity.flooredAtMin && (
            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
              Base mínima aplicada
            </span>
          )}
        </div>

        {!result.socialSecurity.applies ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {result.socialSecurity.reason}
          </p>
        ) : (
          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>Base anual de cotización (Grupo {result.socialSecurity.groupId})</span>
              <span className="font-numeric font-semibold text-slate-900 dark:text-slate-100">
                {formatEur(result.socialSecurity.annualContributionBase)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>
                Contingencias comunes ({formatPct(result.socialSecurity.contingenciasComunesRate * 100)})
              </span>
              <span className="font-numeric font-medium">
                {formatEur(result.socialSecurity.contingenciasComunes)}
              </span>
            </div>
            {result.socialSecurity.desempleoRate > 0 && (
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Desempleo ({formatPct(result.socialSecurity.desempleoRate * 100)})</span>
                <span className="font-numeric font-medium">
                  {formatEur(result.socialSecurity.desempleo)}
                </span>
              </div>
            )}
            {result.socialSecurity.formacionProfesionalRate > 0 && (
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>
                  Formación profesional ({formatPct(result.socialSecurity.formacionProfesionalRate * 100)})
                </span>
                <span className="font-numeric font-medium">
                  {formatEur(result.socialSecurity.formacionProfesional)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>
                Mecanismo de Equidad Intergeneracional — MEI ({formatPct(result.socialSecurity.meiRate * 100)})
              </span>
              <span className="font-numeric font-medium">
                {formatEur(result.socialSecurity.mei)}
              </span>
            </div>

            {result.socialSecurity.solidarityTiers.length > 0 && (
              <div className="mt-2 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 dark:border-amber-900/50 dark:bg-amber-950/30">
                <div className="flex justify-between font-semibold text-amber-900 dark:text-amber-200">
                  <span>Cotización adicional de solidaridad (DT 42ª LGSS)</span>
                  <span className="font-numeric">
                    {formatEur(result.socialSecurity.solidarityTotal)}
                  </span>
                </div>
                <div className="mt-1.5 space-y-1 text-[11px] text-amber-800/90 dark:text-amber-300/90">
                  {result.socialSecurity.solidarityTiers.map((t) => (
                    <div key={t.tier} className="flex justify-between">
                      <span>
                        {t.label} ({formatPct(t.workerRate * 100)} s/ {formatEur(t.excessAmount)})
                      </span>
                      <span className="font-numeric font-semibold">{formatEur(t.workerAmount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result.input.employmentStatus === 'activo' && (
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span>Coste salarial total orientativo empresa (sin AT/EP)</span>
                <span className="font-numeric font-semibold text-slate-700 dark:text-slate-200">
                  {formatEur(result.socialSecurity.totalCompanyCostAnnual)}/año
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* AUDITORÍA TÉCNICA DEL CÁLCULO AEAT / FORAL (DESPLEGABLE) */}
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-neutral-800 dark:bg-black">
        <button
          type="button"
          onClick={() => setAuditOpen((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div className="flex items-center gap-2">
            <Landmark className="h-4.5 w-4.5 text-teal-600 dark:text-teal-400" />
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              Detalle técnico del algoritmo fiscal (AEAT / Foral)
            </span>
          </div>
          {auditOpen ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {auditOpen && (
          <div className="animate-fade-up space-y-3 border-t border-slate-100 px-5 py-4 text-xs dark:border-neutral-800">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 dark:border dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-slate-500 dark:text-neutral-400">Límite excluyente art. 81</span>
                <span className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {formatEur(result.withholding.exclusionLimitApplied)}
                </span>
              </div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 dark:border dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-slate-500 dark:text-neutral-400">Gastos deducibles totales</span>
                <span className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {formatEur(result.withholding.totalDeductibleExpenses)}
                </span>
              </div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 dark:border dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-slate-500 dark:text-neutral-400">Reducción trabajo (art. 20)</span>
                <span className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {formatEur(result.withholding.workIncomeReductionArt20)}
                </span>
              </div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 dark:border dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-slate-500 dark:text-neutral-400">Base de retención</span>
                <span className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {formatEur(result.withholding.withholdingBase)}
                </span>
              </div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 dark:border dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-slate-500 dark:text-neutral-400">Mínimo personal/familiar estatal</span>
                <span className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {formatEur(result.withholding.minimums.total)}
                </span>
              </div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 dark:border dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-slate-500 dark:text-neutral-400">Cuota estatal / autonómica anual</span>
                <span className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {formatEur(result.annualIrpf.stateNetQuota)} /{' '}
                  {formatEur(result.annualIrpf.regionalNetQuota)}
                </span>
              </div>
            </div>

            {result.withholding.notes.length > 0 && (
              <div className="space-y-1 rounded-xl bg-teal-50/70 p-3 text-teal-900 dark:border dark:border-neutral-800 dark:bg-neutral-950 dark:text-teal-300">
                {result.withholding.notes.map((n, i) => (
                  <p key={i}>• {n}</p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ACCESOS RÁPIDOS A GRÁFICAS Y SIMULADOR */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onNavigate('charts')}
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-teal-400 hover:bg-teal-50/40 dark:border-neutral-800 dark:bg-black dark:hover:border-teal-600 dark:hover:bg-neutral-950"
        >
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-4.5 w-4.5 text-teal-600 dark:text-teal-400" />
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Ver gráficas interactivas
              </p>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                Curvas de salario neto, tipo efectivo y pagas
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('raises')}
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-sky-400 hover:bg-sky-50/40 dark:border-neutral-800 dark:bg-black dark:hover:border-sky-600 dark:hover:bg-neutral-950"
        >
          <div className="flex items-center gap-2.5">
            <TrendingUp className="h-4.5 w-4.5 text-sky-600 dark:text-sky-400" />
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Simular subida salarial
              </p>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                Compara 2 o más salarios y aprovechamiento real
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </button>
      </div>
    </div>
  );
};
