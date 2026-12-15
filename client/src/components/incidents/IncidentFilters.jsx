import { useEffect, useId, useRef, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import styles from './IncidentFilters.module.css';

/**
 * URL-synced filter bar for incidents with 250ms debounced search query.
 */
export function IncidentFilters({
  values = {
    q: '',
    assignee: '',
    status: '',
    severity: '',
    serviceId: '',
    sort: '-startedAt',
  },
  services = [],
  onFilterChange,
  onReset,
}) {
  const baseId = useId();
  const [qInput, setQInput] = useState(values.q || '');
  const [assigneeInput, setAssigneeInput] = useState(values.assignee || '');
  const timersRef = useRef({});

  useEffect(() => {
    setQInput(values.q || '');
  }, [values.q]);

  useEffect(() => {
    setAssigneeInput(values.assignee || '');
  }, [values.assignee]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  const scheduleFilterUpdate = (key, nextValue, setLocalValue) => {
    setLocalValue(nextValue);
    clearTimeout(timersRef.current[key]);
    timersRef.current[key] = setTimeout(() => {
      onFilterChange?.(key, nextValue);
    }, 250);
  };

  const handleResetClick = () => {
    Object.values(timersRef.current).forEach(clearTimeout);
    setQInput('');
    setAssigneeInput('');
    onReset?.();
  };

  const hasActiveFilters = Boolean(
    qInput ||
      assigneeInput ||
      values.status ||
      values.severity ||
      values.serviceId ||
      (values.sort && values.sort !== '-startedAt')
  );

  return (
    <div role="search" aria-label="Filter incidents" className={styles.searchBar}>
      <div className={styles.row}>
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
              onChange={(e) => scheduleFilterUpdate('q', e.target.value, setQInput)}
              placeholder="Search key, title, summary…"
            />
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor={`${baseId}-assignee`} className={styles.label}>
            Assignee
          </label>
          <input
            id={`${baseId}-assignee`}
            name="assignee"
            type="text"
            className="form-control"
            value={assigneeInput}
            onChange={(e) => scheduleFilterUpdate('assignee', e.target.value, setAssigneeInput)}
            placeholder="Filter commander…"
          />
        </div>

        <div className={styles.field}>
          <label htmlFor={`${baseId}-status`} className={styles.label}>
            Status
          </label>
          <select
            id={`${baseId}-status`}
            name="status"
            className="form-control"
            value={values.status || ''}
            onChange={(e) => onFilterChange?.('status', e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="open,investigating,mitigated">Active Only</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="mitigated">Mitigated</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor={`${baseId}-severity`} className={styles.label}>
            Severity
          </label>
          <select
            id={`${baseId}-severity`}
            name="severity"
            className="form-control"
            value={values.severity || ''}
            onChange={(e) => onFilterChange?.('severity', e.target.value)}
          >
            <option value="">All Severities</option>
            <option value="sev1,sev2">SEV1 &amp; SEV2</option>
            <option value="sev1">SEV1 (Critical)</option>
            <option value="sev2">SEV2 (Major)</option>
            <option value="sev3">SEV3 (Minor)</option>
            <option value="sev4">SEV4 (Low)</option>
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor={`${baseId}-service`} className={styles.label}>
            Service
          </label>
          <select
            id={`${baseId}-service`}
            name="serviceId"
            className="form-control"
            value={values.serviceId || ''}
            onChange={(e) => onFilterChange?.('serviceId', e.target.value)}
          >
            <option value="">All Services</option>
            {services.map((svc) => (
              <option key={svc._id} value={svc._id}>
                {svc.name}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor={`${baseId}-sort`} className={styles.label}>
            Sort
          </label>
          <select
            id={`${baseId}-sort`}
            name="sort"
            className="form-control"
            value={values.sort || '-startedAt'}
            onChange={(e) => onFilterChange?.('sort', e.target.value)}
          >
            <option value="-startedAt">Newest First</option>
            <option value="severity,-startedAt">Severity (Highest)</option>
            <option value="startedAt">Oldest First</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          disabled={!hasActiveFilters}
          onClick={handleResetClick}
        >
          <RotateCcw size={13} aria-hidden="true" />
          <span>Clear</span>
        </button>
      </div>
    </div>
  );
}
