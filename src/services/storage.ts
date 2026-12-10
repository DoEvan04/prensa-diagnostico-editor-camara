/**
 * ============================================================================
 *  ALMACENAMIENTO Y SINCRONIZACIÓN DE RESULTADOS (LOCAL + REMOTO BIDIRECCIONAL)
 * ============================================================================
 *
 *  1) localStorage (siempre activo, respaldo automático)
 *     Cada envío se guarda primero en el navegador del postulante.
 *
 *  2) Google Sheets mediante Google Apps Script (sincronización bidireccional)
 *     - POST (postulantes): envía cada prueba a Google Sheets con `mode: 'no-cors'`.
 *     - GET  (admin): al abrir el panel de administrador (o pulsar "Sincronizar"),
 *       consulta `GET <URL>?pin=<ADMIN_PIN>` para traer TODAS las respuestas
 *       enviadas desde cualquier celular o PC y las fusiona en el panel.
 *     - POST (revisión manual / borrado): envía `pin` + nota manual para
 *       actualizar la hoja de cálculo en tiempo real.
 *
 *     Instrucciones de conexión y código completo de Apps Script en README.md.
 * ============================================================================
 */
import { ADMIN_PIN, GOOGLE_APPS_SCRIPT_URL, REMOTE_TIMEOUT_MS } from '../config';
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

function isValidSubmission(value: unknown): value is Submission {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<Submission>;
  return (
    typeof s.id === 'string' &&
    typeof s.submittedAt === 'string' &&
    !!s.applicant &&
    typeof s.applicant.fullName === 'string' &&
    !!s.answers &&
    typeof s.answers === 'object'
  );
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

/* -------------------- Google Sheets (bidireccional) ----------------------- */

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
    submission: { ...submission, sync: 'sent' },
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

/**
 * Descarga todas las pruebas almacenadas en Google Sheets (enviadas desde
 * cualquier dispositivo) y las fusiona en localStorage para el Panel Admin.
 */
export async function fetchRemoteSubmissions(): Promise<{ ok: boolean; count: number }> {
  if (!isRemoteEnabled()) return { ok: false, count: 0 };
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS);
  try {
    const separator = GOOGLE_APPS_SCRIPT_URL.includes('?') ? '&' : '?';
    const url = `${GOOGLE_APPS_SCRIPT_URL}${separator}pin=${encodeURIComponent(ADMIN_PIN)}`;
    const response = await fetch(url, { method: 'GET', signal: controller.signal });
    if (!response.ok) return { ok: false, count: 0 };

    const data = (await response.json()) as { ok?: boolean; submissions?: unknown[] };
    if (!data?.ok || !Array.isArray(data.submissions)) return { ok: false, count: 0 };

    const merged = new Map<string, Submission>();
    // Conserva primero los envíos locales que aún no se sincronizaron.
    for (const local of getSubmissions()) {
      if (local.sync !== 'sent') merged.set(local.id, local);
    }
    // Los registros remotos son la fuente principal para envíos sincronizados.
    let remoteCount = 0;
    for (const item of data.submissions) {
      if (isValidSubmission(item)) {
        merged.set(item.id, { ...item, sync: 'sent' });
        remoteCount += 1;
      }
    }
    saveAll(Array.from(merged.values()));
    return { ok: true, count: remoteCount };
  } catch {
    return { ok: false, count: 0 };
  } finally {
    window.clearTimeout(timer);
  }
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
    pin: ADMIN_PIN,
    id: submission.id,
    manualScore: submission.manualScore ?? '',
    finalScore: getFinalScore(submission),
    status: STATUS_LABELS[getStatus(submission)],
    reviewedAt: submission.reviewedAt ?? '',
    submission: { ...submission, sync: 'sent' },
  });
}

/** Elimina un registro también de Google Sheets si la sincronización está activa. */
export function deleteRemoteSubmission(id: string): Promise<boolean> {
  return postToAppsScript({
    type: 'delete',
    pin: ADMIN_PIN,
    id,
  });
}
