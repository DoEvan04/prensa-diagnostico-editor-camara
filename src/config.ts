/**
 * Configuración editable de la aplicación.
 */

/** PIN del panel de administrador. Cámbialo aquí. */
export const ADMIN_PIN = '2026';

/**
 * URL de la Web App de Google Apps Script (termina en /exec).
 * Puedes pegarla directamente aquí o definirla en un archivo `.env.local`:
 *   VITE_GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/XXXX/exec
 * Si queda vacía, los resultados se guardan solo en localStorage.
 */
export const GOOGLE_APPS_SCRIPT_URL: string =
  import.meta.env.VITE_GOOGLE_APPS_SCRIPT_URL?.trim() ||
  'https://script.google.com/macros/s/AKfycbwI6BBPO_wqGeKYxStMk_bK3YKpMcoDAv2wV2TZUdnaZzO07W7cCF98NK3rquc3A9yLpw/exec';

/** Tiempo máximo de espera del envío remoto de texto antes de continuar (ms). */
export const REMOTE_TIMEOUT_MS = 8000;

/** Tiempo máximo de espera para subida de video al Apps Script (ms). */
export const VIDEO_UPLOAD_TIMEOUT_MS = 90000;

/**
 * Configuración centralizada del Reto Práctico ("Día del niño").
 *
 * - Para el video de referencia integrado (sin salir de la web):
 *   Coloca el MP4 en `public/media/referencia-dia-del-nino.mp4` o pega un
 *   ID de archivo de Google Drive en `referenceVideoDriveId`.
 * - Para la descarga directa de `CLIPS.zip` dentro de la misma página:
 *   Pega el ID del archivo `CLIPS.zip` de Google Drive en `clipsZipDriveId`
 *   (de `https://drive.google.com/file/d/<ESTE_ID>/view`) o una URL directa en `clipsZipUrl`.
 * - Para guardar los videos subidos en una carpeta específica de Drive:
 *   Pega el ID de la carpeta en `uploadDriveFolderId` (y en tu Apps Script).
 */
export const PRACTICAL_CHALLENGE = {
  title: 'Día del niño',
  filePrefix: 'DiaDelNino_',
  /** Video de referencia MP4 reproducido directamente en la columna izquierda. */
  referenceVideoUrl:
    'https://github.com/DoEvan04/prensa-diagnostico-editor-camara/releases/download/v1.0-reto/referencia-dia-del-nino.mp4',
  /** ID opcional de Google Drive si prefieres embebido de Drive en lugar de MP4 directo. */
  referenceVideoDriveId: '',
  /** ID opcional de Google Drive de `CLIPS.zip` si prefieres descargar desde Drive. */
  clipsZipDriveId: '',
  /** Descarga directa de `CLIPS.zip` (1.41 GB) alojada en GitHub Releases. */
  clipsZipUrl:
    'https://github.com/DoEvan04/prensa-diagnostico-editor-camara/releases/download/v1.0-reto/CLIPS.zip',
  /**
   * ID opcional de carpeta en Google Drive. Si queda vacío, el Apps Script crea
   * automáticamente la carpeta `Entregas Reto Dia del Nino - Prensa Estudiantil` en tu Drive.
   */
  uploadDriveFolderId: '',
  /** Nombre de la carpeta que Apps Script creará/usará automáticamente en tu Drive. */
  uploadDriveFolderName: 'Entregas Reto Dia del Nino - Prensa Estudiantil',
  /** Tamaño máximo recomendado para subida directa vía Apps Script (en MB). */
  maxVideoSizeMb: 35,
} as const;
