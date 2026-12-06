import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { request } from '../api';
import { useAuth } from '../auth/AuthContext';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { useLoad } from '../components/useLoad';

function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value));
}

function applyPath(positionId, user) {
  const destination = `/applicant/apply/${positionId}`;
  return user ? destination : `/login?next=${encodeURIComponent(destination)}`;
}

export default function HomePage() {
  const { user } = useAuth();
  const fetchCampaign = useCallback((signal) => request('/api/campaigns/current', { signal }), []);
  const { status, data: campaign, error, reload } = useLoad(fetchCampaign, []);
  if (status === 'loading') return <LoadingState message="Loading the current campaign…" />;
  if (status === 'error') {
    if (error.code === 'NOT_FOUND') return <CampaignEmpty />;
    return <ErrorState message={error.message} onRetry={reload} />;
  }
  if (status === 'empty') return <CampaignEmpty />;

  const byDepartment = campaign.positions.reduce((groups, position) => {
    (groups[position.department] ||= []).push(position);
    return groups;
  }, {});
  const openings = campaign.positions.reduce((total, position) => total + position.quota, 0);
  return (
    <section>
      <div className="page-title">
        <div>
          <h1>{campaign.name}</h1>
          <p className="lead">{campaign.club}</p>
        </div>
      </div>
      <section className="card campaign-summary" aria-label="Campaign details">
        <p>{campaign.description}</p>
        <p>
          <strong>Applications open:</strong> {formatDate(campaign.opensAt)}
        </p>
        <p>
          <strong>Applications close:</strong> {formatDate(campaign.closesAt)}
        </p>
        <p>
          <strong>Instructions:</strong> {campaign.instructions}
        </p>
      </section>
      <dl className="stats" aria-label="Campaign counts">
        <div className="card stat">
          <dt>Positions</dt>
          <dd className="stat-value">{campaign.positions.length}</dd>
        </div>
        <div className="card stat">
          <dt>Openings</dt>
          <dd className="stat-value">{openings}</dd>
        </div>
      </dl>
      {Object.entries(byDepartment).map(([department, positions], index) => {
        const departmentId = `department-${index}`;
        return (
          <section className="department" key={department} aria-labelledby={departmentId}>
            <h2 id={departmentId}>{department}</h2>
            <div className="position-list">
              {positions.map((position) => (
                <article className="card position" key={position.id}>
                  <h3>{position.title}</h3>
                  <p>
                    <strong>Openings:</strong> {position.quota}
                  </p>
                  <p>{position.description}</p>
                  <p>
                    <strong>Requirements:</strong> {position.requirements}
                  </p>
                  {!campaign.acceptingApplications ? (
                    <p className="closed">Applications are closed</p>
                  ) : user?.role === 'applicant' || !user ? (
                    <Link className="button button-primary" to={applyPath(position.id, user)}>
                      Apply
                    </Link>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </section>
  );
}

function CampaignEmpty() {
  return (
    <section>
      <div className="page-title">
        <div>
          <h1>Current campaign</h1>
        </div>
      </div>
      <dl className="stats" aria-label="Campaign counts">
        <div className="card stat">
          <dt>Positions</dt>
          <dd className="stat-value">0</dd>
        </div>
        <div className="card stat">
          <dt>Openings</dt>
          <dd className="stat-value">0</dd>
        </div>
      </dl>
      <EmptyState message="There is no open campaign." />
    </section>
  );
}
