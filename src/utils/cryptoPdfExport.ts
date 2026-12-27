import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CryptoTaxReport } from '../engine/crypto';
import { formatEur, formatPct, formatSignedEur } from './format';

export function exportCryptoReportToPdf(report: CryptoTaxReport): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const today = new Date().toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  // Cabecera
  doc.setFillColor(10, 10, 10);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(`Informe Fiscal de Criptomonedas · Renta ${report.fiscalYear}`, 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Método FIFO global AEAT (Bit2Me / Coinbase)  |  Emitido el ${today}`,
    14,
    23,
  );
  doc.text(
    'Calculadora IRPF · Procesado 100 % localmente en el navegador',
    14,
    29,
  );

  // Tabla 1: Resumen de Casillas Renta WEB (Modelo 100)
  autoTable(doc, {
    startY: 42,
    head: [['Casilla Renta WEB', 'Concepto fiscal AEAT', 'Base', 'Importe a consignar']],
    body: [
      [
        `Casillas ${report.casillas.disposalsRange}`,
        `Transmisiones y permutas (${report.disposals.length} ops. · FIFO)`,
        'Base del ahorro',
        formatSignedEur(report.netDisposalsBeforeOffsetEur),
      ],
      [
        `Casilla ${report.casillas.casilla0027Code}`,
        `Staking, Earn y Lending (${report.stakingItems.length} abonos)`,
        'Base del ahorro',
        formatEur(report.casillas.casilla0027Amount),
      ],
      [
        `Casilla ${report.casillas.casilla0304Code}`,
        `Airdrops, Learn & Earn y premios (${report.airdropItems.length} abonos)`,
        'Base general',
        formatEur(report.casillas.casilla0304Amount),
      ],
      [
        'Cuota ahorro estimada',
        `Escala del ahorro (tipo efectivo ${formatPct(report.effectiveSavingsRate)})`,
        `Base: ${formatEur(report.taxableSavingsBaseEur)}`,
        formatEur(report.savingsTaxEur),
      ],
      [
        'Impacto base general',
        'Incremento estimado por premios/airdrops (0304)',
        `+${formatEur(report.generalBaseAdditionEur)}`,
        formatEur(report.estimatedGeneralTaxImpactEur),
      ],
      [
        'TOTAL IMPUESTO CRIPTO',
        'Cuota IRPF estimada atribuible a criptomonedas',
        'Ahorro + General',
        formatEur(report.totalEstimatedCryptoTaxEur),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.3 },
    columnStyles: { 3: { halign: 'right', fontStyle: 'bold' } },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 5) {
        data.cell.styles.fillColor = [236, 253, 245];
      }
    },
  });

  // Tabla 2: Detalle de operaciones para Casilla 1800
  const yAfterSummary =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 110;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`Detalle de transmisiones y permutas (Casilla ${report.casillas.disposalsHeader})`, 14, yAfterSummary + 10);

  autoTable(doc, {
    startY: yAfterSummary + 14,
    head: [
      [
        'Fecha venta',
        'Moneda',
        'Contraprestación',
        'F. Adq. FIFO',
        'Valor transm.',
        'Valor adq.',
        'Resultado',
      ],
    ],
    body:
      report.disposals.length > 0
        ? report.disposals.map((d) => [
            d.timestamp.slice(0, 10),
            `${d.asset} (${d.quantity.toFixed(4)})`,
            d.isSwap ? `Permuta → ${d.receivedAsset ?? ''}` : 'Euros (EUR)',
            d.firstAcquisitionDate ? d.firstAcquisitionDate.slice(0, 10) : 'Sin hist.',
            formatEur(d.proceedsEur),
            formatEur(d.costBasisEur),
            formatSignedEur(d.gainLossEur),
          ])
        : [['—', 'Sin transmisiones en el ejercicio', '—', '—', '0,00 €', '0,00 €', '0,00 €']],
    theme: 'striped',
    headStyles: { fillColor: [2, 132, 199], textColor: 255, fontSize: 7.8 },
    bodyStyles: { fontSize: 7.5 },
    columnStyles: {
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // Página 2: Anexo de trazabilidad FIFO y cartera remanente
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Anexo de trazabilidad FIFO (lotes consumidos por transmisión)', 14, 18);

  const fifoRows: string[][] = [];
  for (const d of report.disposals) {
    for (const c of d.consumptions) {
      fifoRows.push([
        d.timestamp.slice(0, 10),
        d.asset,
        c.acquiredAt.slice(0, 10),
        c.exchange.toUpperCase(),
        c.originType,
        c.quantityConsumed.toFixed(6),
        formatEur(c.costBasisEur),
      ]);
    }
  }

  autoTable(doc, {
    startY: 22,
    head: [['F. Venta', 'Activo', 'F. Lote FIFO', 'Exchange lote', 'Origen', 'Cantidad', 'Coste FIFO']],
    body:
      fifoRows.length > 0
        ? fifoRows
        : [['—', 'Sin lotes consumidos en el ejercicio', '—', '—', '—', '—', '0,00 €']],
    theme: 'grid',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 7.8 },
    bodyStyles: { fontSize: 7.5 },
    columnStyles: { 5: { halign: 'right' }, 6: { halign: 'right' } },
  });

  const yAfterFifo =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Cartera remanente FIFO a 31/12/${report.fiscalYear}`, 14, yAfterFifo + 10);

  autoTable(doc, {
    startY: yAfterFifo + 14,
    head: [['Activo', 'Cantidad remanente', 'Coste medio unitario', 'Coste FIFO total', 'Exchanges']],
    body:
      report.remainingPortfolio.length > 0
        ? report.remainingPortfolio.map((h) => [
            h.asset,
            h.quantity.toFixed(6),
            formatEur(h.averageUnitCostEur),
            formatEur(h.totalCostBasisEur),
            h.exchanges.map((e) => e.toUpperCase()).join(', '),
          ])
        : [['—', 'Sin saldo remanente', '—', '0,00 €', '—']],
    theme: 'striped',
    headStyles: { fillColor: [13, 148, 136], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold' },
    },
  });

  const yEnd =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 220;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  const noteLines = doc.splitTextToSize(
    `Aviso orientativo: ${report.modelo721Alert.note} Este informe tiene carácter informativo y no sustituye al asesoramiento fiscal profesional ni a Renta WEB.`,
    pageWidth - 28,
  );
  doc.text(noteLines, 14, Math.min(272, yEnd + 10));

  doc.save(`informe-fiscal-cripto-${report.fiscalYear}.pdf`);
}
