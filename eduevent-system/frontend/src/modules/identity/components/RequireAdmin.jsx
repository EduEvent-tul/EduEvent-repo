import { Link, Outlet } from 'react-router-dom';
import { useSession } from '../hooks';
import { isAdmin } from '../utils';
import EmptyState from './EmptyState';

export default function RequireAdmin() {
  const { user } = useSession();

  if (!isAdmin(user)) {
    return (
      <main className="idn idn-page idn-narrow">
        <EmptyState
          title="Administrator access required"
          action={
            <Link className="idn-btn" to="/profile">
              Go to my profile
            </Link>
          }
        >
          Your account does not have permission to view this page.
        </EmptyState>
      </main>
    );
  }

  return <Outlet />;
}
