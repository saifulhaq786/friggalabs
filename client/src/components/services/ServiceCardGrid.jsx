import { Eye, Pencil, Trash2 } from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge.jsx';
import styles from './ServiceCardGrid.module.css';

export function ServiceCardGrid({ services = [], onInspect, onEdit, onDelete }) {
  return (
    <div className={styles.grid}>
      {services.map((service) => {
        const openCount = service.openIncidentCount ?? 0;
        const runbookCount = service.runbookCount ?? 0;

        return (
          <article key={service._id} className={styles.card}>
            <div className={styles.cardTop}>
              <div className={styles.nameWrap}>
                <button
                  type="button"
                  className={styles.nameBtn}
                  onClick={() => onInspect?.(service)}
                >
                  {service.name}
                </button>
                <span className={styles.slug}>{service.slug}</span>
              </div>
              <StatusBadge kind="health" value={service.healthStatus} />
            </div>

            <div className={styles.badges}>
              <StatusBadge kind="tier" value={service.tier} showDot={false} />
              <StatusBadge kind="neutral" value={service.environment} showDot={false} />
            </div>

            <p className={styles.description}>
              {service.description || 'No service description recorded.'}
            </p>

            <div className={styles.metaGrid}>
              <span>Owner: {service.owner}</span>
              <div className={styles.counts}>
                <span className={openCount > 0 ? styles.countActive : ''}>
                  {openCount} active {openCount === 1 ? 'incident' : 'incidents'}
                </span>
                <span>{runbookCount} runbooks</span>
              </div>
            </div>

            <div className={styles.actions}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onInspect?.(service)}
              >
                <Eye size={13} aria-hidden="true" />
                <span>Inspect</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label={`Edit ${service.name}`}
                onClick={() => onEdit?.(service)}
              >
                <Pencil size={13} aria-hidden="true" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label={`Delete ${service.name}`}
                onClick={() => onDelete?.(service)}
              >
                <Trash2 size={13} aria-hidden="true" />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
