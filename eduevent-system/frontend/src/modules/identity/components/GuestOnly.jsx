import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSession } from '../hooks';

export default function GuestOnly() {
  const { user } = useSession();
  const location = useLocation();

  if (user) {
    const from = location.state?.from;
    const target = from ? `${from.pathname}${from.search || ''}` : '/profile';
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
