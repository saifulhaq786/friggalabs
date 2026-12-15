import styles from './Skeleton.module.css';

export function SkeletonBlock({ width = '100%', height = 16, className = '' }) {
  return (
    <div
      className={`${styles.block} ${className}`}
      style={{ width, height: typeof height === 'number' ? `${height}px` : height }}
      aria-hidden="true"
    />
  );
}

export function SkeletonRows({ count = 4, height = 44 }) {
  return (
    <div className={styles.rows} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, index) => (
        <SkeletonBlock key={index} height={height} />
      ))}
    </div>
  );
}
