import { useEffect, useId, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { transitionIncidentStatus } from '../../api/incidents.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  ALLOWED_TRANSITIONS,
  getAuthorPreference,
  INCIDENT_STATUS_META,
  saveAuthorPreference,
  STATUS_TRANSITION_ACTIONS,
} from '../../utils/incidentRules.js';
import { StatusBadge } from '../common/StatusBadge.jsx';
import styles from './StatusTransitionBar.module.css';

export function StatusTransitionBar({ incident, onTransitioned }) {
  const { showToast } = useToast();
  const baseId = useId();
  const [targetStatus, setTargetStatus] = useState('');
  const [note, setNote] = useState('');
  const [author, setAuthor] = useState(() => getAuthorPreference());
  const [restoreHealth, setRestoreHealth] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTargetStatus('');
    setNote('');
    setError('');
  }, [incident._id, incident.status]);

  const allowedTargets = ALLOWED_TRANSITIONS[incident.status] || [];
  const serviceImpacted =
    incident.service?.healthStatus && incident.service.healthStatus !== 'operational';

  const getActionLabel = (next) => {
    if (next === 'investigating' && (incident.status === 'resolved' || incident.status === 'mitigated')) {
      return STATUS_TRANSITION_ACTIONS.investigating.reopenLabel;
    }
    return STATUS_TRANSITION_ACTIONS[next]?.label || `Move to ${next}`;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!targetStatus) return;

    const payload = {
      status: targetStatus,
      author: author.trim() || 'On-Call Engineer',
    };
    if (note.trim()) {
      payload.note = note.trim();
    }
    if (targetStatus === 'resolved' && serviceImpacted && restoreHealth) {
      payload.updateServiceHealth = 'operational';
    }

    setSubmitting(true);
    setError('');

    try {
      const updated = await transitionIncidentStatus(incident._id, payload);
      saveAuthorPreference(payload.author);
      showToast({
        title: `Status updated to ${INCIDENT_STATUS_META[targetStatus]?.label || targetStatus}`,
        message: incident.incidentKey,
        variant: 'success',
      });
      setTargetStatus('');
      setNote('');
      onTransitioned?.(updated);
    } catch (err) {
      setError(err.message || 'Unable to transition incident status.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className={styles.wrap} aria-label="Incident lifecycle controls">
      <div className={styles.topRow}>
        <div className={styles.current}>
          <span>Current Status:</span>
          <StatusBadge kind="status" value={incident.status} />
        </div>

        <div className={styles.buttons}>
          {allowedTargets.map((next) => {
            const isSelected = targetStatus === next;
            const isPrimary =
              (incident.status === 'open' && next === 'investigating') ||
              (incident.status === 'investigating' && next === 'mitigated') ||
              (incident.status === 'mitigated' && next === 'resolved');
            return (
              <button
                key={next}
                type="button"
                className={`btn btn-sm ${
                  isSelected || isPrimary ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => {
                  setTargetStatus(isSelected ? '' : next);
                  setError('');
                }}
              >
                <ArrowRight size={13} aria-hidden="true" />
                <span>{getActionLabel(next)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {targetStatus && (
        <form className={styles.confirmPanel} onSubmit={handleSubmit} noValidate>
          {error && (
            <p className={styles.errorText} role="alert">
              {error}
            </p>
          )}
          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor={`${baseId}-note`} className="form-label">
                Transition Note (optional)
              </label>
              <input
                id={`${baseId}-note`}
                name="note"
                type="text"
                className="form-control"
                autoFocus
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={`Context for moving to ${targetStatus}…`}
              />
            </div>

            <div className="form-field">
              <label htmlFor={`${baseId}-author`} className="form-label">
                Updated By
              </label>
              <input
                id={`${baseId}-author`}
                name="author"
                type="text"
                className="form-control"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="On-Call Engineer"
              />
            </div>
          </div>

          <div className={styles.confirmRow}>
            <div>
              {targetStatus === 'resolved' && serviceImpacted && (
                <label className={styles.checkLabel}>
                  <input
                    type="checkbox"
                    name="restoreHealth"
                    checked={restoreHealth}
                    onChange={(e) => setRestoreHealth(e.target.checked)}
                  />
                  <span>
                    Restore {incident.service.name} health to Operational
                  </span>
                </label>
              )}
            </div>

            <div className={styles.buttons}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={submitting}
                onClick={() => setTargetStatus('')}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                {submitting
                  ? 'Updating…'
                  : `Confirm ${INCIDENT_STATUS_META[targetStatus]?.label || targetStatus}`}
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
