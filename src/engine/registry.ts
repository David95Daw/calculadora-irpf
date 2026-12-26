import type {
  ContributionGroupConfig,
  FiscalYearConfig,
  RegionFiscalConfig,
  RegionId,
} from './types';

// Carga automática de todos los archivos JSON en /fiscal/*.json sin modificar el motor.
// Para incorporar un nuevo ejercicio (ej. fiscal/2028.json), basta con añadir el JSON.
const rawFiscalModules = import.meta.glob<{ default: FiscalYearConfig }>(
  '../../fiscal/*.json',
  { eager: true },
);

const FISCAL_REGISTRY: Map<number, FiscalYearConfig> = new Map();

for (const mod of Object.values(rawFiscalModules)) {
  const cfg = mod.default;
  if (cfg && typeof cfg.year === 'number') {
    FISCAL_REGISTRY.set(cfg.year, cfg);
  }
}

export function getAvailableFiscalYears(): FiscalYearConfig[] {
  return Array.from(FISCAL_REGISTRY.values()).sort((a, b) => a.year - b.year);
}

export function getDefaultFiscalYear(): number {
  if (FISCAL_REGISTRY.has(2026)) return 2026;
  const years = getAvailableFiscalYears();
  return years.length > 0 ? years[years.length - 1].year : 2026;
}

export function getFiscalYearConfig(year: number): FiscalYearConfig {
  const cfg = FISCAL_REGISTRY.get(year);
  if (!cfg) {
    throw new Error(`No existe configuración fiscal registrada para el ejercicio ${year}.`);
  }
  return cfg;
}

export function getRegionsList(year: number): RegionFiscalConfig[] {
  const cfg = getFiscalYearConfig(year);
  return Object.values(cfg.irpf.regions).sort((a, b) =>
    a.name.localeCompare(b.name, 'es'),
  );
}

export function getRegionConfig(year: number, regionId: RegionId): RegionFiscalConfig {
  const cfg = getFiscalYearConfig(year);
  const region = cfg.irpf.regions[regionId];
  if (!region) {
    throw new Error(`Comunidad autónoma no reconocida: ${regionId}`);
  }
  return region;
}

export function getContributionGroups(year: number): ContributionGroupConfig[] {
  const cfg = getFiscalYearConfig(year);
  return cfg.socialSecurity.groups;
}
