import { useEffect, useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Pencil, Trash2 } from 'lucide-react';
import { deleteIncident, getIncident, updateIncident } from '../api/incidents.js';
import { listRunbooks } from '../api/runbooks.js';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { ErrorBanner } from '../components/common/ErrorBanner.jsx';
import { SkeletonBlock, SkeletonRows } from '../components/common/Skeleton.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { IncidentTimeline } from '../components/incidents/IncidentTimeline.jsx';
import { PostmortemEditor } from '../components/incidents/PostmortemEditor.jsx';
import { RunbookDrawer } from '../components/incidents/RunbookDrawer.jsx';
import { StatusTransitionBar } from '../components/incidents/StatusTransitionBar.jsx';
import { PageHeader } from '../components/layout/PageHeader.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsyncResource } from '../hooks/useAsyncResource.js';
import { formatElapsedDuration, formatTimestamp } from '../utils/formatters.js';
import { INCIDENT_SEVERITIES, SEVERITY_META } from '../utils/incidentRules.js';
import styles from './IncidentDetailPage.module.css';

export function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const baseId = useId();

  const [assigneeInput, setAssigneeInput] = useState('');
  const [editingSummary, setEditingSummary] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState('');
  const [savingField, setSavingField] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const {
    data: incident,
    setData: setIncident,
    loading,
    error,
    refetch,
  } = useAsyncResource((signal) => getIncident(id, signal), [id]);

  const { data: runbooksRes } = useAsyncResource(
    (signal) => listRunbooks({ limit: 50 }, signal),
    []
  );

  useEffect(() => {
    if (incident) {
      setAssigneeInput(incident.assignee || '');
      setSummaryDraft(incident.summary || '');
    }
  }, [incident]);

  const handleSeverityChange = async (nextSeverity) => {
    if (!incident || nextSeverity === incident.severity) return;
    setSavingField(true);
    try {
      const updated = await updateIncident(incident._id, { severity: nextSeverity });
      setIncident(updated);
      showToast({
        title: `Severity updated to ${SEVERITY_META[nextSeverity]?.label || nextSeverity}`,
        variant: 'success',
      });
    } catch (err) {
      showToast({ title: 'Unable to update severity', message: err.message, variant: 'error' });
    } finally {
      setSavingField(false);
    }
  };

  const handleAssigneeSave = async (event) => {
    event.preventDefault();
    if (!incident) return;
    setSavingField(true);
    try {
      const updated = await updateIncident(incident._id, { assignee: assigneeInput.trim() });
      setIncident(updated);
      showToast({ title: 'Assignee updated', variant: 'success' });
    } catch (err) {
      showToast({ title: 'Unable to update assignee', message: err.message, variant: 'error' });
    } finally {
      setSavingField(false);
    }
  };

  const handleSummarySave = async () => {
    if (!incident) return;
    setSavingField(true);
    try {
      const updated = await updateIncident(incident._id, { summary: summaryDraft.trim() });
      setIncident(updated);
      setEditingSummary(false);
      showToast({ title: 'Summary updated', variant: 'success' });
    } catch (err) {
      showToast({ title: 'Unable to update summary', message: err.message, variant: 'error' });
    } finally {
      setSavingField(false);
    }
  };

  const handleDelete = async () => {
    if (!incident) return;
    setDeleting(true);
    try {
      await deleteIncident(incident._id);
      showToast({ title: `Deleted ${incident.incidentKey}`, variant: 'success' });
      navigate('/incidents');
    } catch (err) {
      showToast({ title: 'Unable to delete incident', message: err.message, variant: 'error' });
      setDeleting(false);
    }
  };

  if (loading && !incident) {
    return (
      <div className="form-stack">
        <SkeletonBlock width="45%" height={32} />
        <SkeletonRows count={4} height={90} />
      </div>
    );
  }

  if (error && !incident) {
    return (
      <div>
        <PageHeader title="Incident Details" backTo="/incidents" backLabel="All Incidents" />
        <ErrorBanner error={error} title="Unable to load incident" onRetry={refetch} />
      </div>
    );
  }

  if (!incident) return null;

  return (
    <div>
      <PageHeader
        title={`${incident.incidentKey}: ${incident.title}`}
        subtitle={`Started ${formatTimestamp(incident.startedAt)} · ${
          incident.status === 'resolved'
            ? `Resolved in ${formatElapsedDuration(incident.startedAt, incident.resolvedAt)}`
            : `Elapsed ${formatElapsedDuration(incident.startedAt)}`
        }`}
        backTo="/incidents"
        backLabel="All Incidents"
        actions={
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Delete</span>
          </button>
        }
      />

      <section className={styles.metaStrip} aria-label="Incident metadata">
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Affected Service</span>
          <div className={styles.metaValue}>
            <Link to={`/services`} style={{ color: 'var(--accent-primary)' }}>
              {incident.service?.name || 'Unknown Service'}
            </Link>
            {incident.service?.healthStatus && (
              <StatusBadge kind="health" value={incident.service.healthStatus} />
            )}
          </div>
        </div>

        <div className={styles.metaItem}>
          <label htmlFor={`${baseId}-severity`} className={styles.metaLabel}>
            Severity
          </label>
          <div className={styles.metaValue}>
            <StatusBadge kind="severity" value={incident.severity} />
            <select
              id={`${baseId}-severity`}
              name="severity"
              className={`form-control ${styles.inlineControl}`}
              value={incident.severity}
              disabled={savingField}
              onChange={(e) => handleSeverityChange(e.target.value)}
            >
              {INCIDENT_SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {SEVERITY_META[sev].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={styles.metaItem}>
          <label htmlFor={`${baseId}-assignee`} className={styles.metaLabel}>
            Incident Commander
          </label>
          <form className={styles.assigneeForm} onSubmit={handleAssigneeSave}>
            <input
              id={`${baseId}-assignee`}
              name="assignee"
              type="text"
              className={`form-control ${styles.inlineControl}`}
              value={assigneeInput}
              onChange={(e) => setAssigneeInput(e.target.value)}
              placeholder="Unassigned"
            />
            <button
              type="submit"
              className="btn btn-secondary btn-sm"
              aria-label="Save assignee"
              disabled={savingField}
            >
              <Check size={13} aria-hidden="true" />
            </button>
          </form>
        </div>

        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Lifecycle Timestamps</span>
          <div className={styles.metaValue} style={{ fontSize: 12.5, fontWeight: 500 }}>
            {incident.resolvedAt
              ? `Resolved ${formatTimestamp(incident.resolvedAt)}`
              : incident.mitigatedAt
                ? `Mitigated ${formatTimestamp(incident.mitigatedAt)}`
                : 'Active triage'}
          </div>
        </div>
      </section>

      <div className={styles.lifecycleWrap}>
        <StatusTransitionBar incident={incident} onTransitioned={setIncident} />
      </div>

      <div className={styles.workspace}>
        <div className={styles.leftCol}>
          <section className={styles.summaryCard} aria-label="Incident impact summary">
            <div className={styles.summaryTop}>
              <h2 className={styles.summaryTitle}>Impact Summary</h2>
              {!editingSummary && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setEditingSummary(true)}
                >
                  <Pencil size={13} aria-hidden="true" />
                  <span>Edit</span>
                </button>
              )}
            </div>

            {editingSummary ? (
              <div>
                <label htmlFor={`${baseId}-summary`} className="sr-only">
                  Impact Summary
                </label>
                <textarea
                  id={`${baseId}-summary`}
                  name="summary"
                  rows={3}
                  className="form-control"
                  value={summaryDraft}
                  onChange={(e) => setSummaryDraft(e.target.value)}
                />
                <div className={styles.summaryActions}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={savingField}
                    onClick={() => {
                      setSummaryDraft(incident.summary || '');
                      setEditingSummary(false);
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={savingField}
                    onClick={handleSummarySave}
                  >
                    Save Summary
                  </button>
                </div>
              </div>
            ) : (
              <p className={styles.summaryText}>
                {incident.summary || 'No impact summary recorded yet.'}
              </p>
            )}
          </section>

          <IncidentTimeline incident={incident} onUpdated={setIncident} />

          <PostmortemEditor incident={incident} onUpdated={setIncident} />
        </div>

        <RunbookDrawer
          incident={incident}
          runbooks={runbooksRes?.items || []}
          onUpdated={setIncident}
        />
      </div>

      <ConfirmDialog
        isOpen={deleteOpen}
        title={`Delete ${incident.incidentKey}?`}
        description="This permanently removes the incident record and its audit timeline from OpsLedger."
        confirmLabel="Delete Incident"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
