/**
 * Extracts GFM checklist task items (`- [ ] ...` or `- [x] ...`) outside fenced code blocks.
 */
export function extractChecklistSteps(markdown = '') {
  if (!markdown || typeof markdown !== 'string') return [];

  const lines = markdown.split(/\r?\n/);
  const steps = [];
  let inCodeFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;

    const match = line.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.+)$/);
    if (match) {
      steps.push({
        index: steps.length,
        defaultChecked: match[1].toLowerCase() === 'x',
        text: match[2].trim(),
      });
    }
  }

  return steps;
}

/**
 * Formats extracted checklist steps (or full markdown fallback) for clipboard export.
 */
export function formatChecklistForCopy(title, steps = [], checkedMap = {}, fallbackMarkdown = '') {
  if (steps.length === 0) {
    return title ? `# ${title}\n\n${fallbackMarkdown}` : fallbackMarkdown;
  }

  const lines = steps.map((step, index) => {
    const isChecked = Boolean(checkedMap[index] ?? step.defaultChecked);
    return `- [${isChecked ? 'x' : ' '}] ${step.text}`;
  });

  return title ? `# ${title}\n\n${lines.join('\n')}` : lines.join('\n');
}
