import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { identityApi } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('token')));

  const saveSession = (token, userData) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  };

  const clearSession = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  useEffect(() => {
    let active = true;
    if (!localStorage.getItem('token')) {
      setLoading(false);
      return () => { active = false; };
    }
    identityApi.getMe()
      .then((currentUser) => {
        if (active) {
          localStorage.setItem('user', JSON.stringify(currentUser));
          setUser(currentUser);
        }
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const login = async (email, password) => {
    const result = await identityApi.login({ email, password });
    saveSession(result.access_token, result.user);
    return result.user;
  };

  const register = async (data) => identityApi.register(data);

  const logout = async () => {
    try {
      if (localStorage.getItem('token')) await identityApi.logout();
    } finally {
      clearSession();
    }
  };

  const refreshUser = async () => {
    const currentUser = await identityApi.getMe();
    localStorage.setItem('user', JSON.stringify(currentUser));
    setUser(currentUser);
    return currentUser;
  };

  const value = useMemo(() => ({ user, loading, login, register, logout, refreshUser, setUser }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
