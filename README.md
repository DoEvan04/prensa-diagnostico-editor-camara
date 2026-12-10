# Prueba diagnóstica · Editor/Cámara · Prensa Estudiantil

Aplicación web (HTML + TypeScript + Vite, **sin dependencias de runtime**) para evaluar a postulantes al puesto de Editor/Cámara.

## Uso

```bash
npm install
npm run dev       # desarrollo → http://localhost:5173
npm run build     # verificación de tipos + build de producción en dist/
npm run preview   # sirve la carpeta dist/
```

- **Postulante:** abre la URL raíz. Registro → 10 preguntas (una por pantalla, sin volver atrás) → confirmación. Nunca ve su puntaje.
- **Administrador:** enlace discreto “Acceso Admin” en el pie de página (o `#/admin`). PIN por defecto: **2026** (cámbialo en `src/config.ts`).

## Estructura

```
src/
  config.ts                 PIN de admin y URL de Google Apps Script
  data/questions.ts         Banco de preguntas y respuestas correctas
  types/quiz.ts             Tipos compartidos
  services/scoring.ts       Cálculo de puntajes (18 auto + 2 manual = 20)
  services/storage.ts       localStorage + envío opcional a Google Sheets
  services/export.ts        CSV, filas para Sheets y resumen copiable
  components/ApplicantFlow.ts  Vista pública del postulante
  components/AdminPanel.ts     Panel privado
  utils/                    Helpers de DOM y CSV
  App.ts, main.ts, styles.css
```

> Los componentes están en `.ts` puro (sin React) para no añadir dependencias innecesarias.

## Conectar con Google Sheets (opcional)

localStorage siempre guarda una copia. Para centralizar los envíos de varios equipos:

1. Crea una hoja de Google Sheets → **Extensiones → Apps Script** y pega:

```js
const SHEET_NAME = 'Respuestas';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const data = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

    if (data.type === 'submission' && sheet.getLastRow() === 0) {
      sheet.appendRow(data.headers);
      sheet.setFrozenRows(1);
    }

    // Busca la fila por ID (columna A) para no duplicar registros.
    const ids = sheet.getLastRow() > 1
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues().flat()
      : [];
    const rowIndex = ids.indexOf(data.id); // -1 si no existe
    const rowNumber = rowIndex + 2;

    if (data.type === 'submission') {
      if (rowIndex === -1) sheet.appendRow(data.row);
      else sheet.getRange(rowNumber, 1, 1, data.row.length).setValues([data.row]);
    } else if (data.type === 'review' && rowIndex !== -1) {
      // Columnas 7, 8 y 9: puntaje manual, nota final y estado.
      sheet.getRange(rowNumber, 7, 1, 3).setValues([[data.manualScore, data.finalScore, data.status]]);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
```

2. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: *Yo*. Acceso: *Cualquier usuario*. Copia la URL `/exec`.
3. Pégala en `src/config.ts` (`GOOGLE_APPS_SCRIPT_URL`) o crea `.env.local`:

```
VITE_GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/XXXX/exec
```

4. Vuelve a compilar (`npm run build`). Los envíos fallidos se pueden reintentar desde el panel de administrador.

Más detalles técnicos en los comentarios de `src/services/storage.ts`.

## Notas

- El CSV usa `;` y BOM UTF-8 para abrirse correctamente en Excel en español.
- El PIN y las respuestas correctas viven en el código del cliente: esto evita accesos casuales, pero no es seguridad fuerte. Para una evaluación de alto riesgo, califica en el servidor (Apps Script).
- El panel de administrador lee los datos del navegador en el que se abrió; para consolidar varios dispositivos usa Google Sheets.
