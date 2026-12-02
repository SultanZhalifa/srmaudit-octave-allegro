export const AUDIT_TOPICS = {
  octave: 'OCTAVE Allegro steps and how the method works',
  criteria: 'risk measurement criteria, impact areas and rating thresholds',
  containers: 'information asset containers and where data is held or processed',
  sql_injection: 'SQL injection risks and preventive database controls',
  xss: 'cross-site scripting risks and preventive browser controls',
  authentication: 'authentication, session security, passwords and MFA',
  backup: 'backup, recovery, resilience and restoration tests',
  encryption: 'encryption, key management and data protection',
  logging: 'logging, monitoring and incident response',
  reporting: 'writing executive summaries and audit reports',
} as const;

export type AuditTopic = keyof typeof AUDIT_TOPICS;

export function isAuditTopic(value: unknown): value is AuditTopic {
  return typeof value === 'string' && Object.hasOwn(AUDIT_TOPICS, value);
}

export const MAX_AUDIT_QUESTION_LENGTH = 500;
