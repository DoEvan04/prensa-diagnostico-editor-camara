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
import {
  ADMIN_PIN,
  GOOGLE_APPS_SCRIPT_URL,
  PRACTICAL_CHALLENGE,
  REMOTE_TIMEOUT_MS,
  VIDEO_UPLOAD_TIMEOUT_MS,
} from '../config';
import type { ApplicantInfo, InProgressSession, Submission } from '../types/quiz';
import { buildResultRow, getResultHeaders } from './export';
import { STATUS_LABELS, getFinalScore, getStatus } from './scoring';

const SUBMISSIONS_KEY = 'prensa-quiz:submissions:v1';
const SESSION_KEY = 'prensa-quiz:session:v1';
const SUBMITTED_FLAG_KEY = 'prensa-quiz:submitted:v1';
const RECEIPT_KEY = 'prensa-quiz:receipt:v1';
const ADMIN_AUTH_KEY = 'prensa-quiz:admin:v1';

export interface SubmissionReceipt {
  submissionId: string;
  applicant: ApplicantInfo;
  submittedAt: string;
  videoFileName?: string | null;
  videoUploadedAt?: string | null;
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

/**
 * Bloquea el reenvío tras terminar el test y guarda el comprobante en localStorage
 * para que el postulante pueda volver más tarde a subir su video del reto práctico.
 */
export function markDeviceSubmitted(receipt?: SubmissionReceipt): void {
  writeJson(sessionStorage, SUBMITTED_FLAG_KEY, true);
  if (receipt) writeJson(localStorage, RECEIPT_KEY, receipt);
}

export function loadSubmissionReceipt(): SubmissionReceipt | null {
  return readJson<SubmissionReceipt | null>(localStorage, RECEIPT_KEY, null);
}

export function updateSubmissionReceipt(patch: Partial<SubmissionReceipt>): SubmissionReceipt | null {
  const current = loadSubmissionReceipt();
  if (!current) return null;
  const updated: SubmissionReceipt = { ...current, ...patch };
  writeJson(localStorage, RECEIPT_KEY, updated);
  return updated;
}

export function hasDeviceSubmitted(): boolean {
  return readJson<boolean>(sessionStorage, SUBMITTED_FLAG_KEY, false) === true;
}

/** Permite que otro postulante rinda la prueba en esta misma pestaña. */
export function resetDeviceSubmitted(): void {
  removeKey(sessionStorage, SUBMITTED_FLAG_KEY);
  removeKey(localStorage, RECEIPT_KEY);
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

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de video.'));
    reader.readAsDataURL(file);
  });
}

export interface VideoUploadInput {
  file: File;
  fileName: string;
  submissionId?: string | null;
  applicantName: string;
  gradeSection: string;
  onProgress?: (percent: number) => void;
}

export interface VideoUploadResult {
  ok: boolean;
  remoteSent: boolean;
  uploadedAt: string;
  fileName: string;
  fileUrl?: string;
  error?: string;
}

const DIRECT_BASE64_LIMIT_MB = 35;

/**
 * Solicita al Apps Script una URL de subida reanudable de Google Drive (soporta hasta 400 MB+).
 */
async function initResumableUpload(
  fileName: string,
  mimeType: string,
): Promise<{ uploadUrl: string } | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS * 2);
  try {
    const params = new URLSearchParams({
      action: 'init_upload',
      fileName,
      mimeType,
      folderId: PRACTICAL_CHALLENGE.uploadDriveFolderId,
      origin: window.location.origin,
    });
    const separator = GOOGLE_APPS_SCRIPT_URL.includes('?') ? '&' : '?';
    const response = await fetch(`${GOOGLE_APPS_SCRIPT_URL}${separator}${params.toString()}`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { ok?: boolean; uploadUrl?: string };
    return data?.ok && data.uploadUrl ? { uploadUrl: data.uploadUrl } : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Sube el archivo binario directamente a Google Drive mediante PUT (con progreso real).
 */
function putFileToDrive(
  uploadUrl: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ ok: boolean; fileId?: string }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.timeout = VIDEO_UPLOAD_TIMEOUT_MS;
    xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        try {
          const parsed = JSON.parse(xhr.responseText) as { id?: string };
          resolve({ ok: true, fileId: parsed.id });
        } catch {
          resolve({ ok: true });
        }
      } else {
        resolve({ ok: false });
      }
    };

    xhr.onerror = () => resolve({ ok: false });
    xhr.ontimeout = () => resolve({ ok: false });
    xhr.send(file);
  });
}

/**
 * Envía el video editado del reto práctico (hasta 400 MB):
 * 1. Intenta subida directa reanudable a Google Drive (sin límite de 50 MB de Apps Script)
 *    y luego notifica a Apps Script para compartir el archivo y registrar el enlace en Sheets.
 * 2. Si el archivo es <= 35 MB y el Apps Script aún no tiene `init_upload`, usa el envío
 *    clásico en base64 como respaldo automático.
 */
export async function uploadPracticalVideo(input: VideoUploadInput): Promise<VideoUploadResult> {
  const uploadedAt = new Date().toISOString();
  const maxBytes = PRACTICAL_CHALLENGE.maxVideoSizeMb * 1024 * 1024;
  if (input.file.size > maxBytes) {
    return {
      ok: false,
      remoteSent: false,
      uploadedAt,
      fileName: input.fileName,
      error: `El archivo supera el límite de ${PRACTICAL_CHALLENGE.maxVideoSizeMb} MB.`,
    };
  }

  let remoteSent = false;
  let fileUrl: string | undefined;

  if (isRemoteEnabled()) {
    const mimeType = input.file.type || 'video/mp4';
    const session = await initResumableUpload(input.fileName, mimeType);

    if (session) {
      const putResult = await putFileToDrive(session.uploadUrl, input.file, input.onProgress);
      if (!putResult.ok) {
        return {
          ok: false,
          remoteSent: false,
          uploadedAt,
          fileName: input.fileName,
          error: 'Se interrumpió la subida a Google Drive. Verifica tu conexión e inténtalo de nuevo.',
        };
      }
      remoteSent = true;
      if (putResult.fileId) {
        fileUrl = `https://drive.google.com/file/d/${putResult.fileId}/view`;
        await postToAppsScript({
          type: 'finalize_upload',
          fileId: putResult.fileId,
          submissionId: input.submissionId ?? '',
          applicantName: input.applicantName,
          gradeSection: input.gradeSection,
          fileName: input.fileName,
          uploadedAt,
        });
      }
    } else if (input.file.size <= DIRECT_BASE64_LIMIT_MB * 1024 * 1024) {
      // Respaldo para archivos <= 35 MB si el Apps Script aún no tiene `init_upload`.
      let base64Data = '';
      try {
        base64Data = await fileToBase64(input.file);
      } catch {
        return {
          ok: false,
          remoteSent: false,
          uploadedAt,
          fileName: input.fileName,
          error: 'No se pudo leer el archivo seleccionado.',
        };
      }
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), VIDEO_UPLOAD_TIMEOUT_MS);
      try {
        await fetch(GOOGLE_APPS_SCRIPT_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            type: 'video_upload',
            submissionId: input.submissionId ?? '',
            applicantName: input.applicantName,
            gradeSection: input.gradeSection,
            fileName: input.fileName,
            mimeType,
            base64Data,
            driveFolderId: PRACTICAL_CHALLENGE.uploadDriveFolderId,
            driveFolderName: PRACTICAL_CHALLENGE.uploadDriveFolderName,
            uploadedAt,
          }),
          signal: controller.signal,
        });
        remoteSent = true;
        input.onProgress?.(100);
      } catch {
        remoteSent = false;
      } finally {
        window.clearTimeout(timer);
      }
    } else {
      return {
        ok: false,
        remoteSent: false,
        uploadedAt,
        fileName: input.fileName,
        error:
          'Para subir videos mayores a 35 MB, actualiza tu Google Apps Script con el bloque `init_upload` (en README.md).',
      };
    }
  }

  // Respaldo local en el registro y en el comprobante del postulante.
  if (input.submissionId) {
    updateSubmission(input.submissionId, {
      videoFileName: input.fileName,
      videoUploadedAt: uploadedAt,
      ...(fileUrl ? { videoUrl: fileUrl } : {}),
    });
  }
  updateSubmissionReceipt({
    videoFileName: input.fileName,
    videoUploadedAt: uploadedAt,
  });

  if (isRemoteEnabled() && !remoteSent) {
    return {
      ok: false,
      remoteSent: false,
      uploadedAt,
      fileName: input.fileName,
      error: 'No se pudo conectar con Google Drive/Sheets. Revisa tu conexión e inténtalo nuevamente.',
    };
  }

  return {
    ok: true,
    remoteSent,
    uploadedAt,
    fileName: input.fileName,
    fileUrl,
  };
}
