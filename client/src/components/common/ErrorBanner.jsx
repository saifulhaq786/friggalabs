import { AlertCircle, RefreshCw } from 'lucide-react';
import styles from './ErrorBanner.module.css';

export function ErrorBanner({ error, title = 'Failed to load data', onRetry, className = '' }) {
  if (!error) return null;
  const message = typeof error === 'string' ? error : error.message || 'Unexpected error';
  const code = typeof error === 'object' ? error.code : null;

  return (
    <div className={`${styles.banner} ${className}`} role="alert">
      <div className={styles.left}>
        <AlertCircle size={16} className={styles.icon} aria-hidden="true" />
        <div>
          <div className={styles.title}>{title}</div>
          <div className={styles.meta}>
            {message}
            {code ? ` (${code})` : ''}
          </div>
        </div>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={13} aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
