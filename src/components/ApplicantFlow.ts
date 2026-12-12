/**
 * Flujo público del postulante:
 *   1. Registro interactivo ("Pase de Prensa / Claqueta en Vivo")
 *   2. Cuestionario visual (1 pregunta por pantalla, sin retroceso)
 *   3. Confirmación ("Toma registrada / Corte" con pase sellado ENVIADO)
 *
 * Reglas de privacidad:
 * - Nunca se muestra puntaje ni respuestas correctas al postulante.
 * - No existe botón para volver a preguntas anteriores.
 * - Tras enviar, la pestaña queda bloqueada en la pantalla de confirmación.
 */
import { MEDIA, type MediaImage } from '../assets/media';
import { EDITING_PROGRAMS, QUESTIONS } from '../data/questions';
import type {
  ChoiceQuestion,
  EditingProgram,
  InProgressSession,
  OpenQuestion,
  Submission,
} from '../types/quiz';
import { computeAutoScore, formatPrograms } from '../services/scoring';
import {
  clearSession,
  hasDeviceSubmitted,
  loadSession,
  loadSubmissionReceipt,
  markDeviceSubmitted,
  saveSession,
  submitResults,
} from '../services/storage';
import { escapeHtml, generateId, normalizeText, qs } from '../utils/dom';
import {
  bindReferenceVideoPlayer,
  mountPracticalChallenge,
  renderReferenceVideoBlock,
} from './PracticalChallenge';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const REGISTER_FIELDS = ['fullName', 'gradeSection', 'otherProgram'] as const;
type RegisterField = (typeof REGISTER_FIELDS)[number];

/** Iconografía técnica minimalista (15px) para el rack de herramientas. */
const TOOL_ICONS: Record<EditingProgram, string> = {
  CapCut:
    '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="4.5" cy="4.5" r="2"/><circle cx="4.5" cy="11.5" r="2"/><path d="M6.2 5.6 13.5 11M6.2 10.4 13.5 5"/></svg>',
  'Adobe Premiere Pro':
    '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="10" rx="1"/><path d="M5 6.5h6M5 9.5h4M8 3v10"/></svg>',
  'DaVinci Resolve':
    '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="5.2" r="2.3"/><circle cx="5.2" cy="10.4" r="2.3"/><circle cx="10.8" cy="10.4" r="2.3"/></svg>',
  Filmora:
    '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="10" rx="1"/><path d="M5 3v10M11 3v10M2 6.5h3M11 6.5h3M2 9.5h3M11 9.5h3"/></svg>',
  Otro:
    '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9"/></svg>',
};

function isEditingProgram(value: string): value is EditingProgram {
  return (EDITING_PROGRAMS as readonly string[]).includes(value);
}

function isValidSession(value: InProgressSession | null): value is InProgressSession {
  return (
    !!value &&
    typeof value.currentIndex === 'number' &&
    value.currentIndex >= 0 &&
    value.currentIndex < QUESTIONS.length &&
    !!value.applicant &&
    typeof value.answers === 'object'
  );
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatTodayDate(date = new Date()): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/**
 * Conecta el fallback local en cualquier imagen con `data-fallback` para
 * garantizar que nunca se muestre un ícono de imagen rota.
 */
function bindImageFallbacks(container: ParentNode): void {
  container.querySelectorAll<HTMLImageElement>('img[data-fallback]').forEach((img) => {
    const applyFallback = (): void => {
      const fb = img.dataset.fallback;
      if (!fb || img.dataset.fallbackApplied === '1') return;
      img.dataset.fallbackApplied = '1';
      img.src = fb;
    };
    img.addEventListener('error', applyFallback, { once: true });
    if (img.complete && img.naturalWidth === 0) applyFallback();
  });
}

function renderMediaFigure(img: MediaImage, className: string): string {
  const fallbackAttr = img.fallback ? ` data-fallback="${escapeHtml(img.fallback)}"` : '';
  const creditMarkup = img.credit
    ? `<figcaption class="media-frame__caption">${escapeHtml(img.credit)}</figcaption>`
    : '';
  return `
    <figure class="media-frame ${className}">
      <div class="media-frame__box">
        <img src="${escapeHtml(img.src)}"${fallbackAttr} alt="${escapeHtml(img.alt)}" loading="eager" decoding="async" />
      </div>
      ${creditMarkup}
    </figure>`;
}

export function mountApplicantFlow(root: HTMLElement): () => void {
  let active = true;
  let submitting = false;
  let session: InProgressSession | null = loadSession();
  if (!isValidSession(session)) {
    session = null;
    clearSession();
  }

  function render(animateStep = false): void {
    if (!active) return;
    if (hasDeviceSubmitted()) return renderDone();
    if (!session) return renderRegister();
    renderQuestion(session, animateStep);
  }

  /* ---------------------- Registro: Pase / Claqueta ---------------------- */

  function renderRegister(): void {
    const rackMarkup = EDITING_PROGRAMS.map(
      (program) => `
        <label class="rack-item">
          <input type="checkbox" name="programs" value="${escapeHtml(program)}" />
          <span class="rack-item__face">
            <span class="rack-item__icon">${TOOL_ICONS[program]}</span>
            <span class="rack-item__name">${escapeHtml(program)}</span>
            <span class="rack-item__check" aria-hidden="true">
              <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"><path d="M2 6.5 4.8 9.2 10 3"/></svg>
            </span>
          </span>
        </label>`,
    ).join('');

    const coverMarkup = MEDIA.cover
      ? renderMediaFigure(MEDIA.cover, 'media-frame--slate')
      : '';

    const today = formatTodayDate();

    root.innerHTML = `
      <section class="columns columns--slate view-enter" aria-labelledby="reg-title">
        <aside class="columns__rail">
          <div id="live-slate" class="slate" aria-label="Vista previa del pase de prensa">
            <div class="slate__arm" aria-hidden="true"></div>
            <div class="slate__bar">
              <span class="slate__code">PASE DE PRENSA · TOMA 01</span>
              <span class="slate__date">${escapeHtml(today)}</span>
            </div>

            ${coverMarkup}

            <div class="slate__body">
              <div class="slate__field">
                <span class="slate__label">POSTULANTE</span>
                <span id="pass-name" class="slate__value slate__value--empty">SIN IDENTIFICAR</span>
              </div>

              <div class="slate__grid">
                <div class="slate__field">
                  <span class="slate__label">GRADO / SECCIÓN</span>
                  <span id="pass-grade" class="slate__value slate__value--empty">—</span>
                </div>
                <div class="slate__field">
                  <span class="slate__label">ROL</span>
                  <span class="slate__value">EDITOR / CÁMARA</span>
                </div>
              </div>

              <div class="slate__field">
                <span class="slate__label">EQUIPO DE EDICIÓN</span>
                <span id="pass-tools" class="slate__value slate__value--mono slate__value--empty">NINGUNO MARCADO</span>
              </div>
            </div>

            <div class="slate__foot">
              <span class="slate__meta">${QUESTIONS.length} PREGUNTAS · ~10 MIN · SIN RETROCESO</span>
              <span id="pass-status" class="slate__stamp">COMPLETAR FICHA</span>
            </div>
          </div>
          <p class="rail-return">
            <a class="link-btn" href="#/reto">¿Ya enviaste el test? Ir al reto “Día del niño” →</a>
          </p>
        </aside>

        <div class="columns__body">
          <p class="eyebrow">CONVOCATORIA AUDIOVISUAL · FE Y ALEGRÍA 17</p>
          <h1 id="reg-title" class="headline">Prueba diagnóstica de edición y grabación de video</h1>
          <p class="intro-copy">
            Completa tu pase de prensa para iniciar la toma. Al avanzar entre preguntas no podrás regresar.
          </p>

          <form id="register-form" class="form" novalidate>
            <div class="field-pair">
              <div class="field">
                <label for="fullName">Nombres y apellidos <span class="req" aria-hidden="true">*</span></label>
                <input id="fullName" name="fullName" type="text" autocomplete="name" maxlength="80"
                  placeholder="Ej. María Fernanda López Quispe" required aria-describedby="fullName-error" />
                <p id="fullName-error" class="field-error" hidden></p>
              </div>

              <div class="field">
                <label for="gradeSection">Grado y sección <span class="req" aria-hidden="true">*</span></label>
                <input id="gradeSection" name="gradeSection" type="text" autocomplete="off" maxlength="20"
                  placeholder="Ej. 5to B" required aria-describedby="gradeSection-error" />
                <p id="gradeSection-error" class="field-error" hidden></p>
              </div>
            </div>

            <fieldset class="field">
              <legend>¿Qué programas o aplicaciones de edición sabes utilizar?</legend>
              <div class="rack">${rackMarkup}</div>
              <div id="other-field" class="field field--nested" hidden>
                <label for="otherProgram">¿Qué otro programa utilizas? <span class="req" aria-hidden="true">*</span></label>
                <input id="otherProgram" name="otherProgram" type="text" maxlength="60"
                  placeholder="Ej. VN, InShot, iMovie…" aria-describedby="otherProgram-error" />
                <p id="otherProgram-error" class="field-error" hidden></p>
              </div>
            </fieldset>

            <div class="action-row">
              <button id="start-btn" class="btn btn--action" type="submit">
                <span>¡ACCIÓN! Iniciar prueba</span>
                <span class="btn__arrow" aria-hidden="true">→</span>
              </button>
              <span class="action-row__note">Campos con <span class="req">*</span> obligatorios</span>
            </div>
          </form>
        </div>
      </section>`;

    bindImageFallbacks(root);

    const form = qs<HTMLFormElement>(root, '#register-form');
    const slate = qs<HTMLElement>(root, '#live-slate');
    const passName = qs<HTMLElement>(root, '#pass-name');
    const passGrade = qs<HTMLElement>(root, '#pass-grade');
    const passTools = qs<HTMLElement>(root, '#pass-tools');
    const passStatus = qs<HTMLElement>(root, '#pass-status');
    const startBtn = qs<HTMLButtonElement>(root, '#start-btn');
    const otherField = qs<HTMLElement>(root, '#other-field');
    const otherInput = qs<HTMLInputElement>(root, '#otherProgram');
    const touched = new Set<RegisterField>();

    const validateField = (field: RegisterField): string | undefined => {
      if (field === 'fullName') {
        const val = normalizeText(qs<HTMLInputElement>(form, '#fullName').value);
        return val.length < 3 ? 'Escribe tus nombres y apellidos completos.' : undefined;
      }
      if (field === 'gradeSection') {
        const val = normalizeText(qs<HTMLInputElement>(form, '#gradeSection').value);
        return !val ? 'Indica tu grado y sección (ej. 5to B).' : undefined;
      }
      const otherChecked = !!form.querySelector<HTMLInputElement>('input[name="programs"][value="Otro"]:checked');
      if (!otherChecked) return undefined;
      const val = normalizeText(otherInput.value);
      return !val ? 'Indica qué otro programa utilizas.' : undefined;
    };

    const syncLivePass = (): void => {
      const data = new FormData(form);
      const fullName = normalizeText(String(data.get('fullName') ?? ''));
      const gradeSection = normalizeText(String(data.get('gradeSection') ?? ''));
      const programs = data.getAll('programs').map(String).filter(isEditingProgram);
      const otherProgram = programs.includes('Otro')
        ? normalizeText(String(data.get('otherProgram') ?? ''))
        : '';

      passName.textContent = fullName || 'SIN IDENTIFICAR';
      passName.classList.toggle('slate__value--empty', !fullName);

      passGrade.textContent = gradeSection || '—';
      passGrade.classList.toggle('slate__value--empty', !gradeSection);

      const toolsText = programs.length
        ? formatPrograms({ fullName, gradeSection, programs, otherProgram })
        : '';
      passTools.textContent = toolsText || 'NINGUNO MARCADO';
      passTools.classList.toggle('slate__value--empty', !toolsText);

      const isReady =
        fullName.length >= 3 &&
        gradeSection.length > 0 &&
        (!programs.includes('Otro') || otherProgram.length > 0);

      slate.classList.toggle('is-ready', isReady);
      startBtn.classList.toggle('is-ready', isReady);
      passStatus.textContent = isReady ? 'LISTO PARA GRABAR' : 'COMPLETAR FICHA';
    };

    form.addEventListener('change', (event) => {
      const target = event.target;
      if (target instanceof HTMLInputElement && target.name === 'programs' && target.value === 'Otro') {
        otherField.hidden = !target.checked;
        if (target.checked) {
          otherField.classList.add('field-reveal');
          otherInput.focus();
        } else {
          otherInput.value = '';
          touched.delete('otherProgram');
          setFieldError('otherProgram');
        }
      }
      syncLivePass();
    });

    form.addEventListener(
      'blur',
      (event) => {
        const target = event.target;
        if (target instanceof HTMLInputElement && (REGISTER_FIELDS as readonly string[]).includes(target.id)) {
          const field = target.id as RegisterField;
          touched.add(field);
          setFieldError(field, validateField(field));
        }
      },
      true,
    );

    form.addEventListener('input', (event) => {
      const target = event.target;
      if (target instanceof HTMLInputElement && (REGISTER_FIELDS as readonly string[]).includes(target.id)) {
        const field = target.id as RegisterField;
        if (touched.has(field)) {
          setFieldError(field, validateField(field));
        }
      }
      syncLivePass();
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const fullName = normalizeText(String(data.get('fullName') ?? ''));
      const gradeSection = normalizeText(String(data.get('gradeSection') ?? ''));
      const programs = data.getAll('programs').map(String).filter(isEditingProgram);
      const otherProgram = programs.includes('Otro')
        ? normalizeText(String(data.get('otherProgram') ?? ''))
        : '';

      const errors: Partial<Record<RegisterField, string>> = {};
      REGISTER_FIELDS.forEach((field) => {
        touched.add(field);
        const err = validateField(field);
        if (err) errors[field] = err;
        setFieldError(field, err);
      });

      const firstInvalid = REGISTER_FIELDS.find((field) => errors[field]);
      if (firstInvalid) {
        root.querySelector<HTMLInputElement>(`#${firstInvalid}`)?.focus();
        return;
      }

      session = {
        applicant: { fullName, gradeSection, programs, otherProgram },
        answers: {},
        currentIndex: 0,
        startedAt: new Date().toISOString(),
      };
      saveSession(session);

      // Breve cierre físico de la claqueta antes de abrir la pregunta 1.
      slate.classList.add('is-clapping');
      startBtn.disabled = true;
      window.setTimeout(() => {
        render(true);
        window.scrollTo({ top: 0 });
      }, 150);
    });
  }

  function setFieldError(field: RegisterField, message?: string): void {
    const input = root.querySelector<HTMLInputElement>(`#${field}`);
    const error = root.querySelector<HTMLElement>(`#${field}-error`);
    if (!input || !error) return;
    error.textContent = message ?? '';
    error.hidden = !message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  /* ----------------------------- Cuestionario ---------------------------- */

  function questionMediaMarkup(questionId: string): string {
    const img = MEDIA.questions[questionId];
    return img ? renderMediaFigure(img, 'media-frame--question') : '';
  }

  function choiceMarkup(question: ChoiceQuestion): string {
    const options = question.options
      .map(
        (option, i) => `
          <label class="choice-row" style="--i: ${i}">
            <input type="radio" name="answer" value="${i}" />
            <span class="choice-row__key" aria-hidden="true">${LETTERS[i] ?? i + 1}</span>
            <span class="choice-row__text">${escapeHtml(option)}</span>
          </label>`,
      )
      .join('');
    return `
      <fieldset class="choice-list">
        <legend id="q-title" class="question-heading" tabindex="-1">${escapeHtml(question.prompt)}</legend>
        ${questionMediaMarkup(question.id)}
        <div class="choice-rows">${options}</div>
      </fieldset>`;
  }

  function openMarkup(question: OpenQuestion): string {
    return `
      <label id="q-title" for="open-answer" class="question-heading" tabindex="-1">${escapeHtml(question.prompt)}</label>
      ${questionMediaMarkup(question.id)}
      <p class="field-hint">Respuesta abierta · mínimo ${question.minLength} caracteres.</p>
      <textarea id="open-answer" name="answer" class="textarea" rows="7"
        maxlength="${question.maxLength}" placeholder="${escapeHtml(question.placeholder)}"
        aria-describedby="char-count"></textarea>
      <div class="char-bar">
        <span id="char-status" class="char-status">Faltan ${question.minLength} caracteres</span>
        <span id="char-count" class="char-count" aria-live="polite">0 / ${question.maxLength}</span>
      </div>`;
  }

  function renderQuestion(current: InProgressSession, animateStep: boolean): void {
    const index = current.currentIndex;
    const question = QUESTIONS[index];
    if (!question) return;
    const total = QUESTIONS.length;
    const isLast = index === total - 1;
    const ratio = (index + 1) / total;

    let shell = root.querySelector<HTMLElement>('.columns--quiz');
    if (!shell) {
      root.innerHTML = `
        <section class="columns columns--quiz view-enter" aria-labelledby="q-title">
          <aside class="columns__rail">
            <p class="eyebrow">TOMA EN CURSO</p>
            <div class="counter" aria-hidden="true">
              <span id="prog-current" class="counter__num">${pad2(index + 1)}</span>
              <span class="counter__sep">/ ${pad2(total)}</span>
            </div>
            <div id="prog-track" class="progress__track" role="progressbar" aria-label="Progreso de la prueba"
              aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${index + 1}">
              <div id="prog-bar" class="progress__bar" style="transform: scaleX(${ratio})"></div>
            </div>

            <dl class="ledger">
              <div class="ledger__row">
                <dt>Sección</dt>
                <dd id="prog-topic">${escapeHtml(question.topic)}</dd>
              </div>
              <div class="ledger__row">
                <dt>Postulante</dt>
                <dd class="dd-sans">${escapeHtml(current.applicant.fullName)}</dd>
              </div>
              <div class="ledger__row">
                <dt>Grado</dt>
                <dd>${escapeHtml(current.applicant.gradeSection)}</dd>
              </div>
              <div class="ledger__row">
                <dt>Condición</dt>
                <dd class="ink-accent">Sin retroceso</dd>
              </div>
            </dl>

            <p id="prog-lock" class="rail-footnote">
              ${isLast
                ? 'Última pregunta. Al enviar, tus respuestas quedarán registradas sin posibilidad de edición.'
                : 'Al continuar, esta respuesta quedará bloqueada y no podrás regresar.'}
            </p>
          </aside>

          <div id="question-stage" class="columns__body"></div>
        </section>`;
      shell = qs<HTMLElement>(root, '.columns--quiz');
    } else {
      qs<HTMLElement>(shell, '#prog-current').textContent = pad2(index + 1);
      qs<HTMLElement>(shell, '#prog-topic').textContent = question.topic;
      qs<HTMLElement>(shell, '#prog-lock').textContent = isLast
        ? 'Última pregunta. Al enviar, tus respuestas quedarán registradas sin posibilidad de edición.'
        : 'Al continuar, esta respuesta quedará bloqueada y no podrás regresar.';
      const track = qs<HTMLElement>(shell, '#prog-track');
      track.setAttribute('aria-valuenow', String(index + 1));
      const bar = qs<HTMLElement>(shell, '#prog-bar');
      bar.style.transform = `scaleX(${ratio})`;
    }

    const stage = qs<HTMLElement>(shell, '#question-stage');
    stage.innerHTML = `
      <form id="question-form" class="question-form ${animateStep ? 'stage-enter' : ''}" novalidate>
        <div class="section-rule">
          <span class="meta-code">PREGUNTA ${pad2(index + 1)} DE ${pad2(total)}</span>
          <span class="meta-code meta-code--muted">${escapeHtml(question.topic.toUpperCase())}</span>
        </div>
        ${question.type === 'choice' ? choiceMarkup(question) : openMarkup(question)}
        <div class="action-row">
          <button id="next-btn" class="btn btn--primary" type="submit" disabled>
            <span>${isLast ? 'Enviar prueba' : 'Siguiente'}</span>
            <span class="btn__arrow" aria-hidden="true">→</span>
          </button>
          <span class="action-row__note">
            ${isLast ? 'Envío definitivo · sin edición posterior' : 'Respuesta bloqueada al avanzar'}
          </span>
        </div>
      </form>`;

    bindImageFallbacks(stage);

    const form = qs<HTMLFormElement>(stage, '#question-form');
    const nextBtn = qs<HTMLButtonElement>(stage, '#next-btn');

    const readAnswer = (): number | string | null => {
      if (question.type === 'choice') {
        const checked = form.querySelector<HTMLInputElement>('input[name="answer"]:checked');
        return checked ? Number(checked.value) : null;
      }
      const text = qs<HTMLTextAreaElement>(form, '#open-answer').value.trim();
      return text.length >= question.minLength ? text : null;
    };

    const syncState = (): void => {
      if (question.type === 'open') {
        const length = qs<HTMLTextAreaElement>(form, '#open-answer').value.trim().length;
        const counter = qs<HTMLElement>(form, '#char-count');
        const status = qs<HTMLElement>(form, '#char-status');
        counter.textContent = `${length} / ${question.maxLength}`;
        if (length < question.minLength) {
          status.textContent = `Faltan ${question.minLength - length} caracteres`;
          status.classList.remove('is-ready');
        } else {
          status.textContent = 'Listo para enviar';
          status.classList.add('is-ready');
        }
      }
      nextBtn.disabled = readAnswer() === null;
    };

    form.addEventListener('input', syncState);
    form.addEventListener('change', syncState);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (submitting) return;
      const answer = readAnswer();
      if (answer === null) return;

      current.answers = { ...current.answers, [question.id]: answer };
      if (isLast) {
        void finish(current);
        return;
      }
      current.currentIndex = index + 1;
      saveSession(current);
      render(true);
      window.scrollTo({ top: 0 });
      root.querySelector<HTMLElement>('#q-title')?.focus({ preventScroll: true });
    });
  }

  /* ----------------------- Envío y confirmación -------------------------- */

  async function finish(current: InProgressSession): Promise<void> {
    if (submitting) return;
    submitting = true;

    const submittedAt = new Date().toISOString();
    const submission: Submission = {
      id: generateId(),
      applicant: current.applicant,
      answers: current.answers,
      startedAt: current.startedAt,
      submittedAt,
      autoScore: computeAutoScore(current.answers),
      manualScore: null,
      reviewedAt: null,
      sync: 'local',
    };

    root.innerHTML = `
      <section class="columns view-enter" role="status" aria-live="polite">
        <aside class="columns__rail">
          <p class="eyebrow">CORTANDO TOMA</p>
          <p class="rail-footnote">No cierres esta ventana mientras registramos tus respuestas.</p>
        </aside>
        <div class="columns__body status-row">
          <div class="spinner" aria-hidden="true"></div>
          <h1 class="headline headline--sm">Registrando tus respuestas…</h1>
        </div>
      </section>`;

    markDeviceSubmitted({ submissionId: submission.id, applicant: current.applicant, submittedAt });
    clearSession();
    session = null;

    try {
      await submitResults(submission);
    } finally {
      submitting = false;
      if (active) renderDone();
    }
  }

  function renderDone(): void {
    const receipt = loadSubmissionReceipt();
    const fullName = receipt?.applicant.fullName || 'Postulante registrado';
    const gradeSection = receipt?.applicant.gradeSection || '—';
    const dateText = receipt ? formatTodayDate(new Date(receipt.submittedAt)) : formatTodayDate();

    root.innerHTML = `
      <section class="columns columns--reto view-enter" aria-labelledby="done-title">
        <aside class="columns__rail">
          <div class="slate slate--sealed" aria-label="Pase de prensa sellado como enviado">
            <div class="slate__arm slate__arm--closed" aria-hidden="true"></div>
            <div class="slate__bar">
              <span class="slate__code">PASE DE PRENSA · CORTE</span>
              <span class="slate__date">${escapeHtml(dateText)}</span>
            </div>

            <div class="slate__body">
              <div class="slate__field">
                <span class="slate__label">POSTULANTE</span>
                <span class="slate__value">${escapeHtml(fullName)}</span>
              </div>

              <div class="slate__grid">
                <div class="slate__field">
                  <span class="slate__label">GRADO / SECCIÓN</span>
                  <span class="slate__value">${escapeHtml(gradeSection)}</span>
                </div>
                <div class="slate__field">
                  <span class="slate__label">ROL</span>
                  <span class="slate__value">EDITOR / CÁMARA</span>
                </div>
              </div>
            </div>

            <div class="slate__seal-wrap">
              <span class="seal-stamp">ENVIADO</span>
            </div>
          </div>

          <div class="done-confirm">
            <h1 id="done-title" class="headline headline--xs">¡Prueba enviada con éxito!</h1>
            <p class="done-confirm__copy">
              Tus respuestas han sido registradas y serán revisadas por el equipo de Prensa Estudiantil.
            </p>
            <p class="rail-footnote">
              Si necesitas cerrar esta ventana para editar tu video, puedes volver luego directamente a la etapa práctica.
            </p>
          </div>

          ${renderReferenceVideoBlock()}
        </aside>

        <div id="challenge-mount" class="columns__body"></div>
      </section>`;

    bindReferenceVideoPlayer(root);
    mountPracticalChallenge(qs<HTMLElement>(root, '#challenge-mount'), { receipt });
  }

  render(false);

  return () => {
    active = false;
  };
}
