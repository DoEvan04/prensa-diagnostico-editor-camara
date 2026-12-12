import { getQuestionsForRole } from '../data/questions';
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
  formatProfileDetails,
  formatRole,
  formatScore,
  getApplicantRole,
  getFinalScore,
  getOpenAnswer,
  getStatus,
  isAnswerCorrect,
} from './scoring';

/**
 * Encabezados comunes para CSV y Google Sheets.
 * Conserva las columnas 7, 8 y 9 en las posiciones esperadas por Apps Script
 * (puntaje manual, nota final y estado) y añade el cargo postulado.
 */
export function getResultHeaders(): string[] {
  return [
    'ID',
    'Fecha y hora de envío',
    'Nombres y apellidos',
    'Grado y sección',
    'Programas / Áreas de interés',
    `Puntaje automático (/${MAX_AUTO_SCORE})`,
    `Puntaje pregunta abierta (/${MAX_MANUAL_SCORE})`,
    `Nota final (/${MAX_TOTAL_SCORE})`,
    'Estado',
    ...Array.from({ length: 10 }, (_, i) => `P${i + 1}`),
    'Cargo postulado',
    'Video reto práctico',
  ];
}

export function buildResultRow(sub: Submission, mode: 'csv' | 'sheet'): Array<string | number> {
  const role = getApplicantRole(sub.applicant);
  const questions = getQuestionsForRole(role);
  const num = (value: number): string | number => (mode === 'csv' ? formatScore(value, true) : value);

  const answers = questions.map((q) => {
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
    formatProfileDetails(sub.applicant),
    num(computeAutoScore(sub.answers, role)),
    sub.manualScore === null ? '' : num(sub.manualScore),
    num(getFinalScore(sub)),
    STATUS_LABELS[getStatus(sub)],
    ...answers,
    formatRole(sub.applicant),
    role === 'editor' ? sub.videoUrl || sub.videoFileName || '' : 'No aplica',
  ];
}

export function exportSubmissionsCsv(submissions: readonly Submission[]): void {
  const rows = [getResultHeaders(), ...submissions.map((s) => buildResultRow(s, 'csv'))];
  const stamp = new Date().toISOString().slice(0, 10);
  downloadCsv(`resultados-prensa-estudiantil-${stamp}.csv`, toCsv(rows));
}

/** Resumen en texto plano para copiar y pegar (WhatsApp, correo, documento). */
export function buildSummaryText(sub: Submission): string {
  const role = getApplicantRole(sub.applicant);
  const questions = getQuestionsForRole(role);
  const status = getStatus(sub);
  const profileLabel = role === 'interviewer' ? 'Áreas de interés' : 'Programas';

  const lines = [
    `PRENSA ESTUDIANTIL · Prueba diagnóstica (${formatRole(sub.applicant)})`,
    '',
    `Postulante: ${sub.applicant.fullName}`,
    `Cargo postulado: ${formatRole(sub.applicant)}`,
    `Grado y sección: ${sub.applicant.gradeSection}`,
    `${profileLabel}: ${formatProfileDetails(sub.applicant)}`,
    `Enviado: ${formatDateTime(sub.submittedAt)}`,
    '',
    `Puntaje automático: ${formatScore(computeAutoScore(sub.answers, role))}/${MAX_AUTO_SCORE}`,
    `Pregunta abierta: ${sub.manualScore === null ? 'Pendiente' : formatScore(sub.manualScore)}/${MAX_MANUAL_SCORE}`,
    `Nota final: ${formatScore(getFinalScore(sub))}/${MAX_TOTAL_SCORE}${status === 'pending' ? ' (provisional)' : ''}`,
    `Estado: ${STATUS_LABELS[status]}`,
    ...(role === 'editor' && (sub.videoUrl || sub.videoFileName)
      ? [`Video reto práctico: ${sub.videoUrl || sub.videoFileName}`]
      : []),
    '',
    'Detalle:',
  ];

  questions.forEach((q, i) => {
    if (q.type === 'choice') {
      const ok = isAnswerCorrect(q, sub.answers);
      const chosen = describeChoice(q, sub.answers);
      lines.push(
        ok
          ? `P${i + 1} (${q.topic}) ✔ ${chosen}`
          : `P${i + 1} (${q.topic}) ✘ Marcó: ${chosen} | Correcta: ${q.options[q.correctIndex]}`,
      );
    } else {
      lines.push(
        '',
        `P${i + 1} (${q.topic}) – respuesta abierta:`,
        getOpenAnswer(q, sub.answers) || '(sin respuesta)',
      );
    }
  });

  return lines.join('\n');
}
