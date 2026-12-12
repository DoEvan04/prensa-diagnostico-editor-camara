# Prueba diagnóstica · Editor/Cámara · Prensa Estudiantil

Aplicación web (HTML + TypeScript + Vite, **sin dependencias de runtime**) para evaluar a postulantes al puesto de Editor/Cámara de Prensa Estudiantil (Fe y Alegría 17).

## Uso

```bash
npm install
npm run dev       # desarrollo → http://localhost:5173
npm run build     # verificación de tipos + build de producción en dist/
npm run preview   # sirve la carpeta dist/
```

- **Postulante:** abre la URL raíz. Registro interactivo ("Pase de Prensa / Claqueta en Vivo") → 10 preguntas (una por pantalla, sin volver atrás) → confirmación con pase sellado `ENVIADO`. Nunca ve su puntaje.
- **Administrador:** botón discreto “Acceso Admin” en el pie de página (o `#/admin`). PIN por defecto: **2026** (cámbialo en `src/config.ts`).

## Conectar con Google Sheets (sincronización bidireccional multi-dispositivo)

`localStorage` siempre guarda una copia local. Para que las pruebas enviadas desde cualquier celular o PC aparezcan automáticamente en tu **Google Sheet** y en tu **Panel de Administrador**:

1. Crea una hoja de Google Sheets → **Extensiones → Apps Script**, borra el contenido y pega:

```js
const SHEET_NAME = 'Respuestas';
const ADMIN_PIN = '2026'; // Debe coincidir con src/config.ts

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
}

function findRowById(sheet, id) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues().flat();
  const idx = ids.indexOf(id);
  return idx === -1 ? -1 : idx + 2;
}

// GET: el Panel Admin lee todas las respuestas enviadas desde cualquier dispositivo
function doGet(e) {
  const pin = (e && e.parameter && e.parameter.pin) ? String(e.parameter.pin) : '';
  if (pin !== ADMIN_PIN) {
    return jsonResponse({ ok: false, error: 'PIN inválido' });
  }
  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 2) {
    return jsonResponse({ ok: true, submissions: [] });
  }
  const rawJsonCells = sheet.getRange(2, lastCol, lastRow - 1, 1).getValues().flat();
  const submissions = [];
  for (let i = 0; i < rawJsonCells.length; i++) {
    const raw = rawJsonCells[i];
    if (!raw) continue;
    try {
      submissions.push(JSON.parse(raw));
    } catch (_) {}
  }
  return jsonResponse({ ok: true, submissions });
}

// POST: guarda nuevos envíos (público) y revisiones manuales / borrados (con PIN)
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const data = JSON.parse(e.postData.contents);
    const sheet = getOrCreateSheet();

    if (data.type === 'submission') {
      if (sheet.getLastRow() === 0) {
        sheet.appendRow([...data.headers, '__json']);
        sheet.setFrozenRows(1);
      }
      const fullRow = [...data.row, JSON.stringify(data.submission || {})];
      const rowNumber = findRowById(sheet, data.id);
      if (rowNumber === -1) {
        sheet.appendRow(fullRow);
      } else {
        sheet.getRange(rowNumber, 1, 1, fullRow.length).setValues([fullRow]);
      }
      return jsonResponse({ ok: true });
    }

    if (data.type === 'video_upload') {
      let folder;
      if (data.driveFolderId) {
        folder = DriveApp.getFolderById(data.driveFolderId);
      } else {
        const folderName = data.driveFolderName || 'Entregas Reto Dia del Nino - Prensa Estudiantil';
        const existing = DriveApp.getFoldersByName(folderName);
        folder = existing.hasNext() ? existing.next() : DriveApp.createFolder(folderName);
      }
      const bytes = Utilities.base64Decode(data.base64Data);
      const blob = Utilities.newBlob(bytes, data.mimeType || 'video/mp4', data.fileName);
      const file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      const fileUrl = file.getUrl();

      // Busca la fila del postulante por submissionId o por nombre completo (columna C).
      let rowNumber = data.submissionId ? findRowById(sheet, data.submissionId) : -1;
      if (rowNumber === -1 && sheet.getLastRow() >= 2 && data.applicantName) {
        const names = sheet.getRange(2, 3, sheet.getLastRow() - 1, 1).getValues().flat();
        const idx = names.findIndex(
          (n) => String(n).trim().toLowerCase() === String(data.applicantName).trim().toLowerCase()
        );
        if (idx !== -1) rowNumber = idx + 2;
      }

      if (rowNumber !== -1) {
        const lastCol = sheet.getLastColumn();
        // Columna penúltima = "Video reto práctico", última = "__json"
        sheet.getRange(rowNumber, lastCol - 1).setValue(fileUrl);
        const rawJson = sheet.getRange(rowNumber, lastCol).getValue();
        try {
          const parsed = rawJson ? JSON.parse(rawJson) : {};
          parsed.videoUrl = fileUrl;
          parsed.videoFileName = data.fileName;
          parsed.videoUploadedAt = data.uploadedAt || new Date().toISOString();
          sheet.getRange(rowNumber, lastCol).setValue(JSON.stringify(parsed));
        } catch (_) {}
      }
      return jsonResponse({ ok: true, fileUrl });
    }

    if (String(data.pin || '') !== ADMIN_PIN) {
      return jsonResponse({ ok: false, error: 'No autorizado' });
    }

    const rowNumber = findRowById(sheet, data.id);
    if (data.type === 'review' && rowNumber !== -1) {
      // Columnas 7, 8 y 9: puntaje manual, nota final y estado.
      sheet.getRange(rowNumber, 7, 1, 3).setValues([[data.manualScore, data.finalScore, data.status]]);
      if (data.submission) {
        sheet.getRange(rowNumber, sheet.getLastColumn()).setValue(JSON.stringify(data.submission));
      }
    } else if (data.type === 'delete' && rowNumber !== -1) {
      sheet.deleteRow(rowNumber);
    }

    return jsonResponse({ ok: true });
  } finally {
    lock.releaseLock();
  }
}
```

2. Pulsa **Implementar → Nueva implementación → Aplicación web**.
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - Autoriza los permisos y copia la URL que termina en `/exec`.
3. Pega esa URL en `src/config.ts` (`GOOGLE_APPS_SCRIPT_URL`) y haz `git push` (GitHub Actions volverá a desplegar automáticamente en ~35 segundos).

## Notas

- El CSV usa `;` y BOM UTF-8 para abrirse correctamente en Excel en español.
- GitHub Pages es alojamiento estático; por seguridad GitHub no permite incrustar tokens de escritura de repositorio en código público del navegador, por eso Google Sheets + Apps Script actúa como backend gratuito y persistente.
