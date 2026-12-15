/**
 * Shared domain enums and incident lifecycle transition rules.
 * Kept separate from models and validators to avoid circular imports.
 */

export const SERVICE_TIERS = ['critical', 'high', 'medium', 'low'];
export const SERVICE_ENVIRONMENTS = ['production', 'staging', 'development'];
export const SERVICE_HEALTH_STATUSES = ['operational', 'degraded', 'outage'];

export const RUNBOOK_CATEGORIES = [
  'incident-response',
  'deployment',
  'rollback',
  'database',
  'networking',
  'monitoring',
  'security',
  'other',
];

export const INCIDENT_SEVERITIES = ['sev1', 'sev2', 'sev3', 'sev4'];
export const INCIDENT_STATUSES = ['open', 'investigating', 'mitigated', 'resolved'];
export const TIMELINE_TYPES = ['note', 'status_change', 'runbook_applied'];

export const ALLOWED_TRANSITIONS = {
  open: ['investigating', 'mitigated', 'resolved'],
  investigating: ['mitigated', 'resolved'],
  mitigated: ['resolved', 'investigating'],
  resolved: ['investigating'],
};

export const INCIDENT_SORT_FIELDS = [
  'startedAt',
  'updatedAt',
  'severity',
  'status',
  'incidentKey',
];

export const SERVICE_SORT_FIELDS = [
  'name',
  'tier',
  'healthStatus',
  'environment',
  'createdAt',
  'updatedAt',
];

export const RUNBOOK_SORT_FIELDS = [
  'updatedAt',
  'createdAt',
  'title',
  'estimatedMinutes',
  'lastVerifiedAt',
];
