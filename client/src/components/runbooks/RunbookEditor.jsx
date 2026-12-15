import { useRef, useState } from 'react';
import { CheckSquare, Code, MessageSquareQuote } from 'lucide-react';
import { RunbookPreview } from './RunbookPreview.jsx';
import styles from './RunbookEditor.module.css';

const SNIPPETS = {
  checklist: '\n- [ ] Verify service health metrics\n- [ ] Check recent deployments\n',
  code: '\n```bash\nkubectl get pods -n production\n```\n',
  callout: '\n> **Warning:** Confirm traffic drain before restarting workers.\n',
};

/**
 * Split write/live-preview Markdown editor for operational runbooks.
 */
export function RunbookEditor({
  id,
  name = 'stepsMarkdown',
  value,
  onChange,
  error,
  errorId,
}) {
  const [viewMode, setViewMode] = useState('split');
  const textareaRef = useRef(null);

  const insertSnippet = (snippet) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value || ''}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = `${value.slice(0, start)}${snippet}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + snippet.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <div className={`${styles.editorShell} ${error ? styles.editorShellError : ''}`}>
      <div className={styles.toolbar}>
        <div className={styles.snippets}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => insertSnippet(SNIPPETS.checklist)}
          >
            <CheckSquare size={13} aria-hidden="true" />
            <span>+ Checklist</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => insertSnippet(SNIPPETS.code)}
          >
            <Code size={13} aria-hidden="true" />
            <span>+ Code Block</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => insertSnippet(SNIPPETS.callout)}
          >
            <MessageSquareQuote size={13} aria-hidden="true" />
            <span>+ Callout</span>
          </button>
        </div>

        <div className={styles.modeTabs} role="group" aria-label="Editor layout">
          {['split', 'write', 'preview'].map((mode) => (
            <button
              key={mode}
              type="button"
              className={`btn btn-sm ${viewMode === mode ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setViewMode(mode)}
            >
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className={`${styles.panes} ${viewMode !== 'split' ? styles.panesSingle : ''}`}>
        {viewMode !== 'preview' && (
          <textarea
            ref={textareaRef}
            id={id}
            name={name}
            className={styles.textarea}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={'## Triage Steps\n\n- [ ] Check error rate in telemetry\n- [ ] Run diagnostic query'}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            required
          />
        )}
        {viewMode !== 'write' && (
          <div className={styles.previewPane}>
            <RunbookPreview markdown={value || '*Preview will appear here…*'} />
          </div>
        )}
      </div>
    </div>
  );
}
