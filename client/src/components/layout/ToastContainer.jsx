import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import styles from './ToastContainer.module.css';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className={styles.container} aria-live="polite" aria-relevant="additions">
      {toasts.map((toast) => {
        const isError = toast.variant === 'error';
        const isSuccess = toast.variant === 'success';
        const variantClass = isError
          ? styles.toastError
          : isSuccess
            ? styles.toastSuccess
            : styles.toastInfo;
        const Icon = isError ? AlertCircle : isSuccess ? CheckCircle2 : Info;
        const iconClass = isError
          ? styles.iconError
          : isSuccess
            ? styles.iconSuccess
            : styles.iconInfo;

        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            className={`${styles.toast} ${variantClass}`}
          >
            <Icon size={16} className={`${styles.icon} ${iconClass}`} aria-hidden="true" />
            <div className={styles.content}>
              <div className={styles.title}>{toast.title}</div>
              {toast.message && <div className={styles.message}>{toast.message}</div>}
            </div>
            <button
              type="button"
              className={styles.closeBtn}
              aria-label="Dismiss notification"
              onClick={() => dismissToast(toast.id)}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
