/** Router — maps page ids to features, enforces RBAC, renders into #mainContent. */
import type { PageId } from '@/core/constants';
import { PAGES, canAccess, isViewOnly } from '@/core/constants';
import { bus, toast } from '@/core/events';
import { backend } from '@/services/backend';
import { html, raw, toHtml } from '@/ui/html';
import { icon } from '@/ui/icons';
import type { Feature } from '@/features/feature';
import { dashboardFeature } from '@/features/dashboard/dashboard';
import { usersFeature } from '@/features/users/users';
import { organizationFeature } from '@/features/organization/organization';
import { assetsFeature } from '@/features/assets/assets';
import { threatsFeature } from '@/features/threats/threats';
import { riskFeature } from '@/features/risk/risk';
import { auditFeature } from '@/features/audit/audit';
import { evidenceFeature } from '@/features/evidence/evidence';
import { complianceFeature } from '@/features/compliance/compliance';
import { findingsFeature } from '@/features/findings/findings';
import { aiFeature } from '@/features/ai/ai';
import { reportFeature } from '@/features/report/report';
import { settingsFeature } from '@/features/settings/settings';
import { docsFeature } from '@/features/docs/docs';
import { closeDrawer } from './layout';

const FEATURES: Record<PageId, Feature> = {
  dashboard: dashboardFeature,
  users: usersFeature,
  organization: organizationFeature,
  assets: assetsFeature,
  threats: threatsFeature,
  risk: riskFeature,
  audit: auditFeature,
  evidence: evidenceFeature,
  compliance: complianceFeature,
  findings: findingsFeature,
  ai: aiFeature,
  report: reportFeature,
  settings: settingsFeature,
  docs: docsFeature,
};

let current: PageId = 'dashboard';

export function currentPage(): PageId {
  return current;
}

export function navigateTo(page: PageId): void {
  const role = backend.user?.role;
  if (!canAccess(role, page)) {
    toast('Access denied for your role', 'error');
    return;
  }
  current = page;
  closeDrawer();

  document.querySelectorAll<HTMLElement>('.nav-item').forEach((n) => {
    const active = n.dataset.page === page;
    n.classList.toggle('active', active);
    if (active) n.setAttribute('aria-current', 'page');
    else n.removeAttribute('aria-current');
  });
  const topbarTitle = document.getElementById('topbarTitle');
  if (topbarTitle) topbarTitle.textContent = PAGES[page].title;

  const main = document.getElementById('mainContent');
  if (!main) return;
  main.style.opacity = '0';
  main.style.transform = 'translateY(10px)';

  setTimeout(() => {
    // The page change is delayed to let the old page fade out. If the user signed out in
    // that time, the shell is gone and there is nothing to render into.
    if (!main.isConnected || current !== page) return;
    const feature = FEATURES[page];
    try {
      main.innerHTML = toHtml(feature.render());
    } catch (err) {
      console.error(`[router] render error on "${page}":`, err);
      main.innerHTML = toHtml(
        html`<div class="card">
          <div class="empty-state">
            <div class="empty-icon">${raw(icon('bug', 'icon'))}</div>
            <h3>Could not open this page</h3>
            <p>${(err as Error).message}</p>
          </div>
        </div>`,
      );
    }
    requestAnimationFrame(() => {
      main.style.opacity = '1';
      main.style.transform = 'translateY(0)';
    });
    if (isViewOnly(role, page)) applyViewOnly(main);
    feature.onMount?.();
    bus.emit('sync-updated', undefined);
  }, 140);
}

function applyViewOnly(main: HTMLElement): void {
  setTimeout(() => {
    const editSelectors =
      'button[data-action*=":add"],button[data-action*=":save"],button[data-action*=":update"],button[data-action*=":delete"],button[data-action*=":edit"],button[data-action*=":generate"],button[data-action*=":run"],button[data-action*="data:example"],button[data-action*=":containers"],input[type="file"],button[data-action*=":pick"]';
    main.querySelectorAll<HTMLElement>(editSelectors).forEach((el) => (el.style.display = 'none'));
    const h = main.querySelector('.page-header h1');
    if (h && !h.querySelector('.readonly-badge')) {
      h.insertAdjacentHTML(
        'beforeend',
        ' <span class="badge badge-warning readonly-badge" style="font-size:0.66rem;vertical-align:middle;">View Only</span>',
      );
    }
  }, 10);
}
