/**
 * ResultsPage — C11 (Executive side)
 *
 * Data on load:
 *   1. GET /api/campaigns/current  → campaign id (404 in empty mode is
 *      tolerated: the screen then shows the empty state, counts 0)
 *   2. GET /api/applications?status=shortlisted&limit=50  → the shortlisted
 *      applicants (summary objects: id, name, position, status)
 *   3. One GET /api/applications/:id per shortlisted application — the list
 *      answers summary objects only, and interview, assessment, result and
 *      resultPublished (needed to render the read-only published state)
 *      live in the full Executive view. One request per application, sent
 *      once per load, aborted on unmount.
 *
 * Mutations:
 *   PUT /api/applications/:id/result  → full Executive view replaces the
 *     row in place
 *   POST /api/campaigns/:id/results/publish  → publishes; a 409 refusal is
 *     shown as a clear message (the server names what blocks it)
 *
 * After publication the screen is read-only.
 */

import { useCallback, useEffect, useId, useState } from 'react';
import { request } from '../api';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import { EmptyState } from '../components/EmptyState';
import { useLoad } from '../components/useLoad';

/* ── Helpers ─────────────────────────────────────────────────────────────── */

function fmtTime(isoString) {
  if (!isoString) return null;
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

/* ── Badges ──────────────────────────────────────────────────────────────── */

function StatusBadge({ status }) {
  if (status === 'shortlisted') return <span className="badge badge-ok">Shortlisted</span>;
  if (status === 'submitted') return <span className="badge badge-pending">Submitted</span>;
  if (status === 'rejected') return <span className="badge badge-no">Rejected</span>;
  return <span className="badge">{status}</span>;
}

function ResultBadge({ result }) {
  if (result === 'pass') return <span className="badge badge-ok">Pass</span>;
  if (result === 'fail') return <span className="badge badge-no">Fail</span>;
  return <span className="badge badge-pending">Not set</span>;
}

/* ── Row ─────────────────────────────────────────────────────────────────── */

function ResultRow({ app, published, onResultChange }) {
  const uid = useId();
  const [busy, setBusy] = useState(false);
  const [rowError, setRowError] = useState('');

  const selectId = `${uid}-result`;
  const errorId = `${uid}-result-error`;

  async function handleChange(e) {
    const value = e.target.value;
    if (!value || published || busy) return;
    setBusy(true);
    setRowError('');
    try {
      const updated = await request(`/api/applications/${app.id}/result`, {
        method: 'PUT',
        body: { result: value },
      });
      onResultChange(updated);
    } catch (err) {
      setRowError(err.message || 'The result could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  const interview = app.interview;
  const assessment = app.assessment;

  return (
    <tr className={busy ? 'results-row--busy' : undefined}>
      <th scope="row">{app.id}</th>
      <td>
        <span className="results-name">{app.applicantName}</span>
        {app.studentId && <span className="cell-sub">{app.studentId}</span>}
      </td>
      <td>{app.positionTitle}</td>
      <td>
        <StatusBadge status={app.status} />
      </td>
      <td>
        {interview ? (
          <>
            <span className="time-slot">
              {fmtTime(interview.start)}–{fmtTime(interview.end)}
            </span>
            {interview.room && <span className="cell-sub">{interview.room}</span>}
          </>
        ) : (
          <span className="cell-unassigned">—</span>
        )}
      </td>
      <td>
        {assessment ? (
          <>
            <span className="results-comment">{assessment.comment}</span>
            {assessment.score != null && (
              <span className="cell-sub">Score: {assessment.score}/5</span>
            )}
            {assessment.suggestion && (
              <span className="cell-sub">
                Suggestion: {assessment.suggestion === 'pass' ? 'Pass' : 'Fail'}
              </span>
            )}
          </>
        ) : (
          <span className="cell-unassigned">—</span>
        )}
      </td>
      <td>
        {published ? (
          <ResultBadge result={app.result} />
        ) : (
          <div className="results-cell-select">
            <label htmlFor={selectId} className="sr-only">
              Result for {app.applicantName}, {app.positionTitle}
            </label>
            <select
              id={selectId}
              className="results-select"
              value={app.result || ''}
              disabled={busy}
              aria-describedby={rowError ? errorId : undefined}
              onChange={handleChange}
            >
              <option value="" disabled>Select…</option>
              <option value="pass">Pass</option>
              <option value="fail">Fail</option>
            </select>
            {busy && (
              <span className="results-saving" role="status" aria-live="polite">
                Saving…
              </span>
            )}
            {rowError && (
              <p id={errorId} className="field-error" role="alert">
                {rowError}
              </p>
            )}
          </div>
        )}
      </td>
    </tr>
  );
}

/* ── Page ────────────────────────────────────────────────────────────────── */

export default function ResultsPage() {
  /* Two list requests on load */
  const campaignFetcher = useCallback(
    (signal) => request('/api/campaigns/current', { signal }),
    []
  );
  const campaignLoad = useLoad(campaignFetcher);

  const appsFetcher = useCallback(
    (signal) => request('/api/applications?status=shortlisted&limit=50', { signal }),
    []
  );
  const appsLoad = useLoad(appsFetcher);

  /* Full records: one GET per shortlisted application, once per load */
  const [rows, setRows] = useState(null);
  const [detailsStatus, setDetailsStatus] = useState('loading');
  const [detailsError, setDetailsError] = useState(null);

  useEffect(() => {
    if (appsLoad.status === 'empty') {
      setRows([]);
      setDetailsStatus('ready');
      return undefined;
    }
    if (appsLoad.status !== 'ready' || !appsLoad.data) return undefined;

    const items = appsLoad.data.items ?? [];
    if (items.length === 0) {
      setRows([]);
      setDetailsStatus('ready');
      return undefined;
    }

    const controller = new AbortController();
    setDetailsStatus('loading');
    setDetailsError(null);
    Promise.all(
      items.map((it) =>
        request(`/api/applications/${it.id}`, { signal: controller.signal })
      )
    )
      .then((full) => {
        if (!controller.signal.aborted) {
          setRows(full);
          setDetailsStatus('ready');
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError' && !controller.signal.aborted) {
          setDetailsStatus('error');
          setDetailsError(error);
        }
      });
    return () => controller.abort();
  }, [appsLoad.status, appsLoad.data]);

  /* Publish state */
  const [published, setPublished] = useState(false);
  const [publishBusy, setPublishBusy] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishedCount, setPublishedCount] = useState(null);

  useEffect(() => {
    if (detailsStatus === 'ready' && rows && rows.length > 0) {
      setPublished(rows.some((a) => a.resultPublished === true));
    }
  }, [detailsStatus, rows]);

  function handleResultChange(updatedApp) {
    setRows((prev) =>
      prev ? prev.map((a) => (a.id === updatedApp.id ? updatedApp : a)) : prev
    );
  }

  const campaignId = campaignLoad.status === 'ready' ? campaignLoad.data?.id : null;
  const campaignMissing =
    campaignLoad.status === 'error' && campaignLoad.error?.status === 404;

  async function handlePublish() {
    if (!campaignId || publishBusy) return;
    setPublishBusy(true);
    setPublishError('');
    try {
      const res = await request(
        `/api/campaigns/${campaignId}/results/publish`,
        { method: 'POST' }
      );
      setPublished(true);
      setPublishedCount(res.published);
      setRows((prev) =>
        prev ? prev.map((a) => ({ ...a, resultPublished: true })) : prev
      );
    } catch (err) {
      setPublishError(err.message || 'The results could not be published.');
    } finally {
      setPublishBusy(false);
    }
  }

  function handleRetry() {
    campaignLoad.reload();
    appsLoad.reload();
  }

  /* Loading / error */
  const isLoading =
    campaignLoad.status === 'loading' ||
    appsLoad.status === 'loading' ||
    (appsLoad.status === 'ready' && detailsStatus === 'loading');
  const hasHardError =
    appsLoad.status === 'error' ||
    detailsStatus === 'error' ||
    (campaignLoad.status === 'error' && !campaignMissing);

  const appList = rows ?? [];
  const allSet = appList.length > 0 && appList.every((a) => a.result);
  const passCount = appList.filter((a) => a.result === 'pass').length;
  const failCount = appList.filter((a) => a.result === 'fail').length;
  const pendingCount = appList.filter((a) => !a.result).length;

  return (
    <>
      <div className="page-title">
        <div>
          <h1>Results</h1>
          <p className="lead">
            {published
              ? 'Results have been published. This screen is read-only.'
              : 'Set Pass or Fail for each interviewed applicant, then publish.'}
          </p>
        </div>
      </div>

      {isLoading && <LoadingState message="Loading results…" />}

      {hasHardError && (
        <ErrorState
          message={
            (detailsError || appsLoad.error || campaignLoad.error)?.message ||
            'The results could not be loaded.'
          }
          onRetry={handleRetry}
        />
      )}

      {!isLoading && !hasHardError && (
        <>
          {/* Published banner */}
          {published && (
            <div className="results-banner results-banner--ok" role="status" aria-live="polite">
              <span className="results-banner-icon" aria-hidden="true">✓</span>
              <div>
                <p className="results-banner-title">Results published</p>
                {publishedCount != null ? (
                  <p>
                    {publishedCount} applicant{publishedCount !== 1 ? 's have' : ' has'}
                    been notified.
                  </p>
                ) : (
                  <p>All results have been published and the applicants notified.</p>
                )}
              </div>
            </div>
          )}

          {/* Stats */}
          <dl className="stats results-stats">
            <div className="stat card">
              <dt>Interviewed</dt>
              <dd><span className="stat-value">{appList.length}</span></dd>
            </div>
            <div className="stat card">
              <dt>Pass</dt>
              <dd><span className="stat-value">{passCount}</span></dd>
            </div>
            <div className="stat card">
              <dt>Fail</dt>
              <dd><span className="stat-value">{failCount}</span></dd>
            </div>
            <div className="stat card">
              <dt>Pending</dt>
              <dd><span className="stat-value">{pendingCount}</span></dd>
            </div>
          </dl>

          {/* Table or empty state */}
          {appList.length === 0 ? (
            <EmptyState
              message={
                campaignMissing
                  ? 'There is no campaign, so there are no interviewed applicants.'
                  : 'No shortlisted applicants yet. Shortlist candidates in Application Review first.'
              }
            />
          ) : (
            <div className="table-wrap" role="region" aria-label="Interviewed applicants">
              <table>
                <caption className="sr-only">
                  Interviewed applicants and their results
                </caption>
                <thead>
                  <tr>
                    <th scope="col">ID</th>
                    <th scope="col">Applicant</th>
                    <th scope="col">Position</th>
                    <th scope="col">Status</th>
                    <th scope="col">Interview</th>
                    <th scope="col">Assessment</th>
                    <th scope="col">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {appList.map((app) => (
                    <ResultRow
                      key={app.id}
                      app={app}
                      published={published}
                      onResultChange={handleResultChange}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Publish section */}
          {!published && campaignId && appList.length > 0 && (
            <section className="results-publish-section" aria-labelledby="publish-heading">
              <h2 id="publish-heading">Publish Results</h2>
              <p>
                Once published, every shortlisted applicant receives an in-app
                notification with their result. This cannot be undone.
              </p>

              {appList.length > 0 && !allSet && (
                <p className="results-pending-warning" role="status">
                  {pendingCount} application{pendingCount !== 1 ? 's are' : ' is'} still
                  missing a result. Publishing now will be refused until every
                  shortlisted application has one.
                </p>
              )}

              {publishError && (
                <p className="form-message" role="alert" id="publish-error-msg">
                  {publishError}
                </p>
              )}

              <div className="actions">
                <button
                  type="button"
                  className="button button-primary"
                  disabled={publishBusy}
                  aria-describedby={publishError ? 'publish-error-msg' : undefined}
                  onClick={handlePublish}
                >
                  {publishBusy ? 'Publishing…' : 'Publish Results'}
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}
