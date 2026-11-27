import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { request, setTokenGetter } from '../api';

const TOKEN_KEY = 'clubflow-token';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (sessionStorage.getItem(TOKEN_KEY) ? 'loading' : 'ready'));

  useEffect(() => {
    setTokenGetter(() => token);
  }, [token]);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setStatus('ready');
      return undefined;
    }
    const controller = new AbortController();
    setStatus('loading');
    request('/api/auth/me', { signal: controller.signal })
      .then((nextUser) => setUser(nextUser))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          sessionStorage.removeItem(TOKEN_KEY);
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setStatus('ready');
      });
    return () => controller.abort();
  }, [token]);

  const value = useMemo(() => ({
    token,
    user,
    status,
    async login(email, password) {
      const answer = await request('/api/auth/login', { method: 'POST', body: { email, password } });
      sessionStorage.setItem(TOKEN_KEY, answer.token);
      setToken(answer.token);
      setUser(answer.user);
      setStatus('ready');
      return answer.user;
    },
    logout() {
      sessionStorage.removeItem(TOKEN_KEY);
      setToken(null);
      setUser(null);
      setStatus('ready');
    }
  }), [token, user, status]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
