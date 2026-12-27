import { DEFAULT_CALCULATOR_INPUT, getAvailableFiscalYears } from '../engine';
import type { CalculatorInput, SavedSimulation } from '../engine';
import type { CryptoTransaction } from '../engine/crypto';

const INPUT_STORAGE_KEY = 'calcirpf_last_input_v1';
const SIMULATIONS_STORAGE_KEY = 'calcirpf_saved_simulations_v1';
const THEME_STORAGE_KEY = 'calcirpf_theme_v1';
const CRYPTO_TXS_STORAGE_KEY = 'calcirpf_crypto_txs_v1';
const LEGACY_INPUT_KEY = 'nominaclara_last_input_v1';
const LEGACY_SIMULATIONS_KEY = 'nominaclara_saved_simulations_v1';
const LEGACY_THEME_KEY = 'nominaclara_theme_v1';

export type ThemeMode = 'light' | 'dark';

export function loadTheme(): ThemeMode {
  try {
    const saved =
      localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem(LEGACY_THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignorar errores de acceso a localStorage en modo privado estricto
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // noop
  }
}

export function loadLastInput(): CalculatorInput {
  try {
    const raw =
      localStorage.getItem(INPUT_STORAGE_KEY) || localStorage.getItem(LEGACY_INPUT_KEY);
    if (!raw) return DEFAULT_CALCULATOR_INPUT;
    const parsed = JSON.parse(raw) as Partial<CalculatorInput>;
    const validYears = getAvailableFiscalYears().map((y) => y.year);
    const fiscalYear =
      typeof parsed.fiscalYear === 'number' && validYears.includes(parsed.fiscalYear)
        ? parsed.fiscalYear
        : DEFAULT_CALCULATOR_INPUT.fiscalYear;

    return {
      ...DEFAULT_CALCULATOR_INPUT,
      ...parsed,
      fiscalYear,
      childrenDisability: {
        ...DEFAULT_CALCULATOR_INPUT.childrenDisability,
        ...(parsed.childrenDisability ?? {}),
      },
      ascendantsDisability: {
        ...DEFAULT_CALCULATOR_INPUT.ascendantsDisability,
        ...(parsed.ascendantsDisability ?? {}),
      },
    };
  } catch {
    return DEFAULT_CALCULATOR_INPUT;
  }
}

export function saveLastInput(input: CalculatorInput): void {
  try {
    localStorage.setItem(INPUT_STORAGE_KEY, JSON.stringify(input));
  } catch {
    // noop
  }
}

export function loadSavedSimulations(): SavedSimulation[] {
  try {
    const raw =
      localStorage.getItem(SIMULATIONS_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_SIMULATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedSimulation[]) : [];
  } catch {
    return [];
  }
}

export function persistSavedSimulations(simulations: SavedSimulation[]): void {
  try {
    localStorage.setItem(SIMULATIONS_STORAGE_KEY, JSON.stringify(simulations));
  } catch {
    // noop
  }
}

export function loadCryptoTransactions(): CryptoTransaction[] {
  try {
    const raw = localStorage.getItem(CRYPTO_TXS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CryptoTransaction[]) : [];
  } catch {
    return [];
  }
}

export function persistCryptoTransactions(txs: CryptoTransaction[]): void {
  try {
    localStorage.setItem(CRYPTO_TXS_STORAGE_KEY, JSON.stringify(txs));
  } catch {
    // noop
  }
}
