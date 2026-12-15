export const INCIDENT_SEVERITIES = ['sev1', 'sev2', 'sev3', 'sev4'];
export const INCIDENT_STATUSES = ['open', 'investigating', 'mitigated', 'resolved'];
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

/**
 * Mirrors backend `ALLOWED_TRANSITIONS` state machine 1-to-1.
 */
export const ALLOWED_TRANSITIONS = {
  open: ['investigating', 'mitigated', 'resolved'],
  investigating: ['mitigated', 'resolved'],
  mitigated: ['resolved', 'investigating'],
  resolved: ['investigating'],
};

export const STATUS_TRANSITION_ACTIONS = {
  investigating: { label: 'Start Investigation', reopenLabel: 'Reopen Investigation' },
  mitigated: { label: 'Mark Mitigated' },
  resolved: { label: 'Resolve Incident' },
};

export const SEVERITY_META = {
  sev1: { label: 'SEV1', title: 'Critical Impact', tone: 'sev1' },
  sev2: { label: 'SEV2', title: 'Major Impact', tone: 'sev2' },
  sev3: { label: 'SEV3', title: 'Minor Impact', tone: 'sev3' },
  sev4: { label: 'SEV4', title: 'Low / Advisory', tone: 'sev4' },
};

export const INCIDENT_STATUS_META = {
  open: { label: 'Open', tone: 'danger' },
  investigating: { label: 'Investigating', tone: 'warn' },
  mitigated: { label: 'Mitigated', tone: 'info' },
  resolved: { label: 'Resolved', tone: 'ok' },
};

export const HEALTH_STATUS_META = {
  operational: { label: 'Operational', tone: 'ok' },
  degraded: { label: 'Degraded', tone: 'warn' },
  outage: { label: 'Outage', tone: 'danger' },
};

export const TIER_META = {
  critical: { label: 'Critical', tone: 'sev1' },
  high: { label: 'High', tone: 'sev2' },
  medium: { label: 'Medium', tone: 'sev3' },
  low: { label: 'Low', tone: 'sev4' },
};

export const CATEGORY_LABELS = {
  'incident-response': 'Incident Response',
  deployment: 'Deployment',
  rollback: 'Rollback',
  database: 'Database',
  networking: 'Networking',
  monitoring: 'Monitoring',
  security: 'Security',
  other: 'Other',
};

export function getAuthorPreference() {
  try {
    return window.localStorage.getItem('opsledger:operator') || 'On-Call Engineer';
  } catch {
    return 'On-Call Engineer';
  }
}

export function saveAuthorPreference(author) {
  if (!author || !author.trim()) return;
  try {
    window.localStorage.setItem('opsledger:operator', author.trim());
  } catch {
    // Ignore storage errors
  }
}
