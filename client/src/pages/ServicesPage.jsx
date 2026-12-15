import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, RotateCcw, Search, Server } from 'lucide-react';
import { getService, listServices } from '../api/services.js';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ErrorBanner } from '../components/common/ErrorBanner.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { SkeletonRows } from '../components/common/Skeleton.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { PageHeader } from '../components/layout/PageHeader.jsx';
import { ServiceCardGrid } from '../components/services/ServiceCardGrid.jsx';
import { ServiceDeleteDialog } from '../components/services/ServiceDeleteDialog.jsx';
import { ServiceFormModal } from '../components/services/ServiceFormModal.jsx';
import { useAsyncResource } from '../hooks/useAsyncResource.js';
import { useDebounce } from '../hooks/useDebounce.js';
import {
  SERVICE_ENVIRONMENTS,
  SERVICE_HEALTH_STATUSES,
  SERVICE_TIERS,
} from '../utils/incidentRules.js';
import styles from './ServicesPage.module.css';

export function ServicesPage() {
  const baseId = useId();
  const [qInput, setQInput] = useState('');
  const [healthStatus, setHealthStatus] = useState('');
  const [tier, setTier] = useState('');
  const [environment, setEnvironment] = useState('');
  const debouncedQ = useDebounce(qInput, 250);

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [inspectId, setInspectId] = useState(null);

  const {
    data: services,
    loading,
    error,
    refetch,
  } = useAsyncResource(
    (signal) => listServices({ q: debouncedQ, healthStatus, tier, environment, sort: 'name' }, signal),
    [debouncedQ, healthStatus, tier, environment]
  );

  const {
    data: inspectedService,
    loading: inspectLoading,
    error: inspectError,
  } = useAsyncResource(
    (signal) => getService(inspectId, signal),
    [inspectId],
    { enabled: Boolean(inspectId) }
  );

  const list = services || [];
  const hasFilters = Boolean(qInput || healthStatus || tier || environment);

  const handleResetFilters = () => {
    setQInput('');
    setHealthStatus('');
    setTier('');
    setEnvironment('');
  };

  return (
    <div>
      <PageHeader
        title="Services Catalog"
        subtitle="Monitor operational health, ownership, criticality tiers, and linked incidents."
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
            <span>Register Service</span>
          </button>
        }
      />

      <div role="search" aria-label="Filter services" className={styles.searchBar}>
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
                placeholder="Search service name, owner, slug…"
              />
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor={`${baseId}-health`} className={styles.label}>
              Health
            </label>
            <select
              id={`${baseId}-health`}
              name="healthStatus"
              className="form-control"
              value={healthStatus}
              onChange={(e) => setHealthStatus(e.target.value)}
            >
              <option value="">All Health States</option>
              {SERVICE_HEALTH_STATUSES.map((h) => (
                <option key={h} value={h}>
                  {h.charAt(0).toUpperCase() + h.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor={`${baseId}-tier`} className={styles.label}>
              Tier
            </label>
            <select
              id={`${baseId}-tier`}
              name="tier"
              className="form-control"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
            >
              <option value="">All Tiers</option>
              {SERVICE_TIERS.map((t) => (
                <option key={t} value={t}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor={`${baseId}-env`} className={styles.label}>
              Environment
            </label>
            <select
              id={`${baseId}-env`}
              name="environment"
              className="form-control"
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
            >
              <option value="">All Environments</option>
              {SERVICE_ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {env.charAt(0).toUpperCase() + env.slice(1)}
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
      </div>

      {error && (
        <ErrorBanner error={error} title="Unable to load services" onRetry={refetch} />
      )}

      {loading && !services ? (
        <SkeletonRows count={4} height={90} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={Server}
          title={hasFilters ? 'No services match your filters' : 'No services registered yet'}
          description={
            hasFilters
              ? 'Reset filters to view all catalog services.'
              : 'Add your first microservice or application to begin tracking incidents and runbooks.'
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
                Register First Service
              </button>
            )
          }
        />
      ) : (
        <ServiceCardGrid
          services={list}
          onInspect={(svc) => setInspectId(svc._id)}
          onEdit={(svc) => {
            setEditTarget(svc);
            setFormOpen(true);
          }}
          onDelete={(svc) => setDeleteTarget(svc)}
        />
      )}

      <ServiceFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        service={editTarget}
        onSaved={refetch}
      />

      <ServiceDeleteDialog
        service={deleteTarget}
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onDeleted={refetch}
      />

      <Modal
        isOpen={Boolean(inspectId)}
        onClose={() => setInspectId(null)}
        title={inspectedService?.name || 'Service Inspector'}
        subtitle={
          inspectedService
            ? `${inspectedService.slug} · Owner: ${inspectedService.owner}`
            : 'Loading linked incidents and runbooks…'
        }
        size="md"
        footer={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setInspectId(null)}
          >
            Close
          </button>
        }
      >
        {inspectError ? (
          <ErrorBanner error={inspectError} title="Unable to load service details" />
        ) : inspectLoading && !inspectedService ? (
          <SkeletonRows count={3} height={44} />
        ) : inspectedService ? (
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <StatusBadge kind="health" value={inspectedService.healthStatus} />
              <StatusBadge kind="tier" value={inspectedService.tier} showDot={false} />
              <StatusBadge kind="neutral" value={inspectedService.environment} showDot={false} />
            </div>

            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              {inspectedService.description || 'No description provided.'}
            </p>

            <div className={styles.inspectSection}>
              <div className={styles.inspectHeading}>
                <span>Active Incidents ({inspectedService.activeIncidents?.length || 0})</span>
                <Link
                  to={`/incidents?serviceId=${inspectedService._id}`}
                  className={styles.inspectLink}
                  onClick={() => setInspectId(null)}
                >
                  All incidents →
                </Link>
              </div>
              {inspectedService.activeIncidents?.length ? (
                <ul className={styles.inspectList}>
                  {inspectedService.activeIncidents.map((inc) => (
                    <li key={inc._id} className={styles.inspectItem}>
                      <Link
                        to={`/incidents/${inc._id}`}
                        className={styles.inspectLink}
                        onClick={() => setInspectId(null)}
                      >
                        <span className="mono">{inc.incidentKey}</span> — {inc.title}
                      </Link>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <StatusBadge kind="severity" value={inc.severity} />
                        <StatusBadge kind="status" value={inc.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="form-hint">No active incidents on this service.</p>
              )}
            </div>

            <div className={styles.inspectSection}>
              <div className={styles.inspectHeading}>
                <span>Linked Runbooks ({inspectedService.runbooks?.length || 0})</span>
                <Link
                  to={`/runbooks?serviceId=${inspectedService._id}`}
                  className={styles.inspectLink}
                  onClick={() => setInspectId(null)}
                >
                  Open library →
                </Link>
              </div>
              {inspectedService.runbooks?.length ? (
                <ul className={styles.inspectList}>
                  {inspectedService.runbooks.map((rb) => (
                    <li key={rb._id} className={styles.inspectItem}>
                      <Link
                        to={`/runbooks?serviceId=${inspectedService._id}&selected=${rb._id}`}
                        className={styles.inspectLink}
                        onClick={() => setInspectId(null)}
                      >
                        {rb.title}
                      </Link>
                      <span className="form-hint">~{rb.estimatedMinutes}m</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="form-hint">No service-specific runbooks linked yet.</p>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
