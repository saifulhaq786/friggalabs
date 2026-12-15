import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.js';
import * as incidentsApi from '../api/incidents.js';
import { IncidentTimeline } from '../components/incidents/IncidentTimeline.jsx';
import { PostmortemEditor } from '../components/incidents/PostmortemEditor.jsx';
import { RunbookDrawer } from '../components/incidents/RunbookDrawer.jsx';
import { StatusTransitionBar } from '../components/incidents/StatusTransitionBar.jsx';
import { ToastContainer } from '../components/layout/ToastContainer.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';

vi.mock('../api/incidents.js', async () => {
  const actual = await vi.importActual('../api/incidents.js');
  return {
    ...actual,
    transitionIncidentStatus: vi.fn(),
    appendIncidentTimeline: vi.fn(),
    updateIncident: vi.fn(),
    downloadIncidentPostmortem: vi.fn(),
  };
});

function buildIncident(overrides = {}) {
  return {
    _id: 'inc-107',
    incidentKey: 'INC-107',
    title: 'Checkout API 503 errors',
    status: 'open',
    severity: 'sev1',
    serviceId: 'svc-1',
    service: {
      _id: 'svc-1',
      name: 'Checkout API',
      healthStatus: 'outage',
    },
    runbookId: 'rb-1',
    runbook: {
      _id: 'rb-1',
      title: 'Redis Connection Pool Recovery',
      category: 'database',
      estimatedMinutes: 15,
      stepsMarkdown: '## Steps\n- [ ] Check Redis CLIENT LIST\n- [ ] Restart saturated pods',
    },
    rootCause: '',
    actionItems: [],
    timeline: [
      {
        _id: 'tl-1',
        author: 'Saiful Haq',
        type: 'status_change',
        message: 'Incident declared with status open',
        meta: { fromStatus: null, toStatus: 'open' },
        createdAt: '2026-12-15T11:00:00.000Z',
      },
    ],
    ...overrides,
  };
}

describe('Incident Triage Workflows', () => {
  it('StatusTransitionBar displays allowed transitions only and submits resolve + restore service health', async () => {
    const user = userEvent.setup();
    const openIncident = buildIncident({ status: 'open' });
    const onTransitioned = vi.fn();

    vi.mocked(incidentsApi.transitionIncidentStatus).mockResolvedValueOnce({
      ...openIncident,
      status: 'resolved',
    });

    const { rerender } = render(
      <ToastProvider>
        <StatusTransitionBar incident={openIncident} onTransitioned={onTransitioned} />
      </ToastProvider>
    );

    expect(screen.getByRole('button', { name: /start investigation/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /mark mitigated/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /resolve incident/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reopen investigation/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /resolve incident/i }));

    expect(
      screen.getByLabelText(/restore checkout api health to operational/i)
    ).toBeChecked();

    await user.type(screen.getByLabelText(/transition note/i), 'Rolled back release');
    await user.click(screen.getByRole('button', { name: /confirm resolved/i }));

    await waitFor(() => {
      expect(incidentsApi.transitionIncidentStatus).toHaveBeenCalledWith('inc-107', {
        status: 'resolved',
        author: 'On-Call Engineer',
        note: 'Rolled back release',
        updateServiceHealth: 'operational',
      });
    });
    expect(onTransitioned).toHaveBeenCalled();

    rerender(
      <ToastProvider>
        <StatusTransitionBar
          incident={buildIncident({ status: 'resolved' })}
          onTransitioned={onTransitioned}
        />
      </ToastProvider>
    );

    expect(screen.getByRole('button', { name: /reopen investigation/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /mark mitigated/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /resolve incident/i })).not.toBeInTheDocument();
  });

  it('StatusTransitionBar surfaces 409 INVALID_STATUS_TRANSITION errors cleanly', async () => {
    const user = userEvent.setup();
    vi.mocked(incidentsApi.transitionIncidentStatus).mockRejectedValueOnce(
      new ApiError("Cannot transition incident from 'open' to 'resolved'", {
        status: 409,
        code: 'INVALID_STATUS_TRANSITION',
      })
    );

    render(
      <ToastProvider>
        <StatusTransitionBar incident={buildIncident()} onTransitioned={vi.fn()} />
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: /resolve incident/i }));
    await user.click(screen.getByRole('button', { name: /confirm resolved/i }));

    expect(
      await screen.findByText("Cannot transition incident from 'open' to 'resolved'")
    ).toBeInTheDocument();
  });

  it('IncidentTimeline validates non-empty messages and appends notes via API', async () => {
    const user = userEvent.setup();
    const incident = buildIncident();
    const onUpdated = vi.fn();

    vi.mocked(incidentsApi.appendIncidentTimeline).mockResolvedValueOnce({
      ...incident,
      timeline: [
        ...incident.timeline,
        {
          _id: 'tl-2',
          author: 'Maya Chen',
          type: 'note',
          message: 'Pool clients hit 98%',
          createdAt: '2026-12-15T11:10:00.000Z',
        },
      ],
    });

    render(
      <ToastProvider>
        <IncidentTimeline incident={incident} onUpdated={onUpdated} />
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: /post note/i }));
    expect(incidentsApi.appendIncidentTimeline).not.toHaveBeenCalled();
    expect(screen.getByText('Please enter a timeline update message.')).toBeInTheDocument();

    const authorInput = screen.getByLabelText('Author');
    await user.clear(authorInput);
    await user.type(authorInput, 'Maya Chen');
    await user.type(screen.getByLabelText(/add timeline update/i), 'Pool clients hit 98%');
    await user.click(screen.getByRole('button', { name: /post note/i }));

    await waitFor(() => {
      expect(incidentsApi.appendIncidentTimeline).toHaveBeenCalledWith('inc-107', {
        type: 'note',
        author: 'Maya Chen',
        message: 'Pool clients hit 98%',
      });
    });

    expect(screen.getByLabelText(/add timeline update/i)).toHaveValue('');
    expect(onUpdated).toHaveBeenCalled();
  });

  it('PostmortemEditor validates structured actionItems, saves rootCause + actionItems, and copies Markdown', async () => {
    const user = userEvent.setup();
    const writeTextSpy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const incident = buildIncident({
      status: 'mitigated',
      assignee: 'Saiful Haq',
      resolutionMinutes: 35,
    });
    const onUpdated = vi.fn();

    vi.mocked(incidentsApi.updateIncident).mockResolvedValueOnce({
      ...incident,
      rootCause: 'Missing idle connection timeout',
    });

    render(
      <ToastProvider>
        <PostmortemEditor incident={incident} onUpdated={onUpdated} />
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: /add action item/i }));
    await user.type(screen.getByLabelText('Action item 1 owner'), 'Saiful');
    await user.click(screen.getByRole('button', { name: /save postmortem/i }));

    expect(incidentsApi.updateIncident).not.toHaveBeenCalled();
    expect(
      screen.getByText('Each action item with an owner must include a description.')
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText('Root Cause Summary'), 'Missing idle connection timeout');
    await user.type(
      screen.getByLabelText('Action item 1 description'),
      'Configure Redis idleTimeoutMillis'
    );
    await user.click(screen.getByLabelText('Mark action item 1 done'));

    await user.click(screen.getByRole('button', { name: /copy postmortem/i }));
    expect(writeTextSpy).toHaveBeenCalledWith(
      [
        '# Postmortem: INC-107 — Checkout API 503 errors',
        '',
        '- **Service:** Checkout API',
        '- **Severity:** SEV1',
        '- **Status:** mitigated',
        '- **Assignee:** Saiful Haq',
        '- **Resolution Time:** 35 min',
        '',
        '## Root Cause',
        'Missing idle connection timeout',
        '',
        '## Follow-up Action Items',
        '- [x] Configure Redis idleTimeoutMillis _(Owner: Saiful)_',
      ].join('\n')
    );

    await user.click(screen.getByRole('button', { name: /save postmortem/i }));

    await waitFor(() => {
      expect(incidentsApi.updateIncident).toHaveBeenCalledWith('inc-107', {
        rootCause: 'Missing idle connection timeout',
        actionItems: [
          {
            text: 'Configure Redis idleTimeoutMillis',
            owner: 'Saiful',
            done: true,
          },
        ],
      });
    });
    expect(onUpdated).toHaveBeenCalled();
  });

  it('PostmortemEditor Download .md calls the export helper, triggers a jsdom-safe download, and toasts success', async () => {
    const user = userEvent.setup();
    const blob = new Blob(['# Incident INC-107'], { type: 'text/markdown' });
    vi.mocked(incidentsApi.downloadIncidentPostmortem).mockResolvedValueOnce({
      blob,
      filename: 'INC-107-postmortem.md',
    });

    const createObjectURL = vi.fn((value) => {
      expect(value).toBe(blob);
      return 'blob:mock-postmortem-url';
    });
    const revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });

    try {
      render(
        <ToastProvider>
          <PostmortemEditor incident={buildIncident()} onUpdated={vi.fn()} />
          <ToastContainer />
        </ToastProvider>
      );

      const downloadButton = screen.getByRole('button', { name: /download \.md/i });
      expect(downloadButton).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /copy postmortem/i })).toBeInTheDocument();

      await user.click(downloadButton);

      await waitFor(() => {
        expect(incidentsApi.downloadIncidentPostmortem).toHaveBeenCalledWith(
          'inc-107',
          'INC-107-postmortem.md'
        );
      });
      expect(createObjectURL).toHaveBeenCalledWith(blob);
      expect(clickSpy).toHaveBeenCalled();
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-postmortem-url');
      expect(await screen.findByText('Postmortem .md downloaded')).toBeInTheDocument();
    } finally {
      clickSpy.mockRestore();
    }
  });

  it('PostmortemEditor Download .md surfaces 404 NOT_FOUND cleanly without downloading', async () => {
    const user = userEvent.setup();
    vi.mocked(incidentsApi.downloadIncidentPostmortem).mockRejectedValueOnce(
      new ApiError('Incident not found', { status: 404, code: 'NOT_FOUND' })
    );

    const createObjectURL = vi.fn(() => 'blob:should-not-be-used');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });

    render(
      <ToastProvider>
        <PostmortemEditor incident={buildIncident()} onUpdated={vi.fn()} />
        <ToastContainer />
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: /download \.md/i }));

    expect((await screen.findAllByText('Incident not found')).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Download failed')).toBeInTheDocument();
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /download \.md/i })).not.toBeDisabled();
  });

  it('RunbookDrawer persists checklist progress in localStorage, copies checklist, and logs runbook_applied', async () => {
    const user = userEvent.setup();
    const incident = buildIncident();
    const onUpdated = vi.fn();
    const writeTextSpy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();

    vi.mocked(incidentsApi.appendIncidentTimeline).mockResolvedValueOnce(incident);

    render(
      <ToastProvider>
        <RunbookDrawer incident={incident} runbooks={[incident.runbook]} onUpdated={onUpdated} />
      </ToastProvider>
    );

    expect(screen.getByText('0/2 steps')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');

    await user.click(screen.getByRole('checkbox', { name: 'Checklist step 1' }));

    expect(screen.getByText('1/2 steps')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
    expect(JSON.parse(window.localStorage.getItem('opsledger:checklist:inc-107:rb-1'))).toEqual({
      0: true,
    });

    await user.click(screen.getByRole('button', { name: /copy checklist/i }));
    expect(writeTextSpy).toHaveBeenCalledWith(
      '# Redis Connection Pool Recovery\n\n- [x] Check Redis CLIENT LIST\n- [ ] Restart saturated pods'
    );

    await user.click(screen.getByRole('button', { name: /log runbook applied/i }));
    await waitFor(() => {
      expect(incidentsApi.appendIncidentTimeline).toHaveBeenCalledWith('inc-107', {
        type: 'runbook_applied',
        author: 'On-Call Engineer',
        runbookId: 'rb-1',
        message: 'Applied runbook "Redis Connection Pool Recovery" (1/2 checklist steps checked)',
      });
    });
    expect(onUpdated).toHaveBeenCalled();
  });
});
