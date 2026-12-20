/** Login / sign-up screen. */
import { backend } from '@/services/backend';
import { html, raw, type RawHtml } from '@/ui/html';
import { icon } from '@/ui/icons';

export function renderLogin(): RawHtml {
  const cloud = backend.isCloud();
  return html`
    <div class="login-screen" id="loginScreen">
      <aside class="login-brand">
        <div class="brand-top">
          <span class="brand-mark">${raw(icon('shield-check'))}</span>
          <span class="brand-name">SRMAudit</span>
        </div>
        <div class="brand-hero">
          <h2>Information risk assessment</h2>
          <p>
            Profile information assets, prioritize risks, and document findings with a workflow
            based on OCTAVE Allegro.
          </p>
        </div>
        <div class="brand-foot">OCTAVE Allegro · OWASP · ISO/IEC 27001 · NIST CSF 2.0</div>
      </aside>
      <main class="login-panel">
        <div class="login-card">
          <div class="logo-sm">${raw(icon('shield-check'))}<span>SRMAudit</span></div>
          <h1>Audit workspace</h1>
          <p class="sub">${cloud ? 'Cloud storage' : 'Local browser storage'}</p>

          <div class="auth-tabs">
            <button id="tabSignin" class="auth-tab active" data-action="auth:tab" data-tab="signin">
              Sign In
            </button>
            <button id="tabSignup" class="auth-tab" data-action="auth:tab" data-tab="signup">
              Sign Up
            </button>
          </div>

          <form onsubmit="return false;">
            <div class="form-group" id="nameGroup" style="display:none;">
              <label for="loginName">Full name</label>
              <input class="form-control" id="loginName" autocomplete="name" />
            </div>
            <div class="form-group">
              <label for="loginEmail">Email</label>
              <div class="input-wrap">
                ${raw(icon('mail', 'input-icon icon-sm'))}<input
                  class="form-control"
                  id="loginEmail"
                  type="email"
                  autocomplete="email"
                  placeholder="you@example.com"
                  style="padding-left:38px;"
                />
              </div>
            </div>
            <div class="form-group">
              <label for="loginPassword">Password</label>
              <div class="input-wrap">
                ${raw(icon('lock', 'input-icon icon-sm'))}
                <input
                  class="form-control"
                  id="loginPassword"
                  type="password"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  style="padding-left:38px;padding-right:42px;"
                />
                <button
                  type="button"
                  class="pwd-toggle-btn"
                  data-action="auth:togglePassword"
                  aria-label="Show password"
                >
                  ${raw(icon('eye', 'icon'))}
                </button>
              </div>
            </div>
            <div class="form-group" id="roleGroup" style="display:none;">
              <label for="loginRole">Role</label>
              <select class="form-control" id="loginRole">
                <option value="admin">Admin</option>
                <option value="auditor" selected>Auditor</option>
                <option value="auditee">Auditee</option>
              </select>
            </div>
            <button
              type="submit"
              class="btn btn-primary btn-block btn-lg"
              id="authSubmitBtn"
              data-action="auth:submit"
              style="margin-top:6px;"
            >
              ${raw(icon('log-in', 'icon'))} Sign In
            </button>
            <div id="forgotRow" style="text-align:center;margin-top:14px;">
              <a href="#" data-action="auth:forgot" style="font-size:0.82rem;">Forgot password?</a>
            </div>
          </form>
          ${
            cloud
              ? ''
              : html`<p class="login-storage-note">
                  Local workspaces are stored in this browser. Clearing site data deletes them.
                </p>`
          }
        </div>
      </main>
    </div>
  `;
}
