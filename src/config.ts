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
 * Ver instrucciones completas en src/services/storage.ts y README.md.
 */
export const GOOGLE_APPS_SCRIPT_URL: string =
  import.meta.env.VITE_GOOGLE_APPS_SCRIPT_URL?.trim() ||
  'https://script.google.com/macros/s/AKfycbwI6BBPO_wqGeKYxStMk_bK3YKpMcoDAv2wV2TZUdnaZzO07W7cCF98NK3rquc3A9yLpw/exec';

/** Tiempo máximo de espera del envío remoto antes de continuar (ms). */
export const REMOTE_TIMEOUT_MS = 8000;
