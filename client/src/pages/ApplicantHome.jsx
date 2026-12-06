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
  const fetchNotifications = useCallback((signal) => request('/api/notifications', { signal }), []);
  const applications = useLoad(fetchApplications, []);
  const notifications = useLoad(fetchNotifications, []);
  const [readUpdates, setReadUpdates] = useState({});
  const [markingId, setMarkingId] = useState(null);
  const [markError, setMarkError] = useState(null);

  const markAsRead = async (notification) => {
    setMarkingId(notification.id);
    setMarkError(null);
    try {
      const updated = await request('/api/notifications/' + encodeURIComponent(notification.id) + '/read', { method: 'PATCH' });
      setReadUpdates((previous) => ({ ...previous, [updated.id]: updated }));
    } catch (error) {
      setMarkError(error.message);
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <section>
      <div className="page-title">
        <div>
          <h1>My applications</h1>
          <p className="lead">Track each application, interview, and published result.</p>
        </div>
      </div>
      {openId && (
        <p className="form-message" role="status">
          {notice || `Opened application ${openId}.`}
        </p>
      )}
      {applications.status === 'loading' && <LoadingState message="Loading your applications…" />}
      {applications.status === 'error' && <ErrorState message={applications.error.message} onRetry={applications.reload} />}
      {applications.status === 'empty' && (
        <EmptyState
          message={
            <>
              <span>You have not applied yet. </span>
              <Link to="/">View the campaign</Link>
            </>
          }
        />
      )}
      {applications.status === 'ready' && (
        <div className="table-wrap" role="region" aria-label="My applications table" tabIndex={0}>
          <table>
            <caption>My applications</caption>
            <thead>
              <tr>
                <th scope="col">Position</th>
                <th scope="col">Submitted</th>
                <th scope="col">Status</th>
                <th scope="col">Interview</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {applications.data.items.map((application) => {
                const isOpen = application.id === openId;
                return (
                  <tr key={application.id} className={isOpen ? 'is-open' : undefined}>
                    <th scope="row">
                      {application.positionTitle}
                      {isOpen && <span className="opened-mark">Opened application</span>}
                    </th>
                    <td>{formatDateTime(application.submittedAt)}</td>
                    <td>{statusLabel[application.status] || application.status}</td>
                    <td>
                      {application.interview ? (
                        <>
                          {formatDateTime(application.interview.start)}
                          <span className="cell-sub">{application.interview.room}</span>
                        </>
                      ) : (
                        'Not scheduled yet'
                      )}
                    </td>
                    <td>{resultLabel[application.result] || 'Not published yet'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <section className="notifications-section" aria-labelledby="notifications-heading">
        <h2 id="notifications-heading">Notifications</h2>
        {notifications.status === 'loading' && <LoadingState message="Loading your notifications…" />}
        {notifications.status === 'error' && <ErrorState message={notifications.error.message} onRetry={notifications.reload} />}
        {notifications.status === 'empty' && <EmptyState message="You have no notifications." />}
        {notifications.status === 'ready' && (
          <div className="table-wrap" role="region" aria-label="Notifications table" tabIndex={0}>
            <table>
              <caption>Notifications</caption>
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Application ID</th>
                  <th scope="col">Message</th>
                  <th scope="col">Created at</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {notifications.data.items.map((fetched) => {
                  const notification = readUpdates[fetched.id] || fetched;
                  return (
                    <tr key={notification.id}>
                      <td>{notification.id}</td>
                      <td>
                        <Link to={`/applicant?open=${encodeURIComponent(notification.applicationId)}`}>{notification.applicationId}</Link>
                      </td>
                      <td>{notification.message}</td>
                      <td>{formatDateTime(notification.createdAt)}</td>
                      <td>{notification.read ? 'Read' : 'Unread'}</td>
                      <td>
                        {notification.read ? null : (
                          <button
                            type="button"
                            onClick={() => markAsRead(notification)}
                            disabled={markingId === notification.id}
                            aria-label={'Mark notification ' + notification.id + ' as read'}
                          >
                            Mark as read
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {markError && (
          <p className="notifications-error" role="alert">
            {markError}
          </p>
        )}
      </section>
    </section>
  );
}
