import { useCallback, useEffect, useMemo, useState } from 'react';

function readStoredMap(storageKey) {
  if (!storageKey) return {};
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStoredMap(storageKey, map) {
  if (!storageKey) return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

/**
 * Persists per-incident runbook checklist ticks in localStorage.
 */
export function useChecklistState(scopeId, runbookId, steps = []) {
  const storageKey =
    scopeId && runbookId ? `opsledger:checklist:${scopeId}:${runbookId}` : null;

  const [checkedMap, setCheckedMap] = useState(() => readStoredMap(storageKey));

  useEffect(() => {
    setCheckedMap(readStoredMap(storageKey));
  }, [storageKey]);

  const toggleStep = useCallback(
    (stepIndex) => {
      setCheckedMap((prev) => {
        const current = Boolean(prev[stepIndex] ?? steps[stepIndex]?.defaultChecked);
        const next = { ...prev, [stepIndex]: !current };
        writeStoredMap(storageKey, next);
        return next;
      });
    },
    [storageKey, steps]
  );

  const resetChecklist = useCallback(() => {
    const cleared = {};
    setCheckedMap(cleared);
    if (storageKey) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore storage errors
      }
    }
  }, [storageKey]);

  const completedCount = useMemo(() => {
    return steps.reduce((acc, step, index) => {
      const checked = checkedMap[index] ?? step.defaultChecked;
      return acc + (checked ? 1 : 0);
    }, 0);
  }, [steps, checkedMap]);

  return {
    checkedMap,
    toggleStep,
    resetChecklist,
    completedCount,
  };
}
