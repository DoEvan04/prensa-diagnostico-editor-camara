/**
 * Flujo público del postulante (soporta 2 perfiles: Editor/Cámara y Entrevistador):
 *   1. Registro interactivo ("Pase de Prensa / Claqueta en Vivo") con selector de rol
 *   2. Cuestionario visual específico por rol (1 pregunta por pantalla, sin retroceso)
 *   3. Confirmación:
 *      - Editor/Cámara: pase sellado ENVIADO + etapa práctica "Día del niño"
 *      - Entrevistador: únicamente confirmación sobria (sin reto de video)
 */
import { MEDIA, type MediaImage } from '../assets/media';
import {
  EDITING_PROGRAMS,
  GRADES,
  INTERVIEW_INTERESTS,
  ROLE_LABELS,
  SECTIONS,
  getQuestionsForRole,
} from '../data/questions';
import type {
  ApplicantRole,
  ChoiceQuestion,
  EditingProgram,
  InProgressSession,
  InterviewInterest,
  OpenQuestion,
  Submission,
} from '../types/quiz';
import {
  computeAutoScore,
  formatProfileDetails,
  formatRole,
  getApplicantRole,
} from '../services/scoring';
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
const REGISTER_FIELDS = ['role', 'fullName', 'grade', 'section', 'otherProgram'] as const;
type RegisterField = (typeof REGISTER_FIELDS)[number];

/** Iconografía técnica minimalista para herramientas de edición. */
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

/** Logos vectoriales a medida para los 2 botones grandes de rol. */
const ROLE_LOGOS: Record<ApplicantRole, string> = {
  editor:
    '<svg viewBox="0 0 28 28" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><rect x="3" y="8" width="15" height="12"/><path d="M18 12l7-3.5v11L18 16"/><path d="M6.5 8V5h8v3"/></svg>',
  interviewer:
    '<svg viewBox="0 0 28 28" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="10" y="3.5" width="8" height="12" rx="4"/><path d="M6.5 13.5a7.5 7.5 0 0 0 15 0"/><path d="M14 21v4M10 25h8"/></svg>',
};

function isEditingProgram(value: string): value is EditingProgram {
  return (EDITING_PROGRAMS as readonly string[]).includes(value);
}

function isInterviewInterest(value: string): value is InterviewInterest {
  return (INTERVIEW_INTERESTS as readonly string[]).includes(value);
}

function isValidSession(value: InProgressSession | null): value is InProgressSession {
  if (!value || !value.applicant || typeof value.answers !== 'object') return false;
  const total = getQuestionsForRole(getApplicantRole(value.applicant)).length;
  return typeof value.currentIndex === 'number' && value.currentIndex >= 0 && value.currentIndex < total;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatTodayDate(date = new Date()): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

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

  /* ---------------------- Registro: Selector de Rol + Pase --------------- */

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

    const interestsMarkup = INTERVIEW_INTERESTS.map(
      (interest) => `
        <label class="rack-item">
          <input type="checkbox" name="interests" value="${escapeHtml(interest)}" />
          <span class="rack-item__face">
            <span class="rack-item__name">${escapeHtml(interest)}</span>
            <span class="rack-item__check" aria-hidden="true">
              <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"><path d="M2 6.5 4.8 9.2 10 3"/></svg>
            </span>
          </span>
        </label>`,
    ).join('');

    const gradeOptions = GRADES.map(
      (g) => `<option value="${g}">${g} de Secundaria</option>`,
    ).join('');
    const sectionOptions = SECTIONS.map(
      (s) => `<option value="${s}">Sección ${s}</option>`,
    ).join('');

    const editorImg = MEDIA.roles.editor;
    const interviewerImg = MEDIA.roles.interviewer;
    const today = formatTodayDate();

    root.innerHTML = `
      <section class="columns columns--slate view-enter" aria-labelledby="reg-title">
        <aside class="columns__rail">
          <div id="live-slate" class="slate" aria-label="Vista previa del pase de prensa">
            <div class="slate__arm" aria-hidden="true"></div>
            <div class="slate__bar">
              <span class="slate__code">PASE DE PRENSA · 2026</span>
              <span class="slate__date">${escapeHtml(today)}</span>
            </div>

            <div class="media-frame media-frame--slate">
              <div class="media-frame__box">
                <img id="slate-cover" src="${escapeHtml(editorImg.src)}"
                  data-fallback="${escapeHtml(editorImg.fallback || '')}"
                  alt="${escapeHtml(editorImg.alt)}" loading="eager" decoding="async" />
              </div>
            </div>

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
                  <span class="slate__label">CARGO</span>
                  <span id="pass-role" class="slate__value slate__value--empty">POR ELEGIR</span>
                </div>
              </div>

              <div class="slate__field">
                <span id="pass-extra-label" class="slate__label">PERFIL TÉCNICO</span>
                <span id="pass-extra" class="slate__value slate__value--mono slate__value--empty">SELECCIONA UN CARGO</span>
              </div>
            </div>

            <div class="slate__foot">
              <span class="slate__meta">10 PREGUNTAS · ~10 MIN · SIN RETROCESO</span>
              <span id="pass-status" class="slate__stamp">COMPLETAR FICHA</span>
            </div>
          </div>

          <p id="editor-reto-link" class="rail-return">
            <a class="link-btn" href="#/reto">¿Postulaste a Editor/Cámara? Ir al reto “Día del niño” →</a>
          </p>
        </aside>

        <div class="columns__body">
          <p class="eyebrow">CONVOCATORIA · PRENSA ESTUDIANTIL · FE Y ALEGRÍA 17</p>
          <h1 id="reg-title" class="headline">Prueba diagnóstica de ingreso a Prensa Estudiantil</h1>
          <p class="intro-copy">
            Elige primero el cargo al que postulas y completa tu pase de prensa. Al avanzar entre preguntas no podrás regresar.
          </p>

          <form id="register-form" class="form" novalidate>
            <fieldset class="field">
              <legend>Selecciona el cargo al que postulas <span class="req" aria-hidden="true">*</span></legend>
              <div class="role-grid" role="radiogroup" aria-describedby="role-error">
                <button type="button" class="role-btn" data-role="editor" aria-pressed="false">
                  <span class="role-btn__media">
                    <img src="${escapeHtml(editorImg.src)}" data-fallback="${escapeHtml(editorImg.fallback || '')}" alt="" />
                  </span>
                  <span class="role-btn__body">
                    <span class="role-btn__icon">${ROLE_LOGOS.editor}</span>
                    <span class="role-btn__text">
                      <span class="role-btn__title">EDITOR / CÁMARA</span>
                      <span class="role-btn__meta">Grabación, montaje y reto práctico</span>
                    </span>
                  </span>
                </button>

                <button type="button" class="role-btn" data-role="interviewer" aria-pressed="false">
                  <span class="role-btn__media">
                    <img src="${escapeHtml(interviewerImg.src)}" data-fallback="${escapeHtml(interviewerImg.fallback || '')}" alt="" />
                  </span>
                  <span class="role-btn__body">
                    <span class="role-btn__icon">${ROLE_LOGOS.interviewer}</span>
                    <span class="role-btn__text">
                      <span class="role-btn__title">ENTREVISTADOR</span>
                      <span class="role-btn__meta">Ortografía, guion y cobertura en cámara</span>
                    </span>
                  </span>
                </button>
              </div>
              <input id="role" name="role" type="hidden" value="" />
              <p id="role-error" class="field-error" hidden></p>
            </fieldset>

            <div class="field">
              <label for="fullName">Nombres y apellidos <span class="req" aria-hidden="true">*</span></label>
              <input id="fullName" name="fullName" type="text" autocomplete="name" maxlength="80"
                placeholder="Ej. María Fernanda López Quispe" required aria-describedby="fullName-error" />
              <p id="fullName-error" class="field-error" hidden></p>
            </div>

            <div class="field-pair">
              <div class="field">
                <label for="grade">Grado <span class="req" aria-hidden="true">*</span></label>
                <select id="grade" name="grade" class="input" required aria-describedby="grade-error">
                  <option value="">Selecciona grado</option>
                  ${gradeOptions}
                </select>
                <p id="grade-error" class="field-error" hidden></p>
              </div>

              <div class="field">
                <label for="section">Sección <span class="req" aria-hidden="true">*</span></label>
                <select id="section" name="section" class="input" required aria-describedby="section-error">
                  <option value="">Selecciona sección</option>
                  ${sectionOptions}
                </select>
                <p id="section-error" class="field-error" hidden></p>
              </div>
            </div>

            <fieldset id="editor-programs-block" class="field" hidden>
              <legend>¿Qué programas o aplicaciones de edición sabes utilizar?</legend>
              <div class="rack">${rackMarkup}</div>
              <div id="other-field" class="field field--nested" hidden>
                <label for="otherProgram">¿Qué otro programa utilizas? <span class="req" aria-hidden="true">*</span></label>
                <input id="otherProgram" name="otherProgram" type="text" maxlength="60"
                  placeholder="Ej. VN, InShot, iMovie…" aria-describedby="otherProgram-error" />
                <p id="otherProgram-error" class="field-error" hidden></p>
              </div>
            </fieldset>

            <fieldset id="interviewer-interests-block" class="field" hidden>
              <legend>Áreas de interés en cobertura</legend>
              <div class="rack">${interestsMarkup}</div>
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
    const roleInput = qs<HTMLInputElement>(form, '#role');
    const roleButtons = Array.from(form.querySelectorAll<HTMLButtonElement>('.role-btn'));
    const editorBlock = qs<HTMLElement>(form, '#editor-programs-block');
    const interviewerBlock = qs<HTMLElement>(form, '#interviewer-interests-block');
    const otherField = qs<HTMLElement>(form, '#other-field');
    const otherInput = qs<HTMLInputElement>(form, '#otherProgram');
    const slate = qs<HTMLElement>(root, '#live-slate');
    const slateCover = qs<HTMLImageElement>(root, '#slate-cover');
    const passName = qs<HTMLElement>(root, '#pass-name');
    const passGrade = qs<HTMLElement>(root, '#pass-grade');
    const passRole = qs<HTMLElement>(root, '#pass-role');
    const passExtraLabel = qs<HTMLElement>(root, '#pass-extra-label');
    const passExtra = qs<HTMLElement>(root, '#pass-extra');
    const passStatus = qs<HTMLElement>(root, '#pass-status');
    const retoLink = qs<HTMLElement>(root, '#editor-reto-link');
    const startBtn = qs<HTMLButtonElement>(form, '#start-btn');
    const touched = new Set<RegisterField>();

    const getSelectedRole = (): ApplicantRole | null =>
      roleInput.value === 'editor' || roleInput.value === 'interviewer' ? roleInput.value : null;

    const validateField = (field: RegisterField): string | undefined => {
      if (field === 'role') {
        return getSelectedRole() ? undefined : 'Selecciona si postulas a Editor/Cámara o Entrevistador.';
      }
      if (field === 'fullName') {
        const val = normalizeText(qs<HTMLInputElement>(form, '#fullName').value);
        return val.length < 3 ? 'Escribe tus nombres y apellidos completos.' : undefined;
      }
      if (field === 'grade') {
        return qs<HTMLSelectElement>(form, '#grade').value ? undefined : 'Selecciona tu grado (1ro a 4to).';
      }
      if (field === 'section') {
        return qs<HTMLSelectElement>(form, '#section').value ? undefined : 'Selecciona tu sección (A a D).';
      }
      if (getSelectedRole() !== 'editor') return undefined;
      const otherChecked = !!form.querySelector<HTMLInputElement>('input[name="programs"][value="Otro"]:checked');
      if (!otherChecked) return undefined;
      const val = normalizeText(otherInput.value);
      return !val ? 'Indica qué otro programa utilizas.' : undefined;
    };

    const syncLivePass = (): void => {
      const role = getSelectedRole();
      const data = new FormData(form);
      const fullName = normalizeText(String(data.get('fullName') ?? ''));
      const grade = String(data.get('grade') ?? '');
      const section = String(data.get('section') ?? '');
      const gradeSection = grade && section ? `${grade} ${section}` : grade || section;
      const programs = role === 'editor' ? data.getAll('programs').map(String).filter(isEditingProgram) : [];
      const otherProgram =
        role === 'editor' && programs.includes('Otro')
          ? normalizeText(String(data.get('otherProgram') ?? ''))
          : '';
      const interests =
        role === 'interviewer' ? data.getAll('interests').map(String).filter(isInterviewInterest) : [];

      passName.textContent = fullName || 'SIN IDENTIFICAR';
      passName.classList.toggle('slate__value--empty', !fullName);

      passGrade.textContent = gradeSection || '—';
      passGrade.classList.toggle('slate__value--empty', !gradeSection);

      passRole.textContent = role ? ROLE_LABELS[role].toUpperCase() : 'POR ELEGIR';
      passRole.classList.toggle('slate__value--empty', !role);

      if (!role) {
        passExtraLabel.textContent = 'PERFIL TÉCNICO';
        passExtra.textContent = 'SELECCIONA UN CARGO';
        passExtra.classList.add('slate__value--empty');
      } else if (role === 'editor') {
        passExtraLabel.textContent = 'EQUIPO DE EDICIÓN';
        const text = programs.length
          ? formatProfileDetails({ role, fullName, gradeSection, programs, otherProgram })
          : '';
        passExtra.textContent = text || 'NINGUNO MARCADO';
        passExtra.classList.toggle('slate__value--empty', !text);
      } else {
        passExtraLabel.textContent = 'ÁREAS DE INTERÉS';
        const text = interests.join(', ');
        passExtra.textContent = text || 'COBERTURA GENERAL';
        passExtra.classList.toggle('slate__value--empty', !text);
      }

      // Oculta el acceso al reto de video cuando el usuario elige Entrevistador.
      retoLink.hidden = role === 'interviewer';

      const isReady =
        role !== null &&
        fullName.length >= 3 &&
        grade.length > 0 &&
        section.length > 0 &&
        (role !== 'editor' || !programs.includes('Otro') || otherProgram.length > 0);

      slate.classList.toggle('is-ready', isReady);
      startBtn.classList.toggle('is-ready', isReady);
      passStatus.textContent = isReady ? 'LISTO PARA INICIAR' : 'COMPLETAR FICHA';
    };

    const selectRole = (role: ApplicantRole): void => {
      roleInput.value = role;
      roleButtons.forEach((btn) => {
        const activeBtn = btn.dataset.role === role;
        btn.setAttribute('aria-pressed', activeBtn ? 'true' : 'false');
        btn.classList.toggle('is-selected', activeBtn);
      });

      editorBlock.hidden = role !== 'editor';
      interviewerBlock.hidden = role !== 'interviewer';
      if (role === 'editor') {
        editorBlock.classList.add('field-reveal');
      } else {
        interviewerBlock.classList.add('field-reveal');
        setFieldError('otherProgram');
      }

      const roleImg = MEDIA.roles[role];
      slateCover.dataset.fallbackApplied = '0';
      slateCover.dataset.fallback = roleImg.fallback || '';
      slateCover.src = roleImg.src;
      slateCover.alt = roleImg.alt;

      touched.add('role');
      setFieldError('role');
      syncLivePass();
    };

    roleButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = btn.dataset.role;
        if (r === 'editor' || r === 'interviewer') selectRole(r);
      });
    });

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
      if (target instanceof HTMLSelectElement && (target.id === 'grade' || target.id === 'section')) {
        touched.add(target.id);
        setFieldError(target.id, validateField(target.id));
      }
      syncLivePass();
    });

    form.addEventListener(
      'blur',
      (event) => {
        const target = event.target;
        if (
          (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) &&
          (REGISTER_FIELDS as readonly string[]).includes(target.id)
        ) {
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
      const role = getSelectedRole();
      const data = new FormData(form);
      const fullName = normalizeText(String(data.get('fullName') ?? ''));
      const grade = String(data.get('grade') ?? '');
      const section = String(data.get('section') ?? '');
      const gradeSection = `${grade} ${section}`.trim();
      const programs = role === 'editor' ? data.getAll('programs').map(String).filter(isEditingProgram) : [];
      const otherProgram =
        role === 'editor' && programs.includes('Otro')
          ? normalizeText(String(data.get('otherProgram') ?? ''))
          : '';
      const interests =
        role === 'interviewer' ? data.getAll('interests').map(String).filter(isInterviewInterest) : [];

      const errors: Partial<Record<RegisterField, string>> = {};
      REGISTER_FIELDS.forEach((field) => {
        touched.add(field);
        const err = validateField(field);
        if (err) errors[field] = err;
        setFieldError(field, err);
      });

      const firstInvalid = REGISTER_FIELDS.find((field) => errors[field]);
      if (firstInvalid || !role) {
        if (firstInvalid === 'role') {
          roleButtons[0]?.focus();
        } else if (firstInvalid) {
          root.querySelector<HTMLElement>(`#${firstInvalid}`)?.focus();
        }
        return;
      }

      session = {
        applicant: {
          role,
          fullName,
          gradeSection,
          programs,
          otherProgram,
          interests,
        },
        answers: {},
        currentIndex: 0,
        startedAt: new Date().toISOString(),
      };
      saveSession(session);

      slate.classList.add('is-clapping');
      startBtn.disabled = true;
      window.setTimeout(() => {
        render(true);
        window.scrollTo({ top: 0 });
      }, 150);
    });
  }

  function setFieldError(field: RegisterField, message?: string): void {
    const input = root.querySelector<HTMLElement>(`#${field}`);
    const error = root.querySelector<HTMLElement>(`#${field}-error`);
    if (!error) return;
    error.textContent = message ?? '';
    error.hidden = !message;
    if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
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
    const role = getApplicantRole(current.applicant);
    const questions = getQuestionsForRole(role);
    const index = current.currentIndex;
    const question = questions[index];
    if (!question) return;
    const total = questions.length;
    const isLast = index === total - 1;
    const ratio = (index + 1) / total;

    let shell = root.querySelector<HTMLElement>('.columns--quiz');
    if (!shell) {
      root.innerHTML = `
        <section class="columns columns--quiz view-enter" aria-labelledby="q-title">
          <aside class="columns__rail">
            <p class="eyebrow">PRUEBA EN CURSO</p>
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
                <dt>Cargo</dt>
                <dd>${escapeHtml(formatRole(current.applicant))}</dd>
              </div>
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

    const role = getApplicantRole(current.applicant);
    const submittedAt = new Date().toISOString();
    const submission: Submission = {
      id: generateId(),
      applicant: current.applicant,
      answers: current.answers,
      startedAt: current.startedAt,
      submittedAt,
      autoScore: computeAutoScore(current.answers, role),
      manualScore: null,
      reviewedAt: null,
      sync: 'local',
    };

    root.innerHTML = `
      <section class="columns view-enter" role="status" aria-live="polite">
        <aside class="columns__rail">
          <p class="eyebrow">PROCESANDO</p>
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
    const role = getApplicantRole(receipt?.applicant);
    const fullName = receipt?.applicant.fullName || 'Postulante registrado';
    const gradeSection = receipt?.applicant.gradeSection || '—';
    const roleLabel = ROLE_LABELS[role].toUpperCase();
    const dateText = receipt ? formatTodayDate(new Date(receipt.submittedAt)) : formatTodayDate();

    const sealedSlate = `
      <div class="slate slate--sealed" aria-label="Pase de prensa sellado como enviado">
        <div class="slate__arm slate__arm--closed" aria-hidden="true"></div>
        <div class="slate__bar">
          <span class="slate__code">PASE DE PRENSA · REGISTRO</span>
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
              <span class="slate__label">CARGO</span>
              <span class="slate__value">${escapeHtml(roleLabel)}</span>
            </div>
          </div>
        </div>

        <div class="slate__seal-wrap">
          <span class="seal-stamp">ENVIADO</span>
        </div>
      </div>`;

    // Flujo exclusivo para ENTREVISTADOR: confirmación sobria sin reto de edición ni video.
    if (role === 'interviewer') {
      root.innerHTML = `
        <section class="columns columns--slate view-enter" aria-labelledby="done-title">
          <aside class="columns__rail">
            ${sealedSlate}
          </aside>

          <div class="columns__body done-body">
            <div class="section-rule">
              <span class="meta-code">ENVÍO CONFIRMADO · ENTREVISTADOR</span>
            </div>
            <h1 id="done-title" class="headline">¡Prueba enviada con éxito!</h1>
            <p class="done-copy">
              Tus respuestas han sido registradas para revisión del equipo de Prensa Estudiantil.
            </p>
            <p class="rail-footnote">Ya puedes cerrar esta ventana. Gracias por postular.</p>
          </div>
        </section>`;
      return;
    }

    // Flujo para EDITOR / CÁMARA: confirmación + video de referencia 9:16 + Reto Día del niño.
    root.innerHTML = `
      <section class="columns columns--reto view-enter" aria-labelledby="done-title">
        <aside class="columns__rail">
          ${sealedSlate}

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
