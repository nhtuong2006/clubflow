import { useCallback, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { request } from '../api';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { useLoad } from '../components/useLoad';

const statusLabel = { submitted: 'Submitted', shortlisted: 'Shortlisted', rejected: 'Rejected' };
const resultLabel = { pass: 'Pass', fail: 'Fail' };

function formatDateTime(value) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value));
}

export default function ApplicantHome() {
  const location = useLocation();
  const openId = new URLSearchParams(location.search).get('open');
  const [notice] = useState(() => {
    const stored = sessionStorage.getItem('clubflow-application-notice');
    sessionStorage.removeItem('clubflow-application-notice');
    return stored;
  });
  const fetchApplications = useCallback((signal) => request('/api/applications/mine', { signal }), []);
  const { status, data, error, reload } = useLoad(fetchApplications, []);
  if (status === 'loading') return <LoadingState message="Loading your applications…" />;
  if (status === 'error') return <ErrorState message={error.message} onRetry={reload} />;
  if (status === 'empty') return <section><div className="page-title"><div><h1>My applications</h1></div></div><EmptyState message={<><span>You have not applied yet. </span><Link to="/">View the campaign</Link></>} /></section>;

  return <section>
    <div className="page-title"><div><h1>My applications</h1><p className="lead">Track each application, interview, and published result.</p></div></div>
    {openId && <p className="form-message" role="status">{notice || `Opened application ${openId}.`}</p>}
    <div className="table-wrap" aria-label="My applications table">
      <table>
        <caption>My applications</caption>
        <thead><tr><th scope="col">Position</th><th scope="col">Submitted</th><th scope="col">Status</th><th scope="col">Interview</th><th scope="col">Result</th></tr></thead>
        <tbody>{data.items.map((application) => {
          const isOpen = application.id === openId;
          return <tr key={application.id} className={isOpen ? 'is-open' : undefined}>
            <th scope="row">{application.positionTitle}{isOpen && <span className="opened-mark">Opened application</span>}</th>
            <td>{formatDateTime(application.submittedAt)}</td>
            <td>{statusLabel[application.status] || application.status}</td>
            <td>{application.interview ? <>{formatDateTime(application.interview.start)}<span className="cell-sub">{application.interview.room}</span></> : 'Not scheduled yet'}</td>
            <td>{resultLabel[application.result] || 'Not published yet'}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  </section>;
}
