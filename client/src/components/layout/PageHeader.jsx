import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import styles from './PageHeader.module.css';

/**
 * Consistent page header with optional back link, title, subtitle, and right actions.
 */
export function PageHeader({ title, subtitle, backTo, backLabel, actions }) {
  return (
    <div className={styles.header}>
      <div className={styles.left}>
        {backTo && (
          <Link to={backTo} className={styles.breadcrumb}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>{backLabel || 'Back'}</span>
          </Link>
        )}
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
