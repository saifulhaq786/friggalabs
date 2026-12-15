import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Clock,
  Copy,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { deleteRunbook, listRunbooks, updateRunbook } from '../api/runbooks.js';
import { listServices } from '../api/services.js';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ErrorBanner } from '../components/common/ErrorBanner.jsx';
import { SkeletonRows } from '../components/common/Skeleton.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { PageHeader } from '../components/layout/PageHeader.jsx';
import { RunbookFormModal } from '../components/runbooks/RunbookFormModal.jsx';
import { RunbookPreview } from '../components/runbooks/RunbookPreview.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsyncResource } from '../hooks/useAsyncResource.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { formatRelativeTime } from '../utils/formatters.js';
import { CATEGORY_LABELS, RUNBOOK_CATEGORIES } from '../utils/incidentRules.js';
import { extractChecklistSteps, formatChecklistForCopy } from '../utils/markdownChecklist.js';
import styles from './RunbooksPage.module.css';

export function RunbooksPage() {
  const { showToast } = useToast();
  const baseId = useId();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;

  const [qInput, setQInput] = useState(searchParams.get('q') || '');
  const debouncedQ = useDebounce(qInput, 250);
  const serviceFilter = searchParams.get('serviceId') || '';
  const categoryFilter = searchParams.get('category') || '';
  const tagFilter = searchParams.get('tag') || '';
  const selectedParam = searchParams.get('selected') || '';

  const [selectedId, setSelectedId] = useState(selectedParam);
  const [checklistMode, setChecklistMode] = useState(false);
  const [scratchTicks, setScratchTicks] = useState({});
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const { data: servicesData } = useAsyncResource(
    (signal) => listServices({ sort: 'name' }, signal),
    []
  );

  const {
    data: runbooksRes,
    loading,
    error,
    refetch,
  } = useAsyncResource(
    (signal) =>
      listRunbooks(
        {
          q: debouncedQ,
          serviceId: serviceFilter,
          category: categoryFilter,
          tag: tagFilter,
          limit: 50,
        },
        signal
      ),
    [debouncedQ, serviceFilter, categoryFilter, tagFilter]
  );

  const services = servicesData || [];
  const runbooks = runbooksRes?.items || [];
  const availableTags = runbooksRes?.meta?.availableTags || [];

  useEffect(() => {
    if (selectedParam) {
      setSelectedId(selectedParam);
    }
  }, [selectedParam]);

  useEffect(() => {
    if (runbooks.length === 0) {
      setSelectedId('');
      return;
    }
    const exists = runbooks.some((rb) => rb._id === selectedId);
    if (!exists) {
      setSelectedId(runbooks[0]._id);
    }
  }, [runbooks, selectedId]);

  const selectedRunbook = useMemo(
    () => runbooks.find((rb) => rb._id === selectedId) || null,
    [runbooks, selectedId]
  );

  const steps = useMemo(
    () => extractChecklistSteps(selectedRunbook?.stepsMarkdown || ''),
    [selectedRunbook?.stepsMarkdown]
  );

  const currentCheckedMap = scratchTicks[selectedRunbook?._id] || {};
  const completedCount = steps.reduce((acc, s, idx) => {
    return acc + (currentCheckedMap[idx] ?? s.defaultChecked ? 1 : 0);
  }, 0);

  const updateQueryParam = (key, value) => {
    const next = new URLSearchParams(searchParamsRef.current);
    if (!value) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    searchParamsRef.current = next;
    setSearchParams(next);
  };

  const handleResetFilters = () => {
    setQInput('');
    searchParamsRef.current = new URLSearchParams();
    setSearchParams({});
  };

  const handleToggleScratchStep = (idx) => {
    if (!selectedRunbook) return;
    setScratchTicks((prev) => {
      const rbMap = prev[selectedRunbook._id] || {};
      const current = Boolean(rbMap[idx] ?? steps[idx]?.defaultChecked);
      return {
        ...prev,
        [selectedRunbook._id]: { ...rbMap, [idx]: !current },
      };
    });
  };

  const handleCopyChecklist = async () => {
    if (!selectedRunbook) return;
    const text = formatChecklistForCopy(
      selectedRunbook.title,
      steps,
      currentCheckedMap,
      selectedRunbook.stepsMarkdown
    );
    try {
      await navigator.clipboard.writeText(text);
      showToast({ title: 'Checklist copied to clipboard', variant: 'success' });
    } catch {
      showToast({ title: 'Clipboard unavailable', variant: 'error' });
    }
  };

  const handleMarkVerified = async () => {
    if (!selectedRunbook) return;
    setVerifying(true);
    try {
      await updateRunbook(selectedRunbook._id, { lastVerifiedAt: new Date().toISOString() });
      showToast({
        title: 'Runbook marked verified today',
        message: selectedRunbook.title,
        variant: 'success',
      });
      refetch();
    } catch (err) {
      showToast({ title: 'Failed to update verification', message: err.message, variant: 'error' });
    } finally {
      setVerifying(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const result = await deleteRunbook(deleteTarget._id);
      showToast({
        title: 'Runbook deleted',
        message: `Unlinked from ${result.unlinkedIncidentsCount ?? 0} incidents.`,
        variant: 'success',
      });
      setDeleteTarget(null);
      refetch();
    } catch (err) {
      showToast({ title: 'Unable to delete runbook', message: err.message, variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = Boolean(qInput || serviceFilter || categoryFilter || tagFilter);

  return (
    <div>
      <PageHeader
        title="Runbooks Library"
        subtitle="Standardized Markdown procedures, tag filters, and interactive triage checklists."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditTarget(null);
              setFormOpen(true);
            }}
          >
            <Plus size={15} aria-hidden="true" />
            <span>New Runbook</span>
          </button>
        }
      />

      <div role="search" aria-label="Filter runbooks" className={styles.searchBar}>
        <div className={styles.filterRow}>
          <div className={styles.field}>
            <label htmlFor={`${baseId}-q`} className={styles.label}>
              Search
            </label>
            <div className={styles.inputWrap}>
              <Search size={14} className={styles.searchIcon} aria-hidden="true" />
              <input
                id={`${baseId}-q`}
                name="q"
                type="search"
                className={`form-control ${styles.searchInput}`}
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                placeholder="Search title, tags, or Markdown steps…"
              />
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor={`${baseId}-service`} className={styles.label}>
              Service
            </label>
            <select
              id={`${baseId}-service`}
              name="serviceId"
              className="form-control"
              value={serviceFilter}
              onChange={(e) => updateQueryParam('serviceId', e.target.value)}
            >
              <option value="">All Services</option>
              <option value="null">Global / Unassigned</option>
              {services.map((svc) => (
                <option key={svc._id} value={svc._id}>
                  {svc.name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor={`${baseId}-category`} className={styles.label}>
              Category
            </label>
            <select
              id={`${baseId}-category`}
              name="category"
              className="form-control"
              value={categoryFilter}
              onChange={(e) => updateQueryParam('category', e.target.value)}
            >
              <option value="">All Categories</option>
              {RUNBOOK_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat] || cat}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={!hasFilters}
            onClick={handleResetFilters}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>

        {availableTags.length > 0 && (
          <div className={styles.tagsRow} role="group" aria-label="Filter by tag">
            <span className={styles.tagsLabel}>Tags:</span>
            {availableTags.map((tag) => {
              const active = tagFilter === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  className={`${styles.tagChip} ${active ? styles.tagChipActive : ''}`}
                  onClick={() => updateQueryParam('tag', active ? '' : tag)}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error && (
        <ErrorBanner error={error} title="Unable to load runbooks" onRetry={refetch} />
      )}

      {loading && !runbooksRes ? (
        <SkeletonRows count={5} height={60} />
      ) : runbooks.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={hasFilters ? 'No runbooks match your filters' : 'No runbooks created yet'}
          description={
            hasFilters
              ? 'Clear active filters to browse all documented procedures.'
              : 'Create your first operational Markdown runbook with step-by-step triage checklists.'
          }
          action={
            hasFilters ? (
              <button type="button" className="btn btn-secondary" onClick={handleResetFilters}>
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEditTarget(null);
                  setFormOpen(true);
                }}
              >
                Create First Runbook
              </button>
            )
          }
        />
      ) : (
        <div className={styles.split}>
          <section className={styles.listCard} aria-label="Runbook list">
            <ul className={styles.list}>
              {runbooks.map((rb) => {
                const isSelected = rb._id === selectedRunbook?._id;
                return (
                  <li key={rb._id} className={styles.listItem}>
                    <button
                      type="button"
                      className={`${styles.listBtn} ${isSelected ? styles.listBtnActive : ''}`}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => setSelectedId(rb._id)}
                    >
                      <span className={styles.itemTitle}>{rb.title}</span>
                      <div className={styles.itemMeta}>
                        <span>{rb.service?.name || 'Global'}</span>
                        <span>·</span>
                        <span>~{rb.estimatedMinutes}m</span>
                        {rb.lastVerifiedAt && (
                          <>
                            <span>·</span>
                            <span>Verified {formatRelativeTime(rb.lastVerifiedAt)}</span>
                          </>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {selectedRunbook && (
            <article className={styles.detailCard}>
              <header className={styles.detailHeader}>
                <div className={styles.detailTop}>
                  <div>
                    <h2 className={styles.detailTitle}>{selectedRunbook.title}</h2>
                    <div className={styles.detailMetaRow}>
                      <StatusBadge
                        kind="neutral"
                        value={CATEGORY_LABELS[selectedRunbook.category] || selectedRunbook.category}
                        showDot={false}
                      />
                      <span>Service: {selectedRunbook.service?.name || 'Global / Unassigned'}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={12} aria-hidden="true" />~{selectedRunbook.estimatedMinutes}m
                      </span>
                      <span>
                        {selectedRunbook.lastVerifiedAt
                          ? `Verified ${formatRelativeTime(selectedRunbook.lastVerifiedAt)}`
                          : 'Unverified'}
                      </span>
                    </div>
                  </div>

                  {selectedRunbook.tags?.length > 0 && (
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {selectedRunbook.tags.map((t) => (
                        <StatusBadge key={t} kind="info" value={`#${t}`} showDot={false} />
                      ))}
                    </div>
                  )}
                </div>

                <div className={styles.toolbar}>
                  <button
                    type="button"
                    className={`btn btn-sm ${checklistMode ? 'btn-primary' : 'btn-secondary'}`}
                    aria-pressed={checklistMode}
                    onClick={() => setChecklistMode((v) => !v)}
                  >
                    <CheckSquare size={13} aria-hidden="true" />
                    <span>
                      Checklist Mode
                      {steps.length > 0 ? ` (${completedCount}/${steps.length})` : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleCopyChecklist}
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>Copy Checklist</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={verifying}
                    onClick={handleMarkVerified}
                  >
                    <CheckCircle2 size={13} aria-hidden="true" />
                    <span>{verifying ? 'Updating…' : 'Mark Verified Today'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setEditTarget(selectedRunbook);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil size={13} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Delete ${selectedRunbook.title}`}
                    onClick={() => setDeleteTarget(selectedRunbook)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              </header>

              <div className={styles.detailBody}>
                <RunbookPreview
                  markdown={selectedRunbook.stepsMarkdown}
                  interactive={checklistMode}
                  checkedMap={currentCheckedMap}
                  onToggleStep={handleToggleScratchStep}
                />
              </div>
            </article>
          )}
        </div>
      )}

      <RunbookFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        runbook={editTarget}
        services={services}
        onSaved={(saved) => {
          setSelectedId(saved._id);
          refetch();
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title || 'Runbook'}"?`}
        description="This permanently removes the runbook. Any incidents referencing it will remain intact with their timeline preserved."
        confirmLabel="Delete Runbook"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
