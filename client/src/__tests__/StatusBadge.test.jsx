import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from '../components/common/StatusBadge.jsx';

describe('StatusBadge', () => {
  it('renders severity badges with semantic labels and metadata attributes', () => {
    const { rerender } = render(<StatusBadge kind="severity" value="sev1" />);
    let badge = screen.getByText('SEV1').closest('span[data-kind]');
    expect(badge).toHaveAttribute('data-kind', 'severity');
    expect(badge).toHaveAttribute('data-value', 'sev1');
    expect(badge).toHaveAttribute('title', 'Critical Impact');

    rerender(<StatusBadge kind="severity" value="sev2" />);
    expect(screen.getByText('SEV2')).toBeInTheDocument();

    rerender(<StatusBadge kind="severity" value="sev3" />);
    expect(screen.getByText('SEV3')).toBeInTheDocument();

    rerender(<StatusBadge kind="severity" value="sev4" />);
    expect(screen.getByText('SEV4')).toBeInTheDocument();
  });

  it('renders incident status and service health badges accurately', () => {
    render(
      <>
        <StatusBadge kind="status" value="open" />
        <StatusBadge kind="status" value="investigating" />
        <StatusBadge kind="status" value="mitigated" />
        <StatusBadge kind="status" value="resolved" />
        <StatusBadge kind="health" value="operational" />
        <StatusBadge kind="health" value="degraded" />
        <StatusBadge kind="health" value="outage" />
        <StatusBadge kind="tier" value="critical" />
      </>
    );

    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.getByText('Investigating')).toBeInTheDocument();
    expect(screen.getByText('Mitigated')).toBeInTheDocument();
    expect(screen.getByText('Resolved')).toBeInTheDocument();
    expect(screen.getByText('Operational')).toBeInTheDocument();
    expect(screen.getByText('Degraded')).toBeInTheDocument();
    expect(screen.getByText('Outage')).toBeInTheDocument();
    expect(screen.getByText('Critical')).toBeInTheDocument();
  });

  it('supports custom labels and hiding the semantic status dot', () => {
    const { container } = render(
      <StatusBadge kind="neutral" value="2/5 steps" label="2/5 done" showDot={false} />
    );

    expect(screen.getByText('2/5 done')).toBeInTheDocument();
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(0);
  });
});
