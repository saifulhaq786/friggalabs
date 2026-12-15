import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { listIncidents } from '../api/incidents.js';
import { listRunbooks } from '../api/runbooks.js';
import { listServices } from '../api/services.js';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ErrorBanner } from '../components/common/ErrorBanner.jsx';
import { SkeletonRows } from '../components/common/Skeleton.jsx';
import { DeclareIncidentModal } from '../components/incidents/DeclareIncidentModal.jsx';
import { IncidentFilters } from '../components/incidents/IncidentFilters.jsx';
import { IncidentTable } from '../components/incidents/IncidentTable.jsx';
import { PageHeader } from '../components/layout/PageHeader.jsx';
import { useAsyncResource } from '../hooks/useAsyncResource.js';
import styles from './IncidentsPage.module.css';

export function IncidentsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;
  const [declareOpen, setDeclareOpen] = useState(false);

  const filters = {
    q: searchParams.get('q') || '',
    assignee: searchParams.get('assignee') || '',
    status: searchParams.get('status') || '',
    severity: searchParams.get('severity') || '',
    serviceId: searchParams.get('serviceId') || '',
    sort: searchParams.get('sort') || '-startedAt',
    page: Math.max(1, Number(searchParams.get('page')) || 1),
  };

  const { data: lookupData } = useAsyncResource(async (signal) => {
    const [services, runbooksRes] = await Promise.all([
      listServices({ sort: 'name' }, signal),
      listRunbooks({ limit: 50 }, signal),
    ]);
    return { services, runbooks: runbooksRes.items };
  }, []);

  const { data: incidentsRes, loading, error, refetch } = useAsyncResource(
    (signal) =>
      listIncidents(
        {
          q: filters.q,
          assignee: filters.assignee,
          status: filters.status,
          severity: filters.severity,
          serviceId: filters.serviceId,
          sort: filters.sort,
          page: filters.page,
          limit: 15,
        },
        signal
      ),
    [
      filters.q,
      filters.assignee,
      filters.status,
      filters.severity,
      filters.serviceId,
      filters.sort,
      filters.page,
    ]
  );

  const incidents = incidentsRes?.items || [];
  const meta = incidentsRes?.meta || { page: 1, totalPages: 1, total: 0 };
  const services = lookupData?.services || [];
  const runbooks = lookupData?.runbooks || [];

  const handleFilterChange = (key, value) => {
    const next = new URLSearchParams(searchParamsRef.current);
    if (!value || (key === 'sort' && value === '-startedAt')) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    next.delete('page');
    searchParamsRef.current = next;
    setSearchParams(next);
  };

  const handleReset = () => {
    searchParamsRef.current = new URLSearchParams();
    setSearchParams({});
  };

  const handlePageChange = (nextPage) => {
    const next = new URLSearchParams(searchParams);
    if (nextPage <= 1) {
      next.delete('page');
    } else {
      next.set('page', String(nextPage));
    }
    setSearchParams(next);
  };

  const hasFilters = Boolean(
    filters.q || filters.assignee || filters.status || filters.severity || filters.serviceId
  );

  return (
    <div>
      <PageHeader
        title="Incidents"
        subtitle="Filter, triage, and track outages from declaration through postmortem."
        actions={
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setDeclareOpen(true)}
          >
            <Plus size={15} aria-hidden="true" />
            <span>Declare Incident</span>
          </button>
        }
      />

      <IncidentFilters
        values={filters}
        services={services}
        onFilterChange={handleFilterChange}
        onReset={handleReset}
      />

      {error && (
        <ErrorBanner
          error={error}
          title="Unable to load incidents"
          onRetry={refetch}
          className={styles.errorSpacer}
        />
      )}

      {loading && !incidentsRes ? (
        <SkeletonRows count={6} height={50} />
      ) : incidents.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title={hasFilters ? 'No incidents match your filters' : 'No incidents recorded yet'}
          description={
            hasFilters
              ? 'Try clearing or broadening your search, status, severity, or service filters.'
              : 'Declare an incident when a service experiences degradation or an outage.'
          }
          action={
            hasFilters ? (
              <button type="button" className="btn btn-secondary" onClick={handleReset}>
                Clear filters
              </button>
            ) : (
              <button type="button" className="btn btn-danger" onClick={() => setDeclareOpen(true)}>
                Declare First Incident
              </button>
            )
          }
        />
      ) : (
        <>
          <IncidentTable incidents={incidents} />

          <div className={styles.pagination}>
            <span>
              Showing page {meta.page} of {meta.totalPages} ({meta.total} total)
            </span>
            <div className={styles.pageButtons}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={meta.page <= 1}
                onClick={() => handlePageChange(meta.page - 1)}
              >
                <ChevronLeft size={14} aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => handlePageChange(meta.page + 1)}
              >
                <span>Next</span>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}

      <DeclareIncidentModal
        isOpen={declareOpen}
        onClose={() => setDeclareOpen(false)}
        services={services}
        runbooks={runbooks}
        defaultServiceId={filters.serviceId}
        onCreated={(created) => navigate(`/incidents/${created._id}`)}
      />
    </div>
  );
}
