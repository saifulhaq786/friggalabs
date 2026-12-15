import { Modal } from './Modal.jsx';
import styles from './ConfirmDialog.module.css';

/**
 * Confirmation dialog built atop native `<dialog>` with safe `autoFocus` on Cancel.
 */
export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  errorMessage = '',
  detailsContent = null,
  hideConfirm = false,
  onConfirm,
  onCancel,
}) {
  const footer = (
    <>
      <button
        type="button"
        className="btn btn-secondary"
        autoFocus
        disabled={loading}
        onClick={onCancel}
      >
        {cancelLabel}
      </button>
      {!hideConfirm && (
        <button
          type="button"
          className={`btn ${variant === 'danger' ? 'btn-danger' : 'btn-primary'}`}
          disabled={loading}
          onClick={onConfirm}
        >
          {loading ? 'Processing…' : confirmLabel}
        </button>
      )}
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      title={title}
      size="sm"
      disableClose={loading}
      footer={footer}
    >
      {description && <p className={styles.description}>{description}</p>}
      {errorMessage && (
        <div className={styles.alertBox} role="alert">
          {errorMessage}
        </div>
      )}
      {detailsContent && <div className={styles.details}>{detailsContent}</div>}
    </Modal>
  );
}
