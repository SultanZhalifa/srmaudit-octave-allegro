/** AI assistant feature (OCTAVE module 10). */
import { html, raw, type RawHtml } from '@/ui/html';
import { icon } from '@/ui/icons';
import { escapeHtml } from '@/core/utils';
import { config } from '@/core/config';
import { onAction } from '@/ui/dom';
import { findCloudReference, knowledgeAnswer } from '@/services/ai-service';
import { backend } from '@/services/backend';
import { MAX_AUDIT_QUESTION_LENGTH } from '../../../supabase/functions/audit-reference/topics';
import type { Feature } from '../feature';

let registered = false;

/** Format limited markdown (**bold**, bullet dashes, newlines) into safe HTML. */
function formatMarkdown(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/^- (.*)$/gm, '&bull; $1')
    .replace(/\n/g, '<br>');
}

function appendMessage(
  box: HTMLElement,
  role: 'user' | 'assistant',
  innerHtml: string,
): HTMLElement {
  const el = document.createElement('div');
  el.className = `ai-message ${role}`;
  el.innerHTML = innerHtml;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
  return el;
}

function knowledgeReply(entry: ReturnType<typeof knowledgeAnswer>): string {
  if (entry)
    return `<strong>${escapeHtml(entry.title)}</strong><br><br>${formatMarkdown(entry.body)}`;
  return `I don't have a specific knowledge-base entry for that. Try a topic such as <strong>OCTAVE Allegro</strong>, <strong>SQL Injection</strong>, <strong>authentication</strong>, <strong>backup</strong>, <strong>encryption</strong>, or <strong>logging</strong>.`;
}

function useCloudReference(): boolean {
  return config.auditReferenceAi && backend.isCloud();
}

async function send(message: string): Promise<void> {
  const text = message.trim();
  const box = document.getElementById('aiMessages');
  const button = document.querySelector<HTMLButtonElement>('#aiComposer button');
  if (!text || text.length > MAX_AUDIT_QUESTION_LENGTH || !box || !button || button.disabled)
    return;
  appendMessage(box, 'user', escapeHtml(text));

  if (!useCloudReference()) {
    appendMessage(box, 'assistant', knowledgeReply(knowledgeAnswer(text)));
    return;
  }

  button.disabled = true;
  const reply = appendMessage(box, 'assistant', 'Finding relevant audit guidance…');
  const topic = await findCloudReference(text);
  reply.innerHTML = topic
    ? knowledgeReply(topic)
    : `<em>Built-in search</em><br>${knowledgeReply(knowledgeAnswer(text))}`;
  box.scrollTop = box.scrollHeight;
  button.disabled = false;
}

function register(): void {
  if (registered) return;
  registered = true;

  onAction('ai:quick', (el) => {
    void send(el.dataset.prompt ?? '');
  });

  document.addEventListener('submit', (event) => {
    if ((event.target as HTMLElement)?.id !== 'aiComposer') return;
    event.preventDefault();
    const input = document.querySelector<HTMLInputElement>('#aiInput');
    if (!input || !input.value.trim()) return;
    void send(input.value);
    input.value = '';
  });
}

const QUICK = [
  ['Explain SQL Injection', 'Explain SQL Injection risk in non-technical language.'],
  ['Backup risk', 'Why is having no backup dangerous?'],
  ['Authentication hardening', 'How do I harden weak authentication?'],
  ['Encryption', 'Explain encryption.'],
  ['OCTAVE Allegro', 'Summarise the OCTAVE Allegro methodology.'],
];

export const aiFeature: Feature = {
  render(): RawHtml {
    register();
    return html`
      <div class="page-header fade-up">
        <h1>Audit reference</h1>
        <p>
          ${
            useCloudReference()
              ? 'Silk Compute matches your question to built-in guidance. Keep confidential audit details out of your question.'
              : 'Search the built-in OCTAVE and OWASP guidance.'
          }
        </p>
      </div>
      <div class="card fade-up">
        <div class="card-header">
          <h3>${raw(icon('sparkles', 'icon'))} Assistant</h3>
        </div>
        <div class="ai-chat">
          <div class="ai-messages" id="aiMessages" role="log">
            <div class="ai-message assistant">
              <strong>Hello.</strong> I'm your OCTAVE Allegro audit assistant. Ask me about
              vulnerabilities, controls, mitigation strategies, or report writing.
            </div>
          </div>
          <div class="ai-quick">
            ${QUICK.map(
              ([label, prompt]) =>
                html`<button class="ai-quick-btn" data-action="ai:quick" data-prompt="${prompt}">
                  ${label}
                </button>`,
            )}
          </div>
          <form class="ai-input-bar" id="aiComposer">
            <input
              class="form-control"
              id="aiInput"
              aria-label="Ask the assistant"
              maxlength="${MAX_AUDIT_QUESTION_LENGTH}"
              placeholder="Ask the assistant…"
            />
            <button class="btn btn-primary btn-icon" aria-label="Send question" type="submit">
              ${raw(icon('send', 'icon'))}
            </button>
          </form>
        </div>
      </div>
    `;
  },
};
