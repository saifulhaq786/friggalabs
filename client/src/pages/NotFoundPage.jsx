import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState.jsx';

export function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="The requested OpsLedger route does not exist."
      action={
        <Link to="/" className="btn btn-primary">
          Return to Operations Overview
        </Link>
      }
    />
  );
}
