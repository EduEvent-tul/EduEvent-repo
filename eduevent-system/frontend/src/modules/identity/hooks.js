import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './context/AuthContext';
import { identityApi } from './api';
import { isAuthError } from './utils';

// Thin adapter over AuthContext: it keeps the context's own login(email, password) / logout() contract.
export function useSession() {
  const { user, logout, setUser } = useAuth();
  // The context's logout() clears the local session first, then re-throws a failed server call.
  const quietLogout = () => logout().catch(() => null);

  return {
    user,
    // Store a user object that was just loaded from the API (GET/PATCH /auth/me).
    refreshUser: (apiUser) => {
      localStorage.setItem('user', JSON.stringify(apiUser));
      setUser(apiUser);
    },
    endSession: quietLogout,
    expireSession: quietLogout,
    handleAuthError: (error) => {
      if (!isAuthError(error)) return false;
      quietLogout();
      return true;
    },
  };
}

export function useLoad(loader, deps = []) {
  const { handleAuthError } = useSession();
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    setState((previous) => ({ ...previous, loading: true, error: null }));
    loader()
      .then((data) => {
        if (active) setState({ data, error: null, loading: false });
      })
      .catch((error) => {
        if (!active || handleAuthError(error)) return;
        setState({ data: null, error, loading: false });
      });
    return () => {
      active = false;
    };
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((value) => value + 1), []);
  const setData = useCallback(
    (updater) =>
      setState((previous) => ({
        ...previous,
        data: typeof updater === 'function' ? updater(previous.data) : updater,
      })),
    [],
  );

  return { ...state, reload, setData };
}

export function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
