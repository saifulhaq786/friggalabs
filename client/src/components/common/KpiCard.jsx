import { SkeletonBlock } from './Skeleton.jsx';
import styles from './KpiCard.module.css';

export function KpiCard({ label, value, subtext, icon: Icon, tone = 'default', loading = false }) {
  const iconToneClass =
    tone === 'danger'
      ? styles.iconDanger
      : tone === 'warn'
        ? styles.iconWarn
        : tone === 'ok'
          ? styles.iconOk
          : '';

  return (
    <div className={styles.card}>
      <div className={styles.top}>
        <span className={styles.label}>{label}</span>
        {Icon && (
          <span className={`${styles.iconBox} ${iconToneClass}`}>
            <Icon size={16} aria-hidden="true" />
          </span>
        )}
      </div>
      {loading ? (
        <>
          <SkeletonBlock width="56%" height={30} />
          <SkeletonBlock width="78%" height={14} />
        </>
      ) : (
        <>
          <div className={styles.value}>{value}</div>
          {subtext && <div className={styles.subtext}>{subtext}</div>}
        </>
      )}
    </div>
  );
}
