import { useRef } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useSearchParams } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IncidentFilters } from '../components/incidents/IncidentFilters.jsx';

const SERVICES = [
  { _id: 'svc-1', name: 'Checkout API' },
  { _id: 'svc-2', name: 'Auth Gateway' },
];

function UrlSyncedFilterHarness() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;
  const location = useLocation();

  const values = {
    q: searchParams.get('q') || '',
    assignee: searchParams.get('assignee') || '',
    status: searchParams.get('status') || '',
    severity: searchParams.get('severity') || '',
    serviceId: searchParams.get('serviceId') || '',
    sort: searchParams.get('sort') || '-startedAt',
  };

  const handleFilterChange = (key, value) => {
    const next = new URLSearchParams(searchParamsRef.current);
    if (!value || (key === 'sort' && value === '-startedAt')) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    searchParamsRef.current = next;
    setSearchParams(next);
  };

  return (
    <div>
      <IncidentFilters
        values={values}
        services={SERVICES}
        onFilterChange={handleFilterChange}
        onReset={() => setSearchParams({})}
      />
      <output data-testid="query-output">{location.search}</output>
    </div>
  );
}

describe('IncidentFilters', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces search input by 250ms before invoking onFilterChange', () => {
    vi.useFakeTimers();
    const onFilterChange = vi.fn();

    render(
      <IncidentFilters
        values={{ q: '', status: '', severity: '', serviceId: '', sort: '-startedAt' }}
        services={SERVICES}
        onFilterChange={onFilterChange}
        onReset={vi.fn()}
      />
    );

    const searchInput = screen.getByLabelText('Search');
    fireEvent.change(searchInput, { target: { value: 'redis' } });

    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(onFilterChange).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(onFilterChange).toHaveBeenCalledWith('q', 'redis');
  });

  it('syncs CSV status, severity, service, sort, and debounced search into URLSearchParams and resets cleanly', () => {
    vi.useFakeTimers();

    render(
      <MemoryRouter
        initialEntries={['/incidents']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <UrlSyncedFilterHarness />
      </MemoryRouter>
    );

    const clearBtn = screen.getByRole('button', { name: /clear/i });
    expect(clearBtn).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'open,investigating,mitigated' },
    });
    fireEvent.change(screen.getByLabelText('Severity'), {
      target: { value: 'sev1,sev2' },
    });
    fireEvent.change(screen.getByLabelText('Service'), {
      target: { value: 'svc-1' },
    });
    fireEvent.change(screen.getByLabelText('Sort'), {
      target: { value: 'severity,-startedAt' },
    });
    fireEvent.change(screen.getByLabelText('Search'), {
      target: { value: 'INC-107' },
    });
    fireEvent.change(screen.getByLabelText('Assignee'), {
      target: { value: 'Maya' },
    });

    act(() => {
      vi.advanceTimersByTime(250);
    });

    const searchStr = screen.getByTestId('query-output').textContent;
    const params = new URLSearchParams(searchStr);
    expect(params.get('status')).toBe('open,investigating,mitigated');
    expect(params.get('severity')).toBe('sev1,sev2');
    expect(params.get('serviceId')).toBe('svc-1');
    expect(params.get('sort')).toBe('severity,-startedAt');
    expect(params.get('q')).toBe('INC-107');
    expect(params.get('assignee')).toBe('Maya');

    expect(clearBtn).toBeEnabled();
    fireEvent.click(clearBtn);

    expect(screen.getByTestId('query-output').textContent).toBe('');
    expect(screen.getByLabelText('Search')).toHaveValue('');
    expect(screen.getByLabelText('Assignee')).toHaveValue('');
    expect(clearBtn).toBeDisabled();
  });
});
