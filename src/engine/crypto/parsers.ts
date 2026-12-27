import { round2 } from '../scales';
import type {
  CryptoColumnMapping,
  CryptoExchange,
  CryptoTransaction,
  CryptoTxType,
  ParsedFilePreview,
} from './types';

function normalizeHeader(h: string): string {
  return h
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Parsea números en formato europeo ("1.234,56 €") o anglosajón ("1,234.56" / "$120.50").
 */
export function parseFlexibleNumber(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (typeof raw !== 'string') return 0;
  let cleaned = raw
    .trim()
    .replace(/[€$£¥\s]/g, '')
    .replace(/EUR|USD/gi, '');
  if (!cleaned) return 0;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      // Formato europeo: 1.234,56
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // Formato inglés: 1,234.56
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma && !hasDot) {
    // Si tiene 1 coma seguida de 3 dígitos exactos y >1 parte podría ser millar, pero en cripto suele ser decimal
    const parts = cleaned.split(',');
    if (parts.length === 2) {
      cleaned = `${parts[0]}.${parts[1]}`;
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  }

  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Parsea fechas ISO, europeas (DD/MM/YYYY HH:mm:ss, DD-MM-YYYY) o seriales de Excel.
 */
export function parseFlexibleDate(raw: unknown): string | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString();
  }
  if (typeof raw === 'number' && raw > 25000 && raw < 80000) {
    // Número de serie de fecha de Excel (base 1899-12-30)
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    return new Date(utcMs).toISOString();
  }
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s) return null;

  // Formato europeo: DD/MM/YYYY o DD-MM-YYYY [HH:mm[:ss]]
  const euMatch = s.match(
    /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
  );
  if (euMatch) {
    const [, dd, mm, yyyy, hh = '12', min = '00', ss = '00'] = euMatch;
    const d = new Date(
      Date.UTC(
        Number(yyyy),
        Number(mm) - 1,
        Number(dd),
        Number(hh),
        Number(min),
        Number(ss),
      ),
    );
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }

  // Formato Coinbase / ISO ("2026-03-14 15:20:00 UTC" o "2026-03-14T15:20:00Z")
  const normalized = s.replace(' UTC', 'Z').replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/, '$1T$2');
  const parsed = new Date(normalized);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }
  return null;
}

export function classifyTxType(rawType: string): CryptoTxType | null {
  const t = normalizeHeader(rawType);
  if (!t) return null;

  // Staking / Earn / Lending / Intereses
  if (
    t.includes('staking') ||
    t.includes('earn') ||
    t.includes('interest') ||
    t.includes('interes') ||
    t.includes('lending') ||
    t.includes('yield') ||
    t.includes('recompensa de staking')
  ) {
    // "Learning Reward" / "Learn and Earn" de Coinbase es premio (casilla 0304), no staking
    if (t.includes('learning') || t.includes('learn')) return 'airdrop';
    return 'staking';
  }

  // Airdrops, premios, referidos, bonos, cashback
  if (
    t.includes('airdrop') ||
    t.includes('reward') ||
    t.includes('recompensa') ||
    t.includes('bonus') ||
    t.includes('bono') ||
    t.includes('regalo') ||
    t.includes('premio') ||
    t.includes('referral') ||
    t.includes('referido') ||
    t.includes('cashback') ||
    t.includes('promo') ||
    t.includes('giveaway') ||
    t.includes('fork')
  ) {
    return 'airdrop';
  }

  // Permutas / Swap / Convert
  if (
    t.includes('swap') ||
    t.includes('convert') ||
    t.includes('conversion') ||
    t.includes('permuta') ||
    t.includes('intercambio') ||
    t.includes('exchange')
  ) {
    return 'swap';
  }

  // Compras
  if (
    t.includes('buy') ||
    t.includes('compra') ||
    t.includes('purchase') ||
    t.includes('adquisicion') ||
    t.includes('advance trade buy')
  ) {
    return 'buy';
  }

  // Ventas
  if (
    t.includes('sell') ||
    t.includes('venta') ||
    t.includes('sale') ||
    t.includes('transmision') ||
    t.includes('advance trade sell')
  ) {
    return 'sell';
  }

  // Transferencias / Depósitos / Retiradas
  if (
    t.includes('deposit') ||
    t.includes('deposito') ||
    t.includes('receive') ||
    t.includes('recib') ||
    t.includes('ingreso') ||
    t.includes('transfer in')
  ) {
    return 'transfer_in';
  }
  if (
    t.includes('withdraw') ||
    t.includes('retirada') ||
    t.includes('send') ||
    t.includes('envio') ||
    t.includes('transfer')
  ) {
    return 'transfer_out';
  }

  return null;
}

/**
 * Extrae el activo y cantidad recibidos en notas de Coinbase Convert ("Converted 0.5 ETH to 1250.40 USDC")
 * o de Bit2Me ("Intercambio de 0.01 BTC a 0.25 ETH").
 */
export function parseSwapNote(notes: string): { receivedAsset: string; receivedQuantity: number } | null {
  if (!notes) return null;
  const match = notes.match(
    /(?:to|por|a|into)\s+([\d.,]+)\s+([A-Za-z0-9]{2,10})\b/i,
  );
  if (!match) return null;
  const qty = parseFlexibleNumber(match[1]);
  const asset = match[2].toUpperCase();
  if (qty > 0 && asset) {
    return { receivedAsset: asset, receivedQuantity: qty };
  }
  return null;
}

/**
 * Parser CSV respetando comillas dobles, comas internas y delimitador coma o punto y coma.
 */
export function parseCsvToGrid(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  // Detectar delimitador en la primera línea con >= 3 separadores
  const sampleLine =
    lines.find((l) => (l.match(/;/g)?.length ?? 0) >= 3 || (l.match(/,/g)?.length ?? 0) >= 3) ??
    lines[0];
  const delimiter =
    (sampleLine.match(/;/g)?.length ?? 0) > (sampleLine.match(/,/g)?.length ?? 0) ? ';' : ',';

  const grid: string[][] = [];
  for (const line of lines) {
    const row: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        row.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    row.push(current.trim());
    grid.push(row);
  }
  return grid;
}

/**
 * Localiza la fila real de cabecera (Coinbase incluye 2-7 líneas de metadatos al inicio del CSV).
 */
function findHeaderRowIndex(grid: string[][]): number {
  const headerKeywords = [
    'timestamp',
    'fecha',
    'date',
    'transaction type',
    'tipo',
    'type',
    'asset',
    'moneda',
    'activo',
    'currency',
    'quantity',
    'cantidad',
    'amount',
  ];

  let bestIdx = 0;
  let bestScore = -1;

  for (let i = 0; i < Math.min(grid.length, 15); i++) {
    const cells = grid[i].map(normalizeHeader);
    let score = 0;
    for (const c of cells) {
      if (headerKeywords.some((kw) => c === kw || c.includes(kw))) {
        score += 1;
      }
    }
    if (score > bestScore && cells.filter(Boolean).length >= 3) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function detectExchangeFromHeaders(
  headers: string[],
  fileName: string,
): CryptoExchange {
  const joined = `${fileName} ${headers.join(' ')}`.toLowerCase();
  if (
    joined.includes('coinbase') ||
    (joined.includes('transaction type') && joined.includes('quantity transacted'))
  ) {
    return 'coinbase';
  }
  if (
    joined.includes('bit2me') ||
    (joined.includes('tipo') &&
      (joined.includes('moneda origen') ||
        joined.includes('wallet') ||
        joined.includes('importe eur')))
  ) {
    return 'bit2me';
  }
  return 'otro';
}

export function inferColumnMapping(headers: string[]): CryptoColumnMapping | null {
  const findCol = (patterns: string[]): string | undefined => {
    for (const p of patterns) {
      const exact = headers.find((h) => normalizeHeader(h) === p);
      if (exact) return exact;
    }
    for (const p of patterns) {
      const partial = headers.find((h) => normalizeHeader(h).includes(p));
      if (partial) return partial;
    }
    return undefined;
  };

  const dateCol = findCol(['timestamp', 'fecha', 'date', 'created at', 'fecha y hora', 'time']);
  const typeCol = findCol(['transaction type', 'tipo', 'type', 'operacion', 'operation', 'movimiento']);
  const assetCol = findCol([
    'asset',
    'moneda',
    'criptomoneda',
    'activo',
    'moneda origen',
    'currency',
    'coin',
    'token',
    'divisa',
  ]);
  const quantityCol = findCol([
    'quantity transacted',
    'cantidad',
    'cantidad origen',
    'quantity',
    'amount',
    'unidades',
    'size',
  ]);
  const totalEurCol = findCol([
    'subtotal',
    'importe eur',
    'total eur',
    'valor eur',
    'valor mercado eur',
    'total inclusive',
    'total',
    'importe',
    'eur',
    'value',
  ]);
  const unitPriceCol = findCol([
    'price at transaction',
    'spot price at transaction',
    'precio',
    'price',
    'cotizacion',
  ]);
  const feeEurCol = findCol([
    'fees and or spread',
    'comision eur',
    'comision',
    'fee eur',
    'fee',
    'fees',
  ]);
  const receivedAssetCol = findCol([
    'moneda destino',
    'activo recibido',
    'received asset',
    'to asset',
    'destino',
  ]);
  const receivedQuantityCol = findCol([
    'cantidad destino',
    'cantidad recibida',
    'received quantity',
    'to amount',
  ]);
  const notesCol = findCol(['notes', 'notas', 'descripcion', 'description', 'concepto']);
  const idCol = findCol(['id', 'txid', 'hash', 'transaction id', 'referencia']);

  if (!dateCol || !typeCol || !assetCol || !quantityCol) {
    return null;
  }

  return {
    dateCol,
    typeCol,
    assetCol,
    quantityCol,
    totalEurCol: totalEurCol ?? '',
    unitPriceCol,
    feeEurCol,
    receivedAssetCol,
    receivedQuantityCol,
    notesCol,
    idCol,
  };
}

export function mapRowsToTransactions(
  rows: Record<string, string>[],
  mapping: CryptoColumnMapping,
  exchange: CryptoExchange,
  fileName: string,
): { transactions: CryptoTransaction[]; warnings: string[] } {
  const transactions: CryptoTransaction[] = [];
  const warnings: string[] = [];

  rows.forEach((row, index) => {
    const rawDate = row[mapping.dateCol] ?? '';
    const rawType = row[mapping.typeCol] ?? '';
    const rawAsset = (row[mapping.assetCol] ?? '').trim().toUpperCase();
    const rawQty = row[mapping.quantityCol] ?? '';

    const timestamp = parseFlexibleDate(rawDate);
    if (!timestamp) return;

    const txType = classifyTxType(rawType);
    if (!txType) {
      if (rawType.trim()) {
        warnings.push(`Fila ${index + 2}: tipo "${rawType}" no reconocido (omitida).`);
      }
      return;
    }

    const quantity = Math.abs(parseFlexibleNumber(rawQty));
    if (!rawAsset || quantity <= 0) return;

    // Ignorar ingresos/retiradas puras de EUR (fiat) que no son operaciones cripto
    if (
      (rawAsset === 'EUR' || rawAsset === 'USD') &&
      (txType === 'transfer_in' || txType === 'transfer_out')
    ) {
      return;
    }

    let totalEur = mapping.totalEurCol
      ? Math.abs(parseFlexibleNumber(row[mapping.totalEurCol]))
      : 0;
    const feeEur = mapping.feeEurCol
      ? Math.abs(parseFlexibleNumber(row[mapping.feeEurCol]))
      : 0;

    if (totalEur === 0 && mapping.unitPriceCol) {
      const unitPrice = Math.abs(parseFlexibleNumber(row[mapping.unitPriceCol]));
      if (unitPrice > 0) {
        totalEur = round2(unitPrice * quantity);
      }
    }

    // Coinbase "Total (inclusive of fees)" incluye la comisión si no hubo columna Subtotal
    if (
      exchange === 'coinbase' &&
      mapping.totalEurCol &&
      normalizeHeader(mapping.totalEurCol).includes('inclusive') &&
      feeEur > 0 &&
      totalEur > feeEur
    ) {
      totalEur = round2(totalEur - feeEur);
    }

    const notes = mapping.notesCol ? (row[mapping.notesCol] ?? '').trim() : undefined;
    const externalId = mapping.idCol ? (row[mapping.idCol] ?? '').trim() : undefined;

    let receivedAsset = mapping.receivedAssetCol
      ? (row[mapping.receivedAssetCol] ?? '').trim().toUpperCase()
      : undefined;
    let receivedQuantity = mapping.receivedQuantityCol
      ? Math.abs(parseFlexibleNumber(row[mapping.receivedQuantityCol]))
      : undefined;

    if (txType === 'swap' && (!receivedAsset || !receivedQuantity) && notes) {
      const parsedNote = parseSwapNote(notes);
      if (parsedNote) {
        receivedAsset = parsedNote.receivedAsset;
        receivedQuantity = parsedNote.receivedQuantity;
      }
    }

    const needsEurReview =
      totalEur <= 0 && txType !== 'transfer_in' && txType !== 'transfer_out';

    transactions.push({
      id: `tx-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      externalId: externalId || undefined,
      timestamp,
      exchange,
      type: txType,
      asset: rawAsset,
      quantity,
      totalEur: round2(totalEur),
      feeEur: round2(feeEur),
      receivedAsset: receivedAsset || undefined,
      receivedQuantity: receivedQuantity && receivedQuantity > 0 ? receivedQuantity : undefined,
      notes: notes || undefined,
      sourceFile: fileName,
      needsEurReview,
    });
  });

  return { transactions, warnings };
}

export function buildPreviewFromGrid(
  grid: string[][],
  fileName: string,
  fileType: ParsedFilePreview['fileType'],
): ParsedFilePreview {
  if (grid.length < 2) {
    return {
      fileName,
      fileType,
      detectedExchange: 'otro',
      headers: [],
      rawRows: [],
      mapping: null,
      needsManualMapping: true,
      transactions: [],
      warnings: ['No se encontraron suficientes filas con datos en el archivo.'],
    };
  }

  const headerIdx = findHeaderRowIndex(grid);
  const headers = grid[headerIdx].map((h, i) => (h.trim() ? h.trim() : `Columna_${i + 1}`));
  const rawRows: Record<string, string>[] = [];

  for (let i = headerIdx + 1; i < grid.length; i++) {
    const line = grid[i];
    if (!line || line.every((c) => !c.trim())) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, colIdx) => {
      obj[h] = (line[colIdx] ?? '').trim();
    });
    rawRows.push(obj);
  }

  const detectedExchange = detectExchangeFromHeaders(headers, fileName);
  const mapping = inferColumnMapping(headers);

  if (!mapping) {
    return {
      fileName,
      fileType,
      detectedExchange,
      headers,
      rawRows,
      mapping: null,
      needsManualMapping: true,
      transactions: [],
      warnings: [
        'No se pudieron identificar automáticamente todas las columnas obligatorias (Fecha, Tipo, Activo, Cantidad). Asigna las columnas manualmente abajo.',
      ],
    };
  }

  const mapped = mapRowsToTransactions(rawRows, mapping, detectedExchange, fileName);
  return {
    fileName,
    fileType,
    detectedExchange,
    headers,
    rawRows,
    mapping,
    needsManualMapping: mapped.transactions.length === 0,
    transactions: mapped.transactions,
    warnings: mapped.warnings,
  };
}

/**
 * Extrae transacciones de texto plano procedente de un PDF (Bit2Me Tax / Coinbase PDF) o Word.
 */
export function parseTextLinesToPreview(
  lines: string[],
  fileName: string,
  fileType: 'pdf' | 'docx',
): ParsedFilePreview {
  const joined = `${fileName} ${lines.slice(0, 20).join(' ')}`.toLowerCase();
  const detectedExchange: CryptoExchange = joined.includes('bit2me')
    ? 'bit2me'
    : joined.includes('coinbase')
      ? 'coinbase'
      : 'otro';

  const transactions: CryptoTransaction[] = [];
  const warnings: string[] = [];

  const dateRegex = /(\d{1,2}[/.-]\d{1,2}[/.-]\d{4}|\d{4}-\d{2}-\d{2})/;
  const typeRegex =
    /\b(buy|sell|swap|convert|staking|earn|airdrop|reward|learning reward|compra|venta|permuta|intercambio|recompensa|regalo|premio|deposito|depósito|retirada|transferencia)\b/i;

  lines.forEach((rawLine, idx) => {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (line.length < 12) return;

    const dateMatch = line.match(dateRegex);
    const typeMatch = line.match(typeRegex);
    if (!dateMatch || !typeMatch) return;

    const timestamp = parseFlexibleDate(dateMatch[1]);
    const txType = classifyTxType(typeMatch[1]);
    if (!timestamp || !txType) return;

    // Buscar par cantidad + ticker (ej: "0,05 BTC" o "1.25 ETH")
    const assetMatch = line.match(/([\d.,]+)\s+([A-Z]{2,8})\b/);
    // Buscar importe en euros (ej: "3.250,40 €" o "3250.40 EUR")
    const eurMatch = line.match(/([\d.,]+)\s*(?:€|EUR)\b/i);

    if (!assetMatch) return;
    const quantity = Math.abs(parseFlexibleNumber(assetMatch[1]));
    const asset = assetMatch[2].toUpperCase();
    const totalEur = eurMatch ? Math.abs(parseFlexibleNumber(eurMatch[1])) : 0;

    if (quantity <= 0 || asset === 'EUR') return;

    const swapInfo = txType === 'swap' ? parseSwapNote(line) : null;

    transactions.push({
      id: `tx-doc-${Date.now()}-${idx}`,
      timestamp,
      exchange: detectedExchange,
      type: txType,
      asset,
      quantity,
      totalEur: round2(totalEur),
      feeEur: 0,
      receivedAsset: swapInfo?.receivedAsset,
      receivedQuantity: swapInfo?.receivedQuantity,
      notes: line.slice(0, 140),
      sourceFile: fileName,
      needsEurReview: totalEur <= 0 && txType !== 'transfer_in' && txType !== 'transfer_out',
    });
  });

  if (transactions.length === 0) {
    warnings.push(
      `No se pudieron extraer filas estructuradas de "${fileName}". En informes PDF complejos o escaneados es recomendable exportar el CSV oficial de Coinbase o el Excel (.xlsx) / CSV de Bit2Me para máxima precisión.`,
    );
  } else {
    warnings.push(
      `Se extrajeron ${transactions.length} movimientos desde ${fileType.toUpperCase()}. Revisa los importes en EUR y las comisiones en la vista previa antes de confirmar.`,
    );
  }

  return {
    fileName,
    fileType,
    detectedExchange,
    headers: ['Fecha', 'Tipo', 'Activo', 'Cantidad', 'Importe EUR'],
    rawRows: [],
    mapping: null,
    needsManualMapping: false,
    transactions,
    warnings,
  };
}

/**
 * Deduplica movimientos nuevos frente a los ya existentes.
 */
export function deduplicateTransactions(
  existing: CryptoTransaction[],
  incoming: CryptoTransaction[],
): { merged: CryptoTransaction[]; addedCount: number; skippedDuplicates: number } {
  const fingerprint = (tx: CryptoTransaction): string => {
    if (tx.externalId) {
      return `ext::${tx.exchange}::${tx.externalId}`;
    }
    const day = tx.timestamp.slice(0, 16); // precisión al minuto
    return `sig::${day}::${tx.exchange}::${tx.type}::${tx.asset}::${tx.quantity.toFixed(6)}::${tx.totalEur.toFixed(2)}`;
  };

  const seen = new Set(existing.map(fingerprint));
  const added: CryptoTransaction[] = [];
  let skippedDuplicates = 0;

  for (const tx of incoming) {
    const fp = fingerprint(tx);
    if (seen.has(fp)) {
      skippedDuplicates += 1;
    } else {
      seen.add(fp);
      added.push(tx);
    }
  }

  return {
    merged: [...existing, ...added],
    addedCount: added.length,
    skippedDuplicates,
  };
}

/**
 * Plantilla CSV estándar descargable compatible con Bit2Me, Coinbase y carga manual.
 */
export function buildCsvTemplateContent(): string {
  return [
    'Fecha;Tipo;Moneda;Cantidad;Importe EUR;Comision EUR;Moneda Destino;Cantidad Destino;Notas',
    '2025-02-10 10:15:00;Compra;BTC;0,10;8500,00;15,00;;;Compra inicial Bit2Me',
    '2026-03-18 14:30:00;Venta;BTC;0,05;4900,00;12,00;;;Venta parcial a euros',
    '2026-05-04 09:00:00;Permuta;ETH;1,00;3100,00;8,00;SOL;18,50;Swap ETH por SOL',
    '2026-06-15 08:00:00;Staking;SOL;0,42;72,50;0,00;;;Recompensa Bit2Me Earn',
    '2026-08-22 18:00:00;Airdrop;OP;25,00;48,00;0,00;;;Coinbase Learn & Earn',
  ].join('\n');
}

/**
 * Dataset realista de demostración (Bit2Me + Coinbase) abarcando 2025 y 2026
 * para probar FIFO multi-exchange, permutas, staking, premios y casillas Renta WEB.
 */
export function createDemoCryptoTransactions(targetYear = 2026): CryptoTransaction[] {
  const prevYear = targetYear - 1;
  return [
    {
      id: 'demo-1',
      externalId: 'B2M-001',
      timestamp: `${prevYear}-03-12T10:15:00.000Z`,
      exchange: 'bit2me',
      type: 'buy',
      asset: 'BTC',
      quantity: 0.12,
      totalEur: 7200,
      feeEur: 18,
      notes: 'Compra BTC en Bit2Me (lote FIFO 1)',
    },
    {
      id: 'demo-2',
      externalId: 'CB-002',
      timestamp: `${prevYear}-09-20T16:40:00.000Z`,
      exchange: 'coinbase',
      type: 'buy',
      asset: 'BTC',
      quantity: 0.08,
      totalEur: 5600,
      feeEur: 22,
      notes: 'Compra BTC en Coinbase (lote FIFO 2)',
    },
    {
      id: 'demo-3',
      externalId: 'CB-003',
      timestamp: `${prevYear}-11-05T11:00:00.000Z`,
      exchange: 'coinbase',
      type: 'buy',
      asset: 'ETH',
      quantity: 2.0,
      totalEur: 5200,
      feeEur: 15,
      notes: 'Compra ETH en Coinbase',
    },
    {
      id: 'demo-4',
      externalId: 'CB-004',
      timestamp: `${targetYear}-02-14T13:20:00.000Z`,
      exchange: 'coinbase',
      type: 'sell',
      asset: 'BTC',
      quantity: 0.15,
      totalEur: 13500,
      feeEur: 35,
      notes: 'Venta BTC (consume 0,12 de Bit2Me + 0,03 de Coinbase por FIFO global)',
    },
    {
      id: 'demo-5',
      externalId: 'B2M-005',
      timestamp: `${targetYear}-04-10T09:45:00.000Z`,
      exchange: 'bit2me',
      type: 'swap',
      asset: 'ETH',
      quantity: 1.0,
      totalEur: 3150,
      feeEur: 10,
      receivedAsset: 'SOL',
      receivedQuantity: 19.5,
      notes: 'Permuta ETH → SOL en Bit2Me',
    },
    {
      id: 'demo-6',
      externalId: 'B2M-006',
      timestamp: `${targetYear}-05-01T08:00:00.000Z`,
      exchange: 'bit2me',
      type: 'staking',
      asset: 'SOL',
      quantity: 0.65,
      totalEur: 112.4,
      feeEur: 0,
      notes: 'Bit2Me Earn · Staking SOL (Casilla 0027)',
    },
    {
      id: 'demo-7',
      externalId: 'CB-007',
      timestamp: `${targetYear}-06-18T18:10:00.000Z`,
      exchange: 'coinbase',
      type: 'staking',
      asset: 'ETH',
      quantity: 0.045,
      totalEur: 146.25,
      feeEur: 0,
      notes: 'Coinbase Staking ETH (Casilla 0027)',
    },
    {
      id: 'demo-8',
      externalId: 'CB-008',
      timestamp: `${targetYear}-07-22T12:00:00.000Z`,
      exchange: 'coinbase',
      type: 'airdrop',
      asset: 'OP',
      quantity: 40,
      totalEur: 76.0,
      feeEur: 0,
      notes: 'Coinbase Learn & Earn (Casilla 0304)',
    },
    {
      id: 'demo-9',
      externalId: 'B2M-009',
      timestamp: `${targetYear}-09-12T15:30:00.000Z`,
      exchange: 'bit2me',
      type: 'airdrop',
      asset: 'B2M',
      quantity: 3200,
      totalEur: 64.0,
      feeEur: 0,
      notes: 'Recompensa programa referidos Bit2Me (Casilla 0304)',
    },
    {
      id: 'demo-10',
      externalId: 'B2M-010',
      timestamp: `${targetYear}-10-28T17:05:00.000Z`,
      exchange: 'bit2me',
      type: 'sell',
      asset: 'SOL',
      quantity: 10.0,
      totalEur: 1420,
      feeEur: 6,
      notes: 'Venta parcial SOL con minusvalía (compensa parte de ganancias)',
    },
    {
      id: 'demo-11',
      externalId: 'TR-011',
      timestamp: `${targetYear}-11-11T10:00:00.000Z`,
      exchange: 'coinbase',
      type: 'transfer_out',
      asset: 'ETH',
      quantity: 0.5,
      totalEur: 0,
      feeEur: 2.5,
      notes: 'Transferencia interna Coinbase → Bit2Me (neutra fiscalmente)',
    },
  ];
}
