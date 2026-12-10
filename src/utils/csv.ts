/**
 * Utilidades para generar CSV compatible con Excel.
 */

/** Evita la inyección de fórmulas en Excel (celdas que empiezan con = + - @). */
function sanitizeCell(value: string | number): string {
  const text = String(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

function escapeCell(value: string | number, separator: string): string {
  const text = sanitizeCell(value);
  return /["\r\n]/.test(text) || text.includes(separator) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Convierte filas en CSV. Usa ";" por defecto, que es el separador de lista
 * que Excel espera en configuraciones regionales en español.
 */
export function toCsv(rows: ReadonlyArray<ReadonlyArray<string | number>>, separator = ';'): string {
  return rows.map((row) => row.map((cell) => escapeCell(cell, separator)).join(separator)).join('\r\n');
}

/** Descarga el CSV con BOM UTF-8 para que Excel muestre bien tildes y eñes. */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
