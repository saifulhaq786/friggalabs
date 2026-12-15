import { useEffect, useId, useMemo, useState } from 'react';
import { mapValidationErrors } from '../../api/client.js';
import { createIncident } from '../../api/incidents.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  getAuthorPreference,
  INCIDENT_SEVERITIES,
  saveAuthorPreference,
  SEVERITY_META,
} from '../../utils/incidentRules.js';
import { Modal } from '../common/Modal.jsx';
import styles from './DeclareIncidentModal.module.css';

function buildInitialState(defaultServiceId = '') {
  return {
    title: '',
    severity: 'sev2',
    serviceId: defaultServiceId,
    runbookId: '',
    assignee: '',
    author: getAuthorPreference(),
    updateServiceHealth: '',
    summary: '',
  };
}

export function DeclareIncidentModal({
  isOpen,
  onClose,
  services = [],
  runbooks = [],
  defaultServiceId = '',
  onCreated,
}) {
  const { showToast } = useToast();
  const formId = useId();
  const baseId = useId();

  const [form, setForm] = useState(() => buildInitialState(defaultServiceId));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitialState(defaultServiceId));
      setFieldErrors({});
      setFormError('');
    }
  }, [isOpen, defaultServiceId]);

  const { recommendedRunbooks, otherRunbooks } = useMemo(() => {
    const recommended = [];
    const others = [];
    for (const rb of runbooks) {
      if (form.serviceId && rb.serviceId === form.serviceId) {
        recommended.push(rb);
      } else {
        others.push(rb);
      }
    }
    return { recommendedRunbooks: recommended, otherRunbooks: others };
  }, [runbooks, form.serviceId]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError('');
  };

  const validate = () => {
    const errors = {};
    if (!form.title.trim() || form.title.trim().length < 3) {
      errors.title = 'Incident title must be at least 3 characters.';
    }
    if (!form.serviceId) {
      errors.serviceId = 'Please select an affected service.';
    }
    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    const payload = {
      title: form.title.trim(),
      severity: form.severity,
      serviceId: form.serviceId,
      summary: form.summary.trim(),
      assignee: form.assignee.trim(),
      author: form.author.trim() || 'On-Call Engineer',
    };
    if (form.runbookId) {
      payload.runbookId = form.runbookId;
    }
    if (form.updateServiceHealth) {
      payload.updateServiceHealth = form.updateServiceHealth;
    }

    setSubmitting(true);
    setFormError('');

    try {
      const created = await createIncident(payload);
      saveAuthorPreference(payload.author);
      showToast({
        title: `Incident ${created.incidentKey} declared`,
        message: created.title,
        variant: 'success',
      });
      onCreated?.(created);
      onClose?.();
    } catch (err) {
      const mapped = mapValidationErrors(err);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      }
      setFormError(err.message || 'Unable to declare incident.');
    } finally {
      setSubmitting(false);
    }
  };

  const footer = (
    <>
      <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
        Cancel
      </button>
      <button type="submit" form={formId} className="btn btn-danger" disabled={submitting}>
        {submitting ? 'Declaring…' : 'Declare Incident'}
      </button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Declare Incident"
      subtitle="Creates an open incident ticket, assigns a key, and logs the initial audit entry."
      size="md"
      disableClose={submitting}
      footer={footer}
    >
      <form id={formId} className="form-stack" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className={styles.errorBox} role="alert">
            {formError}
          </div>
        )}

        <div className="form-field">
          <label htmlFor={`${baseId}-title`} className="form-label form-label-required">
            Incident Title
          </label>
          <input
            id={`${baseId}-title`}
            name="title"
            type="text"
            className="form-control"
            autoFocus
            required
            value={form.title}
            onChange={(e) => setField('title', e.target.value)}
            placeholder="e.g., Stripe webhook 504 timeouts in production"
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? `${baseId}-title-err` : undefined}
          />
          {fieldErrors.title && (
            <p id={`${baseId}-title-err`} className="field-error" role="alert">
              {fieldErrors.title}
            </p>
          )}
        </div>

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor={`${baseId}-service`} className="form-label form-label-required">
              Affected Service
            </label>
            <select
              id={`${baseId}-service`}
              name="serviceId"
              className="form-control"
              required
              value={form.serviceId}
              onChange={(e) => setField('serviceId', e.target.value)}
              aria-invalid={Boolean(fieldErrors.serviceId)}
              aria-describedby={fieldErrors.serviceId ? `${baseId}-service-err` : undefined}
            >
              <option value="">Select service…</option>
              {services.map((svc) => (
                <option key={svc._id} value={svc._id}>
                  {svc.name} ({svc.healthStatus})
                </option>
              ))}
            </select>
            {fieldErrors.serviceId && (
              <p id={`${baseId}-service-err`} className="field-error" role="alert">
                {fieldErrors.serviceId}
              </p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor={`${baseId}-severity`} className="form-label form-label-required">
              Severity
            </label>
            <select
              id={`${baseId}-severity`}
              name="severity"
              className="form-control"
              value={form.severity}
              onChange={(e) => setField('severity', e.target.value)}
              aria-invalid={Boolean(fieldErrors.severity)}
              aria-describedby={fieldErrors.severity ? `${baseId}-sev-err` : undefined}
            >
              {INCIDENT_SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {SEVERITY_META[sev].label} — {SEVERITY_META[sev].title}
                </option>
              ))}
            </select>
            {fieldErrors.severity && (
              <p id={`${baseId}-sev-err`} className="field-error" role="alert">
                {fieldErrors.severity}
              </p>
            )}
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor={`${baseId}-runbook`} className="form-label">
              Attach Runbook (optional)
            </label>
            <select
              id={`${baseId}-runbook`}
              name="runbookId"
              className="form-control"
              value={form.runbookId}
              onChange={(e) => setField('runbookId', e.target.value)}
            >
              <option value="">None linked yet</option>
              {recommendedRunbooks.length > 0 && (
                <optgroup label="Recommended for Service">
                  {recommendedRunbooks.map((rb) => (
                    <option key={rb._id} value={rb._id}>
                      {rb.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {otherRunbooks.length > 0 && (
                <optgroup label={recommendedRunbooks.length > 0 ? 'Other Runbooks' : 'Runbooks'}>
                  {otherRunbooks.map((rb) => (
                    <option key={rb._id} value={rb._id}>
                      {rb.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor={`${baseId}-svc-health`} className="form-label">
              Update Service Health
            </label>
            <select
              id={`${baseId}-svc-health`}
              name="updateServiceHealth"
              className="form-control"
              value={form.updateServiceHealth}
              onChange={(e) => setField('updateServiceHealth', e.target.value)}
            >
              <option value="">Keep current health</option>
              <option value="degraded">Mark Degraded</option>
              <option value="outage">Mark Outage</option>
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor={`${baseId}-assignee`} className="form-label">
              Incident Commander / Assignee
            </label>
            <input
              id={`${baseId}-assignee`}
              name="assignee"
              type="text"
              className="form-control"
              value={form.assignee}
              onChange={(e) => setField('assignee', e.target.value)}
              placeholder="e.g., Saiful"
            />
          </div>

          <div className="form-field">
            <label htmlFor={`${baseId}-author`} className="form-label">
              Declared By
            </label>
            <input
              id={`${baseId}-author`}
              name="author"
              type="text"
              className="form-control"
              value={form.author}
              onChange={(e) => setField('author', e.target.value)}
              placeholder="On-Call Engineer"
            />
          </div>
        </div>

        <div className="form-field">
          <label htmlFor={`${baseId}-summary`} className="form-label">
            Impact Summary
          </label>
          <textarea
            id={`${baseId}-summary`}
            name="summary"
            rows={3}
            className="form-control"
            value={form.summary}
            onChange={(e) => setField('summary', e.target.value)}
            placeholder="Observed symptoms, affected customer flows, initial alert metrics..."
          />
        </div>
      </form>
    </Modal>
  );
}
