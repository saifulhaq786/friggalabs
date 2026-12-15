import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.js';
import * as servicesApi from '../api/services.js';
import { ServiceDeleteDialog } from '../components/services/ServiceDeleteDialog.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';

vi.mock('../api/services.js', async () => {
  const actual = await vi.importActual('../api/services.js');
  return {
    ...actual,
    deleteService: vi.fn(),
  };
});

const SERVICE = {
  _id: 'svc-checkout',
  name: 'Checkout API',
};

describe('ServiceDeleteDialog', () => {
  it('blocks deletion on 409 SERVICE_HAS_ACTIVE_INCIDENTS and renders incidentKeys + link', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    vi.mocked(servicesApi.deleteService).mockRejectedValueOnce(
      new ApiError('Cannot delete service with active incidents', {
        status: 409,
        code: 'SERVICE_HAS_ACTIVE_INCIDENTS',
        details: {
          activeIncidentCount: 2,
          incidentKeys: ['INC-101', 'INC-107'],
        },
      })
    );

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ToastProvider>
          <ServiceDeleteDialog
            service={SERVICE}
            isOpen
            onClose={onClose}
            onDeleted={vi.fn()}
          />
        </ToastProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /^delete service$/i }));

    expect(await screen.findByText('Cannot delete service with active incidents')).toBeInTheDocument();
    expect(screen.getByText('INC-101')).toBeInTheDocument();
    expect(screen.getByText('INC-107')).toBeInTheDocument();

    const activeLink = screen.getByRole('link', {
      name: /view active incidents for checkout api/i,
    });
    expect(activeLink).toHaveAttribute(
      'href',
      '/incidents?serviceId=svc-checkout&status=open,investigating,mitigated'
    );

    expect(screen.queryByRole('button', { name: /^delete service/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^close$/i })).toBeInTheDocument();
  });

  it('handles 409 SERVICE_HAS_RESOLVED_INCIDENTS and retries with cascade=true on confirmation', async () => {
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    const onClose = vi.fn();

    vi.mocked(servicesApi.deleteService)
      .mockRejectedValueOnce(
        new ApiError(
          'Service has resolved incident history. Retry with ?cascade=true to remove historical incidents.',
          {
            status: 409,
            code: 'SERVICE_HAS_RESOLVED_INCIDENTS',
            details: { resolvedIncidentCount: 3 },
          }
        )
      )
      .mockResolvedValueOnce({
        deletedId: 'svc-checkout',
        unlinkedRunbooksCount: 1,
        deletedResolvedIncidentsCount: 3,
      });

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ToastProvider>
          <ServiceDeleteDialog
            service={SERVICE}
            isOpen
            onClose={onClose}
            onDeleted={onDeleted}
          />
        </ToastProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /^delete service$/i }));

    expect(
      await screen.findByText(/this service has 3 resolved historical incidents/i)
    ).toBeInTheDocument();

    const cascadeBtn = screen.getByRole('button', { name: /delete service & 3 resolved/i });
    await user.click(cascadeBtn);

    await waitFor(() => {
      expect(servicesApi.deleteService).toHaveBeenNthCalledWith(1, 'svc-checkout', {
        cascade: false,
      });
      expect(servicesApi.deleteService).toHaveBeenNthCalledWith(2, 'svc-checkout', {
        cascade: true,
      });
    });

    expect(onDeleted).toHaveBeenCalledWith({
      deletedId: 'svc-checkout',
      unlinkedRunbooksCount: 1,
      deletedResolvedIncidentsCount: 3,
    });
    expect(onClose).toHaveBeenCalled();
  });
});
