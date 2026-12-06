import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api';
import { useAuth } from '../auth/AuthContext';
import { homeForRole } from '../auth/RequireRole';

function safeNext(value) {
  return value && value.startsWith('/') && !value.startsWith('//') && !/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : null;
}

export default function LoginPage() {
  const { login, sessionMessage } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!email.trim()) nextErrors.email = 'E-mail is required.';
    if (!password) nextErrors.password = 'Password is required.';
    setFieldErrors(nextErrors);
    setMessage('');
    if (Object.keys(nextErrors).length) return;
    setSubmitting(true);
    try {
      const user = await login(email, password);
      const next = safeNext(new URLSearchParams(location.search).get('next'));
      navigate(next || homeForRole(user.role), { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) setFieldErrors(error.fields);
      else setMessage(error.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="login-page">
      <div className="page-title">
        <div>
          <h1>Sign in</h1>
          <p>Use the account issued for your ClubFlow role.</p>
        </div>
      </div>
      <form className="card login-form" onSubmit={submit} noValidate>
        {(sessionMessage || message) && (
          <p className="form-message" role="alert">
            {sessionMessage || message}
          </p>
        )}
        <div className="field">
          <label htmlFor="email">E-mail</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-describedby={fieldErrors.email ? 'email-error' : undefined}
          />
          {fieldErrors.email && (
            <p className="field-error" id="email-error">
              {fieldErrors.email}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby={fieldErrors.password ? 'password-error' : undefined}
          />
          {fieldErrors.password && (
            <p className="field-error" id="password-error">
              {fieldErrors.password}
            </p>
          )}
        </div>
        <button className="button button-primary" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </section>
  );
}
