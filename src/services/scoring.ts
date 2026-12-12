import { EDITOR_QUESTIONS, ROLE_LABELS, getQuestionsForRole } from '../data/questions';
import type {
  Answers,
  ApplicantInfo,
  ApplicantRole,
  ChoiceQuestion,
  OpenQuestion,
  ReviewStatus,
  Submission,
} from '../types/quiz';

export const CHOICE_QUESTIONS: readonly ChoiceQuestion[] = EDITOR_QUESTIONS.filter(
  (q): q is ChoiceQuestion => q.type === 'choice',
);
export const OPEN_QUESTIONS: readonly OpenQuestion[] = EDITOR_QUESTIONS.filter(
  (q): q is OpenQuestion => q.type === 'open',
);

export const MAX_AUTO_SCORE = 18;
export const MAX_MANUAL_SCORE = 2;
export const MAX_TOTAL_SCORE = MAX_AUTO_SCORE + MAX_MANUAL_SCORE; // 20

export const STATUS_LABELS: Record<ReviewStatus, string> = {
  pending: 'Pendiente de revisión',
  reviewed: 'Revisado',
};

export function getApplicantRole(applicant?: ApplicantInfo | null): ApplicantRole {
  return applicant?.role === 'interviewer' ? 'interviewer' : 'editor';
}

export function formatRole(applicant?: ApplicantInfo | null): string {
  return ROLE_LABELS[getApplicantRole(applicant)];
}

export function isAnswerCorrect(question: ChoiceQuestion, answers: Answers): boolean {
  return answers[question.id] === question.correctIndex;
}

export function computeAutoScore(answers: Answers, role: ApplicantRole = 'editor'): number {
  const choices = getQuestionsForRole(role).filter((q): q is ChoiceQuestion => q.type === 'choice');
  return choices.reduce((sum, q) => sum + (isAnswerCorrect(q, answers) ? q.points : 0), 0);
}

/** Nota final = puntaje automático (según rol) + puntaje manual. */
export function getFinalScore(submission: Submission): number {
  const role = getApplicantRole(submission.applicant);
  return computeAutoScore(submission.answers, role) + (submission.manualScore ?? 0);
}

export function getStatus(submission: Submission): ReviewStatus {
  return submission.manualScore === null ? 'pending' : 'reviewed';
}

/** Formatea puntajes: 14 → "14", 1.5 → "1.5" (o "1,5" con coma decimal). */
export function formatScore(value: number, decimalComma = false): string {
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return decimalComma ? text.replace('.', ',') : text;
}

export function describeChoice(question: ChoiceQuestion, answers: Answers): string {
  const value = answers[question.id];
  return typeof value === 'number' ? (question.options[value] ?? 'Sin respuesta') : 'Sin respuesta';
}

export function getOpenAnswer(question: OpenQuestion, answers: Answers): string {
  const value = answers[question.id];
  return typeof value === 'string' ? value : '';
}

export function formatPrograms(applicant: ApplicantInfo): string {
  if (!applicant.programs.length) return 'Ninguno indicado';
  return applicant.programs
    .map((p) => (p === 'Otro' && applicant.otherProgram ? `Otro (${applicant.otherProgram})` : p))
    .join(', ');
}

export function formatProfileDetails(applicant: ApplicantInfo): string {
  if (getApplicantRole(applicant) === 'interviewer') {
    const interests = applicant.interests ?? [];
    return interests.length ? interests.join(', ') : 'Sin área específica';
  }
  return formatPrograms(applicant);
}
