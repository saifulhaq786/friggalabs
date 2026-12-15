import { Link } from 'react-router-dom';
import {
  formatElapsedDuration,
  formatRelativeTime,
  formatTimestamp,
} from '../../utils/formatters.js';
import { StatusBadge } from '../common/StatusBadge.jsx';
import styles from './IncidentTable.module.css';

export function IncidentTable({ incidents = [] }) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Key</th>
            <th>Severity</th>
            <th>Incident</th>
            <th>Service</th>
            <th>Status</th>
            <th>Assignee</th>
            <th>Started / Duration</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((inc) => {
            const serviceName = inc.service?.name || 'Unknown Service';
            return (
              <tr key={inc._id}>
                <td>
                  <Link to={`/incidents/${inc._id}`} className={styles.keyLink}>
                    {inc.incidentKey}
                  </Link>
                </td>
                <td>
                  <StatusBadge kind="severity" value={inc.severity} />
                </td>
                <td>
                  <Link to={`/incidents/${inc._id}`} className={styles.titleLink}>
                    {inc.title}
                  </Link>
                  {inc.summary && <div className={styles.summarySnippet}>{inc.summary}</div>}
                </td>
                <td>
                  <span className={styles.serviceCell}>
                    <span>{serviceName}</span>
                    {inc.service?.healthStatus && inc.service.healthStatus !== 'operational' && (
                      <StatusBadge kind="health" value={inc.service.healthStatus} />
                    )}
                  </span>
                </td>
                <td>
                  <StatusBadge kind="status" value={inc.status} />
                </td>
                <td className={!inc.assignee ? styles.muted : ''}>
                  {inc.assignee || 'Unassigned'}
                </td>
                <td className={styles.durationCell} title={formatTimestamp(inc.startedAt)}>
                  <span>{formatRelativeTime(inc.startedAt)}</span>
                  <span className={styles.durationSub}>
                    {inc.status === 'resolved'
                      ? `Resolved in ${formatElapsedDuration(inc.startedAt, inc.resolvedAt)}`
                      : `Elapsed ${formatElapsedDuration(inc.startedAt)}`}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
