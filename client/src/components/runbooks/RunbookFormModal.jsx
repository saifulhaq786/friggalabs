import { useEffect, useId, useState } from 'react';
import { mapValidationErrors } from '../../api/client.js';
import { createRunbook, updateRunbook } from '../../api/runbooks.js';
import { useToast } from '../../context/ToastContext.jsx';
import { CATEGORY_LABELS, RUNBOOK_CATEGORIES } from '../../utils/incidentRules.js';
import { Modal } from '../common/Modal.jsx';
import { RunbookEditor } from './RunbookEditor.jsx';
import styles from './RunbookFormModal.module.css';

const DEFAULT_MARKDOWN = `## Diagnosis

- [ ] Inspect recent deploys and error logs
- [ ] Verify dependency saturation and connection pools

## Mitigation

- [ ] Apply safe rollback or scale capacity
`;

function buildInitialState(runbook) {
  return {
    title: runbook?.title || '',
    category: runbook?.category || 'incident-response',
    serviceId: runbook?.serviceId || '',
    estimatedMinutes: String(runbook?.estimatedMinutes ?? 15),
    tagsInput: Array.isArray(runbook?.tags) ? runbook.tags.join(', ') : '',
    stepsMarkdown: runbook?.stepsMarkdown || DEFAULT_MARKDOWN,
  };
}

export function RunbookFormModal({ isOpen, onClose, runbook = null, services = [], onSaved }) {
  const isEditing = Boolean(runbook?._id);
  const { showToast } = useToast();
  const formId = useId();
  const baseId = useId();

  const [form, setForm] = useState(() => buildInitialState(runbook));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitialState(runbook));
      setFieldErrors({});
      setFormError('');
    }
  }, [isOpen, runbook]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError('');
  };

  const validate = () => {
    const errors = {};
    if (!form.title.trim() || form.title.trim().length < 3) {
      errors.title = 'Title must be at least 3 characters.';
    }
    const mins = Number(form.estimatedMinutes);
    if (!Number.isFinite(mins) || mins < 1 || mins > 1440) {
      errors.estimatedMinutes = 'Estimated minutes must be between 1 and 1440.';
    }
    if (!form.stepsMarkdown.trim() || form.stepsMarkdown.trim().length < 10) {
      errors.stepsMarkdown = 'Runbook steps Markdown must be at least 10 characters.';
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

    const tags = Array.from(
      new Set(
        form.tagsInput
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      )
    ).slice(0, 10);

    const payload = {
      title: form.title.trim(),
      category: form.category,
      serviceId: form.serviceId ? form.serviceId : null,
      estimatedMinutes: Math.round(Number(form.estimatedMinutes)),
      tags,
      stepsMarkdown: form.stepsMarkdown,
    };

    setSubmitting(true);
    setFormError('');

    try {
      const saved = isEditing
        ? await updateRunbook(runbook._id, payload)
        : await createRunbook(payload);

      showToast({
        title: isEditing ? 'Runbook updated' : 'Runbook created',
        message: saved.title,
        variant: 'success',
      });
      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      const mapped = mapValidationErrors(err);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      }
      setFormError(err.message || 'Unable to save runbook.');
    } finally {
      setSubmitting(false);
    }
  };

  const footer = (
    <>
      <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
        Cancel
      </button>
      <button type="submit" form={formId} className="btn btn-primary" disabled={submitting}>
        {submitting ? 'Saving…' : isEditing ? 'Save Changes' : 'Create Runbook'}
      </button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Runbook: ${runbook.title}` : 'Create Operational Runbook'}
      subtitle="Write Markdown instructions with GFM `- [ ]` steps for interactive triage checklists."
      size="lg"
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
            Runbook Title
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
            placeholder="e.g., Redis Connection Pool Exhaustion Recovery"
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
            <label htmlFor={`${baseId}-category`} className="form-label">
              Category
            </label>
            <select
              id={`${baseId}-category`}
              name="category"
              className="form-control"
              value={form.category}
              onChange={(e) => setField('category', e.target.value)}
            >
              {RUNBOOK_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat] || cat}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor={`${baseId}-service`} className="form-label">
              Linked Service
            </label>
            <select
              id={`${baseId}-service`}
              name="serviceId"
              className="form-control"
              value={form.serviceId}
              onChange={(e) => setField('serviceId', e.target.value)}
              aria-invalid={Boolean(fieldErrors.serviceId)}
              aria-describedby={fieldErrors.serviceId ? `${baseId}-service-err` : undefined}
            >
              <option value="">Global / Unassigned</option>
              {services.map((svc) => (
                <option key={svc._id} value={svc._id}>
                  {svc.name} ({svc.tier})
                </option>
              ))}
            </select>
            {fieldErrors.serviceId && (
              <p id={`${baseId}-service-err`} className="field-error" role="alert">
                {fieldErrors.serviceId}
              </p>
            )}
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor={`${baseId}-minutes`} className="form-label">
              Estimated Minutes
            </label>
            <input
              id={`${baseId}-minutes`}
              name="estimatedMinutes"
              type="number"
              min={1}
              max={1440}
              className="form-control"
              value={form.estimatedMinutes}
              onChange={(e) => setField('estimatedMinutes', e.target.value)}
              aria-invalid={Boolean(fieldErrors.estimatedMinutes)}
              aria-describedby={fieldErrors.estimatedMinutes ? `${baseId}-minutes-err` : undefined}
            />
            {fieldErrors.estimatedMinutes && (
              <p id={`${baseId}-minutes-err`} className="field-error" role="alert">
                {fieldErrors.estimatedMinutes}
              </p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor={`${baseId}-tags`} className="form-label">
              Tags (comma-separated)
            </label>
            <input
              id={`${baseId}-tags`}
              name="tags"
              type="text"
              className="form-control"
              value={form.tagsInput}
              onChange={(e) => setField('tagsInput', e.target.value)}
              placeholder="e.g., redis, timeout, prod"
            />
          </div>
        </div>

        <div className="form-field">
          <label htmlFor={`${baseId}-markdown`} className="form-label form-label-required">
            Steps (Markdown)
          </label>
          <RunbookEditor
            id={`${baseId}-markdown`}
            name="stepsMarkdown"
            value={form.stepsMarkdown}
            onChange={(val) => setField('stepsMarkdown', val)}
            error={fieldErrors.stepsMarkdown}
            errorId={`${baseId}-markdown-err`}
          />
          {fieldErrors.stepsMarkdown && (
            <p id={`${baseId}-markdown-err`} className="field-error" role="alert">
              {fieldErrors.stepsMarkdown}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}
