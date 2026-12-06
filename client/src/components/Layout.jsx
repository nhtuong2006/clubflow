import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const roleLinks = {
  executive: [
    ['Executive home', '/executive'],
    ['Campaign', '/executive/campaign'],
    ['Setup', '/executive/setup'],
    ['Applications', '/executive/applications'],
    ['Schedule', '/executive/schedule'],
    ['Results', '/executive/results']
  ],
  applicant: [['Applicant home', '/applicant']],
  interviewer: [['Interviewer home', '/interviewer']]
};

export function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const links = user ? roleLinks[user.role] || [] : [];
  const signOut = () => {
    logout();
    navigate('/');
  };
  return (
    <>
      <header className="app-header">
        <p className="brand">ClubFlow</p>
        {user && (
          <p className="user">
            {user.name} <span className="user-role">{user.role}</span>
          </p>
        )}
      </header>
      <nav className="app-nav" aria-label="Main navigation">
        <ul className="nav-list">
          <li>
            <Link to="/">Home</Link>
          </li>
          {links.map(([label, path]) => (
            <li key={path}>
              <Link to={path}>{label}</Link>
            </li>
          ))}
          <li>
            {user ? (
              <button className="button button-secondary" type="button" onClick={signOut}>
                Sign out
              </button>
            ) : (
              <Link className="button button-secondary" to="/login">
                Sign in
              </Link>
            )}
          </li>
        </ul>
      </nav>
      <main className="app-main">{children}</main>
      <footer className="app-footer">
        <p>ClubFlow · Student recruitment made clear.</p>
      </footer>
    </>
  );
}
