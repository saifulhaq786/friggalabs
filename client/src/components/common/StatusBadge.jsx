import {
  HEALTH_STATUS_META,
  INCIDENT_STATUS_META,
  SEVERITY_META,
  TIER_META,
} from '../../utils/incidentRules.js';
import styles from './StatusBadge.module.css';

const MAPS = {
  severity: SEVERITY_META,
  status: INCIDENT_STATUS_META,
  health: HEALTH_STATUS_META,
  tier: TIER_META,
};

/**
 * Semantic status pill for incident severity, lifecycle status, service health, and tier.
 */
export function StatusBadge({ kind = 'neutral', value, label, showDot = true, className = '' }) {
  const meta = MAPS[kind]?.[value];
  const displayLabel = label || meta?.label || String(value ?? '—');
  const tone = meta?.tone || 'neutral';
  const toneClass = styles[tone] || styles.neutral;

  return (
    <span
      className={`${styles.badge} ${toneClass} ${className}`}
      data-kind={kind}
      data-value={value}
      title={meta?.title}
    >
      {showDot && <span className={styles.dot} aria-hidden="true" />}
      <span>{displayLabel}</span>
    </span>
  );
}
