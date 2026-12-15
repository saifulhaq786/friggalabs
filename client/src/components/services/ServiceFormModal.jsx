import { useEffect, useId, useState } from 'react';
import { mapValidationErrors } from '../../api/client.js';
import { createService, updateService } from '../../api/services.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  SERVICE_ENVIRONMENTS,
  SERVICE_HEALTH_STATUSES,
  SERVICE_TIERS,
} from '../../utils/incidentRules.js';
import { Modal } from '../common/Modal.jsx';
import styles from './ServiceFormModal.module.css';

function buildInitialState(service) {
  return {
    name: service?.name || '',
    slug: service?.slug || '',
    owner: service?.owner || '',
    tier: service?.tier || 'medium',
    environment: service?.environment || 'production',
    healthStatus: service?.healthStatus || 'operational',
    description: service?.description || '',
  };
}

export function ServiceFormModal({ isOpen, onClose, service = null, onSaved }) {
  const isEditing = Boolean(service?._id);
  const { showToast } = useToast();
  const formId = useId();
  const baseId = useId();

  const [form, setForm] = useState(() => buildInitialState(service));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitialState(service));
      setFieldErrors({});
      setFormError('');
    }
  }, [isOpen, service]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError('');
  };

  const validate = () => {
    const errors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      errors.name = 'Service name must be at least 2 characters.';
    }
    if (!form.owner.trim()) {
      errors.owner = 'Owner team or engineer is required.';
    }
    if (form.slug.trim() && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim().toLowerCase())) {
      errors.slug = 'Slug must use lowercase letters, numbers, and hyphens only.';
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
      name: form.name.trim(),
      owner: form.owner.trim(),
      tier: form.tier,
      environment: form.environment,
      healthStatus: form.healthStatus,
      description: form.description.trim(),
    };
    if (form.slug.trim()) {
      payload.slug = form.slug.trim().toLowerCase();
    }

    setSubmitting(true);
    setFormError('');

    try {
      const saved = isEditing
        ? await updateService(service._id, payload)
        : await createService(payload);

      showToast({
        title: isEditing ? 'Service updated' : 'Service registered',
        message: saved.name,
        variant: 'success',
      });
      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      const mapped = mapValidationErrors(err);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      }
      setFormError(err.message || 'Unable to save service.');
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
        {submitting ? 'Saving…' : isEditing ? 'Save Service' : 'Register Service'}
      </button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Service: ${service.name}` : 'Register Service'}
      subtitle="Track ownership, criticality tier, and live operational health."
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

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor={`${baseId}-name`} className="form-label form-label-required">
              Service Name
            </label>
            <input
              id={`${baseId}-name`}
              name="name"
              type="text"
              className="form-control"
              autoFocus
              required
              value={form.name}
              onChange={(e) => setField('name', e.target.value)}
              placeholder="e.g., Checkout API"
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? `${baseId}-name-err` : undefined}
            />
            {fieldErrors.name && (
              <p id={`${baseId}-name-err`} className="field-error" role="alert">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor={`${baseId}-owner`} className="form-label form-label-required">
              Owner
            </label>
            <input
              id={`${baseId}-owner`}
              name="owner"
              type="text"
              className="form-control"
              required
              value={form.owner}
              onChange={(e) => setField('owner', e.target.value)}
              placeholder="e.g., Payments Platform"
              aria-invalid={Boolean(fieldErrors.owner)}
              aria-describedby={fieldErrors.owner ? `${baseId}-owner-err` : undefined}
            />
            {fieldErrors.owner && (
              <p id={`${baseId}-owner-err`} className="field-error" role="alert">
                {fieldErrors.owner}
              </p>
            )}
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor={`${baseId}-tier`} className="form-label">
              Criticality Tier
            </label>
            <select
              id={`${baseId}-tier`}
              name="tier"
              className="form-control"
              value={form.tier}
              onChange={(e) => setField('tier', e.target.value)}
            >
              {SERVICE_TIERS.map((t) => (
                <option key={t} value={t}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor={`${baseId}-health`} className="form-label">
              Health Status
            </label>
            <select
              id={`${baseId}-health`}
              name="healthStatus"
              className="form-control"
              value={form.healthStatus}
              onChange={(e) => setField('healthStatus', e.target.value)}
            >
              {SERVICE_HEALTH_STATUSES.map((h) => (
                <option key={h} value={h}>
                  {h.charAt(0).toUpperCase() + h.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor={`${baseId}-env`} className="form-label">
              Environment
            </label>
            <select
              id={`${baseId}-env`}
              name="environment"
              className="form-control"
              value={form.environment}
              onChange={(e) => setField('environment', e.target.value)}
            >
              {SERVICE_ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {env.charAt(0).toUpperCase() + env.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor={`${baseId}-slug`} className="form-label">
              Slug (optional)
            </label>
            <input
              id={`${baseId}-slug`}
              name="slug"
              type="text"
              className="form-control mono"
              value={form.slug}
              onChange={(e) => setField('slug', e.target.value)}
              placeholder="auto-generated if blank"
              aria-invalid={Boolean(fieldErrors.slug)}
              aria-describedby={fieldErrors.slug ? `${baseId}-slug-err` : undefined}
            />
            {fieldErrors.slug && (
              <p id={`${baseId}-slug-err`} className="field-error" role="alert">
                {fieldErrors.slug}
              </p>
            )}
          </div>
        </div>

        <div className="form-field">
          <label htmlFor={`${baseId}-desc`} className="form-label">
            Description
          </label>
          <textarea
            id={`${baseId}-desc`}
            name="description"
            rows={3}
            className="form-control"
            value={form.description}
            onChange={(e) => setField('description', e.target.value)}
            placeholder="Primary responsibilities, dependencies, and SLA notes..."
          />
        </div>
      </form>
    </Modal>
  );
}
