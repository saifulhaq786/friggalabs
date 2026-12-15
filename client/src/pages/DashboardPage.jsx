import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  ServerCrash,
} from 'lucide-react';
import { getAnalyticsSummary } from '../api/analytics.js';
import { listIncidents } from '../api/incidents.js';
import { listRunbooks } from '../api/runbooks.js';
import { listServices } from '../api/services.js';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ErrorBanner } from '../components/common/ErrorBanner.jsx';
import { KpiCard } from '../components/common/KpiCard.jsx';
import { SkeletonRows } from '../components/common/Skeleton.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { DeclareIncidentModal } from '../components/incidents/DeclareIncidentModal.jsx';
import { PageHeader } from '../components/layout/PageHeader.jsx';
import { useAsyncResource } from '../hooks/useAsyncResource.js';
import { formatElapsedDuration, formatMinutes, formatRelativeTime } from '../utils/formatters.js';
import styles from './DashboardPage.module.css';

const HEALTH_RANK = { outage: 0, degraded: 1, operational: 2 };

export function DashboardPage() {
  const navigate = useNavigate();
  const [declareOpen, setDeclareOpen] = useState(false);

  const { data, loading, error, refetch } = useAsyncResource(async (signal) => {
    const [summary, activeIncidentsRes, services, runbooksRes] = await Promise.all([
      getAnalyticsSummary(signal),
      listIncidents(
        { status: 'open,investigating,mitigated', sort: 'severity,-startedAt', limit: 8 },
        signal
      ),
      listServices({ sort: 'name' }, signal),
      listRunbooks({ limit: 50 }, signal),
    ]);
    return {
      summary,
      activeIncidents: activeIncidentsRes.items,
      services,
      runbooks: runbooksRes.items,
    };
  }, []);

  const summary = data?.summary;
  const activeIncidents = data?.activeIncidents || [];
  const services = data?.services || [];
  const runbooks = data?.runbooks || [];

  const sortedServices = useMemo(() => {
    return [...services].sort((a, b) => {
      const rankDiff = (HEALTH_RANK[a.healthStatus] ?? 9) - (HEALTH_RANK[b.healthStatus] ?? 9);
      if (rankDiff !== 0) return rankDiff;
      return a.name.localeCompare(b.name);
    });
  }, [services]);

  const byStatus = summary?.incidents?.byStatus || {
    open: 0,
    investigating: 0,
    mitigated: 0,
    resolved: 0,
  };
  const activeBySeverity = summary?.incidents?.activeBySeverity || { sev1: 0, sev2: 0 };
  const activeSev1Sev2 = summary?.incidents?.activeSev1Sev2 ?? 0;
  const impactedCount = summary?.services?.impactedCount ?? 0;

  return (
    <div>
      <PageHeader
        title="Operations Overview"
        subtitle="Real-time incident posture, service health, and mean time to resolution."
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

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorBanner
            error={error}
            title="Unable to load operations summary"
            onRetry={refetch}
          />
        </div>
      )}

      <section className={styles.kpiGrid} aria-label="Operational metrics">
        <KpiCard
          label="Active Incidents"
          value={summary?.incidents?.activeTotal ?? 0}
          subtext={`${byStatus.open} open · ${byStatus.investigating} investigating · ${byStatus.mitigated} mitigated`}
          icon={AlertTriangle}
          tone={(summary?.incidents?.activeTotal ?? 0) > 0 ? 'warn' : 'ok'}
          loading={loading && !summary}
        />
        <KpiCard
          label="SEV1 / SEV2 Active"
          value={activeSev1Sev2}
          subtext={`${activeBySeverity.sev1} SEV1 · ${activeBySeverity.sev2} SEV2`}
          icon={Flame}
          tone={activeSev1Sev2 > 0 ? 'danger' : 'ok'}
          loading={loading && !summary}
        />
        <KpiCard
          label="Impacted Services"
          value={impactedCount}
          subtext={`${summary?.services?.degraded ?? 0} degraded · ${summary?.services?.outage ?? 0} outage`}
          icon={ServerCrash}
          tone={impactedCount > 0 ? 'danger' : 'ok'}
          loading={loading && !summary}
        />
        <KpiCard
          label="MTTR (Resolved)"
          value={formatMinutes(summary?.mttrMinutes)}
          subtext={`Across ${summary?.resolvedSampleSize ?? 0} resolved incidents`}
          icon={Clock}
          tone="default"
          loading={loading && !summary}
        />
      </section>

      <div className={styles.mainGrid}>
        <section className={styles.panel} aria-label="Active incidents queue">
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>Active Incidents Queue</h2>
            <Link to="/incidents" className={styles.panelLink}>
              <span>View all</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>

          {loading && !data ? (
            <div className={styles.panelBody}>
              <SkeletonRows count={4} height={54} />
            </div>
          ) : activeIncidents.length === 0 ? (
            <div className={styles.panelBody}>
              <EmptyState
                icon={CheckCircle2}
                title="All systems operational"
                description="There are no open, investigating, or mitigated incidents right now."
                action={
                  <Link to="/incidents" className="btn btn-secondary btn-sm">
                    Browse resolved history
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className={styles.queueList}>
              {activeIncidents.map((inc) => (
                <li key={inc._id} className={styles.queueItem}>
                  <Link to={`/incidents/${inc._id}`} className={styles.queueLink}>
                    <div className={styles.queueMain}>
                      <div className={styles.queueTop}>
                        <span className={styles.incKey}>{inc.incidentKey}</span>
                        <StatusBadge kind="severity" value={inc.severity} />
                        <span className={styles.incTitle}>{inc.title}</span>
                      </div>
                      <div className={styles.queueMeta}>
                        <span>{inc.service?.name || 'Unknown Service'}</span>
                        <span>·</span>
                        <span>{inc.assignee ? `IC: ${inc.assignee}` : 'Unassigned'}</span>
                      </div>
                    </div>
                    <div className={styles.queueRight}>
                      <StatusBadge kind="status" value={inc.status} />
                      <span className={styles.age}>
                        {formatRelativeTime(inc.startedAt)} · {formatElapsedDuration(inc.startedAt)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={styles.panel} aria-label="Service health pulse">
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>Service Health Pulse</h2>
            <Link to="/services" className={styles.panelLink}>
              <span>Catalog</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>

          {loading && !data ? (
            <div className={styles.panelBody}>
              <SkeletonRows count={5} height={42} />
            </div>
          ) : sortedServices.length === 0 ? (
            <div className={styles.panelBody}>
              <EmptyState
                icon={Activity}
                title="No services registered"
                description="Register services in the catalog to track health and incidents."
                action={
                  <Link to="/services" className="btn btn-primary btn-sm">
                    Register Service
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className={styles.serviceList}>
              {sortedServices.map((svc) => (
                <li key={svc._id} className={styles.serviceItem}>
                  <div>
                    <div className={styles.serviceName}>{svc.name}</div>
                    <div className={styles.serviceSub}>
                      {svc.tier} · {svc.owner}
                    </div>
                  </div>
                  <div className={styles.serviceRight}>
                    {svc.openIncidentCount > 0 && (
                      <Link
                        to={`/incidents?serviceId=${svc._id}&status=open,investigating,mitigated`}
                        className={styles.activeBadgeLink}
                      >
                        {svc.openIncidentCount} active
                      </Link>
                    )}
                    <StatusBadge kind="health" value={svc.healthStatus} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <DeclareIncidentModal
        isOpen={declareOpen}
        onClose={() => setDeclareOpen(false)}
        services={services}
        runbooks={runbooks}
        onCreated={(created) => navigate(`/incidents/${created._id}`)}
      />
    </div>
  );
}
