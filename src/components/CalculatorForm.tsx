import React, { useState } from 'react';
import {
  Accessibility,
  AlertCircle,
  AlertTriangle,
  Briefcase,
  Calculator,
  Coins,
  MapPin,
  RotateCcw,
  Users,
} from 'lucide-react';
import {
  getAvailableFiscalYears,
  getContributionGroups,
  getRegionConfig,
  getRegionsList,
  type CalculatorInput,
  type ContractType,
  type ContributionGroupId,
  type DisabilityGrade,
  type EmploymentStatus,
  type FamilySituation,
  type RegionId,
  type SalaryInputMode,
  type ValidationResult,
} from '../engine';
import {
  CONTRACT_TYPE_LABELS,
  DISABILITY_GRADE_LABELS,
  EMPLOYMENT_STATUS_LABELS,
  FAMILY_SITUATION_LABELS,
  formatEur,
} from '../utils/format';
import {
  EuroInput,
  InfoTooltip,
  SectionCard,
  StepperField,
  ToggleSwitch,
} from './ui/FieldPrimitives';

interface CalculatorFormProps {
  input: CalculatorInput;
  validation: ValidationResult;
  onChange: (updater: (prev: CalculatorInput) => CalculatorInput) => void;
  onCalculate: () => void;
  onReset: () => void;
}

const QUICK_SALARIES = [18000, 25000, 32000, 45000, 65000, 90000];

export const CalculatorForm: React.FC<CalculatorFormProps> = ({
  input,
  validation,
  onChange,
  onCalculate,
  onReset,
}) => {
  const [salaryMode, setSalaryMode] = useState<SalaryInputMode>('annual');
  const [customPaymentsOpen, setCustomPaymentsOpen] = useState(
    input.numberOfPayments !== 12 && input.numberOfPayments !== 14,
  );
  const [showAscendants, setShowAscendants] = useState(
    input.ascendantsUnder65Disabled + input.ascendants65to74 + input.ascendants75Plus > 0,
  );

  const fiscalYears = getAvailableFiscalYears();
  const regions = getRegionsList(input.fiscalYear);
  const activeRegion = getRegionConfig(input.fiscalYear, input.region);
  const groups = getContributionGroups(input.fiscalYear);
  const selectedGroup = groups.find((g) => g.id === input.contributionGroup) ?? groups[0];

  const totalAscendants =
    input.ascendantsUnder65Disabled + input.ascendants65to74 + input.ascendants75Plus;

  const displayedSalaryValue =
    salaryMode === 'annual'
      ? input.grossAnnualSalary
      : salaryMode === 'monthly_per_payment'
        ? Math.round((input.grossAnnualSalary / input.numberOfPayments) * 100) / 100
        : Math.round((input.grossAnnualSalary / 12) * 100) / 100;

  const handleSalaryValueChange = (val: number) => {
    onChange((prev) => {
      const nextAnnual =
        salaryMode === 'annual'
          ? val
          : salaryMode === 'monthly_per_payment'
            ? Math.round(val * prev.numberOfPayments * 100) / 100
            : Math.round(val * 12 * 100) / 100;
      return { ...prev, grossAnnualSalary: nextAnnual };
    });
  };

  const handlePaymentsPreset = (mode: '12' | '14' | 'custom') => {
    if (mode === '12') {
      setCustomPaymentsOpen(false);
      onChange((prev) => ({ ...prev, numberOfPayments: 12 }));
    } else if (mode === '14') {
      setCustomPaymentsOpen(false);
      onChange((prev) => ({ ...prev, numberOfPayments: 14 }));
    } else {
      setCustomPaymentsOpen(true);
      if (input.numberOfPayments === 12 || input.numberOfPayments === 14) {
        onChange((prev) => ({ ...prev, numberOfPayments: 15 }));
      }
    }
  };

  const handleChildrenChange = (count: number) => {
    onChange((prev) => {
      const clampedUnder3 = Math.min(prev.childrenUnder3, count);
      const d33 = Math.min(prev.childrenDisability.grade33to64NoAssistance, count);
      const d33a = Math.min(prev.childrenDisability.grade33to64WithAssistance, count - d33);
      const d65 = Math.min(prev.childrenDisability.grade65Plus, count - d33 - d33a);
      return {
        ...prev,
        childrenUnder25: count,
        childrenUnder3: clampedUnder3,
        childrenExclusive: count === 0 ? false : prev.childrenExclusive,
        childrenDisability: {
          grade33to64NoAssistance: d33,
          grade33to64WithAssistance: d33a,
          grade65Plus: d65,
        },
      };
    });
  };

  const handleFamilySituationChange = (situation: FamilySituation) => {
    onChange((prev) => ({
      ...prev,
      familySituation: situation,
      // Situación 1 (monoparental) implica hijos en exclusiva habitualmente
      childrenExclusive:
        situation === 'situacion_1' && prev.childrenUnder25 > 0 ? true : prev.childrenExclusive,
      childrenUnder25:
        situation === 'situacion_1' && prev.childrenUnder25 === 0 ? 1 : prev.childrenUnder25,
    }));
  };

  const handleAscendantsUpdate = (
    patch: Partial<
      Pick<CalculatorInput, 'ascendantsUnder65Disabled' | 'ascendants65to74' | 'ascendants75Plus'>
    >,
  ) => {
    onChange((prev) => {
      const next = { ...prev, ...patch };
      const total = next.ascendantsUnder65Disabled + next.ascendants65to74 + next.ascendants75Plus;
      const d33 = Math.min(prev.ascendantsDisability.grade33to64NoAssistance, total);
      const d33a = Math.min(prev.ascendantsDisability.grade33to64WithAssistance, total - d33);
      const d65 = Math.min(prev.ascendantsDisability.grade65Plus, total - d33 - d33a);
      return {
        ...next,
        ascendantsDisability: {
          grade33to64NoAssistance: d33,
          grade33to64WithAssistance: d33a,
          grade65Plus: d65,
        },
      };
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onCalculate();
      }}
      className="space-y-4"
    >
      {/* 1. DATOS ECONÓMICOS */}
      <SectionCard
        icon={<Coins className="h-4.5 w-4.5" />}
        title="Datos económicos"
        subtitle="Retribución bruta, pagas y ejercicio fiscal aplicable"
        badge={`Ejercicio ${input.fiscalYear}`}
      >
        {/* Modo de entrada anual / mensual */}
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:border dark:border-neutral-800 dark:bg-neutral-950">
          {(
            [
              { id: 'annual', label: 'Bruto anual' },
              { id: 'monthly_per_payment', label: `Por paga (${input.numberOfPayments})` },
              { id: 'monthly_12', label: 'Mensual (12)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSalaryMode(tab.id)}
              className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-all ${
                salaryMode === tab.id
                  ? 'bg-white text-teal-700 shadow-xs dark:bg-neutral-900 dark:text-teal-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <EuroInput
          id="salary-input"
          label={
            salaryMode === 'annual'
              ? 'Salario bruto anual'
              : salaryMode === 'monthly_per_payment'
                ? `Salario bruto por paga (${input.numberOfPayments} pagas)`
                : 'Salario bruto mensual equivalente (12 meses)'
          }
          value={displayedSalaryValue}
          onChange={handleSalaryValueChange}
          decimals={salaryMode === 'annual' ? 0 : 2}
          tooltip="Introduce tu retribución bruta antes de impuestos y Seguridad Social. Si introduces el importe mensual, el salario bruto anual se calcula automáticamente."
        />

        {salaryMode !== 'annual' && (
          <div className="flex items-center justify-between rounded-xl bg-teal-50/70 px-3 py-2 text-xs text-teal-800 dark:bg-teal-950/40 dark:text-teal-300">
            <span>Salario bruto anual calculado automáticamente:</span>
            <span className="font-numeric font-bold">{formatEur(input.grossAnnualSalary)}</span>
          </div>
        )}

        {/* Atajos rápidos de salario */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_SALARIES.map((amt) => {
            const active = Math.round(input.grossAnnualSalary) === amt;
            return (
              <button
                key={amt}
                type="button"
                onClick={() => onChange((prev) => ({ ...prev, grossAnnualSalary: amt }))}
                className={`font-numeric rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'border-teal-500 bg-teal-50 text-teal-700 dark:border-teal-500 dark:bg-neutral-900 dark:text-teal-400'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-neutral-800 dark:bg-black dark:text-neutral-300 dark:hover:border-neutral-700'
                }`}
              >
                {(amt / 1000).toFixed(0)}k €
              </button>
            );
          })}
        </div>

        {/* Número de pagas + Ejercicio fiscal */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300">
              Número de pagas anuales
              <InfoTooltip text="El salario anual y el IRPF total no cambian por cobrar en 12, 14 o más pagas; únicamente cambia cómo se reparte el neto en cada paga." />
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: '12', label: '12', active: !customPaymentsOpen && input.numberOfPayments === 12 },
                  { id: '14', label: '14', active: !customPaymentsOpen && input.numberOfPayments === 14 },
                  { id: 'custom', label: 'Otra', active: customPaymentsOpen },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePaymentsPreset(p.id)}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    p.active
                      ? 'border-teal-500 bg-teal-50 text-teal-700 dark:border-teal-400 dark:bg-neutral-900 dark:text-teal-400'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-neutral-800 dark:bg-black dark:text-neutral-300 dark:hover:border-neutral-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {customPaymentsOpen && (
              <div className="mt-2">
                <StepperField
                  label="Pagas personalizadas"
                  value={input.numberOfPayments}
                  min={1}
                  max={24}
                  onChange={(n) => onChange((prev) => ({ ...prev, numberOfPayments: n }))}
                />
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="fiscal-year-select"
              className="mb-1.5 flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Ejercicio fiscal
              <InfoTooltip text="Selecciona el año normativo. Cada ejercicio se carga desde un archivo JSON oficial independiente (fiscal/YYYY.json)." />
            </label>
            <select
              id="fiscal-year-select"
              value={input.fiscalYear}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, fiscalYear: Number(e.target.value) }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 shadow-xs focus:border-teal-500 focus:outline-none focus:ring-4 focus:ring-teal-500/15 dark:border-neutral-800 dark:bg-black dark:text-white"
            >
              {fiscalYears.map((fy) => (
                <option key={fy.year} value={fy.year}>
                  {fy.year} {fy.status === 'oficial' ? '(Oficial)' : '(RDL 46/2026)'}
                </option>
              ))}
            </select>
          </div>
        </div>
      </SectionCard>

      {/* 2. DATOS PERSONALES, LABORALES Y RESIDENCIA FISCAL */}
      <SectionCard
        icon={<Briefcase className="h-4.5 w-4.5" />}
        title="Datos personales y laborales"
        subtitle="Situación laboral, categoría profesional, contrato y territorio fiscal"
      >
        {/* Situación laboral */}
        <div>
          <span className="mb-1.5 flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300">
            Situación laboral
            <InfoTooltip text="Determina las cotizaciones a la Seguridad Social, los gastos deducibles aplicables y los incrementos del art. 81.2 RIRPF (+600 € pensionistas, +1.200 € desempleados)." />
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(['activo', 'pensionista', 'desempleado'] as EmploymentStatus[]).map((status) => {
              const active = input.employmentStatus === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      employmentStatus: status,
                      geographicMobility: status === 'activo' ? prev.geographicMobility : false,
                    }))
                  }
                  className={`rounded-xl border px-2.5 py-2.5 text-center text-xs font-semibold transition ${
                    active
                      ? 'border-teal-500 bg-teal-50 text-teal-800 shadow-xs dark:border-teal-400 dark:bg-neutral-900 dark:text-teal-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-neutral-800 dark:bg-black dark:text-neutral-300 dark:hover:border-neutral-700'
                  }`}
                >
                  {EMPLOYMENT_STATUS_LABELS[status]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Edad y Comunidad Autónoma (ancho completo para máxima legibilidad) */}
        <div className="space-y-3">
          <StepperField
            label="Edad"
            value={input.age}
            min={16}
            max={105}
            unit="años"
            tooltip="A partir de los 65 años el mínimo del contribuyente aumenta en 1.150 € estatales, y en 1.400 € adicionales a partir de los 75 años."
            onChange={(age) => onChange((prev) => ({ ...prev, age }))}
          />

          <div>
            <label
              htmlFor="region-select"
              className="mb-1.5 flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              <MapPin className="mr-1 h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              Comunidad / Ciudad Autónoma
              <InfoTooltip text="Determina la escala autonómica y mínimos en tu declaración anual de la Renta, las bonificaciones de Ceuta y Melilla (60 %) o el régimen foral en País Vasco y Navarra." />
            </label>
            <select
              id="region-select"
              value={input.region}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, region: e.target.value as RegionId }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 shadow-xs focus:border-teal-500 focus:outline-none focus:ring-4 focus:ring-teal-500/15 dark:border-neutral-800 dark:bg-black dark:text-white"
            >
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                  {r.regime === 'foral_pais_vasco' || r.regime === 'foral_navarra'
                    ? ' (Régimen Foral)'
                    : r.regime === 'ceuta_melilla'
                      ? ' (Deducción 60 %)'
                      : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Particularidad fiscal del territorio elegido */}
        <div className="rounded-xl border border-sky-200/70 bg-sky-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-sky-900 dark:border-neutral-800 dark:bg-neutral-950 dark:text-sky-300">
          <span className="font-semibold">{activeRegion.name}:</span> {activeRegion.particularities}
        </div>

        {/* Campos exclusivos de TRABAJADOR EN ACTIVO (Progressive Disclosure) */}
        {input.employmentStatus === 'activo' && (
          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 dark:border-neutral-800 dark:bg-neutral-950">
            <div>
              <label
                htmlFor="group-select"
                className="mb-1.5 flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Categoría profesional (Grupo de cotización SS)
                <InfoTooltip
                  text={`Fija las bases mínimas y máximas de cotización a la Seguridad Social. Grupo ${selectedGroup.id}: mín. ${formatEur(selectedGroup.minBase)} / máx. ${formatEur(selectedGroup.maxBase)} por ${selectedGroup.period === 'monthly' ? 'mes' : 'día'}.`}
                />
              </label>
              <select
                id="group-select"
                value={input.contributionGroup}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    contributionGroup: Number(e.target.value) as ContributionGroupId,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-4 focus:ring-teal-500/15 dark:border-neutral-800 dark:bg-black dark:text-white"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    Grupo {g.id} — {g.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Base {selectedGroup.period === 'monthly' ? 'mensual' : 'diaria'} {input.fiscalYear}:
                mín. <span className="font-numeric font-semibold">{formatEur(selectedGroup.minBase)}</span> ·
                máx. <span className="font-numeric font-semibold">{formatEur(selectedGroup.maxBase)}</span>
              </p>
            </div>

            <div>
              <label
                htmlFor="contract-select"
                className="mb-1.5 flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Tipo de contrato
                <InfoTooltip text="Los contratos temporales cotizan 1,60 % por desempleo (vs. 1,55 % indefinido). Los temporales < 1 año y formativos tienen un tipo mínimo de retención del 2 %, y las relaciones especiales un 15 %." />
              </label>
              <select
                id="contract-select"
                value={input.contractType}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    contractType: e.target.value as ContractType,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-4 focus:ring-teal-500/15 dark:border-neutral-800 dark:bg-black dark:text-white"
              >
                {(Object.keys(CONTRACT_TYPE_LABELS) as ContractType[]).map((c) => (
                  <option key={c} value={c}>
                    {CONTRACT_TYPE_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>

            <ToggleSwitch
              label="Movilidad geográfica"
              description="Estabas inscrito como desempleado y aceptaste un empleo que exige traslado de residencia habitual (+2.000 € de gasto deducible art. 19.2.f)."
              checked={input.geographicMobility}
              onChange={(checked) =>
                onChange((prev) => ({ ...prev, geographicMobility: checked }))
              }
              tooltip="Aplicable en el ejercicio del cambio de residencia y en el siguiente (art. 19.2.f LIRPF)."
            />
          </div>
        )}
      </SectionCard>

      {/* 3. SITUACIÓN FAMILIAR Y DATOS FAMILIARES */}
      <SectionCard
        icon={<Users className="h-4.5 w-4.5" />}
        title="Situación y datos familiares"
        subtitle="Modelo 145: unidad familiar, hijos y ascendientes a cargo"
      >
        <div>
          <span className="mb-1.5 flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300">
            Situación familiar (Art. 81 RIRPF / Modelo 145)
            <InfoTooltip text="Determina el límite mínimo exento de retención y el tope corrector del error de salto (43 %) en nómina." />
          </span>
          <div className="space-y-2">
            {(['situacion_1', 'situacion_2', 'situacion_3'] as FamilySituation[]).map((sit) => {
              const active = input.familySituation === sit;
              return (
                <label
                  key={sit}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs transition ${
                    active
                      ? 'border-teal-500 bg-teal-50/80 text-slate-900 dark:border-teal-400 dark:bg-neutral-900 dark:text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-neutral-800 dark:bg-black dark:text-neutral-300 dark:hover:border-neutral-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="familySituation"
                    checked={active}
                    onChange={() => handleFamilySituationChange(sit)}
                    className="mt-0.5 accent-teal-600"
                  />
                  <span className="leading-snug font-medium">{FAMILY_SITUATION_LABELS[sit]}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Hijos */}
        <div className="space-y-2.5 pt-1">
          <StepperField
            label="Hijos menores de 25 años a cargo"
            value={input.childrenUnder25}
            min={0}
            max={20}
            tooltip="Incluye hijos menores de 25 años (o de cualquier edad con discapacidad ≥33 %) que convivan contigo y no tengan rentas anuales > 8.000 €."
            onChange={handleChildrenChange}
          />

          {input.childrenUnder25 > 0 && (
            <div className="animate-fade-up space-y-2.5 pl-3 border-l-2 border-teal-500/40">
              <StepperField
                label="De ellos, menores de 3 años"
                value={input.childrenUnder3}
                min={0}
                max={input.childrenUnder25}
                tooltip="Cada descendiente menor de 3 años añade un mínimo estatal adicional de 2.800 € anuales."
                onChange={(n) => onChange((prev) => ({ ...prev, childrenUnder3: n }))}
              />

              <ToggleSwitch
                label="Hijos computados en exclusiva"
                description="Actívalo si solo tú aplicas el mínimo por descendientes (100 %). Desactivado se prorratea al 50 % con el otro progenitor."
                checked={input.childrenExclusive}
                onChange={(checked) =>
                  onChange((prev) => ({ ...prev, childrenExclusive: checked }))
                }
                tooltip="En matrimonios o custodia compartida, cada progenitor aplica el 50 %. En familias monoparentales o fallecimiento del otro progenitor, el 100 %."
              />
            </div>
          )}
        </div>

        {/* Ascendientes a cargo */}
        <div className="pt-1">
          <ToggleSwitch
            label="¿Tienes ascendientes a cargo?"
            description="Padres o abuelos que convivan contigo al menos medio año y con rentas anuales ≤ 8.000 €."
            checked={showAscendants}
            onChange={(checked) => {
              setShowAscendants(checked);
              if (!checked) {
                handleAscendantsUpdate({
                  ascendantsUnder65Disabled: 0,
                  ascendants65to74: 0,
                  ascendants75Plus: 0,
                });
              }
            }}
          />

          {showAscendants && (
            <div className="animate-fade-up mt-2.5 space-y-2.5 pl-3 border-l-2 border-sky-500/40">
              <StepperField
                label="Ascendientes < 65 años con discapacidad"
                value={input.ascendantsUnder65Disabled}
                min={0}
                max={10}
                tooltip="Los ascendientes menores de 65 años solo generan mínimo si acreditan discapacidad ≥ 33 %."
                onChange={(n) => handleAscendantsUpdate({ ascendantsUnder65Disabled: n })}
              />
              <StepperField
                label="Ascendientes entre 65 y 74 años"
                value={input.ascendants65to74}
                min={0}
                max={10}
                tooltip="Mínimo estatal de 1.150 € por cada ascendiente mayor de 65 años."
                onChange={(n) => handleAscendantsUpdate({ ascendants65to74: n })}
              />
              <StepperField
                label="Ascendientes mayores de 75 años"
                value={input.ascendants75Plus}
                min={0}
                max={10}
                tooltip="Mínimo estatal de 2.550 € (1.150 € + 1.400 € adicionales por superar 75 años)."
                onChange={(n) => handleAscendantsUpdate({ ascendants75Plus: n })}
              />
              {totalAscendants > 0 && (
                <StepperField
                  label="Contribuyentes que aplican el mínimo"
                  value={input.ascendantsTaxpayersCount}
                  min={1}
                  max={10}
                  tooltip="Si varios hermanos/contribuyentes del mismo grado conviven con el ascendiente, el mínimo se divide a partes iguales entre ellos."
                  onChange={(n) =>
                    onChange((prev) => ({ ...prev, ascendantsTaxpayersCount: n }))
                  }
                />
              )}
            </div>
          )}
        </div>
      </SectionCard>

      {/* 4. DISCAPACIDAD (3 APARTADOS INDEPENDIENTES) */}
      <SectionCard
        icon={<Accessibility className="h-4.5 w-4.5" />}
        title="Discapacidad"
        subtitle="Contribuyente, hijos y ascendientes a cargo (art. 60 LIRPF)"
      >
        {/* 4.1 Discapacidad del contribuyente */}
        <div className="space-y-2.5">
          <label
            htmlFor="taxpayer-disability"
            className="flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Discapacidad del contribuyente
            <InfoTooltip text="Genera mínimo por discapacidad (3.000 € si 33–64 %, 9.000 € + 3.000 € si ≥65 %) y, para trabajadores activos, gasto deducible adicional de 3.500 € o 7.750 € (art. 19.2.f LIRPF)." />
          </label>
          <select
            id="taxpayer-disability"
            value={input.taxpayerDisability}
            onChange={(e) => {
              const grade = e.target.value as DisabilityGrade;
              onChange((prev) => ({
                ...prev,
                taxpayerDisability: grade,
                taxpayerReducedMobilityOrAssistance:
                  grade === 'ninguna' ? false : prev.taxpayerReducedMobilityOrAssistance,
              }));
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-4 focus:ring-teal-500/15 dark:border-neutral-800 dark:bg-black dark:text-white"
          >
            {(Object.keys(DISABILITY_GRADE_LABELS) as DisabilityGrade[]).map((g) => (
              <option key={g} value={g}>
                {DISABILITY_GRADE_LABELS[g]}
              </option>
            ))}
          </select>

          {input.taxpayerDisability !== 'ninguna' && (
            <div className="animate-fade-up pl-3 border-l-2 border-teal-500/40">
              <ToggleSwitch
                label="Necesidad de ayuda de terceras personas o movilidad reducida"
                description={
                  input.taxpayerDisability === '65_mas'
                    ? 'Con grado ≥ 65 % el complemento de asistencia (+3.000 €) y el gasto de trabajador activo (+7.750 €) se aplican automáticamente por ley.'
                    : 'Añade +3.000 € al mínimo por discapacidad y eleva el gasto deducible de trabajador activo de 3.500 € a 7.750 €.'
                }
                checked={
                  input.taxpayerDisability === '65_mas'
                    ? true
                    : input.taxpayerReducedMobilityOrAssistance
                }
                onChange={(checked) =>
                  onChange((prev) => ({
                    ...prev,
                    taxpayerReducedMobilityOrAssistance: checked,
                  }))
                }
              />
            </div>
          )}
        </div>

        {/* 4.2 Discapacidad de los hijos (solo si hay hijos) */}
        {input.childrenUnder25 > 0 && (
          <div className="animate-fade-up space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 dark:border-neutral-800 dark:bg-neutral-950">
            <h3 className="flex items-center text-xs font-bold text-slate-800 dark:text-slate-200">
              Discapacidad de los hijos (máx. {input.childrenUnder25})
              <InfoTooltip text="Se aplica el mínimo por discapacidad (3.000 € / 6.000 € con asistencia / 12.000 € si ≥65 %) prorrateado igual que el mínimo por descendientes." />
            </h3>
            <StepperField
              label="Grado 33 %–64 % (sin movilidad reducida)"
              value={input.childrenDisability.grade33to64NoAssistance}
              min={0}
              max={
                input.childrenUnder25 -
                input.childrenDisability.grade33to64WithAssistance -
                input.childrenDisability.grade65Plus
              }
              onChange={(n) =>
                onChange((prev) => ({
                  ...prev,
                  childrenDisability: {
                    ...prev.childrenDisability,
                    grade33to64NoAssistance: n,
                  },
                }))
              }
            />
            <StepperField
              label="Grado 33 %–64 % con movilidad reducida / asistencia"
              value={input.childrenDisability.grade33to64WithAssistance}
              min={0}
              max={
                input.childrenUnder25 -
                input.childrenDisability.grade33to64NoAssistance -
                input.childrenDisability.grade65Plus
              }
              onChange={(n) =>
                onChange((prev) => ({
                  ...prev,
                  childrenDisability: {
                    ...prev.childrenDisability,
                    grade33to64WithAssistance: n,
                  },
                }))
              }
            />
            <StepperField
              label="Grado ≥ 65 % (incluye gastos de asistencia)"
              value={input.childrenDisability.grade65Plus}
              min={0}
              max={
                input.childrenUnder25 -
                input.childrenDisability.grade33to64NoAssistance -
                input.childrenDisability.grade33to64WithAssistance
              }
              onChange={(n) =>
                onChange((prev) => ({
                  ...prev,
                  childrenDisability: { ...prev.childrenDisability, grade65Plus: n },
                }))
              }
            />
          </div>
        )}

        {/* 4.3 Discapacidad de los ascendientes (solo si hay ascendientes) */}
        {totalAscendants > 0 && (
          <div className="animate-fade-up space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 dark:border-neutral-800 dark:bg-neutral-950">
            <h3 className="flex items-center text-xs font-bold text-slate-800 dark:text-slate-200">
              Discapacidad de los ascendientes (máx. {totalAscendants})
              <InfoTooltip text="Aplica los mínimos del art. 60.2 LIRPF divididos entre el número de contribuyentes que aplican el mínimo por ascendientes." />
            </h3>
            <StepperField
              label="Grado 33 %–64 % (sin movilidad reducida)"
              value={input.ascendantsDisability.grade33to64NoAssistance}
              min={0}
              max={
                totalAscendants -
                input.ascendantsDisability.grade33to64WithAssistance -
                input.ascendantsDisability.grade65Plus
              }
              onChange={(n) =>
                onChange((prev) => ({
                  ...prev,
                  ascendantsDisability: {
                    ...prev.ascendantsDisability,
                    grade33to64NoAssistance: n,
                  },
                }))
              }
            />
            <StepperField
              label="Grado 33 %–64 % con movilidad reducida / asistencia"
              value={input.ascendantsDisability.grade33to64WithAssistance}
              min={0}
              max={
                totalAscendants -
                input.ascendantsDisability.grade33to64NoAssistance -
                input.ascendantsDisability.grade65Plus
              }
              onChange={(n) =>
                onChange((prev) => ({
                  ...prev,
                  ascendantsDisability: {
                    ...prev.ascendantsDisability,
                    grade33to64WithAssistance: n,
                  },
                }))
              }
            />
            <StepperField
              label="Grado ≥ 65 % (incluye gastos de asistencia)"
              value={input.ascendantsDisability.grade65Plus}
              min={0}
              max={
                totalAscendants -
                input.ascendantsDisability.grade33to64NoAssistance -
                input.ascendantsDisability.grade33to64WithAssistance
              }
              onChange={(n) =>
                onChange((prev) => ({
                  ...prev,
                  ascendantsDisability: { ...prev.ascendantsDisability, grade65Plus: n },
                }))
              }
            />
          </div>
        )}
      </SectionCard>

      {/* Validaciones: errores y avisos */}
      {validation.errors.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Revisa los siguientes datos:</span>
          </div>
          <ul className="list-disc space-y-1 pl-5">
            {validation.errors.map((err, i) => (
              <li key={i}>{err.message}</li>
            ))}
          </ul>
        </div>
      )}

      {validation.warnings.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-amber-300/80 bg-amber-50/80 p-3.5 text-xs text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Avisos normativos relevantes:</span>
          </div>
          <ul className="list-disc space-y-1 pl-5">
            {validation.warnings.map((w, i) => (
              <li key={i}>{w.message}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Botonera principal */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <button
          type="submit"
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-teal-600/20 transition hover:from-teal-500 hover:to-sky-500 active:scale-[0.99] focus:outline-none focus:ring-4 focus:ring-teal-500/30"
        >
          <Calculator className="h-4.5 w-4.5" />
          Calcular salario neto e IRPF
        </button>
        <button
          type="button"
          onClick={onReset}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-neutral-800 dark:bg-black dark:text-neutral-300 dark:hover:bg-neutral-900"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restablecer
        </button>
      </div>
    </form>
  );
};
