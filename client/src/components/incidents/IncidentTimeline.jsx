import { useId, useState } from 'react';
import { ArrowRight, BookCheck, GitCommitHorizontal, MessageSquare, Send } from 'lucide-react';
import { appendIncidentTimeline } from '../../api/incidents.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatRelativeTime, formatTimestamp } from '../../utils/formatters.js';
import { getAuthorPreference, saveAuthorPreference } from '../../utils/incidentRules.js';
import { StatusBadge } from '../common/StatusBadge.jsx';
import styles from './IncidentTimeline.module.css';

export function IncidentTimeline({ incident, onUpdated }) {
  const { showToast } = useToast();
  const baseId = useId();
  const [author, setAuthor] = useState(() => getAuthorPreference());
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const entries = Array.isArray(incident.timeline) ? incident.timeline : [];

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!message.trim()) {
      setError('Please enter a timeline update message.');
      return;
    }

    const cleanAuthor = author.trim() || 'On-Call Engineer';
    setSubmitting(true);
    setError('');

    try {
      const updated = await appendIncidentTimeline(incident._id, {
        type: 'note',
        author: cleanAuthor,
        message: message.trim(),
      });
      saveAuthorPreference(cleanAuthor);
      setMessage('');
      showToast({ title: 'Timeline note added', variant: 'success' });
      onUpdated?.(updated);
    } catch (err) {
      setError(err.message || 'Unable to post timeline update.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className={styles.card} aria-label="Incident audit timeline">
      <div className={styles.header}>
        <h2 className={styles.title}>Audit Timeline</h2>
        <span className={styles.count}>
          {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      <ol className={styles.list}>
        {entries.map((entry, idx) => {
          const isStatus = entry.type === 'status_change';
          const isRunbook = entry.type === 'runbook_applied';
          const Icon = isStatus
            ? GitCommitHorizontal
            : isRunbook
              ? BookCheck
              : MessageSquare;
          const toneClass = isStatus
            ? styles.itemStatus
            : isRunbook
              ? styles.itemRunbook
              : styles.itemNote;

          return (
            <li key={entry._id || idx} className={`${styles.item} ${toneClass}`}>
              <Icon size={16} className={styles.icon} aria-hidden="true" />
              <div className={styles.body}>
                <div className={styles.metaRow}>
                  <span className={styles.author}>{entry.author}</span>
                  <time
                    className={styles.time}
                    dateTime={entry.createdAt}
                    title={formatTimestamp(entry.createdAt)}
                  >
                    {formatRelativeTime(entry.createdAt)} · {formatTimestamp(entry.createdAt)}
                  </time>
                </div>
                <p className={styles.message}>{entry.message}</p>
                {isStatus && entry.meta?.toStatus && (
                  <div className={styles.transitionMeta}>
                    {entry.meta.fromStatus && (
                      <>
                        <StatusBadge kind="status" value={entry.meta.fromStatus} />
                        <ArrowRight size={12} aria-hidden="true" />
                      </>
                    )}
                    <StatusBadge kind="status" value={entry.meta.toStatus} />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <form className={styles.composer} onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor={`${baseId}-message`} className="form-label">
            Add Timeline Update
          </label>
          <textarea
            id={`${baseId}-message`}
            name="message"
            rows={2}
            className="form-control"
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              setError('');
            }}
            placeholder="Share triage findings, mitigation progress, or customer impact notes…"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${baseId}-err` : undefined}
          />
          {error && (
            <p id={`${baseId}-err`} className="field-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className={styles.composerRow}>
          <div className={`form-field ${styles.authorField}`}>
            <label htmlFor={`${baseId}-author`} className="form-label">
              Author
            </label>
            <input
              id={`${baseId}-author`}
              name="author"
              type="text"
              className="form-control"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="On-Call Engineer"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <Send size={13} aria-hidden="true" />
            <span>{submitting ? 'Posting…' : 'Post Note'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
