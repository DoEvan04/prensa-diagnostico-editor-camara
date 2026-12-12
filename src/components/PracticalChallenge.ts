/**
 * Etapa práctica: Reto "Día del niño" integrado dentro de la misma web.
 * - Indicaciones y criterios de evaluación completos
 * - Reproductor de video de referencia embebido (sin redirecciones externas)
 * - Botón de descarga directa de CLIPS.zip dentro de la misma vista
 * - Regla obligatoria de nombre `DiaDelNino_Tunombrecompleto` con vista previa en vivo,
 *   validación de archivo y subida directa vía Google Apps Script a Drive + Sheets.
 */
import { PRACTICAL_CHALLENGE } from '../config';
import {
  isRemoteEnabled,
  loadSubmissionReceipt,
  uploadPracticalVideo,
  type SubmissionReceipt,
} from '../services/storage';
import { copyToClipboard, escapeHtml, formatDateTime, normalizeText, qs, showToast } from '../utils/dom';

const EVALUATION_CRITERIA: readonly string[] = [
  'Uso adecuado de los clips (administración del tiempo del clip, cortes, etc.).',
  'Uso de música apropiada y que acompañe el video.',
  'Empleo de efectos de sonido (SFX).',
  'Duración (no excederse ni limitarse; duración promedio).',
  'Gancho / Intro (qué tan atractivo es el video en los primeros 3 segundos para retener la atención en redes sociales).',
  'Uso de transiciones que den fluidez entre escenas sin abusar de efectos innecesarios que distraigan del mensaje principal.',
  'Mezcla de sonido (las voces son lo principal; evita que la música o solo los SFX suenen más alto que ellas).',
  'Textos y subtítulos (claridad, tipografía legible, buena ubicación evitando que queden tapados por los botones de la interfaz de TikTok, Reels o Shorts, y ortografía correcta).',
  'Uso de imágenes de ayuda y de referencia.',
  'Implementaciones adicionales (suman puntos extra).',
];

const ALLOWED_EXTENSIONS = /\.(mp4|mov|webm|mkv)$/i;
const STRICT_NAME_PATTERN = /^DiaDelNino_[A-Za-z0-9]+\.(mp4|mov|webm|mkv)$/i;

/**
 * Convierte "Evan Infantes" → "DiaDelNino_EvanInfantes.mp4".
 */
export function buildExpectedFileName(fullName: string, extension = '.mp4'): string {
  const cleaned = fullName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .trim();

  const ext = ALLOWED_EXTENSIONS.test(extension) ? extension.toLowerCase() : '.mp4';
  if (!cleaned) return `${PRACTICAL_CHALLENGE.filePrefix}Tunombrecompleto${ext}`;

  const pascal = cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');

  return `${PRACTICAL_CHALLENGE.filePrefix}${pascal}${ext}`;
}

function getFileExtension(name: string): string {
  const match = name.match(ALLOWED_EXTENSIONS);
  return match ? match[0].toLowerCase() : '.mp4';
}

function getClipsDownloadUrl(): string {
  if (PRACTICAL_CHALLENGE.clipsZipUrl) return PRACTICAL_CHALLENGE.clipsZipUrl;
  if (PRACTICAL_CHALLENGE.clipsZipDriveId) {
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(PRACTICAL_CHALLENGE.clipsZipDriveId)}`;
  }
  return '';
}

export function renderReferenceVideoBlock(): string {
  return `
    <div class="rail-video">
      <div class="rail-video__head">
        <span class="meta-code">VIDEO DE REFERENCIA · 9:16</span>
        <span class="meta-code meta-code--muted">DÍA DEL NIÑO</span>
      </div>
      ${renderReferencePlayer()}
    </div>`;
}

function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function renderReferencePlayer(): string {
  if (PRACTICAL_CHALLENGE.referenceVideoUrl) {
    return `
      <div class="vplayer" data-vplayer tabindex="0" aria-label="Reproductor de video de referencia">
        <div class="vplayer__stage">
          <video class="vplayer__video" playsinline preload="metadata"
            src="${escapeHtml(PRACTICAL_CHALLENGE.referenceVideoUrl)}">
            Tu navegador no admite reproducción de video HTML5.
          </video>
          <button type="button" class="vplayer__bigplay" data-vp-toggle aria-label="Reproducir video de referencia">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M7 5.2v13.6L19 12 7 5.2z"/></svg>
          </button>
        </div>

        <div class="vplayer__controls">
          <button type="button" class="vp-btn" data-vp-toggle aria-label="Reproducir o pausar">
            <svg class="vp-icon-play" viewBox="0 0 18 18" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M5 3.5v11L14.5 9 5 3.5z"/></svg>
            <svg class="vp-icon-pause" viewBox="0 0 18 18" width="15" height="15" fill="currentColor" aria-hidden="true"><rect x="4" y="3.5" width="3.5" height="11"/><rect x="10.5" y="3.5" width="3.5" height="11"/></svg>
          </button>

          <div class="vp-scrub" data-vp-scrub role="slider" tabindex="0"
            aria-label="Línea de tiempo del video" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <div class="vp-scrub__track">
              <div class="vp-scrub__fill" data-vp-fill style="transform: scaleX(0)"></div>
            </div>
          </div>

          <span class="vp-time" data-vp-time>00:00 / 00:00</span>

          <button type="button" class="vp-btn" data-vp-mute aria-label="Silenciar o activar audio">
            <svg class="vp-icon-vol" viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3l4-3.5v11L6 11H3V7z"/><path d="M13 6.5a3.5 3.5 0 0 1 0 5"/></svg>
            <svg class="vp-icon-muted" viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3l4-3.5v11L6 11H3V7z"/><path d="m12.5 7 3.5 4M16 7l-3.5 4"/></svg>
          </button>

          <button type="button" class="vp-btn" data-vp-fs aria-label="Pantalla completa">
            <svg viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" aria-hidden="true"><path d="M3 6.5V3h3.5M15 6.5V3h-3.5M3 11.5V15h3.5M15 11.5V15h-3.5"/></svg>
          </button>
        </div>
      </div>`;
  }
  if (PRACTICAL_CHALLENGE.referenceVideoDriveId) {
    const src = `https://drive.google.com/file/d/${encodeURIComponent(PRACTICAL_CHALLENGE.referenceVideoDriveId)}/preview`;
    return `
      <div class="vplayer">
        <div class="vplayer__stage">
          <iframe class="vplayer__video" src="${escapeHtml(src)}"
            title="Video de referencia · Reto Día del niño"
            allow="autoplay; fullscreen" allowfullscreen loading="lazy"></iframe>
        </div>
      </div>`;
  }
  return `
    <div class="vplayer vplayer--standby">
      <div class="video-standby">
        <span class="meta-code">REPRODUCTOR 9:16 · MP4</span>
        <p class="video-standby__text">
          Configura <code>referenceVideoUrl</code> o <code>referenceVideoDriveId</code> en <code>src/config.ts</code>.
        </p>
      </div>
    </div>`;
}

/**
 * Conecta los botones de reproducción personalizados, scrubber y teclado
 * del reproductor vertical 9:16 dentro de `root`.
 */
export function bindReferenceVideoPlayer(root: ParentNode): void {
  const player = root.querySelector<HTMLElement>('[data-vplayer]');
  if (!player) return;
  const video = player.querySelector<HTMLVideoElement>('video');
  const scrub = player.querySelector<HTMLElement>('[data-vp-scrub]');
  const fill = player.querySelector<HTMLElement>('[data-vp-fill]');
  const timeEl = player.querySelector<HTMLElement>('[data-vp-time]');
  if (!video || !scrub || !fill || !timeEl) return;

  const syncPlayState = (): void => {
    player.classList.toggle('is-playing', !video.paused && !video.ended);
  };

  const syncMuteState = (): void => {
    player.classList.toggle('is-muted', video.muted || video.volume === 0);
  };

  const syncProgress = (): void => {
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const current = video.currentTime || 0;
    const ratio = duration > 0 ? Math.min(1, Math.max(0, current / duration)) : 0;
    fill.style.transform = `scaleX(${ratio})`;
    scrub.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
    timeEl.textContent = `${formatTimecode(current)} / ${formatTimecode(duration)}`;
  };

  const togglePlay = (): void => {
    if (video.paused || video.ended) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  };

  const seekFromClientX = (clientX: number): void => {
    const rect = scrub.getBoundingClientRect();
    if (rect.width <= 0 || !Number.isFinite(video.duration) || video.duration <= 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    video.currentTime = ratio * video.duration;
    syncProgress();
  };

  player.querySelectorAll<HTMLButtonElement>('[data-vp-toggle]').forEach((btn) => {
    btn.addEventListener('click', togglePlay);
  });

  video.addEventListener('click', togglePlay);
  video.addEventListener('play', syncPlayState);
  video.addEventListener('pause', syncPlayState);
  video.addEventListener('ended', syncPlayState);
  video.addEventListener('loadedmetadata', syncProgress);
  video.addEventListener('timeupdate', syncProgress);
  video.addEventListener('volumechange', syncMuteState);

  player.querySelector<HTMLButtonElement>('[data-vp-mute]')?.addEventListener('click', () => {
    video.muted = !video.muted;
    syncMuteState();
  });

  player.querySelector<HTMLButtonElement>('[data-vp-fs]')?.addEventListener('click', () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else if (player.requestFullscreen) {
      void player.requestFullscreen().catch(() => undefined);
    } else if (video.requestFullscreen) {
      void video.requestFullscreen().catch(() => undefined);
    }
  });

  let scrubbing = false;
  scrub.addEventListener('pointerdown', (event) => {
    scrubbing = true;
    scrub.setPointerCapture(event.pointerId);
    seekFromClientX(event.clientX);
  });
  scrub.addEventListener('pointermove', (event) => {
    if (scrubbing) seekFromClientX(event.clientX);
  });
  scrub.addEventListener('pointerup', (event) => {
    if (!scrubbing) return;
    scrubbing = false;
    scrub.releasePointerCapture(event.pointerId);
  });
  scrub.addEventListener('pointercancel', () => {
    scrubbing = false;
  });

  player.addEventListener('keydown', (event) => {
    if (event.key === ' ' || event.key === 'k' || event.key === 'K') {
      event.preventDefault();
      togglePlay();
    } else if (event.key === 'm' || event.key === 'M') {
      event.preventDefault();
      video.muted = !video.muted;
      syncMuteState();
    } else if (event.key === 'ArrowRight' && Number.isFinite(video.duration)) {
      event.preventDefault();
      video.currentTime = Math.min(video.duration, video.currentTime + 5);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      video.currentTime = Math.max(0, video.currentTime - 5);
    }
  });

  syncPlayState();
  syncMuteState();
  syncProgress();
}

export interface PracticalChallengeOptions {
  /** Comprobante del postulante si acaba de terminar el test o volvió en el mismo dispositivo. */
  receipt?: SubmissionReceipt | null;
  /** Si es true, muestra el enlace para volver al inicio del test. */
  standalone?: boolean;
  onGoHome?: () => void;
}

/**
 * Monta la interfaz completa del Reto Práctico ("Día del niño") dentro de `container`.
 */
export function mountPracticalChallenge(
  container: HTMLElement,
  options: PracticalChallengeOptions = {},
): void {
  const receipt = options.receipt ?? loadSubmissionReceipt();
  const initialName = receipt?.applicant.fullName ?? '';
  const initialGrade = receipt?.applicant.gradeSection ?? '';
  const clipsUrl = getClipsDownloadUrl();

  let selectedFile: File | null = null;
  let uploading = false;

  const criteriaMarkup = EVALUATION_CRITERIA.map(
    (item, idx) => `
      <li class="criteria-list__item">
        <span class="criteria-list__num">${String(idx + 1).padStart(2, '0')}</span>
        <span>${escapeHtml(item)}</span>
      </li>`,
  ).join('');

  const identityFields = !receipt
    ? `
      <div class="field-pair challenge-identity">
        <div class="field">
          <label for="reto-name">Nombres y apellidos <span class="req" aria-hidden="true">*</span></label>
          <input id="reto-name" type="text" maxlength="80" autocomplete="name"
            placeholder="Tal como te registraste en el test" value="${escapeHtml(initialName)}" />
        </div>
        <div class="field">
          <label for="reto-grade">Grado y sección <span class="req" aria-hidden="true">*</span></label>
          <input id="reto-grade" type="text" maxlength="20" autocomplete="off"
            placeholder="Ej. 5to B" value="${escapeHtml(initialGrade)}" />
        </div>
      </div>`
    : '';

  const uploadedNotice = receipt?.videoFileName
    ? `
      <div id="upload-success" class="upload-receipt">
        <span class="meta-code ink-ok">ENTREGA REGISTRADA</span>
        <p class="upload-receipt__text">
          Archivo enviado: <strong>${escapeHtml(receipt.videoFileName)}</strong>
          ${receipt.videoUploadedAt ? ` · ${escapeHtml(formatDateTime(receipt.videoUploadedAt))}` : ''}
        </p>
      </div>`
    : '<div id="upload-success" class="upload-receipt" hidden></div>';

  const expectedInitial = buildExpectedFileName(initialName);

  container.innerHTML = `
    <section class="challenge" aria-labelledby="challenge-title">
      <div class="section-rule">
        <span class="meta-code meta-code--accent">ETAPA 2 · RETO PRÁCTICO</span>
        ${options.standalone
          ? '<button type="button" class="link-btn" data-reto-home>← Volver a la prueba</button>'
          : '<span class="meta-code meta-code--muted">DÍA DEL NIÑO</span>'}
      </div>

      <h2 id="challenge-title" class="headline headline--sm">Reto práctico: “Día del niño”</h2>
      <p class="challenge__lead">
        Adapta clips de un evento pasado del <strong>Día del niño</strong> para producir un video corto dirigido a las redes sociales de Prensa Estudiantil.
        Puedes editar en el programa y equipo que prefieras (teléfono o computadora: CapCut, Filmora, Premiere, DaVinci Resolve, etc.).
        <strong>Se evalúan el resultado final y el tiempo de entrega.</strong>
      </p>

      <div class="challenge__block">
        <h3 class="challenge__subhead">01 · Material de trabajo</h3>
        <div class="download-strip">
          <div>
            <p class="download-strip__title">Paquete oficial de tomas (<code>CLIPS.zip</code>)</p>
            <p class="download-strip__note">
              ${clipsUrl
                ? 'Descarga directa desde esta misma página, sin salir a navegar carpetas.'
                : 'Configura <code>clipsZipDriveId</code> o <code>clipsZipUrl</code> en <code>src/config.ts</code> para activar la descarga directa.'}
            </p>
          </div>
          ${clipsUrl
            ? `<a class="btn btn--ghost" href="${escapeHtml(clipsUrl)}" download="CLIPS.zip" rel="noopener">Descargar CLIPS.zip ↓</a>`
            : '<button type="button" class="btn btn--ghost" disabled>Descargar CLIPS.zip ↓</button>'}
        </div>
      </div>

      <div class="challenge__block">
        <h3 class="challenge__subhead">02 · Criterios de evaluación</h3>
        <ol class="criteria-list">${criteriaMarkup}</ol>
      </div>

      <div class="challenge__block">
        <h3 class="challenge__subhead">03 · Entrega del video editado</h3>

        <div class="filename-rule" role="note" aria-label="Regla obligatoria de nombre de archivo">
          <div class="filename-rule__top">
            <span class="meta-code meta-code--accent">REGLA OBLIGATORIA DE NOMBRE</span>
            <button id="copy-filename-btn" type="button" class="link-btn">Copiar nombre</button>
          </div>
          <p class="filename-rule__pattern">
            Tu archivo debe llamarse: <strong id="expected-filename" class="mono-num">${escapeHtml(expectedInitial)}</strong>
          </p>
          <p class="filename-rule__example">
            Formato: <code>DiaDelNino_Tunombrecompleto</code> (ejemplo: <code>DiaDelNino_EvanInfantes.mp4</code>). Sin espacios ni tildes.
          </p>
        </div>

        ${identityFields}
        ${uploadedNotice}

        <form id="video-upload-form" class="upload-form" novalidate>
          <div class="field">
            <label for="video-file">Seleccionar video editado (MP4 / MOV / WEBM · máx. ${PRACTICAL_CHALLENGE.maxVideoSizeMb} MB)</label>
            <input id="video-file" name="video" type="file" class="file-input"
              accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" />
          </div>

          <div id="file-feedback" class="file-feedback" hidden></div>

          <label id="rename-wrap" class="check-row check-row--inline" hidden>
            <input id="auto-rename" type="checkbox" checked />
            <span class="check-row__box" aria-hidden="true">
              <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"><path d="M2 6.5 4.8 9.2 10 3"/></svg>
            </span>
            <span id="rename-label" class="check-row__label">Renombrar automáticamente al subir</span>
          </label>

          <div class="action-row">
            <button id="upload-btn" type="submit" class="btn btn--primary" disabled>
              <span>Subir video</span>
              <span class="btn__arrow" aria-hidden="true">↑</span>
            </button>
            <span id="upload-status-note" class="action-row__note">
              ${isRemoteEnabled() ? 'Se enviará a Google Drive y se registrará con tu postulación.' : 'Se guardará respaldo local en este navegador.'}
            </span>
          </div>
        </form>
      </div>
    </section>`;

  const form = qs<HTMLFormElement>(container, '#video-upload-form');
  const fileInput = qs<HTMLInputElement>(container, '#video-file');
  const feedback = qs<HTMLElement>(container, '#file-feedback');
  const renameWrap = qs<HTMLElement>(container, '#rename-wrap');
  const autoRename = qs<HTMLInputElement>(container, '#auto-rename');
  const renameLabel = qs<HTMLElement>(container, '#rename-label');
  const uploadBtn = qs<HTMLButtonElement>(container, '#upload-btn');
  const statusNote = qs<HTMLElement>(container, '#upload-status-note');
  const expectedEl = qs<HTMLElement>(container, '#expected-filename');
  const copyBtn = qs<HTMLButtonElement>(container, '#copy-filename-btn');
  const uploadSuccess = qs<HTMLElement>(container, '#upload-success');
  const nameInput = container.querySelector<HTMLInputElement>('#reto-name');
  const gradeInput = container.querySelector<HTMLInputElement>('#reto-grade');

  const getApplicantName = (): string =>
    normalizeText(nameInput ? nameInput.value : initialName);

  const getGradeSection = (): string =>
    normalizeText(gradeInput ? gradeInput.value : initialGrade);

  const getExpectedName = (): string =>
    buildExpectedFileName(getApplicantName(), selectedFile ? getFileExtension(selectedFile.name) : '.mp4');

  const validateSelectedFile = (): void => {
    const expected = getExpectedName();
    expectedEl.textContent = expected;

    if (!selectedFile) {
      feedback.hidden = true;
      renameWrap.hidden = true;
      uploadBtn.disabled = true;
      return;
    }

    const sizeMb = (selectedFile.size / (1024 * 1024)).toFixed(1);
    const tooBig = selectedFile.size > PRACTICAL_CHALLENGE.maxVideoSizeMb * 1024 * 1024;
    const validExt = ALLOWED_EXTENSIONS.test(selectedFile.name);
    const matchesPattern = STRICT_NAME_PATTERN.test(selectedFile.name);
    const matchesApplicant =
      !getApplicantName() ||
      selectedFile.name.toLowerCase() === expected.toLowerCase();

    feedback.hidden = false;

    if (!validExt) {
      feedback.className = 'file-feedback file-feedback--error';
      feedback.textContent = `Formato no admitido (${selectedFile.name}). Usa MP4, MOV o WEBM.`;
      renameWrap.hidden = true;
      uploadBtn.disabled = true;
      return;
    }

    if (tooBig) {
      feedback.className = 'file-feedback file-feedback--error';
      feedback.textContent = `El archivo pesa ${sizeMb} MB y supera el máximo de ${PRACTICAL_CHALLENGE.maxVideoSizeMb} MB. Comprímelo en 1080p antes de subirlo.`;
      renameWrap.hidden = true;
      uploadBtn.disabled = true;
      return;
    }

    if (!matchesPattern || !matchesApplicant) {
      feedback.className = 'file-feedback file-feedback--warn';
      feedback.innerHTML = `El archivo <strong>${escapeHtml(selectedFile.name)}</strong> (${sizeMb} MB) no sigue exactamente el nombre obligatorio <code>${escapeHtml(expected)}</code>.`;
      renameWrap.hidden = false;
      renameLabel.textContent = `Renombrar automáticamente como ${expected} al subir`;
      uploadBtn.disabled = uploading || !autoRename.checked;
      return;
    }

    feedback.className = 'file-feedback file-feedback--ok';
    feedback.textContent = `Archivo válido: ${selectedFile.name} (${sizeMb} MB). Listo para subir.`;
    renameWrap.hidden = true;
    uploadBtn.disabled = uploading;
  };

  container.querySelector<HTMLButtonElement>('[data-reto-home]')?.addEventListener('click', () => {
    options.onGoHome?.();
  });

  copyBtn.addEventListener('click', async () => {
    const ok = await copyToClipboard(getExpectedName());
    showToast(ok ? `Copiado: ${getExpectedName()}` : 'No se pudo copiar', ok ? 'success' : 'error');
  });

  nameInput?.addEventListener('input', validateSelectedFile);
  gradeInput?.addEventListener('input', validateSelectedFile);
  autoRename.addEventListener('change', validateSelectedFile);

  fileInput.addEventListener('change', () => {
    selectedFile = fileInput.files?.[0] ?? null;
    validateSelectedFile();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (uploading || !selectedFile) return;

    const applicantName = getApplicantName();
    const gradeSection = getGradeSection();
    if (applicantName.length < 3 || !gradeSection) {
      showToast('Completa tus nombres, apellidos y grado antes de subir el video.', 'error');
      (applicantName.length < 3 ? nameInput : gradeInput)?.focus();
      return;
    }

    const expected = getExpectedName();
    const finalFileName = !renameWrap.hidden && autoRename.checked ? expected : selectedFile.name;

    uploading = true;
    uploadBtn.disabled = true;
    fileInput.disabled = true;
    statusNote.textContent = 'Subiendo video… No cierres esta ventana.';

    try {
      const result = await uploadPracticalVideo({
        file: selectedFile,
        fileName: finalFileName,
        submissionId: receipt?.submissionId ?? null,
        applicantName,
        gradeSection,
        onProgress: (percent) => {
          statusNote.textContent = `Subiendo video… ${percent}% · No cierres esta ventana.`;
        },
      });

      if (!result.ok) {
        feedback.hidden = false;
        feedback.className = 'file-feedback file-feedback--error';
        feedback.textContent = result.error || 'Ocurrió un error al subir el video.';
        statusNote.textContent = 'Inténtalo nuevamente.';
        showToast(result.error || 'Error al subir el video', 'error');
        return;
      }

      uploadSuccess.hidden = false;
      uploadSuccess.innerHTML = `
        <span class="meta-code ink-ok">ENTREGA REGISTRADA</span>
        <p class="upload-receipt__text">
          Archivo enviado: <strong>${escapeHtml(result.fileName)}</strong> · ${escapeHtml(formatDateTime(result.uploadedAt))}
        </p>`;

      feedback.hidden = false;
      feedback.className = 'file-feedback file-feedback--ok';
      feedback.textContent = result.remoteSent
        ? `¡Video subido con éxito como ${result.fileName}! Ya quedó registrado para revisión.`
        : `Video guardado en respaldo local como ${result.fileName}.`;
      statusNote.textContent = 'Puedes reemplazar tu entrega seleccionando otro archivo si lo necesitas.';
      showToast('Video enviado correctamente', 'success');
      fileInput.value = '';
      selectedFile = null;
      renameWrap.hidden = true;
    } finally {
      uploading = false;
      fileInput.disabled = false;
      validateSelectedFile();
    }
  });
}
