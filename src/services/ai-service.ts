import { findKnowledge, KNOWLEDGE_BASE } from '@/data/knowledge-base';
import { isAuditTopic } from '../../supabase/functions/audit-reference/topics';
import { backend } from './backend';

/** Knowledge-base answer for offline mode (returns plain text with **markdown**). */
export function knowledgeAnswer(query: string): { title: string; body: string } | null {
  const entry = findKnowledge(query);
  return entry ? { title: entry.title, body: entry.body } : null;
}

export async function findCloudReference(question: string) {
  try {
    const topic = await backend.findAuditReferenceTopic(question);
    return isAuditTopic(topic) ? KNOWLEDGE_BASE[topic] : null;
  } catch {
    return null;
  }
}
