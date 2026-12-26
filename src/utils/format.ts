export function formatEur(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? '-' : '';
  const fixed = Math.abs(safe).toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decPart !== undefined
    ? `${sign}${groupedInt},${decPart}\u00A0€`
    : `${sign}${groupedInt}\u00A0€`;
}

export function formatEurCompact(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (Math.abs(safe) >= 1000) {
    return `${(safe / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })}k €`;
  }
  return `${safe.toLocaleString('es-ES', { maximumFractionDigits: 0 })} €`;
}

export function formatPct(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} %`;
}

export function formatSignedEur(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  const prefix = safe > 0 ? '+' : '';
  return `${prefix}${formatEur(safe, decimals)}`;
}

export function formatSignedPct(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  const prefix = safe > 0 ? '+' : '';
  return `${prefix}${formatPct(safe, decimals)}`;
}

export function parseLocalizedNumber(raw: string): number {
  const cleaned = raw
    .replace(/[€\s]/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatInputNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '';
  return value.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export const FAMILY_SITUATION_LABELS = {
  situacion_1: 'Situación 1: Soltero, viudo, divorciado o separado con hijos a cargo',
  situacion_2: 'Situación 2: Casado cuyo cónyuge no obtiene rentas superiores a 1.500 € anuales',
  situacion_3:
    'Situación 3: Otros (soltero sin hijos o casado con cónyuge con rentas superiores a 1.500 €)',
} as const;

export const EMPLOYMENT_STATUS_LABELS = {
  activo: 'Trabajador en activo',
  pensionista: 'Pensionista',
  desempleado: 'Desempleado',
} as const;

export const CONTRACT_TYPE_LABELS = {
  indefinido: 'Contrato indefinido',
  temporal_mas_1_anio: 'Contrato temporal (duración ≥ 1 año)',
  temporal_menos_1_anio: 'Contrato temporal (duración < 1 año · mín. 2 %)',
  practicas_formacion: 'Contrato formativo / en prácticas (mín. 2 %)',
  relacion_especial: 'Relación laboral especial (alta dirección · mín. 15 %)',
} as const;

export const DISABILITY_GRADE_LABELS = {
  ninguna: 'Sin discapacidad reconocida',
  '33_64': 'Grado entre el 33 % y el 64 %',
  '65_mas': 'Grado igual o superior al 65 %',
} as const;
