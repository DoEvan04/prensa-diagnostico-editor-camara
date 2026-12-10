/**
 * ============================================================================
 *  ALMACENAMIENTO DE RESULTADOS
 * ============================================================================
 *
 *  1) localStorage (siempre activo, respaldo automático)
 *     Cada envío se guarda primero en el navegador (clave SUBMISSIONS_KEY).
 *     El panel de administrador lee estos datos. Importante: localStorage es
 *     por dispositivo/navegador, así que el panel solo ve los envíos hechos
 *     en ESTE navegador. Para centralizar envíos de varios equipos, conecta
 *     Google Sheets (paso 2).
 *
 *  2) Google Sheets mediante Google Apps Script (opcional)
 *     a. Crea una hoja de cálculo en Google Sheets.
 *     b. Menú Extensiones → Apps Script. Pega el código de README.md
 *        (sección "Conectar con Google Sheets") y guarda.
 *     c. Implementar → Nueva implementación → Tipo: "Aplicación web".
 *          - Ejecutar como: "Yo".
 *          - Quién tiene acceso: "Cualquier usuario".
 *        Autoriza los permisos y copia la URL que termina en /exec.
 *     d. Pega esa URL en src/config.ts (GOOGLE_APPS_SCRIPT_URL) o crea un
 *        archivo .env.local con:
 *          VITE_GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/XXXX/exec
 *     e. Vuelve a ejecutar `npm run build` (o reinicia `npm run dev`).
 *
 *     Cómo se envía: POST con `mode: 'no-cors'` y `Content-Type: text/plain`
 *     para evitar el preflight CORS que Apps Script no responde. La respuesta
 *     es "opaca" (no se puede leer), por eso se considera enviado si la red
 *     no falla. Si falla, el registro queda marcado como "failed" y puede
 *     reintentarse desde el panel de administrador ("Reintentar envío").
 *
 *     Payloads:
 *       { type: 'submission', id, headers: string[], row: (string|number)[] }
 *       { type: 'review', id, manualScore, finalScore, status, reviewedAt }
 * ============================================================================
 */
import { GOOGLE_APPS_SCRIPT_URL, REMOTE_TIMEOUT_MS } from '../config';
import type { ApplicantInfo, InProgressSession, Submission } from '../types/quiz';
import { buildResultRow, getResultHeaders } from './export';
import { STATUS_LABELS, getFinalScore, getStatus } from './scoring';

const SUBMISSIONS_KEY = 'prensa-quiz:submissions:v1';
const SESSION_KEY = 'prensa-quiz:session:v1';
const SUBMITTED_FLAG_KEY = 'prensa-quiz:submitted:v1';
const RECEIPT_KEY = 'prensa-quiz:receipt:v1';
const ADMIN_AUTH_KEY = 'prensa-quiz:admin:v1';

export interface SubmissionReceipt {
  applicant: ApplicantInfo;
  submittedAt: string;
}

/* ----------------------------- Utilidades -------------------------------- */

function readJson<T>(storage: Storage, key: string, fallback: T): T {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage: Storage, key: string, value: unknown): boolean {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function removeKey(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Almacenamiento no disponible: nada que limpiar.
  }
}

/* ------------------------ Envíos (localStorage) --------------------------- */

/** Devuelve los envíos ordenados del más reciente al más antiguo. */
export function getSubmissions(): Submission[] {
  const list = readJson<Submission[]>(localStorage, SUBMISSIONS_KEY, []);
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export function getSubmission(id: string): Submission | undefined {
  return getSubmissions().find((s) => s.id === id);
}

function saveAll(list: Submission[]): boolean {
  return writeJson(localStorage, SUBMISSIONS_KEY, list);
}

export function upsertSubmission(submission: Submission): boolean {
  const list = getSubmissions().filter((s) => s.id !== submission.id);
  list.push(submission);
  return saveAll(list);
}

export function updateSubmission(id: string, patch: Partial<Submission>): Submission | undefined {
  const list = getSubmissions();
  const index = list.findIndex((s) => s.id === id);
  const current = list[index];
  if (!current) return undefined;
  const updated: Submission = { ...current, ...patch, id: current.id };
  list[index] = updated;
  saveAll(list);
  return updated;
}

export function deleteSubmission(id: string): void {
  saveAll(getSubmissions().filter((s) => s.id !== id));
}

export function clearSubmissions(): void {
  removeKey(localStorage, SUBMISSIONS_KEY);
}

/* ------------------ Sesión del postulante (sessionStorage) ---------------- */

export function loadSession(): InProgressSession | null {
  return readJson<InProgressSession | null>(sessionStorage, SESSION_KEY, null);
}

export function saveSession(session: InProgressSession): void {
  writeJson(sessionStorage, SESSION_KEY, session);
}

export function clearSession(): void {
  removeKey(sessionStorage, SESSION_KEY);
}

/** Bloquea la pestaña tras enviar para impedir reenvíos o volver atrás. */
export function markDeviceSubmitted(receipt?: SubmissionReceipt): void {
  writeJson(sessionStorage, SUBMITTED_FLAG_KEY, true);
  if (receipt) writeJson(sessionStorage, RECEIPT_KEY, receipt);
}

export function loadSubmissionReceipt(): SubmissionReceipt | null {
  return readJson<SubmissionReceipt | null>(sessionStorage, RECEIPT_KEY, null);
}

export function hasDeviceSubmitted(): boolean {
  return readJson<boolean>(sessionStorage, SUBMITTED_FLAG_KEY, false) === true;
}

/** Permite que otro postulante rinda la prueba en esta misma pestaña. */
export function resetDeviceSubmitted(): void {
  removeKey(sessionStorage, SUBMITTED_FLAG_KEY);
  removeKey(sessionStorage, RECEIPT_KEY);
  clearSession();
}

/* ------------------------- Sesión de administrador ------------------------ */

export function isAdminAuthenticated(): boolean {
  return readJson<boolean>(sessionStorage, ADMIN_AUTH_KEY, false) === true;
}

export function setAdminAuthenticated(value: boolean): void {
  if (value) writeJson(sessionStorage, ADMIN_AUTH_KEY, true);
  else removeKey(sessionStorage, ADMIN_AUTH_KEY);
}

/* ------------------------ Google Sheets (opcional) ------------------------ */

export function isRemoteEnabled(): boolean {
  return GOOGLE_APPS_SCRIPT_URL.length > 0;
}

async function postToAppsScript(payload: unknown): Promise<boolean> {
  if (!isRemoteEnabled()) return false;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS);
  try {
    await fetch(GOOGLE_APPS_SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

function postSubmission(submission: Submission): Promise<boolean> {
  return postToAppsScript({
    type: 'submission',
    id: submission.id,
    headers: getResultHeaders(),
    row: buildResultRow(submission, 'sheet'),
  });
}

/**
 * Guarda el envío en localStorage (siempre) y luego intenta enviarlo a
 * Google Sheets si hay una URL configurada. Nunca lanza errores.
 */
export async function submitResults(submission: Submission): Promise<Submission> {
  const remote = isRemoteEnabled();
  const local: Submission = { ...submission, sync: remote ? 'failed' : 'local' };
  upsertSubmission(local);
  if (!remote) return local;

  const ok = await postSubmission(local);
  return updateSubmission(local.id, { sync: ok ? 'sent' : 'failed' }) ?? local;
}

/** Reintenta enviar a Sheets los registros que fallaron. */
export async function retryFailedSync(): Promise<{ sent: number; failed: number }> {
  const pending = getSubmissions().filter((s) => s.sync === 'failed');
  let sent = 0;
  for (const sub of pending) {
    const ok = await postSubmission(sub);
    updateSubmission(sub.id, { sync: ok ? 'sent' : 'failed' });
    if (ok) sent += 1;
  }
  return { sent, failed: pending.length - sent };
}

/** Envía a Sheets la calificación manual para actualizar la fila existente. */
export function syncReview(submission: Submission): Promise<boolean> {
  return postToAppsScript({
    type: 'review',
    id: submission.id,
    manualScore: submission.manualScore ?? '',
    finalScore: getFinalScore(submission),
    status: STATUS_LABELS[getStatus(submission)],
    reviewedAt: submission.reviewedAt ?? '',
  });
}
