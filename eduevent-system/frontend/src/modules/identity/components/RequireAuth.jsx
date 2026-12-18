import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { identityApi } from '../api';
import { useSession } from '../hooks';
import { getTokenExpiry } from '../utils';
import Loader from './Loader';

export default function RequireAuth() {
  const { user, refreshUser, handleAuthError, expireSession } = useSession();
  const location = useLocation();
  const [verifiedId, setVerifiedId] = useState(null);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (userId === null) return undefined;
    let active = true;
    identityApi
      .getMe()
      .then((fresh) => {
        if (!active) return;
        refreshUser(fresh);
        setVerifiedId(userId);
      })
      .catch((error) => {
        if (!active) return;
        if (!handleAuthError(error)) setVerifiedId(userId);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (userId === null) return undefined;
    const expiry = getTokenExpiry(localStorage.getItem('token') || '');
    if (!expiry) return undefined;
    const delay = expiry.getTime() - Date.now();
    if (delay <= 0) {
      expireSession();
      return undefined;
    }
    const timer = setTimeout(expireSession, Math.min(delay, 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [userId]);

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (verifiedId !== userId) {
    return (
      <main className="idn idn-page">
        <Loader label="Checking your session…" />
      </main>
    );
  }

  return <Outlet />;
}
