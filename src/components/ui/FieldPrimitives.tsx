import React, { useEffect, useId, useState } from 'react';
import { HelpCircle, Minus, Plus } from 'lucide-react';
import { formatInputNumber, parseLocalizedNumber } from '../../utils/format';

interface InfoTooltipProps {
  text: string;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({ text }) => {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        aria-label="Más información"
        className="ml-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-400 transition-colors hover:text-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/40 dark:text-slate-500 dark:hover:text-teal-400"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 text-xs font-normal leading-relaxed text-slate-100 shadow-xl dark:border-neutral-700 dark:bg-neutral-950"
        >
          {text}
        </span>
      )}
    </span>
  );
};

interface EuroInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  tooltip?: string;
  min?: number;
  max?: number;
  decimals?: number;
  placeholder?: string;
  suffix?: string;
  id?: string;
}

export const EuroInput: React.FC<EuroInputProps> = ({
  label,
  value,
  onChange,
  tooltip,
  min = 0,
  max = 5_000_000,
  decimals = 0,
  placeholder = '32.000',
  suffix = '€',
  id,
}) => {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [focused, setFocused] = useState(false);
  const [rawText, setRawText] = useState(() => formatInputNumber(value, decimals));

  useEffect(() => {
    if (!focused) {
      setRawText(formatInputNumber(value, decimals));
    }
  }, [value, decimals, focused]);

  const handleFocus = () => {
    setFocused(true);
    setRawText(value === 0 ? '' : String(Number(value.toFixed(decimals))).replace('.', ','));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setRawText(text);
    const parsed = parseLocalizedNumber(text);
    const bounded = Math.min(max, Math.max(min, parsed));
    onChange(bounded);
  };

  const handleBlur = () => {
    setFocused(false);
    const parsed = parseLocalizedNumber(rawText);
    const bounded = Math.min(max, Math.max(min, parsed));
    onChange(bounded);
    setRawText(formatInputNumber(bounded, decimals));
  };

  return (
    <div>
      <label
        htmlFor={inputId}
        className="mb-1.5 flex items-center text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300"
      >
        <span>{label}</span>
        {tooltip && <InfoTooltip text={tooltip} />}
      </label>
      <div className="relative flex items-center">
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          value={rawText}
          onFocus={handleFocus}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          className="font-numeric w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-3.5 pr-12 text-base font-semibold text-slate-900 shadow-xs transition-all placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-4 focus:ring-teal-500/15 dark:border-neutral-800 dark:bg-black dark:text-white dark:placeholder:text-neutral-600 dark:focus:border-teal-400"
        />
        <span className="pointer-events-none absolute right-3.5 text-sm font-semibold text-slate-400 dark:text-slate-500">
          {suffix}
        </span>
      </div>
    </div>
  );
};

interface StepperFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  tooltip?: string;
  unit?: string;
}

export const StepperField: React.FC<StepperFieldProps> = ({
  label,
  value,
  onChange,
  min = 0,
  max = 20,
  tooltip,
  unit,
}) => {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-2.5 dark:border-neutral-800 dark:bg-neutral-950">
      <label htmlFor={id} className="flex items-center text-xs font-medium text-slate-700 dark:text-neutral-300">
        <span>{label}</span>
        {tooltip && <InfoTooltip text={tooltip} />}
      </label>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`Disminuir ${label}`}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-teal-400 hover:text-teal-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-neutral-800 dark:bg-black dark:text-neutral-300 dark:hover:border-teal-500"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value, 10);
            if (!Number.isNaN(parsed)) {
              onChange(Math.min(max, Math.max(min, parsed)));
            }
          }}
          className="font-numeric w-12 rounded-lg border border-slate-200 bg-white py-1 text-center text-sm font-semibold text-slate-900 focus:border-teal-500 focus:outline-none dark:border-neutral-800 dark:bg-black dark:text-white"
        />
        {unit && <span className="text-xs text-slate-500 dark:text-neutral-400">{unit}</span>}
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={`Aumentar ${label}`}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-teal-400 hover:text-teal-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-neutral-800 dark:bg-black dark:text-neutral-300 dark:hover:border-teal-500"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

interface ToggleSwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  tooltip?: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  label,
  description,
  checked,
  onChange,
  tooltip,
}) => {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-3 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="min-w-0">
        <div className="flex items-center text-xs font-semibold text-slate-800 dark:text-neutral-200">
          <span>{label}</span>
          {tooltip && <InfoTooltip text={tooltip} />}
        </div>
        {description && (
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-neutral-400">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500/40 ${
          checked ? 'bg-teal-600 dark:bg-teal-500' : 'bg-slate-300 dark:bg-neutral-800'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
};

interface SectionCardProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  badge?: string;
  children: React.ReactNode;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  icon,
  title,
  subtitle,
  badge,
  children,
}) => {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-colors dark:border-neutral-800 dark:bg-black">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-neutral-900 dark:text-teal-400">
            {icon}
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">{subtitle}</p>
            )}
          </div>
        </div>
        {badge && (
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-neutral-900 dark:text-neutral-300">
            {badge}
          </span>
        )}
      </div>
      <div className="space-y-3.5">{children}</div>
    </section>
  );
};
