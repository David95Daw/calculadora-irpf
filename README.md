# Calculadora IRPF — Salario Neto y Retenciones en España

Aplicación web moderna, 100 % local y sin backend para calcular con rigor normativo las **retenciones de IRPF en nómina**, las **cotizaciones a la Seguridad Social**, el **salario neto** y la **estimación de la Declaración de la Renta anual** en España.

Preparada para compilarse y publicarse gratuitamente en **GitHub Pages** mediante **GitHub Actions**.

---

## Características principales

- **Motor fiscal desacoplado de la interfaz (`src/engine/`)**: TypeScript estricto y puro, sin dependencias de React ni del DOM.
- **Parámetros normativos por ejercicio en JSON (`fiscal/*.json`)**:
  - `fiscal/2025.json` — Normativa oficial consolidada (Orden PJC/178/2025, MEI 0,80 %, deducción DA 61ª 340 €).
  - `fiscal/2026.json` — Normativa oficial vigente (Orden PJC/297/2026, MEI 0,90 %, solidaridad 2026, deducción DA 61ª 590,89 €, escalas autonómicas y forales 2026).
  - `fiscal/2027.json` — Parámetros aprobados en RDL 46/2026 y RDL 38/2026 (base máxima 5.341,20 €/mes, MEI 1,00 %, solidaridad 2027 y deducción de 1.033,58 € integrada en nómina).
- **Diferenciación explícita entre retención de nómina y cuota definitiva anual**:
  - Retención mensual según el algoritmo oficial de la AEAT (arts. 80–87 RIRPF): límites excluyentes art. 81, incrementos para pensionistas (+600 €) y desempleados (+1.200 €), reducción art. 20 LIRPF, gastos art. 19.2.f (2.000 €, movilidad geográfica +2.000 €, trabajador activo con discapacidad +3.500 €/+7.750 €), reducción de 600 € por más de dos descendientes (art. 83.3.e), tope corrector del error de salto del 43 % (art. 85.3) y tipos mínimos por contrato (2 % / 15 %).
  - Cuota definitiva anual estimada aplicando la tarifa estatal + la escala y mínimos propios de cada una de las **17 comunidades autónomas y las ciudades autónomas de Ceuta y Melilla** (deducción del 60 % art. 68.4 LIRPF y reducción del 60 % en retenciones), así como los **regímenes forales de País Vasco y Navarra**.
- **Cotizaciones completas a la Seguridad Social**:
  - Los 11 grupos oficiales de cotización (mensuales 1–7 y diarios 8–11).
  - Contingencias comunes (4,70 %), desempleo (1,55 % indefinido / 1,60 % temporal), formación profesional (0,10 %), MEI y **cotización adicional de solidaridad** en sus 3 tramos sobre excesos de la base máxima (DT 42ª LGSS).
  - Tratamiento específico para trabajadores en activo, pensionistas (0 € SS) y desempleados (CC + MEI).
- **Análisis visual interactivo (Recharts)**:
  - Distribución del salario bruto (Neto, IRPF, Seguridad Social).
  - Evolución del salario neto y deducciones según salario bruto.
  - Evolución del tipo de retención, tipo efectivo anual y carga total.
  - Comparativa entre 12, 14 y pagas personalizadas + desglose por tramos estatales y autonómicos/forales.
- **Simulador de subidas salariales**: compara 2 a 5 salarios brutos mostrando diferencia bruta, diferencia neta anual y por paga, incremento de IRPF y Seguridad Social y **porcentaje real de aprovechamiento**.
- **Historial y comparador en LocalStorage**: guarda múltiples simulaciones en el navegador, recárgalas o compáralas lado a lado (hasta 4 simultáneas).
- **Exportación a PDF** generada localmente en el navegador con `jsPDF`.
- **Agregador y Calculadora Fiscal de Criptomonedas (Bit2Me y Coinbase)**:
  - Importación 100 % local de archivos **CSV**, **Excel (`.xlsx` / `.xls`)**, **PDF** y **Word (`.docx`)**, con detección automática de exchange, mapeo manual de columnas, deduplicación y copia de seguridad JSON.
  - Cálculo oficial por **método FIFO global** (compras, ventas, permutas cripto-a-cripto como doble operación, staking/earn, airdrops/premios y transferencias internas neutras) + escala del ahorro (19 %–30 %), compensación de pérdidas (límite 25 % y arrastre 4 años), alerta de recompra en ±2 meses y control orientativo del Modelo 721.
  - **Guía exacta para Renta WEB (Modelo 100)**: importes listos para copiar en **casillas 1800–1814** (transmisiones y permutas con trazabilidad FIFO lote a lote), **casilla 0027** (staking/earn) y **casilla 0304** (airdrops/premios), impacto combinado con tu nómina y exportación a **PDF fiscal cripto** y **Excel**.
- **Modo claro y oscuro OLED (`#000000`)**, diseño responsive (ordenador, iPad y iPhone) y privacidad total (ningún dato personal sale del navegador).

---

## Estructura del proyecto

```text
calculadora-irpf/
├── .github/workflows/deploy.yml   # Publicación automática en GitHub Pages
├── fiscal/
│   ├── 2025.json                  # Normativa y tablas 2025
│   ├── 2026.json                  # Normativa y tablas 2026
│   └── 2027.json                  # Normativa y tablas 2027
├── public/
│   └── favicon.svg
├── src/
│   ├── engine/                    # Motor fiscal independiente (sin UI)
│   │   ├── types.ts
│   │   ├── registry.ts            # Auto-descubrimiento de fiscal/*.json
│   │   ├── validation.ts
│   │   ├── scales.ts
│   │   ├── socialSecurity.ts
│   │   ├── irpfWithholding.ts
│   │   ├── irpfAnnual.ts
│   │   ├── calculator.ts
│   │   └── __tests__/calculator.test.ts
│   ├── components/                # Interfaz React + Tailwind + Recharts
│   ├── utils/                     # Formato, LocalStorage y exportación PDF
│   ├── App.tsx
│   └── main.tsx
├── vite.config.ts
└── package.json
```

---

## Ejecución en local

### Requisitos
- Node.js 20 o superior (`node -v`)
- npm 10 o superior (`npm -v`)

### Comandos

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar el servidor de desarrollo local
npm run dev

# 3. Ejecutar las pruebas automáticas del motor fiscal
npm test

# 4. Verificar tipos TypeScript
npm run typecheck

# 5. Generar la versión de producción (carpeta dist/)
npm run build

# 6. Previsualizar localmente la versión de producción
npm run preview
```

---

## Cómo actualizar la normativa cada año

El motor detecta automáticamente cualquier archivo JSON ubicado en la carpeta `fiscal/` mediante `import.meta.glob`.

Para incorporar un nuevo ejercicio fiscal (por ejemplo, **2028**):

1. Duplica `fiscal/2027.json` como `fiscal/2028.json`.
2. Actualiza `"year": 2028`, `"label"`, `"lastUpdated"`, `"sources"`, las bases/tipos de Seguridad Social (MEI y solidaridad DT 42ª LGSS), la deducción SMI y las escalas autonómicas/forales aprobadas en el BOE y boletines autonómicos.
3. Ejecuta `npm test` y `npm run build` para verificar los cálculos.
4. Sube los cambios a `main`: GitHub Actions publicará la nueva versión automáticamente sin necesidad de modificar el código del motor.

---

## Publicación paso a paso en GitHub Pages

1. **Crea un nuevo repositorio en GitHub** llamado, por ejemplo, `calculadora-irpf` (público para usar GitHub Pages gratis).
2. **Inicializa Git y sube el proyecto** desde la carpeta del proyecto:
   ```bash
   git init
   git add .
   git commit -m "Versión inicial de la calculadora de IRPF y salario neto"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/calculadora-irpf.git
   git push -u origin main
   ```
3. **Activa GitHub Pages con GitHub Actions**:
   - En tu repositorio de GitHub, ve a **Settings → Pages**.
   - En el apartado **Build and deployment → Source**, selecciona **GitHub Actions**.
4. **Espera a que finalice el workflow**:
   - Ve a la pestaña **Actions** del repositorio y comprueba que el flujo *Compilar, probar y publicar en GitHub Pages* finaliza en verde (ejecuta comprobación de tipos, pruebas unitarias, compilación y despliegue).
5. **Accede a tu aplicación publicada**:
   - Estará disponible en `https://TU_USUARIO.github.io/calculadora-irpf/`.
   - Cada vez que hagas `git push` a la rama `main`, la web se recompilará y actualizará automáticamente.

---

## Fuentes oficiales y aviso legal

Los cálculos se apoyan en la normativa publicada en el **Boletín Oficial del Estado (BOE)**, la **Agencia Estatal de Administración Tributaria (AEAT)**, la **Tesorería General de la Seguridad Social (TGSS)** y las **Haciendas Forales** del País Vasco y Navarra.

> **Aviso:** Esta herramienta ofrece estimaciones orientativas para rendimientos del trabajo de un único pagador en tributación individual. No sustituye al Servicio de Cálculo de Retenciones ni a Renta WEB de la AEAT ni a las aplicaciones oficiales de las Haciendas Forales.
