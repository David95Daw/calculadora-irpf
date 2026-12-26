import type { CalculatorInput, FiscalYearConfig, ValidationIssue, ValidationResult } from './types';

export function validateInput(
  input: CalculatorInput,
  config: FiscalYearConfig,
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!Number.isFinite(input.grossAnnualSalary) || input.grossAnnualSalary < 0) {
    errors.push({
      field: 'grossAnnualSalary',
      severity: 'error',
      message: 'El salario bruto anual debe ser un importe válido igual o superior a 0 €.',
    });
  } else if (input.grossAnnualSalary > 5_000_000) {
    errors.push({
      field: 'grossAnnualSalary',
      severity: 'error',
      message: 'El salario bruto anual introducido supera el límite máximo admitido (5.000.000 €).',
    });
  }

  if (
    !Number.isInteger(input.numberOfPayments) ||
    input.numberOfPayments < 1 ||
    input.numberOfPayments > 24
  ) {
    errors.push({
      field: 'numberOfPayments',
      severity: 'error',
      message: 'El número de pagas anuales debe ser un entero entre 1 y 24.',
    });
  }

  if (!Number.isInteger(input.age) || input.age < 16 || input.age > 110) {
    errors.push({
      field: 'age',
      severity: 'error',
      message: 'La edad debe estar comprendida entre 16 y 110 años.',
    });
  }

  if (input.childrenUnder25 < 0 || input.childrenUnder25 > 20) {
    errors.push({
      field: 'childrenUnder25',
      severity: 'error',
      message: 'El número de hijos a cargo debe estar entre 0 y 20.',
    });
  }

  if (input.childrenUnder3 < 0 || input.childrenUnder3 > input.childrenUnder25) {
    errors.push({
      field: 'childrenUnder3',
      severity: 'error',
      message: 'Los hijos menores de 3 años no pueden superar el total de hijos menores de 25 años.',
    });
  }

  const totalChildrenDisability =
    input.childrenDisability.grade33to64NoAssistance +
    input.childrenDisability.grade33to64WithAssistance +
    input.childrenDisability.grade65Plus;

  if (totalChildrenDisability > input.childrenUnder25) {
    errors.push({
      field: 'childrenDisability',
      severity: 'error',
      message:
        'El número total de hijos con discapacidad no puede superar el total de hijos a cargo.',
    });
  }

  const totalAscendants =
    input.ascendantsUnder65Disabled + input.ascendants65to74 + input.ascendants75Plus;

  if (
    input.ascendantsUnder65Disabled < 0 ||
    input.ascendants65to74 < 0 ||
    input.ascendants75Plus < 0
  ) {
    errors.push({
      field: 'ascendants',
      severity: 'error',
      message: 'El número de ascendientes no puede ser negativo.',
    });
  }

  const totalAscendantsDisability =
    input.ascendantsDisability.grade33to64NoAssistance +
    input.ascendantsDisability.grade33to64WithAssistance +
    input.ascendantsDisability.grade65Plus;

  if (totalAscendantsDisability > totalAscendants) {
    errors.push({
      field: 'ascendantsDisability',
      severity: 'error',
      message:
        'El número de ascendientes con discapacidad no puede superar el total de ascendientes a cargo.',
    });
  }

  if (totalAscendantsDisability < input.ascendantsUnder65Disabled) {
    warnings.push({
      field: 'ascendantsDisability',
      severity: 'warning',
      message: `Has indicado ${input.ascendantsUnder65Disabled} ascendiente(s) menor(es) de 65 años con discapacidad; asegúrate de indicar su grado en el apartado de discapacidad de ascendientes (se imputa automáticamente mínimo del 33 % si falta).`,
    });
  }

  if (totalAscendants > 0 && (!Number.isInteger(input.ascendantsTaxpayersCount) || input.ascendantsTaxpayersCount < 1)) {
    errors.push({
      field: 'ascendantsTaxpayersCount',
      severity: 'error',
      message: 'Debe haber al menos 1 contribuyente aplicando el mínimo por ascendientes.',
    });
  }

  // Avisos fiscales relevantes (no bloqueantes)
  if (input.familySituation === 'situacion_1' && input.childrenUnder25 === 0) {
    warnings.push({
      field: 'familySituation',
      severity: 'warning',
      message:
        'La Situación familiar 1 (familia monoparental) exige al menos 1 hijo a cargo. Con 0 hijos se aplicarán los límites excluyentes de la Situación 3.',
    });
  }

  if (
    input.employmentStatus === 'activo' &&
    input.age < 18 &&
    input.contributionGroup !== 11
  ) {
    warnings.push({
      field: 'contributionGroup',
      severity: 'warning',
      message:
        'Para trabajadores menores de 18 años la Seguridad Social contempla el Grupo 11 (Trabajadores menores de dieciocho años).',
    });
  }

  if (
    input.employmentStatus === 'activo' &&
    input.grossAnnualSalary > 0 &&
    input.grossAnnualSalary < config.smiAnnual
  ) {
    warnings.push({
      field: 'grossAnnualSalary',
      severity: 'warning',
      message: `El salario bruto (${input.grossAnnualSalary.toLocaleString('es-ES')} €) es inferior al SMI de ${config.year} (${config.smiAnnual.toLocaleString('es-ES')} €). En jornada completa rige la base mínima del grupo; en jornada parcial la base mínima real sería proporcional a las horas trabajadas.`,
    });
  }

  const regionCfg = config.irpf.regions[input.region];
  if (regionCfg?.regime === 'foral_pais_vasco') {
    warnings.push({
      field: 'region',
      severity: 'warning',
      message:
        'País Vasco aplica régimen foral (Concierto Económico). Se utiliza la escala armonizada y referencias de Bizkaia; pueden existir ligeros matices en Gipuzkoa o Álava.',
    });
  } else if (regionCfg?.regime === 'foral_navarra') {
    warnings.push({
      field: 'region',
      severity: 'warning',
      message:
        'Navarra aplica régimen foral propio (Convenio Económico) con deducciones en cuota y tabla foral de retenciones.',
    });
  }

  if (config.status === 'vigente_pendiente_orden') {
    warnings.push({
      field: 'fiscalYear',
      severity: 'warning',
      message: config.statusNote,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
