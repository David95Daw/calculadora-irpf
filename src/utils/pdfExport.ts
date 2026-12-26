import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CalculationResult } from '../engine';
import {
  CONTRACT_TYPE_LABELS,
  DISABILITY_GRADE_LABELS,
  EMPLOYMENT_STATUS_LABELS,
  FAMILY_SITUATION_LABELS,
  formatEur,
  formatPct,
  formatSignedEur,
} from './format';

export function exportCalculationToPdf(result: CalculationResult): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const today = new Date().toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  // Cabecera corporativa
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Informe de Cálculo Salarial e IRPF en España', 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${result.fiscalYearLabel}  |  Residencia fiscal: ${result.annualIrpf.regionName}  |  Emitido el ${today}`,
    14,
    23,
  );
  doc.text(
    'Calculadora IRPF · Cálculo local basado en normativa oficial AEAT y Seguridad Social',
    14,
    29,
  );

  // Tarjetas resumen en 3 bloques
  const yStart = 42;
  const cardWidth = (pageWidth - 28 - 8) / 3;
  const cards = [
    {
      title: 'SALARIO NETO ANUAL (NÓMINA)',
      value: formatEur(result.netAnnualPayroll),
      sub: `${formatEur(result.netPerPayment)} / paga (${result.input.numberOfPayments} pagas)`,
      accent: [16, 185, 129] as [number, number, number],
    },
    {
      title: 'RETENCIÓN IRPF EN NÓMINA',
      value: formatPct(result.withholding.withholdingRate),
      sub: `${formatEur(result.withholding.withholdingAnnual)} / año (${formatEur(result.withholding.withholdingPerPayment)} / paga)`,
      accent: [14, 165, 233] as [number, number, number],
    },
    {
      title: 'SEGURIDAD SOCIAL TRABAJADOR',
      value: formatEur(result.socialSecurity.totalWorkerAnnual),
      sub: `${formatEur(result.socialSecurity.totalWorkerPerPayment)} / paga (${formatPct(result.socialSecurity.effectiveWorkerRate)})`,
      accent: [245, 158, 11] as [number, number, number],
    },
  ];

  cards.forEach((card, i) => {
    const x = 14 + i * (cardWidth + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, yStart, cardWidth, 24, 2, 2, 'FD');
    doc.setFillColor(...card.accent);
    doc.rect(x, yStart, cardWidth, 2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(card.title, x + 3, yStart + 7.5);

    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(card.value, x + 3, yStart + 14.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    doc.text(card.sub, x + 3, yStart + 20.5);
  });

  // Tabla 1: Resumen económico y de nómina
  autoTable(doc, {
    startY: 73,
    head: [['Concepto salarial', 'Importe anual', `Por paga (${result.input.numberOfPayments})`, 'Mensual equiv. (12)']],
    body: [
      [
        'Salario bruto',
        formatEur(result.grossAnnual),
        formatEur(result.grossPerPayment),
        formatEur(result.grossMonthly12),
      ],
      [
        `Retención IRPF (${formatPct(result.withholding.withholdingRate)})`,
        `−${formatEur(result.withholding.withholdingAnnual)}`,
        `−${formatEur(result.withholding.withholdingPerPayment)}`,
        `−${formatEur(result.withholding.withholdingMonthly12)}`,
      ],
      [
        `Seguridad Social (${formatPct(result.socialSecurity.effectiveWorkerRate)})`,
        `−${formatEur(result.socialSecurity.totalWorkerAnnual)}`,
        `−${formatEur(result.socialSecurity.totalWorkerPerPayment)}`,
        `−${formatEur(result.socialSecurity.totalWorkerMonthly12)}`,
      ],
      [
        `Total deducciones (${formatPct(result.effectiveTotalDeductionRate)})`,
        `−${formatEur(result.totalDeductionsAnnual)}`,
        `−${formatEur(result.totalDeductionsPerPayment)}`,
        `−${formatEur(result.totalDeductionsAnnual / 12)}`,
      ],
      [
        'Salario neto en nómina',
        formatEur(result.netAnnualPayroll),
        formatEur(result.netPerPayment),
        formatEur(result.netMonthly12),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 4) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [236, 253, 245];
      }
    },
  });

  // Tabla 2: Retención en nómina vs Declaración de la Renta anual
  const lastY1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 125;
  const rentaStatusLabel =
    result.annualIrpf.rentaOutcome === 'a_devolver'
      ? `A devolver: ${formatEur(Math.abs(result.annualIrpf.estimatedRentaDifference))}`
      : result.annualIrpf.rentaOutcome === 'a_ingresar'
        ? `A ingresar: ${formatEur(result.annualIrpf.estimatedRentaDifference)}`
        : 'Resultado ajustado / neutro';

  autoTable(doc, {
    startY: lastY1 + 6,
    head: [['Diferencia: Retención de nómina vs. Declaración anual estimada (Modelo 100)', 'Importe']],
    body: [
      ['Base liquidable general estimada', formatEur(result.annualIrpf.taxableBaseGeneral)],
      ['IRPF retenido durante el año en nómina', formatEur(result.withholding.withholdingAnnual)],
      [
        `Cuota definitiva estimada del IRPF anual (${result.annualIrpf.regionName})`,
        formatEur(result.annualIrpf.estimatedAnnualTaxQuota),
      ],
      [
        'Tipo efectivo anual del IRPF / Tipo marginal combinado',
        `${formatPct(result.annualIrpf.effectiveAnnualIrpfRate)} / ${formatPct(result.annualIrpf.marginalCombinedRate)}`,
      ],
      ['Estimación de la declaración de la renta', `${rentaStatusLabel} (${formatSignedEur(result.annualIrpf.estimatedRentaDifference)})`],
      ['Salario neto anual efectivo tras declaración de la renta', formatEur(result.netAnnualAfterRenta)],
    ],
    theme: 'striped',
    headStyles: { fillColor: [2, 132, 199], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.3 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  // Tabla 3: Desglose de Seguridad Social y Perfil introducido
  const lastY2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 180;
  autoTable(doc, {
    startY: lastY2 + 6,
    head: [['Desglose Seguridad Social trabajador', 'Base / Tipo', 'Anual']],
    body: [
      [
        'Base anual de cotización (Grupo ' + result.socialSecurity.groupId + ')',
        `${formatEur(result.socialSecurity.annualMinBase)} – ${formatEur(result.socialSecurity.annualMaxBase)}`,
        formatEur(result.socialSecurity.annualContributionBase),
      ],
      [
        'Contingencias comunes',
        formatPct(result.socialSecurity.contingenciasComunesRate * 100),
        formatEur(result.socialSecurity.contingenciasComunes),
      ],
      [
        'Desempleo',
        formatPct(result.socialSecurity.desempleoRate * 100),
        formatEur(result.socialSecurity.desempleo),
      ],
      [
        'Formación profesional',
        formatPct(result.socialSecurity.formacionProfesionalRate * 100),
        formatEur(result.socialSecurity.formacionProfesional),
      ],
      [
        'Mecanismo de Equidad Intergeneracional (MEI)',
        formatPct(result.socialSecurity.meiRate * 100),
        formatEur(result.socialSecurity.mei),
      ],
      [
        'Cotización adicional de solidaridad',
        result.socialSecurity.solidarityTotal > 0 ? 'Tramos DT 42ª LGSS' : 'No aplica',
        formatEur(result.socialSecurity.solidarityTotal),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [217, 119, 6], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.2 },
    columnStyles: { 2: { halign: 'right' } },
  });

  // Página 2: Datos del perfil y limitaciones legales
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Parámetros introducidos en la simulación', 14, 18);

  autoTable(doc, {
    startY: 23,
    head: [['Parámetro', 'Valor seleccionado']],
    body: [
      ['Ejercicio fiscal', result.fiscalYearLabel],
      ['Comunidad / Ciudad Autónoma', result.annualIrpf.regionName],
      ['Situación laboral', EMPLOYMENT_STATUS_LABELS[result.input.employmentStatus]],
      [
        'Categoría profesional',
        result.input.employmentStatus === 'activo'
          ? `Grupo ${result.input.contributionGroup} — ${result.socialSecurity.groupName}`
          : 'No aplica',
      ],
      [
        'Tipo de contrato',
        result.input.employmentStatus === 'activo'
          ? CONTRACT_TYPE_LABELS[result.input.contractType]
          : 'No aplica',
      ],
      ['Edad', `${result.input.age} años`],
      ['Movilidad geográfica', result.input.geographicMobility ? 'Sí (+2.000 € art. 19.2.f)' : 'No'],
      ['Situación familiar (Modelo 145)', FAMILY_SITUATION_LABELS[result.input.familySituation]],
      [
        'Hijos a cargo',
        `${result.input.childrenUnder25} (< 25 años), ${result.input.childrenUnder3} (< 3 años) · ${
          result.input.childrenExclusive ? 'En exclusiva (100 %)' : 'Compartido (50 %)'
        }`,
      ],
      [
        'Ascendientes a cargo',
        `<65 disc.: ${result.input.ascendantsUnder65Disabled} | 65–74: ${result.input.ascendants65to74} | ≥75: ${result.input.ascendants75Plus} (entre ${result.input.ascendantsTaxpayersCount} contribuyente/s)`,
      ],
      [
        'Discapacidad del contribuyente',
        `${DISABILITY_GRADE_LABELS[result.input.taxpayerDisability]}${
          result.input.taxpayerReducedMobilityOrAssistance ? ' · Con movilidad reducida / asistencia' : ''
        }`,
      ],
    ],
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.3 },
  });

  const lastY3 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Limitaciones y alcance de la estimación', 14, lastY3 + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  let yCursor = lastY3 + 16;
  for (const lim of result.limitations) {
    const lines = doc.splitTextToSize(`• ${lim}`, pageWidth - 28);
    doc.text(lines, 14, yCursor);
    yCursor += lines.length * 4.5 + 1.5;
  }

  doc.save(`calculo-irpf-${result.fiscalYear}-${Math.round(result.grossAnnual)}eur.pdf`);
}
