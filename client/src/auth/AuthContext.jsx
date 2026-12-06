import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { request, setSessionExpiredHandler, setTokenGetter } from '../api';

const TOKEN_KEY = 'clubflow-token';
const AuthContext = createContext(null);

setTokenGetter(() => sessionStorage.getItem(TOKEN_KEY));

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (sessionStorage.getItem(TOKEN_KEY) ? 'loading' : 'ready'));
  const [sessionMessage, setSessionMessage] = useState('');
  const shouldRestoreSession = useRef(Boolean(sessionStorage.getItem(TOKEN_KEY)));

  useEffect(() => {
    setSessionExpiredHandler(() => {
      sessionStorage.removeItem(TOKEN_KEY);
      setTokenGetter(() => null);
      shouldRestoreSession.current = false;
      setToken(null);
      setUser(null);
      setStatus('ready');
      setSessionMessage('Your session has expired. Please sign in again.');
    });
    return () => setSessionExpiredHandler(() => {});
  }, []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setStatus('ready');
      return undefined;
    }
    if (!shouldRestoreSession.current) return undefined;
    shouldRestoreSession.current = false;
    const controller = new AbortController();
    request('/api/auth/me', { signal: controller.signal })
      .then((nextUser) => setUser(nextUser))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          sessionStorage.removeItem(TOKEN_KEY);
          setToken(null);
          setUser(null);
          setSessionMessage('Your session has expired. Please sign in again.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setStatus('ready');
      });
    return () => controller.abort();
  }, [token]);

  const value = useMemo(
    () => ({
      token,
      user,
      status,
      async login(email, password) {
        const answer = await request('/api/auth/login', { method: 'POST', body: { email, password } });
        setTokenGetter(() => answer.token);
        shouldRestoreSession.current = false;
        sessionStorage.setItem(TOKEN_KEY, answer.token);
        setToken(answer.token);
        setUser(answer.user);
        setStatus('ready');
        setSessionMessage('');
        return answer.user;
      },
      logout() {
        sessionStorage.removeItem(TOKEN_KEY);
        setTokenGetter(() => null);
        shouldRestoreSession.current = false;
        setToken(null);
        setUser(null);
        setStatus('ready');
        setSessionMessage('');
      },
      sessionMessage,
      clearSessionMessage() {
        setSessionMessage('');
      }
    }),
    [token, user, status, sessionMessage]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
