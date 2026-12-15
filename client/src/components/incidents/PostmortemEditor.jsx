import { useEffect, useId, useState } from 'react';
import { Copy, Download, Plus, Save, Trash2 } from 'lucide-react';
import { downloadIncidentPostmortem, updateIncident } from '../../api/incidents.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatPostmortemMarkdown } from '../../utils/markdownChecklist.js';
import styles from './PostmortemEditor.module.css';

function normalizeActionItems(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    text: item?.text || '',
    owner: item?.owner || '',
    done: Boolean(item?.done),
  }));
}

export function PostmortemEditor({ incident, onUpdated }) {
  const { showToast } = useToast();
  const baseId = useId();
  const [rootCause, setRootCause] = useState(incident.rootCause || '');
  const [actionItems, setActionItems] = useState(() =>
    normalizeActionItems(incident.actionItems)
  );
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setRootCause(incident.rootCause || '');
    setActionItems(normalizeActionItems(incident.actionItems));
    setError('');
  }, [incident._id, incident.rootCause, incident.actionItems]);

  const isHighlighted = incident.status === 'mitigated' || incident.status === 'resolved';

  const handleAddItem = () => {
    setActionItems((prev) => [...prev, { text: '', owner: '', done: false }]);
  };

  const handleItemChange = (index, key, value) => {
    setActionItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [key]: value } : item))
    );
    setError('');
  };

  const handleRemoveItem = (index) => {
    setActionItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleCopyMarkdown = async () => {
    const markdown = formatPostmortemMarkdown(incident, rootCause, actionItems);
    try {
      await navigator.clipboard.writeText(markdown);
      showToast({ title: 'Postmortem Markdown copied', variant: 'success' });
    } catch {
      showToast({
        title: 'Copy failed',
        message: 'Clipboard access was blocked by the browser.',
        variant: 'error',
      });
    }
  };

  const handleDownloadMarkdown = async () => {
    setDownloading(true);
    setError('');
    try {
      // Download exports the saved server postmortem. Copy above formats the local draft.
      const { blob, filename } = await downloadIncidentPostmortem(
        incident._id,
        `${incident.incidentKey}-postmortem.md`
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      showToast({ title: 'Postmortem .md downloaded', variant: 'success' });
    } catch (err) {
      const message = err?.message || 'Unable to download postmortem.';
      setError(message);
      showToast({ title: 'Download failed', message, variant: 'error' });
    } finally {
      setDownloading(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();

    const cleanedItems = [];
    for (const item of actionItems) {
      const text = item.text.trim();
      const owner = item.owner.trim();
      if (!text && !owner) continue;
      if (!text) {
        setError('Each action item with an owner must include a description.');
        return;
      }
      cleanedItems.push({ text, owner, done: Boolean(item.done) });
    }

    setSaving(true);
    setError('');

    try {
      const updated = await updateIncident(incident._id, {
        rootCause: rootCause.trim(),
        actionItems: cleanedItems,
      });
      showToast({ title: 'Postmortem saved', variant: 'success' });
      onUpdated?.(updated);
    } catch (err) {
      setError(err.message || 'Unable to save postmortem.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      className={`${styles.card} ${isHighlighted ? styles.highlighted : ''}`}
      aria-label="Postmortem and root cause editor"
    >
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Postmortem &amp; Root Cause</h2>
          <p className={styles.subtitle}>
            {isHighlighted
              ? 'Capture the verified root cause and follow-up remediation tasks.'
              : 'Record findings and follow-up action items as they emerge.'}
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleDownloadMarkdown}
            disabled={downloading}
          >
            <Download size={13} aria-hidden="true" />
            <span>{downloading ? 'Downloading…' : 'Download .md'}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleCopyMarkdown}
          >
            <Copy size={13} aria-hidden="true" />
            <span>Copy Postmortem</span>
          </button>
        </div>
      </div>

      <form className="form-stack" onSubmit={handleSave} noValidate>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-field">
          <label htmlFor={`${baseId}-root-cause`} className="form-label">
            Root Cause Summary
          </label>
          <textarea
            id={`${baseId}-root-cause`}
            name="rootCause"
            rows={3}
            className="form-control"
            value={rootCause}
            onChange={(e) => setRootCause(e.target.value)}
            placeholder="Describe the underlying trigger, contributing factors, and resolution fix..."
          />
        </div>

        <div>
          <div className={styles.itemsHeader}>
            <span className="form-label">Follow-up Action Items</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleAddItem}
            >
              <Plus size={13} aria-hidden="true" />
              <span>Add Action Item</span>
            </button>
          </div>

          {actionItems.length === 0 ? (
            <p className="form-hint">No follow-up action items added yet.</p>
          ) : (
            <div className={styles.itemList}>
              {actionItems.map((item, idx) => (
                <div key={idx} className={styles.itemRow}>
                  <input
                    type="checkbox"
                    name={`actionItemDone-${idx}`}
                    aria-label={`Mark action item ${idx + 1} done`}
                    className={styles.checkbox}
                    checked={Boolean(item.done)}
                    onChange={(e) => handleItemChange(idx, 'done', e.target.checked)}
                  />
                  <input
                    type="text"
                    name={`actionItemText-${idx}`}
                    aria-label={`Action item ${idx + 1} description`}
                    className="form-control"
                    value={item.text}
                    onChange={(e) => handleItemChange(idx, 'text', e.target.value)}
                    placeholder="Action item description…"
                  />
                  <input
                    type="text"
                    name={`actionItemOwner-${idx}`}
                    aria-label={`Action item ${idx + 1} owner`}
                    className="form-control"
                    value={item.owner}
                    onChange={(e) => handleItemChange(idx, 'owner', e.target.value)}
                    placeholder="Owner"
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Remove action item ${idx + 1}`}
                    onClick={() => handleRemoveItem(idx)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={styles.footerRow}>
          <span className="form-hint">
            Saved directly to MongoDB on the incident record.
          </span>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
            <Save size={13} aria-hidden="true" />
            <span>{saving ? 'Saving…' : 'Save Postmortem'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
