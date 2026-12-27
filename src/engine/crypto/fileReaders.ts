import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import {
  buildPreviewFromGrid,
  parseCsvToGrid,
  parseTextLinesToPreview,
} from './parsers';
import type { ParsedFilePreview } from './types';

function extensionOf(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

async function readPdfTextLines(buffer: ArrayBuffer): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist');
  // Worker servido desde el propio bundle (compatible 100 % con GitHub Pages y subrutas)
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const allLines: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    // Agrupar fragmentos por coordenada Y aproximada para reconstruir filas de tabla
    const rowsByY = new Map<number, Array<{ x: number; text: string }>>();

    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const transform = item.transform as number[];
      const x = transform[4] ?? 0;
      const y = Math.round((transform[5] ?? 0) / 3) * 3;
      const bucket = rowsByY.get(y) ?? [];
      bucket.push({ x, text: item.str.trim() });
      rowsByY.set(y, bucket);
    }

    const sortedY = Array.from(rowsByY.keys()).sort((a, b) => b - a);
    for (const y of sortedY) {
      const cells = rowsByY.get(y)!.sort((a, b) => a.x - b.x);
      allLines.push(cells.map((c) => c.text).join('  '));
    }
  }

  return allLines;
}

function readExcelGrid(buffer: ArrayBuffer): string[][] {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = wb.Sheets[firstSheetName];
  const rawGrid = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  return rawGrid.map((row) =>
    (Array.isArray(row) ? row : []).map((cell) => {
      if (cell === null || cell === undefined) return '';
      return String(cell).trim();
    }),
  );
}

async function readDocxLines(buffer: ArrayBuffer): Promise<string[]> {
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  return result.value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

export async function parseCryptoFile(file: File): Promise<ParsedFilePreview> {
  const ext = extensionOf(file.name);

  if (ext === 'csv' || ext === 'txt') {
    const text = await file.text();
    const grid = parseCsvToGrid(text);
    return buildPreviewFromGrid(grid, file.name, 'csv');
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const buffer = await file.arrayBuffer();
    const grid = readExcelGrid(buffer);
    return buildPreviewFromGrid(grid, file.name, 'xlsx');
  }

  if (ext === 'pdf') {
    const buffer = await file.arrayBuffer();
    const lines = await readPdfTextLines(buffer);
    return parseTextLinesToPreview(lines, file.name, 'pdf');
  }

  if (ext === 'docx') {
    const buffer = await file.arrayBuffer();
    const lines = await readDocxLines(buffer);
    return parseTextLinesToPreview(lines, file.name, 'docx');
  }

  return {
    fileName: file.name,
    fileType: 'csv',
    detectedExchange: 'otro',
    headers: [],
    rawRows: [],
    mapping: null,
    needsManualMapping: true,
    transactions: [],
    warnings: [
      `Formato ".${ext}" no soportado. Usa archivos CSV (Coinbase/Bit2Me), Excel (.xlsx de Bit2Me), PDF o Word (.docx).`,
    ],
  };
}

export function exportTransactionsToExcel(
  rows: Array<Record<string, string | number>>,
  fileName: string,
): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Fiscalidad Cripto');
  XLSX.writeFile(wb, fileName);
}
