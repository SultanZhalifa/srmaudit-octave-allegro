/** Settings feature — workspace preferences, backups and reset. */
import { html, raw, type RawHtml } from '@/ui/html';
import { icon } from '@/ui/icons';
import { button } from '@/ui/components';
import { onAction } from '@/ui/dom';
import { prefs } from '@/services/preferences';
import { backend } from '@/services/backend';
import type { Feature } from '../feature';
import { repo, toast, confirmAction, navigate } from '../helpers';
import { bus } from '@/core/events';

let registered = false;

function register(): void {
  if (registered) return;
  registered = true;

  onAction('settings:reset', () => {
    if (
      !confirmAction(
        'This permanently clears ALL workspace data (assets, risks, controls, evidence, findings). Continue?',
      )
    )
      return;
    repo().reset();
    bus.emit('sync-updated', undefined);
    toast('Workspace data reset', 'warning');
    navigate('dashboard');
  });
}

export const settingsFeature: Feature = {
  render(): RawHtml {
    register();
    const theme = prefs.theme();
    const cloud = backend.isCloud();
    return html`
      <div class="page-header fade-up">
        <h1>Settings</h1>
        <p>Storage, appearance and workspace backups</p>
      </div>
      <div class="card settings-workspace">
        <div class="card-header"><h3>${raw(icon('settings', 'icon'))} Workspace</h3></div>
        <div
          class="flex items-center justify-between"
          style="padding:10px 0;border-bottom:1px solid var(--border-soft);"
        >
          <div>
            <strong>Storage mode</strong>
            <div style="font-size:0.78rem;color:var(--text-muted);">
              ${
                cloud
                  ? 'Supabase cloud — synced across devices'
                  : 'Saved in this browser on this device'
              }
            </div>
          </div>
          <span class="badge ${cloud ? 'badge-success' : 'badge-warning'}"
            >${cloud ? 'Cloud' : 'Local'}</span
          >
        </div>
        <div
          class="flex items-center justify-between"
          style="padding:10px 0;border-bottom:1px solid var(--border-soft);"
        >
          <div>
            <strong>Theme</strong>
            <div style="font-size:0.78rem;color:var(--text-muted);">
              Switch between light and dark warm tones
            </div>
          </div>
          ${button({
            label: theme === 'dark' ? 'Light' : 'Dark',
            icon: theme === 'dark' ? 'sun' : 'moon',
            action: 'theme:toggle',
            size: 'sm',
          })}
        </div>
        <div class="flex items-center justify-between" style="padding:10px 0;">
          <div>
            <strong>Data backup</strong>
            <div style="font-size:0.78rem;color:var(--text-muted);">
              Export or restore your full workspace
            </div>
          </div>
          <div class="btn-group">
            ${button({
              label: 'Export',
              icon: 'download',
              action: 'data:export',
              size: 'sm',
            })}${button({ label: 'Restore', icon: 'upload', action: 'data:import', size: 'sm' })}
          </div>
        </div>
      </div>
      <div class="card fade-up">
        <div class="card-header"><h3>${raw(icon('alert-triangle', 'icon'))} Danger Zone</h3></div>
        <div class="flex items-center justify-between flex-wrap gap-1">
          <div>
            <strong>Reset workspace data</strong>
            <div style="font-size:0.78rem;color:var(--text-muted);">
              Permanently clears all assets, risks, controls, evidence and findings for your
              account.
            </div>
          </div>
          ${button({
            label: 'Reset all data',
            icon: 'trash',
            action: 'settings:reset',
            variant: 'danger',
            size: 'sm',
          })}
        </div>
      </div>
    `;
  },
};
