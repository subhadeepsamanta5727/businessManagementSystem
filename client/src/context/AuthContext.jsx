import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAccessToken } from '../services/api';

const AuthContext = createContext(null);
const SESSION_HINT_KEY = 'bms_has_session';

function hasSessionHint() {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => hasSessionHint());
  const [loggingOut, setLoggingOut] = useState(false);

  const restoreSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setAccessToken(data.accessToken);
        setUser(data.user);
        try {
          localStorage.setItem(SESSION_HINT_KEY, '1');
        } catch {
          // ignore
        }
      } else {
        setUser(null);
        try {
          localStorage.removeItem(SESSION_HINT_KEY);
        } catch {
          // ignore
        }
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const login = async (email, password) => {
    const data = await api.post('/api/auth/login', { email, password });
    setAccessToken(data.accessToken);
    setUser(data.user);
    try {
      localStorage.setItem(SESSION_HINT_KEY, '1');
    } catch {
      // ignore
    }
    return data.user;
  };

  const logout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await Promise.all([
        api.post('/api/auth/logout').catch(() => {}),
        new Promise((r) => setTimeout(r, 450)),
      ]);
    } finally {
      try {
        localStorage.removeItem(SESSION_HINT_KEY);
      } catch {
        // ignore
      }
      setAccessToken(null);
      setUser(null);
      setLoggingOut(false);
    }
  };

  const can = useCallback(
    (moduleKey, action = 'view') => {
      if (!user?.role) return false;
      if (user.role.isSuperAdmin) return true;
      return Boolean(user.role.permissions?.[moduleKey]?.[action]);
    },
    [user]
  );

  return (
    <AuthContext.Provider value={{ user, loading, loggingOut, login, logout, can, restoreSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
