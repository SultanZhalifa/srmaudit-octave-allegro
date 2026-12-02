import { findKnowledge } from '@/data/knowledge-base';

/** Knowledge-base answer for offline mode (returns plain text with **markdown**). */
export function knowledgeAnswer(query: string): { title: string; body: string } | null {
  const entry = findKnowledge(query);
  return entry ? { title: entry.title, body: entry.body } : null;
}
