import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { request } from '../api';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { useLoad } from '../components/useLoad';

const formatDateTime = (value) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value));

export default function InterviewerHome() {
  const loadInterviews = useCallback((signal) => request('/api/interviews/mine', { signal }), []);
  const { status, data, error, reload } = useLoad(loadInterviews, []);
  if (status === 'loading') return <LoadingState message="Loading your interviews…" />;
  if (status === 'error') return <ErrorState message={error.message} onRetry={reload} />;
  if (status === 'empty')
    return (
      <section className="interviewer-page">
        <div className="page-title">
          <div>
            <h1>My interviews</h1>
          </div>
        </div>
        <EmptyState message="You do not have any assigned interviews." />
      </section>
    );
  return (
    <section className="interviewer-page">
      <div className="page-title">
        <div>
          <h1>My interviews</h1>
          <p className="lead">Your assigned confirmed interviews.</p>
        </div>
      </div>
      <div className="table-wrap" role="region" aria-label="Assigned interviews" tabIndex={0}>
        <table>
          <caption>Your interviews</caption>
          <thead>
            <tr>
              <th scope="col">Applicant</th>
              <th scope="col">Position</th>
              <th scope="col">Time</th>
              <th scope="col">Room</th>
              <th scope="col">Assessment</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((interview) => (
              <tr key={interview.id}>
                <td>{interview.applicantName}</td>
                <td>{interview.positionTitle}</td>
                <td>
                  {formatDateTime(interview.start)}–{new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(interview.end))}
                </td>
                <td>{interview.room}</td>
                <td>
                  <span className={`assessment-status ${interview.assessment ? 'assessment-status-submitted' : 'assessment-status-pending'}`}>
                    {interview.assessment ? 'Submitted' : 'Not submitted'}
                  </span>
                </td>
                <td>
                  <Link className="button button-secondary" to={`/interviewer/interviews/${interview.id}`}>
                    {interview.assessment ? 'View assessment' : 'Assess interview'}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
