import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import styles from './RunbookPreview.module.css';

/**
 * Safely renders runbook Markdown via `react-markdown` + `remark-gfm`.
 * When `interactive` is true, GFM `- [ ]` task checkboxes become clickable controls.
 */
export function RunbookPreview({ markdown = '', interactive = false, checkedMap = {}, onToggleStep }) {
  // Local counter reset on every render keeps React 18 StrictMode renders pure.
  let checkboxIdx = 0;

  const components = interactive
    ? {
        input({ type, checked, ...rest }) {
          if (type !== 'checkbox') {
            return <input type={type} {...rest} />;
          }
          const currentIndex = checkboxIdx++;
          const isChecked = Boolean(checkedMap[currentIndex] ?? checked);
          return (
            <input
              type="checkbox"
              checked={isChecked}
              aria-label={`Checklist step ${currentIndex + 1}`}
              onChange={() => onToggleStep?.(currentIndex)}
            />
          );
        },
      }
    : undefined;

  return (
    <div className={`${styles.wrap} markdown-body`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
