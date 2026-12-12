/**
 * Cabecera editorial tipo hoja de prensa y enrutamiento por hash:
 *   #/       → flujo del postulante (público)
 *   #/admin  → panel de administrador (PIN)
 */
import { MEDIA } from './assets/media';
import { mountAdminPanel, openAdminLoginModal } from './components/AdminPanel';
import { mountApplicantFlow } from './components/ApplicantFlow';
import {
  bindReferenceVideoPlayer,
  mountPracticalChallenge,
  renderReferenceVideoBlock,
} from './components/PracticalChallenge';
import { isAdminAuthenticated, loadSubmissionReceipt } from './services/storage';
import { escapeHtml, qs } from './utils/dom';

const ADMIN_HASH = '#/admin';
const RETO_HASH = '#/reto';

function renderHeaderLogos(): string {
  const logos = [MEDIA.logos.prensa, MEDIA.logos.school].filter(
    (item): item is NonNullable<typeof item> => item !== null,
  );
  if (!logos.length) return '';
  const imgs = logos
    .map(
      (logo) =>
        `<img class="masthead__logo" src="${escapeHtml(logo.src)}" alt="${escapeHtml(logo.alt)}" height="32" />`,
    )
    .join('');
  return `<div class="masthead__logos">${imgs}</div>`;
}

export function createApp(root: HTMLElement): void {
  root.innerHTML = `
    <div class="sheet">
      <header class="masthead">
        <div class="masthead__identity">
          ${renderHeaderLogos()}
          <div class="masthead__title-group">
            <span class="masthead__name">Prensa Estudiantil</span>
            <span class="masthead__org">Fe y Alegría 17 · Área Audiovisual</span>
          </div>
        </div>
        <div class="masthead__right">
          <span id="studio-tag" class="meta-code">FICHA TÉCNICA · 2026</span>
          <span id="admin-label" class="meta-code meta-code--accent" hidden>PANEL DE ADMINISTRACIÓN</span>
        </div>
      </header>

      <main id="view" class="view" tabindex="-1"></main>

      <footer class="footer">
        <span class="footer__copy">Prensa Estudiantil · Fe y Alegría 17 · ${new Date().getFullYear()}</span>
        <button id="admin-trigger" type="button" class="footer__admin">Acceso Admin</button>
      </footer>
    </div>`;

  const view = qs<HTMLElement>(root, '#view');
  const adminTrigger = qs<HTMLButtonElement>(root, '#admin-trigger');
  const adminLabel = qs<HTMLElement>(root, '#admin-label');
  const studioTag = qs<HTMLElement>(root, '#studio-tag');
  let cleanup: () => void = () => undefined;
  let closeModal: (() => void) | null = null;

  const goHome = (): void => {
    history.pushState(null, '', `${location.pathname}${location.search}`);
    route();
  };

  const goAdmin = (): void => {
    if (location.hash !== ADMIN_HASH) {
      location.hash = ADMIN_HASH;
    } else {
      route();
    }
  };

  adminTrigger.addEventListener('click', () => {
    if (isAdminAuthenticated()) {
      goAdmin();
      return;
    }
    closeModal?.();
    closeModal = openAdminLoginModal({
      onSuccess: () => {
        closeModal = null;
        goAdmin();
      },
      onClose: () => {
        closeModal = null;
        adminTrigger.focus();
      },
    });
  });

  function mountStandaloneReto(container: HTMLElement): () => void {
    const receipt = loadSubmissionReceipt();
    const fullName = receipt?.applicant.fullName || 'Postulante';
    const gradeSection = receipt?.applicant.gradeSection || '—';

    container.innerHTML = `
      <section class="columns columns--reto view-enter">
        <aside class="columns__rail">
          <p class="eyebrow">ETAPA PRÁCTICA · ENTREGA</p>
          <h1 class="headline headline--sm">Reto “Día del niño”</h1>
          <p class="rail-copy">
            Vuelve aquí en cualquier momento para ver el video de referencia, descargar <code>CLIPS.zip</code> y subir tu edición final.
          </p>
          ${receipt
            ? `
              <dl class="ledger">
                <div class="ledger__row"><dt>Postulante</dt><dd class="dd-sans">${escapeHtml(fullName)}</dd></div>
                <div class="ledger__row"><dt>Grado</dt><dd>${escapeHtml(gradeSection)}</dd></div>
                <div class="ledger__row"><dt>Test teórico</dt><dd class="ink-ok">Registrado</dd></div>
              </dl>`
            : '<p class="rail-footnote">Si abriste este enlace desde otro dispositivo, ingresa tus nombres y grado antes de subir tu video.</p>'}
          ${renderReferenceVideoBlock()}
        </aside>
        <div id="reto-body" class="columns__body"></div>
      </section>`;

    bindReferenceVideoPlayer(container);
    mountPracticalChallenge(qs<HTMLElement>(container, '#reto-body'), {
      receipt,
      standalone: true,
      onGoHome: goHome,
    });
    return () => undefined;
  }

  function route(): void {
    closeModal?.();
    closeModal = null;
    cleanup();

    const isAdmin = location.hash === ADMIN_HASH;
    const isReto = location.hash === RETO_HASH;
    adminTrigger.hidden = isAdmin;
    adminLabel.hidden = !isAdmin;
    studioTag.hidden = isAdmin;
    document.body.classList.toggle('is-admin', isAdmin);

    if (isAdmin) {
      cleanup = mountAdminPanel(view, { onExit: goHome });
    } else if (isReto) {
      cleanup = mountStandaloneReto(view);
    } else {
      cleanup = mountApplicantFlow(view);
    }
    window.scrollTo({ top: 0 });
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', route);
  route();
}
