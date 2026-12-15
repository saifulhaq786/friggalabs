import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteService } from '../../api/services.js';
import { useToast } from '../../context/ToastContext.jsx';
import { ConfirmDialog } from '../common/ConfirmDialog.jsx';
import styles from './ServiceDeleteDialog.module.css';

/**
 * Handles service deletion and surfaces 409 safe-delete guards cleanly.
 */
export function ServiceDeleteDialog({ service, isOpen, onClose, onDeleted }) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [guardError, setGuardError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setGuardError(null);
      setLoading(false);
    }
  }, [isOpen, service?._id]);

  if (!service) {
    return (
      <ConfirmDialog
        isOpen={false}
        title="Delete Service"
        onCancel={onClose}
        onConfirm={() => {}}
      />
    );
  }

  const isActiveBlocked = guardError?.code === 'SERVICE_HAS_ACTIVE_INCIDENTS';
  const isResolvedGuard = guardError?.code === 'SERVICE_HAS_RESOLVED_INCIDENTS';
  const resolvedCount = guardError?.details?.resolvedIncidentCount ?? 0;
  const incidentKeys = Array.isArray(guardError?.details?.incidentKeys)
    ? guardError.details.incidentKeys
    : [];

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const result = await deleteService(service._id, { cascade: isResolvedGuard });
      showToast({
        title: 'Service deleted',
        message: `${service.name} removed (${result.unlinkedRunbooksCount ?? 0} runbooks unlinked).`,
        variant: 'success',
      });
      onDeleted?.(result);
      onClose?.();
    } catch (err) {
      setGuardError(err);
    } finally {
      setLoading(false);
    }
  };

  let detailsContent = null;
  if (isActiveBlocked) {
    detailsContent = (
      <div>
        {incidentKeys.length > 0 && (
          <div className={styles.keyRow}>
            {incidentKeys.map((key) => (
              <span key={key} className={styles.keyPill}>
                {key}
              </span>
            ))}
          </div>
        )}
        <Link
          to={`/incidents?serviceId=${service._id}&status=open,investigating,mitigated`}
          className={styles.actionLink}
          onClick={onClose}
        >
          View active incidents for {service.name} →
        </Link>
      </div>
    );
  } else if (isResolvedGuard) {
    detailsContent = (
      <p className="form-hint">
        Confirming again will delete {service.name} and {resolvedCount} resolved{' '}
        {resolvedCount === 1 ? 'incident' : 'incidents'}. Linked runbooks will stay in the library
        as Global / Unassigned.
      </p>
    );
  }

  return (
    <ConfirmDialog
      isOpen={isOpen}
      title={`Delete ${service.name}?`}
      description={
        isResolvedGuard
          ? `This service has ${resolvedCount} resolved historical ${
              resolvedCount === 1 ? 'incident' : 'incidents'
            }.`
          : 'This removes the service from the catalog. Any linked runbooks will remain as Global / Unassigned.'
      }
      confirmLabel={
        isResolvedGuard
          ? `Delete Service & ${resolvedCount} Resolved`
          : 'Delete Service'
      }
      cancelLabel={isActiveBlocked ? 'Close' : 'Cancel'}
      loading={loading}
      errorMessage={guardError?.message || ''}
      detailsContent={detailsContent}
      hideConfirm={isActiveBlocked}
      onConfirm={handleConfirm}
      onCancel={onClose}
    />
  );
}
