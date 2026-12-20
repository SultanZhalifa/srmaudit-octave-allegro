/** App shell layout: sidebar, topbar, sync indicator. Rendered after sign-in. */
import type { AuthUser } from '@/core/types';
import { NAV_GROUPS, PAGES, canAccess } from '@/core/constants';
import { prefs } from '@/services/preferences';
import { backend } from '@/services/backend';
import { html, raw, toHtml, type RawHtml } from '@/ui/html';
import { icon } from '@/ui/icons';

export function renderAppShell(user: AuthUser): RawHtml {
  return html`
    <div class="sidebar-overlay" id="sidebarOverlay" data-action="sidebar:toggle"></div>
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-header">
        <span class="logo-mark">${raw(icon('shield-check'))}</span>
        <div class="logo-text">
          <h2>SRMAudit</h2>
          <span>OCTAVE Allegro</span>
        </div>
        <button
          class="icon-btn drawer-close"
          data-action="sidebar:toggle"
          aria-label="Hide sidebar"
          title="Hide sidebar"
          aria-controls="sidebar"
        >
          ${raw(icon('x', 'icon'))}
        </button>
      </div>
      <nav class="sidebar-nav" aria-label="Audit workspace">${renderNav(user)}</nav>
      <div class="sync-indicator" id="syncIndicator"></div>
      <div class="sidebar-footer">
        <div class="user-avatar">${(user.name || user.email || '?').charAt(0).toUpperCase()}</div>
        <div class="user-info">
          <div class="user-name">${user.name}</div>
          <div class="user-role">${user.role}</div>
        </div>
        <button
          class="icon-btn"
          data-action="theme:toggle"
          title="Toggle theme"
          aria-label="Toggle theme"
        >
          <span data-theme-icon></span>
        </button>
        <button class="icon-btn" data-action="auth:logout" title="Sign out" aria-label="Sign out">
          ${raw(icon('log-out', 'icon'))}
        </button>
      </div>
    </aside>
    <div class="main-wrap">
      <div class="workspace-content">
        <header class="topbar">
          <button
            id="sidebarToggle"
            class="hamburger-btn"
            data-action="sidebar:toggle"
            title="Show sidebar"
            aria-expanded="false"
            aria-controls="sidebar"
          >
            ${raw(icon('sidebar', 'icon'))}
          </button>
          <nav class="breadcrumb" aria-label="Breadcrumb">
            <a href="#" data-action="nav:dashboard">Home</a>
            ${raw(icon('chevron-right', 'icon sep'))}
            <span class="current" id="topbarTitle" aria-current="page">Dashboard</span>
          </nav>
        </header>
        <main class="main-content" id="mainContent"></main>
      </div>
    </div>
  `;
}

function renderNav(user: AuthUser): RawHtml {
  return html`${NAV_GROUPS.map(
    (group) => html`
      <div class="nav-section-label">${group.label}</div>
      ${group.items.map((page) => {
        const meta = PAGES[page];
        const locked = !canAccess(user.role, page);
        const glyph = meta.moduleNumber
          ? raw(`<span class="nav-num">${meta.moduleNumber}</span>`)
          : raw(icon(meta.icon, 'nav-icon'));
        return html`<button
          type="button"
          class="nav-item ${locked ? 'locked' : ''}"
          data-page="${page}"
          ${
            locked
              ? raw('disabled title="No access for your role"')
              : raw(`data-action="nav:${page}"`)
          }
        >
          ${glyph}<span>${meta.title}</span>
        </button>`;
      })}
    `,
  )}`;
}

export function updateSyncIndicator(): void {
  const el = document.getElementById('syncIndicator');
  if (!el) return;
  const online = backend.ready && backend.user;
  const mode = backend.isCloud() ? 'Cloud' : 'Local';
  const time = backend.lastSyncedAt
    ? backend.lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';
  el.innerHTML = toHtml(
    html`<span class="sync-dot ${online ? '' : 'offline'}"></span> ${
        mode === 'Local' ? 'Local workspace' : time ? `Cloud synced at ${time}` : 'Cloud workspace'
      }`,
  );
}

const compactNav = window.matchMedia('(max-width: 900px)');

export function refreshSidebar(): void {
  const open = !compactNav.matches && !prefs.get('sidebarCollapsed', false);
  applySidebar(open);
}

function applySidebar(open: boolean): void {
  const sidebar = document.getElementById('sidebar');
  const toggle = document.getElementById('sidebarToggle');
  if (!sidebar || !toggle) return;
  const drawer = compactNav.matches && open;
  if (!open && sidebar.contains(document.activeElement)) toggle.focus();
  sidebar.inert = !open;
  sidebar.classList.toggle('open', open);
  sidebar.classList.toggle('collapsed', !open);
  document.getElementById('sidebarOverlay')?.classList.toggle('active', drawer);
  const main = document.querySelector<HTMLElement>('.main-wrap');
  if (main) main.inert = drawer;
  const label = open ? 'Hide sidebar' : 'Show sidebar';
  toggle.title = label;
  toggle.setAttribute('aria-label', label);
  toggle.setAttribute('aria-expanded', String(open));
  if (drawer) sidebar.querySelector<HTMLElement>('.drawer-close')?.focus();
}

export function closeDrawer(): void {
  if (!compactNav.matches) return;
  const main = document.querySelector<HTMLElement>('.main-wrap');
  if (main) main.inert = false;
  applySidebar(false);
}

export function toggleSidebar(): void {
  const open = document.getElementById('sidebarToggle')?.getAttribute('aria-expanded') !== 'true';
  if (compactNav.matches && !open) return closeDrawer();
  if (!compactNav.matches) prefs.set('sidebarCollapsed', !open);
  applySidebar(open);
}

compactNav.addEventListener('change', refreshSidebar);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.querySelector('#sidebarOverlay.active')) closeDrawer();
});
