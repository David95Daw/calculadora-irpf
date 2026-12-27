import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bitcoin,
  BookOpen,
  BookmarkCheck,
  Calculator,
  FileDown,
  Lock,
  Moon,
  Sun,
  TrendingUp,
} from 'lucide-react';
import {
  calculateSalary,
  DEFAULT_CALCULATOR_INPUT,
  getAvailableFiscalYears,
  type CalculatorInput,
  type SavedSimulation,
} from './engine';
import type { CryptoTransaction } from './engine/crypto';
import { AnalyticsCharts } from './components/AnalyticsCharts';
import { CalculatorForm } from './components/CalculatorForm';
import { CryptoView } from './components/crypto/CryptoView';
import { RegulationsView } from './components/RegulationsView';
import { ResultsDashboard } from './components/ResultsDashboard';
import { SalaryRaiseSimulator } from './components/SalaryRaiseSimulator';
import { SimulationsHistory } from './components/SimulationsHistory';
import { formatEur, formatPct } from './utils/format';
import { exportCalculationToPdf } from './utils/pdfExport';
import {
  loadCryptoTransactions,
  loadLastInput,
  loadSavedSimulations,
  loadTheme,
  persistCryptoTransactions,
  persistSavedSimulations,
  saveLastInput,
  saveTheme,
  type ThemeMode,
} from './utils/storage';

type NavTab = 'calculator' | 'crypto' | 'charts' | 'raises' | 'history' | 'regulations';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('calculator');
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [input, setInput] = useState<CalculatorInput>(() => loadLastInput());
  const [simulations, setSimulations] = useState<SavedSimulation[]>(() => loadSavedSimulations());
  const [cryptoTransactions, setCryptoTransactions] = useState<CryptoTransaction[]>(() =>
    loadCryptoTransactions(),
  );
  const [highlightPulse, setHighlightPulse] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fiscalYears = useMemo(() => getAvailableFiscalYears(), []);
  const result = useMemo(() => calculateSalary(input), [input]);

  // Aplicar tema claro ("only light" para evitar forzado oscuro en móviles) / oscuro OLED (#000000)
  useEffect(() => {
    const root = document.documentElement;
    const isDark = theme === 'dark';
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'only light';
    root.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#000000' : '#f8fafc');
    }
    const metaScheme = document.querySelector('meta[name="color-scheme"]');
    if (metaScheme) {
      metaScheme.setAttribute('content', isDark ? 'dark' : 'only light');
    }
    saveTheme(theme);
  }, [theme]);

  // Persistencia local automática del formulario
  useEffect(() => {
    saveLastInput(input);
  }, [input]);

  // Persistencia local del historial de simulaciones
  useEffect(() => {
    persistSavedSimulations(simulations);
  }, [simulations]);

  // Persistencia local de movimientos cripto
  useEffect(() => {
    persistCryptoTransactions(cryptoTransactions);
  }, [cryptoTransactions]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2800);
  }, []);

  const handleCalculate = useCallback(() => {
    setHighlightPulse(false);
    window.requestAnimationFrame(() => setHighlightPulse(true));
    window.setTimeout(() => setHighlightPulse(false), 800);

    const anchor = document.getElementById('results-anchor');
    if (anchor && window.innerWidth < 1024) {
      anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    showToast(`Cálculo actualizado (${result.fiscalYearLabel} · ${result.annualIrpf.regionName})`);
  }, [result.annualIrpf.regionName, result.fiscalYearLabel, showToast]);

  const handleReset = useCallback(() => {
    setInput(DEFAULT_CALCULATOR_INPUT);
    showToast('Formulario restablecido a los valores predeterminados');
  }, [showToast]);

  const handleSaveSimulation = useCallback(
    (customName?: string) => {
      const defaultName = `${formatEur(result.grossAnnual, 0)} · ${result.annualIrpf.regionName} (${result.fiscalYear})`;
      const entry: SavedSimulation = {
        id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: customName || defaultName,
        createdAt: new Date().toISOString(),
        input: structuredClone(result.input),
        summary: {
          fiscalYear: result.fiscalYear,
          regionName: result.annualIrpf.regionName,
          grossAnnual: result.grossAnnual,
          netAnnualPayroll: result.netAnnualPayroll,
          netPerPayment: result.netPerPayment,
          withholdingRate: result.withholding.withholdingRate,
          socialSecurityAnnual: result.socialSecurity.totalWorkerAnnual,
          estimatedRentaDifference: result.annualIrpf.estimatedRentaDifference,
        },
      };
      setSimulations((prev) => [entry, ...prev]);
      showToast(`Simulación guardada: "${entry.name}"`);
    },
    [result, showToast],
  );

  const handleLoadSimulation = useCallback(
    (sim: SavedSimulation) => {
      setInput(sim.input);
      setActiveTab('calculator');
      showToast(`Simulación cargada: "${sim.name}"`);
    },
    [showToast],
  );

  const handleDeleteSimulation = useCallback(
    (id: string) => {
      setSimulations((prev) => prev.filter((s) => s.id !== id));
      showToast('Simulación eliminada');
    },
    [showToast],
  );

  const handleExportPdf = useCallback(() => {
    exportCalculationToPdf(result);
    showToast('Informe PDF generado y descargado');
  }, [result, showToast]);

  const navItems: Array<{
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'calculator',
      label: 'Calculadora IRPF',
      shortLabel: 'Calcular',
      icon: <Calculator className="h-4.5 w-4.5" />,
    },
    {
      id: 'crypto',
      label: 'Criptomonedas',
      shortLabel: 'Cripto',
      icon: <Bitcoin className="h-4.5 w-4.5" />,
      badge: cryptoTransactions.length > 0 ? cryptoTransactions.length : undefined,
    },
    {
      id: 'charts',
      label: 'Análisis y gráficas',
      shortLabel: 'Gráficas',
      icon: <BarChart3 className="h-4.5 w-4.5" />,
    },
    {
      id: 'raises',
      label: 'Simulador de subidas',
      shortLabel: 'Subidas',
      icon: <TrendingUp className="h-4.5 w-4.5" />,
    },
    {
      id: 'history',
      label: 'Simulaciones',
      shortLabel: 'Guardadas',
      icon: <BookmarkCheck className="h-4.5 w-4.5" />,
      badge: simulations.length > 0 ? simulations.length : undefined,
    },
    {
      id: 'regulations',
      label: 'Normativa y fuentes',
      shortLabel: 'Normativa',
      icon: <BookOpen className="h-4.5 w-4.5" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-black dark:text-neutral-100">
      {/* SIDEBAR ESCRITORIO */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white dark:border-neutral-800 dark:bg-black lg:flex">
        {/* Marca */}
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5 dark:border-neutral-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-sky-500 text-lg font-extrabold text-white shadow-md shadow-teal-600/20">
            €
          </div>
          <div>
            <div className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
              Calculadora IRPF
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
              Salario Neto · España
            </div>
          </div>
        </div>

        {/* Menú de navegación */}
        <nav aria-label="Navegación principal" className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-teal-50 text-teal-800 shadow-2xs dark:bg-neutral-900 dark:text-teal-400 dark:ring-1 dark:ring-teal-500/30'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-numeric rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Tarjeta resumen rápido en sidebar */}
        <div className="m-3 space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/90 p-3.5 dark:border-neutral-800 dark:bg-black">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400">
            <span>Neto / paga ({input.numberOfPayments})</span>
            <span className="font-numeric font-bold text-teal-600 dark:text-emerald-400">
              {formatEur(result.netPerPayment)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400">
            <span>Retención IRPF</span>
            <span className="font-numeric font-bold text-sky-600 dark:text-sky-400">
              {formatPct(result.withholding.withholdingRate)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 border-t border-slate-200/70 pt-2 text-[10px] font-medium text-slate-400 dark:border-neutral-800 dark:text-neutral-500">
            <Lock className="h-3 w-3 shrink-0 text-emerald-500" />
            <span>100 % local · Privacidad total</span>
          </div>
        </div>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* TOPBAR */}
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-neutral-800 dark:bg-black/95">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            {/* Logo en móvil / Título de vista en escritorio */}
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-sky-500 text-sm font-extrabold text-white lg:hidden">
                €
              </div>
              <div>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white lg:hidden">
                  Calculadora IRPF
                </p>
                <p className="hidden text-xs font-semibold text-slate-500 dark:text-neutral-400 lg:block">
                  Motor fiscal independiente · Normativa AEAT y Seguridad Social ({result.fiscalYear})
                </p>
              </div>
            </div>

            {/* Controles rápidos */}
            <div className="flex items-center gap-2">
              {/* Selector rápido de ejercicio */}
              <div
                className="hidden items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 sm:flex dark:border-neutral-800 dark:bg-neutral-950"
                aria-label="Selector rápido de ejercicio fiscal"
              >
                {fiscalYears.map((fy) => (
                  <button
                    key={fy.year}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, fiscalYear: fy.year }))}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      input.fiscalYear === fy.year
                        ? 'bg-white text-teal-700 shadow-2xs dark:bg-neutral-800 dark:text-teal-300'
                        : 'text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white'
                    }`}
                  >
                    {fy.year}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-400 hover:text-teal-700 dark:border-neutral-800 dark:bg-black dark:text-neutral-200 dark:hover:border-teal-500"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Exportar PDF</span>
              </button>

              {/* Selector claro / oscuro OLED (solo iconos sol y luna) */}
              <div
                role="group"
                aria-label="Modo de color"
                className="flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 dark:border-neutral-800 dark:bg-neutral-950"
              >
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-label="Activar modo claro"
                  title="Modo claro"
                  aria-pressed={theme === 'light'}
                  className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                    theme === 'light'
                      ? 'bg-white text-amber-500 shadow-2xs'
                      : 'text-neutral-500 hover:text-white'
                  }`}
                >
                  <Sun className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-label="Activar modo oscuro OLED"
                  title="Modo oscuro OLED"
                  aria-pressed={theme === 'dark'}
                  className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                    theme === 'dark'
                      ? 'bg-black text-teal-400 ring-1 ring-neutral-700'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Moon className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* ÁREA DE VISTAS */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10">
          {activeTab === 'calculator' && (
            <div className="animate-fade-up grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5 xl:col-span-5">
                <CalculatorForm
                  input={input}
                  validation={result.validation}
                  onChange={setInput}
                  onCalculate={handleCalculate}
                  onReset={handleReset}
                />
              </div>
              <div className="lg:sticky lg:top-20 lg:col-span-7 xl:col-span-7">
                <ResultsDashboard
                  result={result}
                  highlightPulse={highlightPulse}
                  onSaveSimulation={() => handleSaveSimulation()}
                  onExportPdf={handleExportPdf}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              </div>
            </div>
          )}

          {activeTab === 'crypto' && (
            <CryptoView
              salaryResult={result}
              transactions={cryptoTransactions}
              onChangeTransactions={setCryptoTransactions}
              isDark={theme === 'dark'}
              onNotify={showToast}
            />
          )}

          {activeTab === 'charts' && (
            <AnalyticsCharts result={result} isDark={theme === 'dark'} />
          )}

          {activeTab === 'raises' && (
            <SalaryRaiseSimulator baseInput={input} isDark={theme === 'dark'} />
          )}

          {activeTab === 'history' && (
            <SimulationsHistory
              currentResult={result}
              simulations={simulations}
              onSaveCurrent={handleSaveSimulation}
              onLoadSimulation={handleLoadSimulation}
              onDeleteSimulation={handleDeleteSimulation}
              onClearAll={() => {
                setSimulations([]);
                showToast('Historial vaciado');
              }}
            />
          )}

          {activeTab === 'regulations' && (
            <RegulationsView
              result={result}
              onSelectYear={(year) => setInput((prev) => ({ ...prev, fiscalYear: year }))}
            />
          )}
        </main>
      </div>

      {/* NAVEGACIÓN INFERIOR MÓVIL / TABLET */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-neutral-800 dark:bg-black/95 lg:hidden"
      >
        <div className="grid grid-cols-6">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold transition ${
                  active
                    ? 'text-teal-600 dark:text-teal-400'
                    : 'text-slate-500 dark:text-neutral-500'
                }`}
              >
                {item.icon}
                <span>{item.shortLabel}</span>
                {item.badge !== undefined && (
                  <span className="font-numeric absolute right-2 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-600 px-1 text-[9px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* TOAST FLOTANTE */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-up fixed bottom-20 right-4 z-50 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl dark:border-neutral-700 dark:bg-neutral-950 lg:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
