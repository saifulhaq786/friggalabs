import { useId, useMemo, useState } from 'react';
import { BookCheck, BookOpen, Clock, Copy, RotateCcw } from 'lucide-react';
import { appendIncidentTimeline, updateIncident } from '../../api/incidents.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useChecklistState } from '../../hooks/useChecklistState.js';
import { formatRelativeTime } from '../../utils/formatters.js';
import { CATEGORY_LABELS, getAuthorPreference } from '../../utils/incidentRules.js';
import { extractChecklistSteps, formatChecklistForCopy } from '../../utils/markdownChecklist.js';
import { StatusBadge } from '../common/StatusBadge.jsx';
import { RunbookPreview } from '../runbooks/RunbookPreview.jsx';
import styles from './RunbookDrawer.module.css';

/**
 * Linked Runbook side rail / drawer with interactive GFM checklist and audit logging.
 */
export function RunbookDrawer({ incident, runbooks = [], onUpdated }) {
  const { showToast } = useToast();
  const selectId = useId();
  const [linking, setLinking] = useState(false);
  const [applying, setApplying] = useState(false);

  const activeRunbook = useMemo(() => {
    if (incident.runbook && incident.runbook.stepsMarkdown) {
      return incident.runbook;
    }
    const targetId = incident.runbook?._id || incident.runbookId;
    if (!targetId) return null;
    return runbooks.find((rb) => rb._id === targetId) || incident.runbook || null;
  }, [incident.runbook, incident.runbookId, runbooks]);

  const { matchedRunbooks, otherRunbooks } = useMemo(() => {
    const matched = [];
    const others = [];
    for (const rb of runbooks) {
      if (rb.serviceId === incident.serviceId) {
        matched.push(rb);
      } else {
        others.push(rb);
      }
    }
    return { matchedRunbooks: matched, otherRunbooks: others };
  }, [runbooks, incident.serviceId]);

  const steps = useMemo(
    () => extractChecklistSteps(activeRunbook?.stepsMarkdown || ''),
    [activeRunbook?.stepsMarkdown]
  );

  const { checkedMap, toggleStep, resetChecklist, completedCount } = useChecklistState(
    incident._id,
    activeRunbook?._id,
    steps
  );

  const progressPct = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

  const handleRunbookSelect = async (nextRunbookId) => {
    setLinking(true);
    try {
      const updated = await updateIncident(incident._id, {
        runbookId: nextRunbookId || null,
        author: getAuthorPreference(),
      });
      showToast({
        title: nextRunbookId ? 'Runbook linked' : 'Runbook unlinked',
        variant: 'success',
      });
      onUpdated?.(updated);
    } catch (err) {
      showToast({
        title: 'Failed to update runbook',
        message: err.message,
        variant: 'error',
      });
    } finally {
      setLinking(false);
    }
  };

  const handleCopyChecklist = async () => {
    if (!activeRunbook) return;
    const text = formatChecklistForCopy(
      activeRunbook.title,
      steps,
      checkedMap,
      activeRunbook.stepsMarkdown
    );
    try {
      await navigator.clipboard.writeText(text);
      showToast({ title: 'Checklist copied to clipboard', variant: 'success' });
    } catch {
      showToast({
        title: 'Clipboard unavailable',
        message: 'Copy the steps directly from the runbook panel.',
        variant: 'error',
      });
    }
  };

  const handleLogApplied = async () => {
    if (!activeRunbook) return;
    setApplying(true);
    try {
      const progressText =
        steps.length > 0 ? ` (${completedCount}/${steps.length} checklist steps checked)` : '';
      const updated = await appendIncidentTimeline(incident._id, {
        type: 'runbook_applied',
        author: getAuthorPreference(),
        runbookId: activeRunbook._id,
        message: `Applied runbook "${activeRunbook.title}"${progressText}`,
      });
      showToast({ title: 'Logged runbook execution to timeline', variant: 'success' });
      onUpdated?.(updated);
    } catch (err) {
      showToast({
        title: 'Unable to log runbook execution',
        message: err.message,
        variant: 'error',
      });
    } finally {
      setApplying(false);
    }
  };

  return (
    <aside className={styles.drawer} aria-label="Linked runbook drawer">
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <h2 className={styles.title}>
            <BookOpen size={16} aria-hidden="true" />
            <span>Linked Runbook</span>
          </h2>
          {steps.length > 0 && activeRunbook && (
            <StatusBadge
              kind="neutral"
              value={`${completedCount}/${steps.length} steps`}
              showDot={false}
            />
          )}
        </div>

        <div className="form-field">
          <label htmlFor={selectId} className="sr-only">
            Select linked runbook
          </label>
          <select
            id={selectId}
            name="runbookId"
            className="form-control"
            value={activeRunbook?._id || ''}
            disabled={linking}
            onChange={(e) => handleRunbookSelect(e.target.value)}
          >
            <option value="">No runbook linked…</option>
            {matchedRunbooks.length > 0 && (
              <optgroup label="Recommended for Service">
                {matchedRunbooks.map((rb) => (
                  <option key={rb._id} value={rb._id}>
                    {rb.title}
                  </option>
                ))}
              </optgroup>
            )}
            {otherRunbooks.length > 0 && (
              <optgroup label={matchedRunbooks.length > 0 ? 'Other Runbooks' : 'Runbooks'}>
                {otherRunbooks.map((rb) => (
                  <option key={rb._id} value={rb._id}>
                    {rb.title}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
      </div>

      {!activeRunbook ? (
        <div className={styles.emptyBody}>
          Select a runbook above to guide triage and track recovery steps directly inside this
          incident.
        </div>
      ) : (
        <>
          <div className={styles.runbookMeta}>
            <div className={styles.runbookTitle}>{activeRunbook.title}</div>
            <div className={styles.metaPills}>
              {activeRunbook.category && (
                <span>{CATEGORY_LABELS[activeRunbook.category] || activeRunbook.category}</span>
              )}
              {activeRunbook.estimatedMinutes && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} aria-hidden="true" />~{activeRunbook.estimatedMinutes}m
                </span>
              )}
              {activeRunbook.lastVerifiedAt && (
                <span>Verified {formatRelativeTime(activeRunbook.lastVerifiedAt)}</span>
              )}
            </div>

            {steps.length > 0 && (
              <div
                className={styles.progressTrack}
                role="progressbar"
                aria-valuenow={progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Runbook checklist progress"
              >
                <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
              </div>
            )}

            <div className={styles.toolbar}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCopyChecklist}
              >
                <Copy size={12} aria-hidden="true" />
                <span>Copy Checklist</span>
              </button>
              {completedCount > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={resetChecklist}
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className={styles.body}>
            <RunbookPreview
              markdown={activeRunbook.stepsMarkdown || ''}
              interactive
              checkedMap={checkedMap}
              onToggleStep={toggleStep}
            />
          </div>

          <div className={styles.footer}>
            <span className="form-hint">Logs audit entry</span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={applying}
              onClick={handleLogApplied}
            >
              <BookCheck size={13} aria-hidden="true" />
              <span>{applying ? 'Logging…' : 'Log Runbook Applied'}</span>
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
