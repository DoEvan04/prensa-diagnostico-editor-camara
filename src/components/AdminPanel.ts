/**
 * Panel privado del administrador (protegido por PIN) + modal de acceso.
 * Mismo lenguaje sobrio de hoja de prensa / registro técnico: líneas de 1px,
 * sin tarjetas con sombra ni píldoras de estado.
 */
import { ADMIN_PIN } from '../config';
import { ROLE_LABELS, getQuestionsForRole } from '../data/questions';
import type {
  ApplicantRole,
  ChoiceQuestion,
  OpenQuestion,
  ReviewStatus,
  Submission,
} from '../types/quiz';
import { buildSummaryText, exportSubmissionsCsv } from '../services/export';
import {
  MAX_AUTO_SCORE,
  MAX_MANUAL_SCORE,
  MAX_TOTAL_SCORE,
  STATUS_LABELS,
  computeAutoScore,
  formatProfileDetails,
  formatRole,
  formatScore,
  getApplicantRole,
  getFinalScore,
  getOpenAnswer,
  getStatus,
  isAnswerCorrect,
} from '../services/scoring';
import {
  clearSubmissions,
  deleteRemoteSubmission,
  deleteSubmission,
  fetchRemoteSubmissions,
  getSubmission,
  getSubmissions,
  isAdminAuthenticated,
  isRemoteEnabled,
  resetDeviceSubmitted,
  retryFailedSync,
  setAdminAuthenticated,
  syncReview,
  updateSubmission,
} from '../services/storage';
import { copyToClipboard, escapeHtml, formatDateTime, qs, showToast } from '../utils/dom';

const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;
const MANUAL_SCORE_STEPS = [0, 0.5, 1, 1.5, 2];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

let sharedFailedAttempts = 0;
let sharedLockedUntil = 0;

type StatusFilter = 'all' | ReviewStatus;
type RoleFilter = 'all' | ApplicantRole;

export interface AdminLoginModalOptions {
  onSuccess: () => void;
  onClose: () => void;
}

export function openAdminLoginModal(options: AdminLoginModalOptions): () => void {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-login-title">
      <div class="modal__head">
        <div>
          <p class="eyebrow">ÁREA PRIVADA</p>
          <h2 id="modal-login-title" class="headline headline--xs">Acceso de administrador</h2>
        </div>
        <button type="button" class="icon-btn" data-modal-close aria-label="Cerrar ventana">×</button>
      </div>
      <p class="rail-footnote">Ingresa el PIN del equipo de Prensa Estudiantil.</p>
      <form id="modal-login-form" class="form modal__form" novalidate>
        <div class="field">
          <label for="modal-pin">PIN</label>
          <input id="modal-pin" name="pin" type="password" inputmode="numeric" autocomplete="off"
            maxlength="12" placeholder="••••" class="input--pin" aria-describedby="modal-pin-error" required />
          <p id="modal-pin-error" class="field-error" hidden></p>
        </div>
        <div class="btn-group btn-group--end">
          <button type="button" class="btn btn--ghost" data-modal-close>Cancelar</button>
          <button id="modal-login-btn" type="submit" class="btn btn--primary">Entrar</button>
        </div>
      </form>
    </div>`;

  document.body.appendChild(backdrop);

  const form = qs<HTMLFormElement>(backdrop, '#modal-login-form');
  const input = qs<HTMLInputElement>(backdrop, '#modal-pin');
  const error = qs<HTMLElement>(backdrop, '#modal-pin-error');
  const button = qs<HTMLButtonElement>(backdrop, '#modal-login-btn');
  let lockTimer: number | undefined;
  let closed = false;

  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    input.focus();
  });

  const teardown = (notifyClose: boolean): void => {
    if (closed) return;
    closed = true;
    window.clearInterval(lockTimer);
    document.removeEventListener('keydown', onKeyDown);
    backdrop.classList.remove('is-open');
    window.setTimeout(() => backdrop.remove(), 170);
    if (notifyClose) options.onClose();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      teardown(true);
    }
  };
  document.addEventListener('keydown', onKeyDown);

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop || (event.target as Element).closest('[data-modal-close]')) {
      teardown(true);
    }
  });

  bindPinForm({
    form,
    input,
    error,
    button,
    setTimer: (t) => {
      lockTimer = t;
    },
    getTimer: () => lockTimer,
    onSuccess: () => {
      teardown(false);
      options.onSuccess();
    },
  });

  return () => teardown(false);
}

interface PinFormBinding {
  form: HTMLFormElement;
  input: HTMLInputElement;
  error: HTMLElement;
  button: HTMLButtonElement;
  setTimer: (timer: number | undefined) => void;
  getTimer: () => number | undefined;
  onSuccess: () => void;
}

function bindPinForm(binding: PinFormBinding): void {
  const { form, input, error, button, setTimer, getTimer, onSuccess } = binding;

  const showError = (message: string): void => {
    error.textContent = message;
    error.hidden = !message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  };

  const updateLock = (): void => {
    const remaining = Math.ceil((sharedLockedUntil - Date.now()) / 1000);
    if (remaining > 0) {
      button.disabled = true;
      showError(`Demasiados intentos. Espera ${remaining} s.`);
    } else {
      window.clearInterval(getTimer());
      setTimer(undefined);
      button.disabled = false;
      sharedFailedAttempts = 0;
      showError('');
    }
  };

  if (sharedLockedUntil > Date.now()) {
    updateLock();
    setTimer(window.setInterval(updateLock, 1000));
  }

  input.addEventListener('input', () => {
    if (sharedLockedUntil <= Date.now() && !error.hidden) {
      showError('');
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (sharedLockedUntil > Date.now()) return;
    if (input.value.trim() === ADMIN_PIN) {
      sharedFailedAttempts = 0;
      setAdminAuthenticated(true);
      onSuccess();
      return;
    }
    sharedFailedAttempts += 1;
    input.value = '';
    input.focus();
    if (sharedFailedAttempts >= MAX_PIN_ATTEMPTS) {
      sharedLockedUntil = Date.now() + LOCKOUT_MS;
      updateLock();
      setTimer(window.setInterval(updateLock, 1000));
    } else {
      showError(`PIN incorrecto. Intentos restantes: ${MAX_PIN_ATTEMPTS - sharedFailedAttempts}.`);
    }
  });
}

export interface AdminPanelOptions {
  onExit: () => void;
}

export function mountAdminPanel(root: HTMLElement, options: AdminPanelOptions): () => void {
  let lockTimer: number | undefined;
  let query = '';
  let statusFilter: StatusFilter = 'all';
  let roleFilter: RoleFilter = 'all';
  let selectedId: string | null = null;
  let syncedOnce = false;
  let active = true;

  async function syncRemote(showFeedback: boolean): Promise<void> {
    if (!isRemoteEnabled()) return;
    const { ok, count } = await fetchRemoteSubmissions();
    if (!active) return;
    if (ok) {
      renderDashboard();
      if (showFeedback) showToast(`Sincronizado (${count} registros remotos)`, 'success');
    } else if (showFeedback) {
      showToast('No se pudo conectar con Google Sheets', 'error');
    }
  }

  /* ------------------------------- Login --------------------------------- */

  function renderLogin(): void {
    root.innerHTML = `
      <section class="columns view-enter" aria-labelledby="login-title">
        <aside class="columns__rail">
          <p class="eyebrow">ÁREA PRIVADA</p>
          <h1 id="login-title" class="headline headline--sm">Panel de evaluación</h1>
          <p class="rail-footnote">Acceso exclusivo para el equipo coordinador de Prensa Estudiantil.</p>
        </aside>
        <div class="columns__body">
          <div class="section-rule"><span class="meta-code">VERIFICACIÓN DE PIN</span></div>
          <form id="login-form" class="form login-inline" novalidate>
            <div class="field">
              <label for="pin">PIN de acceso</label>
              <input id="pin" name="pin" type="password" inputmode="numeric" autocomplete="off"
                maxlength="12" placeholder="••••" class="input--pin" aria-describedby="pin-error" required />
              <p id="pin-error" class="field-error" hidden></p>
            </div>
            <div class="btn-group">
              <button id="login-btn" type="submit" class="btn btn--primary">Entrar</button>
              <button type="button" class="btn btn--ghost" data-action="exit">Volver</button>
            </div>
          </form>
        </div>
      </section>`;

    const form = qs<HTMLFormElement>(root, '#login-form');
    const input = qs<HTMLInputElement>(root, '#pin');
    const error = qs<HTMLElement>(root, '#pin-error');
    const button = qs<HTMLButtonElement>(root, '#login-btn');
    input.focus();

    bindPinForm({
      form,
      input,
      error,
      button,
      setTimer: (t) => {
        lockTimer = t;
      },
      getTimer: () => lockTimer,
      onSuccess: () => renderDashboard(),
    });
  }

  /* ----------------------------- Dashboard ------------------------------- */

  function renderDashboard(): void {
    if (isRemoteEnabled() && !syncedOnce) {
      syncedOnce = true;
      void syncRemote(false);
    }
    if (selectedId) {
      const sub = getSubmission(selectedId);
      if (sub) return renderDetail(sub);
      selectedId = null;
    }
    renderList();
  }

  function filteredSubmissions(all: Submission[]): Submission[] {
    const q = query.trim().toLowerCase();
    return all.filter((s) => {
      if (roleFilter !== 'all' && getApplicantRole(s.applicant) !== roleFilter) return false;
      if (statusFilter !== 'all' && getStatus(s) !== statusFilter) return false;
      if (!q) return true;
      return `${s.applicant.fullName} ${s.applicant.gradeSection} ${formatRole(s.applicant)} ${formatProfileDetails(s.applicant)}`
        .toLowerCase()
        .includes(q);
    });
  }

  function statusText(status: ReviewStatus): string {
    return `<span class="status-label ${status === 'reviewed' ? 'ink-ok' : 'ink-warn'}">${STATUS_LABELS[status]}</span>`;
  }

  function renderList(): void {
    const all = getSubmissions();
    const pending = all.filter((s) => getStatus(s) === 'pending').length;
    const average = all.length
      ? all.reduce((sum, s) => sum + getFinalScore(s), 0) / all.length
      : 0;
    const failedSync = all.filter((s) => s.sync === 'failed').length;

    root.innerHTML = `
      <section class="admin view-enter" aria-labelledby="admin-title">
        <header class="admin__header">
          <div>
            <p class="eyebrow">REGISTRO DE POSTULANTES</p>
            <h1 id="admin-title" class="headline headline--sm">Resultados de la prueba</h1>
            <p class="rail-footnote">
              ${isRemoteEnabled() ? 'Google Sheets conectado · respaldo local activo.' : 'Guardado local en este navegador · Google Sheets no configurado.'}
            </p>
          </div>
          <div class="btn-group">
            <button class="btn btn--primary" data-action="export" ${all.length ? '' : 'disabled'}>Exportar CSV</button>
            ${isRemoteEnabled()
              ? `<button class="btn btn--ghost" data-action="sync-remote">Sincronizar</button>`
              : ''}
            ${isRemoteEnabled() && failedSync
              ? `<button class="btn btn--ghost" data-action="retry-sync">Reintentar (${failedSync})</button>`
              : ''}
            <button class="btn btn--ghost" data-action="new-test" title="Permite que otro postulante rinda la prueba en esta pestaña">Nueva prueba aquí</button>
            <button class="btn btn--ghost" data-action="logout">Salir</button>
          </div>
        </header>

        <div class="kpi-strip">
          <div class="kpi"><span class="kpi__label">Postulantes</span><span class="kpi__value">${all.length}</span></div>
          <div class="kpi"><span class="kpi__label">Pendientes</span><span class="kpi__value ${pending ? 'ink-warn' : ''}">${pending}</span></div>
          <div class="kpi"><span class="kpi__label">Revisados</span><span class="kpi__value ${all.length - pending ? 'ink-ok' : ''}">${all.length - pending}</span></div>
          <div class="kpi"><span class="kpi__label">Promedio</span><span class="kpi__value">${formatScore(Math.round(average * 10) / 10)}<small>/${MAX_TOTAL_SCORE}</small></span></div>
        </div>

        <div class="toolbar">
          <label class="sr-only" for="search">Buscar postulante</label>
          <input id="search" type="search" class="input" placeholder="Buscar nombre, grado, cargo o perfil…" value="${escapeHtml(query)}" />
          <label class="sr-only" for="role-filter">Filtrar por cargo</label>
          <select id="role-filter" class="input select">
            <option value="all" ${roleFilter === 'all' ? 'selected' : ''}>Todos los cargos</option>
            <option value="editor" ${roleFilter === 'editor' ? 'selected' : ''}>${ROLE_LABELS.editor}</option>
            <option value="interviewer" ${roleFilter === 'interviewer' ? 'selected' : ''}>${ROLE_LABELS.interviewer}</option>
          </select>
          <label class="sr-only" for="status-filter">Filtrar por estado</label>
          <select id="status-filter" class="input select">
            <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>Todos los estados</option>
            <option value="pending" ${statusFilter === 'pending' ? 'selected' : ''}>${STATUS_LABELS.pending}</option>
            <option value="reviewed" ${statusFilter === 'reviewed' ? 'selected' : ''}>${STATUS_LABELS.reviewed}</option>
          </select>
        </div>

        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th scope="col">Postulante</th>
                <th scope="col">Cargo</th>
                <th scope="col">Grado</th>
                <th scope="col">Perfil</th>
                <th scope="col">Fecha / hora</th>
                <th scope="col" class="num">Auto /${MAX_AUTO_SCORE}</th>
                <th scope="col" class="num">Abierta /${MAX_MANUAL_SCORE}</th>
                <th scope="col" class="num">Final /${MAX_TOTAL_SCORE}</th>
                <th scope="col">Video</th>
                <th scope="col">Estado</th>
                <th scope="col"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody id="rows"></tbody>
          </table>
        </div>

        <footer class="admin__danger">
          <span class="meta-code meta-code--muted">ALMACENAMIENTO LOCAL</span>
          <button class="btn btn--danger btn--sm" data-action="clear-all" ${all.length ? '' : 'disabled'}>
            Limpiar datos locales
          </button>
        </footer>
      </section>`;

    renderRows(all);

    qs<HTMLInputElement>(root, '#search').addEventListener('input', (event) => {
      query = (event.target as HTMLInputElement).value;
      renderRows(getSubmissions());
    });
    qs<HTMLSelectElement>(root, '#role-filter').addEventListener('change', (event) => {
      roleFilter = (event.target as HTMLSelectElement).value as RoleFilter;
      renderRows(getSubmissions());
    });
    qs<HTMLSelectElement>(root, '#status-filter').addEventListener('change', (event) => {
      statusFilter = (event.target as HTMLSelectElement).value as StatusFilter;
      renderRows(getSubmissions());
    });
  }

  function renderRows(all: Submission[]): void {
    const tbody = root.querySelector<HTMLElement>('#rows');
    if (!tbody) return;
    const list = filteredSubmissions(all);

    if (!list.length) {
      tbody.innerHTML = `
        <tr class="empty-row"><td colspan="11">
          ${all.length ? 'Ningún postulante coincide con el filtro actual.' : 'Aún no hay pruebas enviadas en este navegador.'}
        </td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((s) => {
        const role = getApplicantRole(s.applicant);
        const status = getStatus(s);
        const videoCell =
          role === 'interviewer'
            ? '<span class="muted">N/A</span>'
            : s.videoUrl
              ? `<a class="link-btn" href="${escapeHtml(s.videoUrl)}" target="_blank" rel="noopener">Ver video ↗</a>`
              : s.videoFileName
                ? `<span class="status-label ink-ok" title="${escapeHtml(s.videoFileName)}">Enviado</span>`
                : '<span class="muted">—</span>';
        return `
          <tr>
            <td data-label="Postulante"><strong class="cell-name">${escapeHtml(s.applicant.fullName)}</strong></td>
            <td data-label="Cargo" class="nowrap"><span class="status-label ${role === 'interviewer' ? 'ink-accent' : ''}">${escapeHtml(formatRole(s.applicant))}</span></td>
            <td data-label="Grado" class="nowrap">${escapeHtml(s.applicant.gradeSection)}</td>
            <td data-label="Perfil" class="cell-programs">${escapeHtml(formatProfileDetails(s.applicant))}</td>
            <td data-label="Fecha / hora" class="nowrap muted-cell">${escapeHtml(formatDateTime(s.submittedAt))}</td>
            <td data-label="Auto /${MAX_AUTO_SCORE}" class="num mono-num">${formatScore(computeAutoScore(s.answers, role))}</td>
            <td data-label="Abierta /${MAX_MANUAL_SCORE}" class="num mono-num">${s.manualScore === null ? '—' : formatScore(s.manualScore)}</td>
            <td data-label="Final /${MAX_TOTAL_SCORE}" class="num mono-num"><strong>${formatScore(getFinalScore(s))}</strong></td>
            <td data-label="Video" class="nowrap">${videoCell}</td>
            <td data-label="Estado">${statusText(status)}</td>
            <td class="cell-action"><button class="link-btn" data-action="view" data-id="${escapeHtml(s.id)}">Ver detalle →</button></td>
          </tr>`;
      })
      .join('');
  }

  /* ------------------------------ Detalle -------------------------------- */

  function choiceReview(q: ChoiceQuestion, number: number, sub: Submission): string {
    const chosen = sub.answers[q.id];
    const correct = isAnswerCorrect(q, sub.answers);
    const options = q.options
      .map((opt, i) => {
        const isChosen = chosen === i;
        const isAnswer = q.correctIndex === i;
        const marks = [
          isChosen ? '<span class="mark-text">[Marcó]</span>' : '',
          isAnswer ? '<span class="mark-text ink-ok">[Correcta]</span>' : '',
        ].join(' ');
        return `
          <li class="review-option ${isChosen ? 'is-chosen' : ''} ${isAnswer ? 'is-answer' : ''}">
            <span class="review-option__key" aria-hidden="true">${LETTERS[i] ?? i + 1}</span>
            <span class="review-option__text">${escapeHtml(opt)}</span>
            ${marks}
          </li>`;
      })
      .join('');

    return `
      <article class="review-item">
        <header class="review-item__head">
          <span class="meta-code">P${String(number).padStart(2, '0')} · ${escapeHtml(q.topic.toUpperCase())}</span>
          <span class="status-label ${correct ? 'ink-ok' : 'ink-accent'}">
            ${correct ? `Acertó · +${q.points}` : 'Falló · 0'}
          </span>
        </header>
        <h3 class="review-item__prompt">${escapeHtml(q.prompt)}</h3>
        <ul class="review-options">${options}</ul>
      </article>`;
  }

  function openReview(q: OpenQuestion, number: number, sub: Submission): string {
    const answer = getOpenAnswer(q, sub.answers);
    const steps = MANUAL_SCORE_STEPS.map(
      (value) => `
        <label class="grader__opt">
          <input type="radio" name="manual-score" value="${value}" ${sub.manualScore === value ? 'checked' : ''} />
          <span>${formatScore(value)}</span>
        </label>`,
    ).join('');

    return `
      <article class="review-item review-item--open">
        <header class="review-item__head">
          <span class="meta-code">P${String(number).padStart(2, '0')} · ${escapeHtml(q.topic.toUpperCase())}</span>
          <span class="status-label ink-accent">Revisión manual · ${q.points} pts</span>
        </header>
        <h3 class="review-item__prompt">${escapeHtml(q.prompt)}</h3>
        <blockquote class="open-answer">${answer ? escapeHtml(answer) : '<em>Sin respuesta</em>'}</blockquote>
        <div class="grader-box">
          <p class="grader__label" id="grader-label">Asignar puntaje (0 a ${MAX_MANUAL_SCORE}):</p>
          <div class="grader" role="radiogroup" aria-labelledby="grader-label">${steps}</div>
          <button class="link-btn" data-action="clear-manual" ${sub.manualScore === null ? 'hidden' : ''}>
            Quitar calificación
          </button>
        </div>
      </article>`;
  }

  function scoreSummary(sub: Submission): string {
    const role = getApplicantRole(sub.applicant);
    const status = getStatus(sub);
    return `
      <div class="kpi"><span class="kpi__label">Automático</span>
        <span class="kpi__value">${formatScore(computeAutoScore(sub.answers, role))}<small>/${MAX_AUTO_SCORE}</small></span></div>
      <div class="kpi"><span class="kpi__label">Pregunta abierta</span>
        <span class="kpi__value">${sub.manualScore === null ? '—' : formatScore(sub.manualScore)}<small>/${MAX_MANUAL_SCORE}</small></span></div>
      <div class="kpi"><span class="kpi__label">Nota final${status === 'pending' ? ' (provisional)' : ''}</span>
        <span class="kpi__value ink-accent">${formatScore(getFinalScore(sub))}<small>/${MAX_TOTAL_SCORE}</small></span></div>
      <div class="kpi"><span class="kpi__label">Estado</span>${statusText(status)}</div>`;
  }

  function syncText(sub: Submission): string {
    if (sub.sync === 'sent') return '<span class="status-label ink-ok">Enviado a Sheets</span>';
    if (sub.sync === 'failed') return '<span class="status-label ink-accent">Envío pendiente</span>';
    return '<span class="status-label muted">Solo local</span>';
  }

  function renderDetail(sub: Submission): void {
    const role = getApplicantRole(sub.applicant);
    const questions = getQuestionsForRole(role);
    const reviews = questions.map((q, i) =>
      q.type === 'choice' ? choiceReview(q, i + 1, sub) : openReview(q, i + 1, sub),
    ).join('');
    const profileLabel = role === 'interviewer' ? 'Áreas de interés' : 'Programas';

    root.innerHTML = `
      <section class="admin detail view-enter" aria-labelledby="detail-title">
        <div class="detail__nav">
          <button class="link-btn" data-action="back">← Volver a la lista</button>
          <div class="btn-group">
            <button class="btn btn--ghost btn--sm" data-action="copy">Copiar resumen</button>
            <button class="btn btn--danger btn--sm" data-action="delete">Eliminar registro</button>
          </div>
        </div>

        <header class="detail__header">
          <p class="eyebrow">EXPEDIENTE · ${escapeHtml(formatRole(sub.applicant).toUpperCase())}</p>
          <h1 id="detail-title" class="headline headline--sm">${escapeHtml(sub.applicant.fullName)}</h1>
          <dl class="meta-grid">
            <div><dt>Cargo postulado</dt><dd>${escapeHtml(formatRole(sub.applicant))}</dd></div>
            <div><dt>Grado y sección</dt><dd>${escapeHtml(sub.applicant.gradeSection)}</dd></div>
            <div><dt>${profileLabel}</dt><dd>${escapeHtml(formatProfileDetails(sub.applicant))}</dd></div>
            <div><dt>Enviado</dt><dd>${escapeHtml(formatDateTime(sub.submittedAt))}</dd></div>
            <div><dt>Registro</dt><dd>${syncText(sub)}</dd></div>
            ${role === 'editor'
              ? `<div><dt>Video reto práctico</dt><dd>${
                  sub.videoUrl
                    ? `<a class="link-btn" href="${escapeHtml(sub.videoUrl)}" target="_blank" rel="noopener">${escapeHtml(sub.videoFileName || 'Abrir video en Drive')} ↗</a>`
                    : sub.videoFileName
                      ? `<span class="mono-num">${escapeHtml(sub.videoFileName)}</span>`
                      : '<span class="muted">Pendiente de entrega</span>'
                }</dd></div>`
              : ''}
          </dl>
          <div id="score-summary" class="kpi-strip" aria-live="polite">${scoreSummary(sub)}</div>
        </header>

        <div class="review-list">${reviews}</div>
      </section>`;

    root.querySelectorAll<HTMLInputElement>('input[name="manual-score"]').forEach((input) => {
      input.addEventListener('change', () => setManualScore(sub.id, Number(input.value)));
    });
  }

  function setManualScore(id: string, value: number | null): void {
    const updated = updateSubmission(id, {
      manualScore: value,
      reviewedAt: value === null ? null : new Date().toISOString(),
    });
    if (!updated) return;

    const summary = root.querySelector<HTMLElement>('#score-summary');
    if (summary) summary.innerHTML = scoreSummary(updated);
    const clearBtn = root.querySelector<HTMLButtonElement>('[data-action="clear-manual"]');
    if (clearBtn) clearBtn.hidden = value === null;
    if (value === null) {
      root.querySelectorAll<HTMLInputElement>('input[name="manual-score"]').forEach((i) => (i.checked = false));
    }

    showToast(
      value === null
        ? 'Calificación eliminada · Pendiente de revisión'
        : `Guardado · Nota final ${formatScore(getFinalScore(updated))}/${MAX_TOTAL_SCORE}`,
      'success',
    );
    if (isRemoteEnabled()) void syncReview(updated);
  }

  /* ------------------------------ Acciones ------------------------------- */

  async function handleAction(action: string, target: HTMLElement): Promise<void> {
    switch (action) {
      case 'exit':
        options.onExit();
        break;
      case 'logout':
        setAdminAuthenticated(false);
        selectedId = null;
        options.onExit();
        break;
      case 'export': {
        const all = getSubmissions();
        if (!all.length) return;
        exportSubmissionsCsv(all);
        showToast(`CSV exportado (${all.length} registros)`, 'success');
        break;
      }
      case 'sync-remote': {
        target.setAttribute('disabled', '');
        await syncRemote(true);
        target.removeAttribute('disabled');
        break;
      }
      case 'retry-sync': {
        target.setAttribute('disabled', '');
        const { sent, failed } = await retryFailedSync();
        showToast(`Reenviados: ${sent} · Fallidos: ${failed}`, failed ? 'error' : 'success');
        renderList();
        break;
      }
      case 'new-test':
        if (window.confirm('¿Habilitar una nueva prueba en esta pestaña? Se cerrará la sesión de administrador.')) {
          resetDeviceSubmitted();
          setAdminAuthenticated(false);
          options.onExit();
        }
        break;
      case 'clear-all':
        if (
          window.confirm('¿Borrar TODOS los resultados guardados en este navegador? Esta acción no se puede deshacer.') &&
          window.confirm('Confirma de nuevo: se eliminarán todos los registros locales. Exporta el CSV antes si lo necesitas.')
        ) {
          clearSubmissions();
          showToast('Datos locales eliminados', 'success');
          renderList();
        }
        break;
      case 'view':
        selectedId = target.dataset.id ?? null;
        renderDashboard();
        window.scrollTo({ top: 0 });
        break;
      case 'back':
        selectedId = null;
        renderList();
        window.scrollTo({ top: 0 });
        break;
      case 'copy': {
        const sub = selectedId ? getSubmission(selectedId) : undefined;
        if (!sub) return;
        const ok = await copyToClipboard(buildSummaryText(sub));
        showToast(ok ? 'Resumen copiado al portapapeles' : 'No se pudo copiar el resumen', ok ? 'success' : 'error');
        break;
      }
      case 'delete': {
        const sub = selectedId ? getSubmission(selectedId) : undefined;
        if (!sub) return;
        if (window.confirm(`¿Eliminar el registro de "${sub.applicant.fullName}"? Esta acción no se puede deshacer.`)) {
          deleteSubmission(sub.id);
          if (isRemoteEnabled()) void deleteRemoteSubmission(sub.id);
          selectedId = null;
          showToast('Registro eliminado', 'success');
          renderList();
        }
        break;
      }
      case 'clear-manual':
        if (selectedId) setManualScore(selectedId, null);
        break;
    }
  }

  const onClick = (event: MouseEvent): void => {
    const target = (event.target as Element | null)?.closest<HTMLElement>('[data-action]');
    if (!target || !root.contains(target) || target.hasAttribute('disabled')) return;
    void handleAction(target.dataset.action ?? '', target);
  };
  root.addEventListener('click', onClick);

  if (isAdminAuthenticated()) renderDashboard();
  else renderLogin();

  return () => {
    active = false;
    root.removeEventListener('click', onClick);
    window.clearInterval(lockTimer);
  };
}
