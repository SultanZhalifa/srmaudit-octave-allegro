import { expect, it, vi } from 'vitest';
import { knowledgeAnswer } from '@/services/ai-service';
import { removeLegacyAiKey } from '@/services/preferences';

it('clears the old provider credential and preserves other preferences', () => {
  localStorage.setItem('srm_pref_aiKey', 'test-value');
  localStorage.setItem('srm_pref_theme', '"dark"');
  removeLegacyAiKey();
  expect(localStorage.getItem('srm_pref_aiKey')).toBeNull();
  expect(localStorage.getItem('srm_pref_theme')).toBe('"dark"');
});

it('answers reference questions without a network request', () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  try {
    expect(knowledgeAnswer('backup')).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
