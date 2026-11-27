import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { LoadingState } from '../components/LoadingState';

const homeForRole = (role) => ({ executive: '/executive', applicant: '/applicant', interviewer: '/interviewer' }[role] || '/');

export function RequireRole({ roles, children }) {
  const { user, status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <LoadingState message="Restoring your session…" />;
  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate replace to={`/login?next=${encodeURIComponent(next)}`} />;
  }
  if (!roles.includes(user.role)) return <Navigate replace to={homeForRole(user.role)} />;
  return children;
}

export { homeForRole };
