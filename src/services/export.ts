import { QUESTIONS } from '../data/questions';
import type { Submission } from '../types/quiz';
import { downloadCsv, toCsv } from '../utils/csv';
import { formatDateTime } from '../utils/dom';
import {
  MAX_AUTO_SCORE,
  MAX_MANUAL_SCORE,
  MAX_TOTAL_SCORE,
  STATUS_LABELS,
  computeAutoScore,
  describeChoice,
  formatPrograms,
  formatScore,
  getFinalScore,
  getOpenAnswer,
  getStatus,
  isAnswerCorrect,
} from './scoring';

/**
 * Encabezados comunes para el CSV y para la hoja de Google Sheets.
 * El orden importa: el Apps Script actualiza las columnas 7, 8 y 9
 * (puntaje manual, nota final y estado) cuando se califica la pregunta abierta.
 */
export function getResultHeaders(): string[] {
  return [
    'ID',
    'Fecha y hora de envío',
    'Nombres y apellidos',
    'Grado y sección',
    'Programas que domina',
    `Puntaje automático (/${MAX_AUTO_SCORE})`,
    `Puntaje pregunta abierta (/${MAX_MANUAL_SCORE})`,
    `Nota final (/${MAX_TOTAL_SCORE})`,
    'Estado',
    ...QUESTIONS.map((q, i) => `P${i + 1} · ${q.topic}`),
    'Video reto práctico',
  ];
}

/**
 * Fila de resultados de un postulante.
 * - mode "csv": todo como texto con coma decimal (Excel en español).
 * - mode "sheet": números reales para Google Sheets.
 */
export function buildResultRow(sub: Submission, mode: 'csv' | 'sheet'): Array<string | number> {
  const num = (value: number): string | number => (mode === 'csv' ? formatScore(value, true) : value);
  const answers = QUESTIONS.map((q) => {
    if (q.type === 'open') return getOpenAnswer(q, sub.answers);
    if (typeof sub.answers[q.id] !== 'number') return 'Sin respuesta';
    const verdict = isAnswerCorrect(q, sub.answers) ? 'CORRECTA' : 'INCORRECTA';
    return `${verdict}: ${describeChoice(q, sub.answers)}`;
  });

  return [
    sub.id,
    formatDateTime(sub.submittedAt),
    sub.applicant.fullName,
    sub.applicant.gradeSection,
    formatPrograms(sub.applicant),
    num(computeAutoScore(sub.answers)),
    sub.manualScore === null ? '' : num(sub.manualScore),
    num(getFinalScore(sub)),
    STATUS_LABELS[getStatus(sub)],
    ...answers,
    sub.videoUrl || sub.videoFileName || '',
  ];
}

export function exportSubmissionsCsv(submissions: readonly Submission[]): void {
  const rows = [getResultHeaders(), ...submissions.map((s) => buildResultRow(s, 'csv'))];
  const stamp = new Date().toISOString().slice(0, 10);
  downloadCsv(`resultados-editor-camara-${stamp}.csv`, toCsv(rows));
}

/** Resumen en texto plano para copiar y pegar (WhatsApp, correo, documento). */
export function buildSummaryText(sub: Submission): string {
  const status = getStatus(sub);
  const lines = [
    'PRENSA ESTUDIANTIL · Prueba diagnóstica Editor/Cámara',
    '',
    `Postulante: ${sub.applicant.fullName}`,
    `Grado y sección: ${sub.applicant.gradeSection}`,
    `Programas: ${formatPrograms(sub.applicant)}`,
    `Enviado: ${formatDateTime(sub.submittedAt)}`,
    '',
    `Puntaje automático: ${formatScore(computeAutoScore(sub.answers))}/${MAX_AUTO_SCORE}`,
    `Pregunta abierta: ${sub.manualScore === null ? 'Pendiente' : formatScore(sub.manualScore)}/${MAX_MANUAL_SCORE}`,
    `Nota final: ${formatScore(getFinalScore(sub))}/${MAX_TOTAL_SCORE}${status === 'pending' ? ' (provisional)' : ''}`,
    `Estado: ${STATUS_LABELS[status]}`,
    ...(sub.videoUrl || sub.videoFileName
      ? [`Video reto práctico: ${sub.videoUrl || sub.videoFileName}`]
      : []),
    '',
    'Detalle:',
  ];

  QUESTIONS.forEach((q, i) => {
    if (q.type === 'choice') {
      const ok = isAnswerCorrect(q, sub.answers);
      const chosen = describeChoice(q, sub.answers);
      lines.push(
        ok
          ? `P${i + 1} (${q.topic}) ✔ ${chosen}`
          : `P${i + 1} (${q.topic}) ✘ Marcó: ${chosen} | Correcta: ${q.options[q.correctIndex]}`,
      );
    } else {
      lines.push('', `P${i + 1} (${q.topic}) – respuesta abierta:`, getOpenAnswer(q, sub.answers) || '(sin respuesta)');
    }
  });

  return lines.join('\n');
}
