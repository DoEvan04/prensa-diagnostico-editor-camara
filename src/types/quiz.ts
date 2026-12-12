/**
 * Tipos compartidos de la prueba diagnóstica y del reto práctico.
 */

export type EditingProgram =
  | 'CapCut'
  | 'Adobe Premiere Pro'
  | 'DaVinci Resolve'
  | 'Filmora'
  | 'Otro';

interface BaseQuestion {
  /** Identificador estable (se usa como clave en las respuestas guardadas). */
  id: string;
  /** Tema corto para el panel de administración. */
  topic: string;
  prompt: string;
  points: number;
}

/** Pregunta objetiva de opción única, corregida automáticamente. */
export interface ChoiceQuestion extends BaseQuestion {
  type: 'choice';
  options: readonly string[];
  /** Índice (base 0) de la opción correcta. */
  correctIndex: number;
}

/** Pregunta abierta, calificada manualmente por el administrador. */
export interface OpenQuestion extends BaseQuestion {
  type: 'open';
  placeholder: string;
  minLength: number;
  maxLength: number;
}

export type Question = ChoiceQuestion | OpenQuestion;

/** Índice de opción (preguntas objetivas) o texto libre (pregunta abierta). */
export type AnswerValue = number | string;
export type Answers = Record<string, AnswerValue>;

export interface ApplicantInfo {
  fullName: string;
  gradeSection: string;
  programs: EditingProgram[];
  /** Solo se completa si el postulante marcó "Otro". */
  otherProgram: string;
}

export type ReviewStatus = 'pending' | 'reviewed';

/** Estado de envío a Google Sheets. "local" = no hay URL configurada. */
export type SyncStatus = 'local' | 'sent' | 'failed';

export interface Submission {
  id: string;
  applicant: ApplicantInfo;
  answers: Answers;
  startedAt: string;
  submittedAt: string;
  /** Puntaje automático calculado al enviar (sobre 18). */
  autoScore: number;
  /** Puntaje manual de la pregunta abierta (0 a 2). null = pendiente. */
  manualScore: number | null;
  reviewedAt: string | null;
  sync: SyncStatus;
  /** Datos opcionales de la entrega del reto práctico ("Día del niño"). */
  videoUrl?: string | null;
  videoFileName?: string | null;
  videoUploadedAt?: string | null;
}

/** Progreso del postulante mientras responde (se guarda en sessionStorage). */
export interface InProgressSession {
  applicant: ApplicantInfo;
  answers: Answers;
  currentIndex: number;
  startedAt: string;
}
