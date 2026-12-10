/**
 * Cabecera editorial tipo hoja de prensa y enrutamiento por hash:
 *   #/       → flujo del postulante (público)
 *   #/admin  → panel de administrador (PIN)
 */
import { MEDIA } from './assets/media';
import { mountAdminPanel, openAdminLoginModal } from './components/AdminPanel';
import { mountApplicantFlow } from './components/ApplicantFlow';
import { isAdminAuthenticated } from './services/storage';
import { escapeHtml, qs } from './utils/dom';

const ADMIN_HASH = '#/admin';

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

  function route(): void {
    closeModal?.();
    closeModal = null;
    cleanup();

    const isAdmin = location.hash === ADMIN_HASH;
    adminTrigger.hidden = isAdmin;
    adminLabel.hidden = !isAdmin;
    studioTag.hidden = isAdmin;
    document.body.classList.toggle('is-admin', isAdmin);

    cleanup = isAdmin ? mountAdminPanel(view, { onExit: goHome }) : mountApplicantFlow(view);
    window.scrollTo({ top: 0 });
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', route);
  route();
}
