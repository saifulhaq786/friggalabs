/**
 * Builds deterministic demo seed data for OpsLedger:
 * 6 Services, 5 Runbooks, and 7 Incidents (INC-101..INC-107) yielding exact 40-minute MTTR.
 */
export function buildSeedDataset(now = new Date()) {
  const minsAgo = (mins) => new Date(now.getTime() - mins * 60_000);
  const hoursAgo = (hours) => new Date(now.getTime() - hours * 3_600_000);
  const daysAgo = (days) => new Date(now.getTime() - days * 86_400_000);

  const services = [
    {
      name: 'Checkout API',
      slug: 'checkout-api',
      owner: 'Platform Payments',
      tier: 'critical',
      environment: 'production',
      healthStatus: 'outage',
      description: 'Core payment authorization, cart finalization, and Stripe webhook processor.',
    },
    {
      name: 'Auth Gateway',
      slug: 'auth-gateway',
      owner: 'Identity Core',
      tier: 'critical',
      environment: 'production',
      healthStatus: 'degraded',
      description: 'OAuth2 token issuer, session validation edge proxy, and JWKS distributor.',
    },
    {
      name: 'Billing Worker',
      slug: 'billing-worker',
      owner: 'Revenue Systems',
      tier: 'high',
      environment: 'production',
      healthStatus: 'operational',
      description: 'Asynchronous invoice generation, metering rollups, and retry scheduler.',
    },
    {
      name: 'Search Indexer',
      slug: 'search-indexer',
      owner: 'Discovery Infra',
      tier: 'medium',
      environment: 'production',
      healthStatus: 'degraded',
      description: 'Kafka consumer pipeline indexing catalog updates into search shards.',
    },
    {
      name: 'Notification Hub',
      slug: 'notification-hub',
      owner: 'Comms Platform',
      tier: 'medium',
      environment: 'staging',
      healthStatus: 'operational',
      description: 'Multi-channel transactional email, webhook, and Slack alert dispatcher.',
    },
    {
      name: 'Analytics Pipeline',
      slug: 'analytics-pipeline',
      owner: 'Data Engineering',
      tier: 'low',
      environment: 'production',
      healthStatus: 'operational',
      description: 'Hourly usage aggregation ETL syncing warehouse snapshots.',
    },
  ];

  const runbooks = [
    {
      title: 'Redis Connection Pool Exhaustion Recovery',
      slug: 'redis-connection-pool-recovery',
      category: 'database',
      serviceSlug: 'checkout-api',
      tags: ['redis', 'cache', 'payments'],
      estimatedMinutes: 15,
      lastVerifiedAt: daysAgo(4),
      stepsMarkdown: `## Symptoms
- Elevated \`ECONNRESET\` or \`PoolTimeoutError\` spikes in Checkout API logs
- P99 checkout latency above 2,500ms

## Triage & Mitigation Checklist
- [ ] Verify active Redis client connections and blocked clients:
\`\`\`bash
redis-cli -h redis-prod.internal CLIENT LIST | wc -l
redis-cli -h redis-prod.internal INFO clients
\`\`\`
- [ ] Inspect Checkout API pod saturation and connection pool metrics:
\`\`\`bash
kubectl -n payments top pods -l app=checkout-api
\`\`\`
- [ ] Enable circuit-breaker fallback for non-critical session reads via feature flag \`CHECKOUT_REDIS_FALLBACK=true\`
- [ ] Rolling restart saturated pods if idle client leak exceeds 80% of \`maxclients\`:
\`\`\`bash
kubectl -n payments rollout restart deployment/checkout-api
\`\`\`
- [ ] Confirm error rate drops below 0.2% before marking incident mitigated`,
    },
    {
      title: 'JWT Signing Key Rotation & JWKS Cache Flush',
      slug: 'jwt-key-rotation-jwks-flush',
      category: 'security',
      serviceSlug: 'auth-gateway',
      tags: ['auth', 'jwt', 'jwks'],
      estimatedMinutes: 20,
      lastVerifiedAt: daysAgo(7),
      stepsMarkdown: `## Symptoms
- Upstream microservices rejecting bearer tokens with \`401 invalid_signature\`
- Edge cache serving stale \`/.well-known/jwks.json\` key set

## Recovery Checklist
- [ ] Compare active signing \`kid\` against published JWKS endpoint:
\`\`\`bash
curl -s https://auth.internal/.well-known/jwks.json | jq '.keys[].kid'
\`\`\`
- [ ] Purge edge CDN JWKS cache key and verify propagation across regions
- [ ] Keep previous public key in JWKS dual-publish window for at least 60 minutes
- [ ] Verify \`401\` rate normalizes on Auth Gateway dashboard`,
    },
    {
      title: 'Search Indexer Lag & Dead-Letter Replay',
      slug: 'search-indexer-dlq-replay',
      category: 'incident-response',
      serviceSlug: 'search-indexer',
      tags: ['kafka', 'search', 'dlq'],
      estimatedMinutes: 25,
      lastVerifiedAt: daysAgo(12),
      stepsMarkdown: `## Symptoms
- Consumer lag > 50,000 offsets on \`catalog.events.v2\`
- Newly published items missing from search results

## Recovery Checklist
- [ ] Check consumer group lag and partition skew:
\`\`\`bash
kafka-consumer-groups --bootstrap-server kafka:9092 --describe --group search-indexer
\`\`\`
- [ ] Scale worker replicas temporarily from 4 to 8 if CPU < 70%
- [ ] Inspect DLQ poison payloads and replay valid offsets after schema fix
- [ ] Confirm lag drains below 500 messages before resolving`,
    },
    {
      title: 'Billing Worker Safe Rollback Procedure',
      slug: 'billing-worker-rollback',
      category: 'rollback',
      serviceSlug: 'billing-worker',
      tags: ['rollback', 'helm', 'billing'],
      estimatedMinutes: 10,
      lastVerifiedAt: daysAgo(2),
      stepsMarkdown: `## When to Rollback
Trigger immediate rollback if invoice batch failure rate exceeds 1% after deploy.

## Rollback Checklist
- [ ] Inspect recent Helm release history:
\`\`\`bash
helm -n billing history billing-worker --max 5
\`\`\`
- [ ] Pause non-urgent cron triggers before rolling back worker pods
- [ ] Roll back to previous stable revision:
\`\`\`bash
helm -n billing rollback billing-worker <REVISION>
\`\`\`
- [ ] Re-run idempotent failed invoice batch and confirm queue drains`,
    },
    {
      title: 'SEV1 Cross-Service Incident Triage Checklist',
      slug: 'sev1-cross-service-triage',
      category: 'incident-response',
      serviceSlug: null,
      tags: ['triage', 'sev1', 'comms'],
      estimatedMinutes: 10,
      lastVerifiedAt: null,
      stepsMarkdown: `## First 10 Minutes (Any SEV1)
- [ ] Assign Incident Commander (IC) and Communications Lead in incident header
- [ ] Confirm blast radius and update impacted Service health status
- [ ] Check recent deployments across impacted tier in last 2 hours
- [ ] Post 15-minute cadence updates to the Incident Timeline until mitigated
- [ ] Capture root cause and follow-up action items before closing`,
    },
  ];

  const makeResolvedWindow = (endOffsetHours, durationMinutes) => {
    const resolvedAt = hoursAgo(endOffsetHours);
    const startedAt = new Date(resolvedAt.getTime() - durationMinutes * 60_000);
    const mitigatedAt = new Date(resolvedAt.getTime() - Math.max(5, Math.floor(durationMinutes / 3)) * 60_000);
    return { startedAt, mitigatedAt, resolvedAt };
  };

  const w101 = makeResolvedWindow(120, 28);
  const w102 = makeResolvedWindow(72, 45);
  const w103 = makeResolvedWindow(36, 72);
  const w104 = makeResolvedWindow(14, 15);

  const incidents = [
    {
      incidentKey: 'INC-101',
      title: 'Billing Worker v3.8.0 duplicate invoice retry loop',
      summary: 'Worker pods retried settled Stripe webhooks after schema mismatch on idempotency key.',
      severity: 'sev2',
      status: 'resolved',
      serviceSlug: 'billing-worker',
      runbookSlug: 'billing-worker-rollback',
      assignee: 'Maya Chen',
      startedAt: w101.startedAt,
      mitigatedAt: w101.mitigatedAt,
      resolvedAt: w101.resolvedAt,
      rootCause: 'Release v3.8.0 altered webhook idempotency header normalization, causing transient 409 responses to trigger infinite retries.',
      actionItems: [
        { text: 'Add contract test covering Stripe idempotency header casing', owner: 'Maya Chen', done: true },
        { text: 'Cap retry backoff attempts at 5 with dead-letter alert', owner: 'Revenue Systems', done: true },
      ],
      timeline: [
        {
          author: 'Maya Chen',
          type: 'status_change',
          message: 'Incident declared with status open',
          meta: { fromStatus: null, toStatus: 'open' },
          createdAt: w101.startedAt,
        },
        {
          author: 'Maya Chen',
          type: 'status_change',
          message: 'Investigating elevated retry queue depth after v3.8.0 deploy',
          meta: { fromStatus: 'open', toStatus: 'investigating' },
          createdAt: new Date(w101.startedAt.getTime() + 5 * 60_000),
        },
        {
          author: 'Maya Chen',
          type: 'runbook_applied',
          message: 'Executed Billing Worker Safe Rollback Procedure to revision 41',
          meta: { runbookSlug: 'billing-worker-rollback' },
          createdAt: new Date(w101.startedAt.getTime() + 14 * 60_000),
        },
        {
          author: 'Maya Chen',
          type: 'status_change',
          message: 'Rollback completed; retry backlog draining steadily',
          meta: { fromStatus: 'investigating', toStatus: 'mitigated' },
          createdAt: w101.mitigatedAt,
        },
        {
          author: 'Maya Chen',
          type: 'status_change',
          message: 'Queue drained to zero with no duplicate charges',
          meta: { fromStatus: 'mitigated', toStatus: 'resolved' },
          createdAt: w101.resolvedAt,
        },
      ],
    },
    {
      incidentKey: 'INC-102',
      title: 'Auth Gateway elevated 401s after automated key rotation',
      summary: 'Edge verification nodes cached expired JWKS payload past TTL during key rotation.',
      severity: 'sev1',
      status: 'resolved',
      serviceSlug: 'auth-gateway',
      runbookSlug: 'jwt-key-rotation-jwks-flush',
      assignee: 'Arjun Patel',
      startedAt: w102.startedAt,
      mitigatedAt: w102.mitigatedAt,
      resolvedAt: w102.resolvedAt,
      rootCause: 'CDN edge cache respected stale Cache-Control max-age=3600 on JWKS endpoint after signing key rotation.',
      actionItems: [
        { text: 'Lower JWKS Cache-Control max-age to 60s with stale-while-revalidate', owner: 'Arjun Patel', done: true },
        { text: 'Automate CDN purge hook inside key rotation job', owner: 'Identity Core', done: false },
      ],
      timeline: [
        {
          author: 'Arjun Patel',
          type: 'status_change',
          message: 'Incident declared with status open',
          meta: { fromStatus: null, toStatus: 'open' },
          createdAt: w102.startedAt,
        },
        {
          author: 'Arjun Patel',
          type: 'status_change',
          message: 'Confirmed signature mismatch for new kid=2026-12-b across EU edge nodes',
          meta: { fromStatus: 'open', toStatus: 'investigating' },
          createdAt: new Date(w102.startedAt.getTime() + 8 * 60_000),
        },
        {
          author: 'Arjun Patel',
          type: 'runbook_applied',
          message: 'Applied JWT Signing Key Rotation & JWKS Cache Flush across edge POPs',
          meta: { runbookSlug: 'jwt-key-rotation-jwks-flush' },
          createdAt: new Date(w102.startedAt.getTime() + 20 * 60_000),
        },
        {
          author: 'Arjun Patel',
          type: 'status_change',
          message: 'Edge caches purged; 401 rate dropped from 18% to <0.1%',
          meta: { fromStatus: 'investigating', toStatus: 'mitigated' },
          createdAt: w102.mitigatedAt,
        },
        {
          author: 'Arjun Patel',
          type: 'status_change',
          message: 'All regions verified healthy for 15 minutes',
          meta: { fromStatus: 'mitigated', toStatus: 'resolved' },
          createdAt: w102.resolvedAt,
        },
      ],
    },
    {
      incidentKey: 'INC-103',
      title: 'Staging Notification Hub SMTP relay throttling',
      summary: 'Sandbox load test triggered upstream SMTP rate limit on staging cluster.',
      severity: 'sev3',
      status: 'resolved',
      serviceSlug: 'notification-hub',
      runbookSlug: null,
      assignee: 'Elena Rostova',
      startedAt: w103.startedAt,
      mitigatedAt: w103.mitigatedAt,
      resolvedAt: w103.resolvedAt,
      rootCause: 'Load test script pointed at staging Notification Hub without enabling mock email sink.',
      actionItems: [
        { text: 'Enforce mock sink guard when LOAD_TEST=true in staging', owner: 'Elena Rostova', done: true },
      ],
      timeline: [
        {
          author: 'Elena Rostova',
          type: 'status_change',
          message: 'Incident declared with status open',
          meta: { fromStatus: null, toStatus: 'open' },
          createdAt: w103.startedAt,
        },
        {
          author: 'Elena Rostova',
          type: 'status_change',
          message: 'Identified synthetic load generator traffic hitting staging SMTP relay',
          meta: { fromStatus: 'open', toStatus: 'investigating' },
          createdAt: new Date(w103.startedAt.getTime() + 15 * 60_000),
        },
        {
          author: 'Elena Rostova',
          type: 'status_change',
          message: 'Throttled synthetic traffic and flushed staging queue',
          meta: { fromStatus: 'investigating', toStatus: 'mitigated' },
          createdAt: w103.mitigatedAt,
        },
        {
          author: 'Elena Rostova',
          type: 'status_change',
          message: 'SMTP relay quota reset and staging notifications flowing normally',
          meta: { fromStatus: 'mitigated', toStatus: 'resolved' },
          createdAt: w103.resolvedAt,
        },
      ],
    },
    {
      incidentKey: 'INC-104',
      title: 'Analytics Pipeline hourly partition clock skew warning',
      summary: 'Minor 12-minute delay on hourly warehouse partition commit due to NTP drift on worker-03.',
      severity: 'sev4',
      status: 'resolved',
      serviceSlug: 'analytics-pipeline',
      runbookSlug: null,
      assignee: 'Saiful Haq',
      startedAt: w104.startedAt,
      mitigatedAt: w104.mitigatedAt,
      resolvedAt: w104.resolvedAt,
      rootCause: 'Chrony daemon stalled on ephemeral spot node analytics-worker-03.',
      actionItems: [
        { text: 'Recycle node and add NTP drift Prometheus alert', owner: 'Data Engineering', done: true },
      ],
      timeline: [
        {
          author: 'Saiful Haq',
          type: 'status_change',
          message: 'Incident declared with status open',
          meta: { fromStatus: null, toStatus: 'open' },
          createdAt: w104.startedAt,
        },
        {
          author: 'Saiful Haq',
          type: 'status_change',
          message: 'Drained analytics-worker-03 and rescheduled ETL job',
          meta: { fromStatus: 'open', toStatus: 'resolved' },
          createdAt: w104.resolvedAt,
        },
      ],
    },
    {
      incidentKey: 'INC-105',
      title: 'Search Indexer Kafka partition 3 lag spike',
      summary: 'Catalog bulk import pushed 85k updates causing consumer lag on partition 3.',
      severity: 'sev3',
      status: 'mitigated',
      serviceSlug: 'search-indexer',
      runbookSlug: 'search-indexer-dlq-replay',
      assignee: 'Maya Chen',
      startedAt: minsAgo(135),
      mitigatedAt: minsAgo(35),
      resolvedAt: null,
      rootCause: 'Bulk merchant import bypassed batching window and flooded single partition key.',
      actionItems: [
        { text: 'Monitor lag drain below 500 messages before final close', owner: 'Maya Chen', done: false },
      ],
      timeline: [
        {
          author: 'Maya Chen',
          type: 'status_change',
          message: 'Incident declared with status open',
          meta: { fromStatus: null, toStatus: 'open' },
          createdAt: minsAgo(135),
        },
        {
          author: 'Maya Chen',
          type: 'status_change',
          message: 'Observed 85k lag on catalog.events.v2 partition 3',
          meta: { fromStatus: 'open', toStatus: 'investigating' },
          createdAt: minsAgo(118),
        },
        {
          author: 'Maya Chen',
          type: 'runbook_applied',
          message: 'Scaled Search Indexer replicas from 4 to 8 per DLQ & Lag runbook',
          meta: { runbookSlug: 'search-indexer-dlq-replay' },
          createdAt: minsAgo(80),
        },
        {
          author: 'Maya Chen',
          type: 'status_change',
          message: 'Lag reduced from 85k to 3.2k; monitoring drain completion',
          meta: { fromStatus: 'investigating', toStatus: 'mitigated' },
          createdAt: minsAgo(35),
        },
      ],
    },
    {
      incidentKey: 'INC-106',
      title: 'Auth Gateway latency degradation on OAuth token refresh',
      summary: 'P95 token refresh latency increased from 45ms to 680ms in us-east-1.',
      severity: 'sev2',
      status: 'investigating',
      serviceSlug: 'auth-gateway',
      runbookSlug: 'jwt-key-rotation-jwks-flush',
      assignee: 'Arjun Patel',
      startedAt: minsAgo(48),
      mitigatedAt: null,
      resolvedAt: null,
      rootCause: '',
      actionItems: [],
      timeline: [
        {
          author: 'Arjun Patel',
          type: 'status_change',
          message: 'Incident declared with status open',
          meta: { fromStatus: null, toStatus: 'open' },
          createdAt: minsAgo(48),
        },
        {
          author: 'Arjun Patel',
          type: 'status_change',
          message: 'Profiling slow Redis session lookups on /oauth/token',
          meta: { fromStatus: 'open', toStatus: 'investigating' },
          createdAt: minsAgo(39),
        },
        {
          author: 'Arjun Patel',
          type: 'note',
          message: 'Read replica replication lag peaked at 420ms; testing read-preference shift',
          createdAt: minsAgo(22),
        },
      ],
    },
    {
      incidentKey: 'INC-107',
      title: 'Checkout API 503 errors due to Redis connection pool saturation',
      summary: 'Checkout finalization requests failing with PoolTimeoutError across primary payment pods.',
      severity: 'sev1',
      status: 'open',
      serviceSlug: 'checkout-api',
      runbookSlug: 'redis-connection-pool-recovery',
      assignee: 'Saiful Haq',
      startedAt: minsAgo(18),
      mitigatedAt: null,
      resolvedAt: null,
      rootCause: '',
      actionItems: [
        { text: 'Verify CHECKOUT_REDIS_FALLBACK circuit breaker behavior under load', owner: 'Saiful Haq', done: false },
      ],
      timeline: [
        {
          author: 'Saiful Haq',
          type: 'status_change',
          message: 'Incident declared with status open',
          meta: { fromStatus: null, toStatus: 'open' },
          createdAt: minsAgo(18),
        },
        {
          author: 'Saiful Haq',
          type: 'runbook_applied',
          message: 'Linked runbook: Redis Connection Pool Exhaustion Recovery',
          meta: { runbookSlug: 'redis-connection-pool-recovery' },
          createdAt: minsAgo(18),
        },
        {
          author: 'Saiful Haq',
          type: 'note',
          message: 'Confirmed Redis active clients hit 98% of maxclients on redis-prod-01',
          createdAt: minsAgo(10),
        },
      ],
    },
  ];

  return { services, runbooks, incidents };
}
