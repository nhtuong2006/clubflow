import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { request } from '../api';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { useLoad } from '../components/useLoad';

function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'long',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(value));
}

const QUICK_LINKS = [
  {
    to: '/executive/campaign',
    label: 'Campaign',
    description: 'Create or edit the current recruitment campaign.',
  },
  {
    to: '/executive/setup',
    label: 'Interview setup',
    description: 'Assign interviewers, rooms and time slots.',
  },
  {
    to: '/executive/applications',
    label: 'Applications',
    description: 'Review, shortlist and reject candidate applications.',
  },
  {
    to: '/executive/schedule',
    label: 'Interview schedule',
    description: 'Generate, edit and confirm the interview timetable.',
  },
  {
    to: '/executive/results',
    label: 'Results',
    description: 'Set pass or fail per applicant and publish results.',
  },
];

export default function ExecutiveHome() {
  const fetchCampaign = useCallback(
    (signal) => request('/api/campaigns/current', { signal }),
    []
  );
  const { status, data: campaign, error, reload } = useLoad(fetchCampaign, []);

  if (status === 'loading') return <LoadingState message="Loading campaign…" />;
  if (status === 'error') {
    if (error?.code === 'NOT_FOUND') return <NoCampaign />;
    return <ErrorState message={error?.message} onRetry={reload} />;
  }
  if (status === 'empty') return <NoCampaign />;

  const positionCount = campaign.positions?.length ?? 0;
  const totalQuota = (campaign.positions ?? []).reduce(
    (sum, p) => sum + (p.quota ?? 0),
    0
  );

  return (
    <section>
      <div className="page-title">
        <div>
          <h1>Executive home</h1>
        </div>
      </div>

      <section className="card exec-home-campaign" aria-label="Current campaign">
        <h2 className="exec-home-campaign__name">{campaign.name}</h2>
        <p className="exec-home-campaign__club">{campaign.club}</p>

        <dl className="exec-home-campaign__meta">
          <div className="exec-home-campaign__meta-row">
            <dt>Status</dt>
            <dd>{campaign.status}</dd>
          </div>
          <div className="exec-home-campaign__meta-row">
            <dt>Applications</dt>
            <dd>{campaign.acceptingApplications ? 'Open' : 'Closed'}</dd>
          </div>
          <div className="exec-home-campaign__meta-row">
            <dt>Opens</dt>
            <dd>{formatDate(campaign.opensAt)}</dd>
          </div>
          <div className="exec-home-campaign__meta-row">
            <dt>Closes</dt>
            <dd>{formatDate(campaign.closesAt)}</dd>
          </div>
        </dl>

        <dl className="stats exec-home-campaign__stats" aria-label="Campaign counts">
          <div className="card stat">
            <dt>Positions</dt>
            <dd className="stat-value">{positionCount}</dd>
          </div>
          <div className="card stat">
            <dt>Total quota</dt>
            <dd className="stat-value">{totalQuota}</dd>
          </div>
        </dl>
      </section>

      <nav aria-label="Executive quick links">
        <h2 className="exec-home-nav__heading">Quick links</h2>
        <ul className="exec-home-nav__list">
          {QUICK_LINKS.map(({ to, label, description }) => (
            <li key={to} className="exec-home-nav__item">
              <Link to={to} className="exec-home-nav__link">
                <span className="exec-home-nav__label">{label}</span>
                <span className="exec-home-nav__desc">{description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}

function NoCampaign() {
  return (
    <section>
      <div className="page-title">
        <div>
          <h1>Executive home</h1>
        </div>
      </div>
      <p className="exec-home-empty">
        There is no campaign yet.{' '}
        <Link to="/executive/campaign">Create one</Link>.
      </p>

      <nav aria-label="Executive quick links">
        <h2 className="exec-home-nav__heading">Quick links</h2>
        <ul className="exec-home-nav__list">
          {QUICK_LINKS.map(({ to, label, description }) => (
            <li key={to} className="exec-home-nav__item">
              <Link to={to} className="exec-home-nav__link">
                <span className="exec-home-nav__label">{label}</span>
                <span className="exec-home-nav__desc">{description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
