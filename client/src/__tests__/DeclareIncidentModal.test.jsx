import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.js';
import * as incidentsApi from '../api/incidents.js';
import { DeclareIncidentModal } from '../components/incidents/DeclareIncidentModal.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';

vi.mock('../api/incidents.js', async () => {
  const actual = await vi.importActual('../api/incidents.js');
  return {
    ...actual,
    createIncident: vi.fn(),
  };
});

const SERVICES = [
  { _id: 'svc-1', name: 'Checkout API', healthStatus: 'operational' },
  { _id: 'svc-2', name: 'Auth Gateway', healthStatus: 'degraded' },
];

const RUNBOOKS = [
  { _id: 'rb-1', title: 'Redis Connection Pool Recovery', serviceId: 'svc-1' },
  { _id: 'rb-2', title: 'SEV1 Cross-Service Triage', serviceId: null },
];

describe('DeclareIncidentModal', () => {
  it('blocks empty submission with inline client validation errors', async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <DeclareIncidentModal
          isOpen
          onClose={vi.fn()}
          services={SERVICES}
          runbooks={RUNBOOKS}
          onCreated={vi.fn()}
        />
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: /declare incident/i }));

    expect(incidentsApi.createIncident).not.toHaveBeenCalled();
    expect(screen.getByText('Incident title must be at least 3 characters.')).toBeInTheDocument();
    expect(screen.getByText('Please select an affected service.')).toBeInTheDocument();
    expect(screen.getByLabelText(/incident title/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/affected service/i)).toHaveAttribute('aria-invalid', 'true');
  });

  it('maps 400 VALIDATION_ERROR details onto form fields when API rejects payload', async () => {
    const user = userEvent.setup();
    vi.mocked(incidentsApi.createIncident).mockRejectedValueOnce(
      new ApiError('Request validation failed', {
        status: 400,
        code: 'VALIDATION_ERROR',
        details: [
          { path: 'title', message: 'Incident title fails policy check' },
          { path: 'severity', message: 'Severity level requires IC signoff' },
        ],
      })
    );

    render(
      <ToastProvider>
        <DeclareIncidentModal
          isOpen
          onClose={vi.fn()}
          services={SERVICES}
          runbooks={RUNBOOKS}
          defaultServiceId="svc-1"
          onCreated={vi.fn()}
        />
      </ToastProvider>
    );

    await user.type(screen.getByLabelText(/incident title/i), 'Checkout timeout spike');
    await user.click(screen.getByRole('button', { name: /declare incident/i }));

    expect(await screen.findByText('Incident title fails policy check')).toBeInTheDocument();
    expect(screen.getByText('Severity level requires IC signoff')).toBeInTheDocument();
    expect(screen.getByText('Request validation failed')).toBeInTheDocument();
  });

  it('submits valid incident payload including optional runbook and service health update', async () => {
    const user = userEvent.setup();
    const onCreated = vi.fn();
    const onClose = vi.fn();
    const createdIncident = {
      _id: 'inc-108',
      incidentKey: 'INC-108',
      title: 'Stripe webhook 504 timeouts',
    };

    vi.mocked(incidentsApi.createIncident).mockResolvedValueOnce(createdIncident);

    render(
      <ToastProvider>
        <DeclareIncidentModal
          isOpen
          onClose={onClose}
          services={SERVICES}
          runbooks={RUNBOOKS}
          onCreated={onCreated}
        />
      </ToastProvider>
    );

    await user.type(screen.getByLabelText(/incident title/i), '  Stripe webhook 504 timeouts  ');
    await user.selectOptions(screen.getByLabelText(/affected service/i), 'svc-1');
    await user.selectOptions(screen.getByLabelText(/severity/i), 'sev1');
    await user.selectOptions(screen.getByLabelText(/attach runbook/i), 'rb-1');
    await user.selectOptions(screen.getByLabelText(/update service health/i), 'outage');
    await user.type(screen.getByLabelText(/assignee/i), 'Saiful Haq');
    const authorInput = screen.getByLabelText(/declared by/i);
    await user.clear(authorInput);
    await user.type(authorInput, 'Maya Chen');
    await user.type(screen.getByLabelText(/impact summary/i), 'Elevated 504 errors on payment flow');

    await user.click(screen.getByRole('button', { name: /declare incident/i }));

    await waitFor(() => {
      expect(incidentsApi.createIncident).toHaveBeenCalledWith({
        title: 'Stripe webhook 504 timeouts',
        severity: 'sev1',
        serviceId: 'svc-1',
        runbookId: 'rb-1',
        updateServiceHealth: 'outage',
        assignee: 'Saiful Haq',
        author: 'Maya Chen',
        summary: 'Elevated 504 errors on payment flow',
      });
    });

    expect(window.localStorage.getItem('opsledger:operator')).toBe('Maya Chen');
    expect(onCreated).toHaveBeenCalledWith(createdIncident);
    expect(onClose).toHaveBeenCalled();
  });
});
