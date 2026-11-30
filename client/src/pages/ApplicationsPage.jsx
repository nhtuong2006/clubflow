import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams, useParams, useNavigate, useLocation } from 'react-router-dom';
import { request } from '../api';
import { downloadFile } from '../download';
import { useLoad } from '../components/useLoad';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import { EmptyState } from '../components/EmptyState';

/* ─── Helpers ────────────────────────────────────────────────────────────── */

const VN_TZ = 'Asia/Ho_Chi_Minh';

function fmtDateTime(iso) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

function statusLabel(status) {
  if (status === 'submitted') return 'Submitted';
  if (status === 'shortlisted') return 'Shortlisted';
  if (status === 'rejected') return 'Rejected';
  return status;
}

function statusBadgeClass(status) {
  if (status === 'submitted') return 'badge badge-pending';
  if (status === 'shortlisted') return 'badge badge-ok';
  if (status === 'rejected') return 'badge badge-no';
  return 'badge';
}

function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

/* Build the list query string from search-param values. */
function buildListParams(sp) {
  const params = new URLSearchParams();
  const q = sp.get('q') || '';
  const positionId = sp.get('positionId') || '';
  const status = sp.get('status') || '';
  const sortBy = sp.get('sortBy') || 'submittedAt';
  const sortDir = sp.get('sortDir') || 'asc';
  const page = sp.get('page') || '1';
  const limit = sp.get('limit') || '10';
  if (q) params.set('q', q);
  if (positionId) params.set('positionId', positionId);
  if (status) params.set('status', status);
  params.set('sortBy', sortBy);
  params.set('sortDir', sortDir);
  params.set('page', page);
  params.set('limit', limit);
  return params.toString();
}

/* Build the export query string (no pagination). */
function buildExportParams(sp) {
  const params = new URLSearchParams();
  const q = sp.get('q') || '';
  const positionId = sp.get('positionId') || '';
  const status = sp.get('status') || '';
  if (q) params.set('q', q);
  if (positionId) params.set('positionId', positionId);
  if (status) params.set('status', status);
  return params.toString();
}



/* ─── Stats panel ────────────────────────────────────────────────────────── */
function StatsPanel({ summary }) {
  const fetcher = useCallback((signal) => request('/api/applications/stats', { signal }), []);
  const { status, data, error, reload } = useLoad(fetcher);

  if (status === 'loading') return <LoadingState message="Loading statistics…" />;
  if (status === 'error') return <ErrorState message={error?.message || 'Could not load the statistics.'} onRetry={reload} />;

  const stats = data ?? { total: 0, submitted: 0, shortlisted: 0, rejected: 0, totalApplicants: 0 };

  return (
    <dl className="stats apps-stats" aria-label="Application statistics">
      <div className="stat card">
        <dt className="stat-label">Total applications</dt>
        <dd><span className="stat-value">{stats.total}</span></dd>
      </div>
      <div className="stat card">
        <dt className="stat-label">Applicants</dt>
        <dd><span className="stat-value">{stats.totalApplicants}</span></dd>
      </div>
      <div className="stat card">
        <dt className="stat-label">Submitted</dt>
        <dd><span className="stat-value">{summary.submitted}</span></dd>
      </div>
      <div className="stat card">
        <dt className="stat-label">Shortlisted</dt>
        <dd><span className="stat-value">{summary.shortlisted}</span></dd>
      </div>
      <div className="stat card">
        <dt className="stat-label">Rejected</dt>
        <dd><span className="stat-value">{summary.rejected}</span></dd>
      </div>
    </dl>
  );
}

/* ─── Application drawer ─────────────────────────────────────────────────── */
function AppDrawer({ appId, onClose, onUpdated, focusHeading }) {
  const drawerRef = useRef(null);
  const closeRef = useRef(null);
  const headingRef = useRef(null);
  const [noteText, setNoteText] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);
  const [noteError, setNoteError] = useState(null);
  const [noteFieldError, setNoteFieldError] = useState('');
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);
  const [decisionError, setDecisionError] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(null);

  const fetcher = useCallback(
    (signal) => request(`/api/applications/${appId}`, { signal }),
    [appId],
  );
  const { status, data: app, error, reload } = useLoad(fetcher);

  /* Sync note textarea when application loads / changes */
  useEffect(() => {
    if (app) setNoteText(app.note ?? '');
  }, [app]);

  /* Focus on open: the heading when opened from the URL (no row button),
     the close button when opened by clicking a row. */
  useEffect(() => {
    if (focusHeading) headingRef.current?.focus();
    else closeRef.current?.focus();
  }, [appId, focusHeading]);

  /* Escape key closes the drawer */
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  /* Trap focus inside the drawer */
  useEffect(() => {
    const el = drawerRef.current;
    if (!el) return undefined;
    function trapFocus(e) {
      if (e.key !== 'Tab') return;
      const focusable = Array.from(
        el.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((n) => !n.disabled);
      if (!focusable.length) { e.preventDefault(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    el.addEventListener('keydown', trapFocus);
    return () => el.removeEventListener('keydown', trapFocus);
  }, []);

  async function handleDecision(newStatus) {
    setDecisionError(null);
    setDecisionSubmitting(true);
    try {
      const updated = await request(`/api/applications/${appId}/decision`, {
        method: 'POST',
        body: { status: newStatus },
      });
      onUpdated(updated);
    } catch (err) {
      setDecisionError(err.message || 'Could not save the decision.');
    } finally {
      setDecisionSubmitting(false);
    }
  }

  async function handleNoteSave(e) {
    e.preventDefault();
    setNoteError(null);
    setNoteFieldError('');
    setNoteSubmitting(true);
    try {
      const updated = await request(`/api/applications/${appId}/note`, {
        method: 'POST',
        body: { note: noteText || null },
      });
      onUpdated(updated);
    } catch (err) {
      if (err.fields?.note) setNoteFieldError(err.fields.note);
      else setNoteError(err.message || 'Could not save the note.');
    } finally {
      setNoteSubmitting(false);
    }
  }

  async function handleDownloadCV() {
    setDownloadError(null);
    setDownloading(true);
    try {
      await downloadFile(`/api/applications/${appId}/cv`, `cv-${appId}.pdf`);
    } catch (err) {
      setDownloadError(err.message || 'Could not download the CV.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section
      ref={drawerRef}
      className="app-drawer"
      aria-label={`Application details${app ? ` — ${app.applicantName}` : ''}`}
      aria-live="polite"
    >
      {/* Drawer header */}
      <div className="drawer-header">
        <h2
          ref={headingRef}
          className="drawer-title"
          id="drawer-heading"
          tabIndex={-1}
        >
          Application details
        </h2>
        <button
          ref={closeRef}
          type="button"
          className="button button-secondary drawer-close"
          aria-label="Close application details"
          onClick={onClose}
        >
          ✕
        </button>
      </div>

      {/* Drawer body */}
      <div className="drawer-body">
        {status === 'loading' && <LoadingState message="Loading application…" />}
        {status === 'error' && (
          <ErrorState message={error?.message || 'Could not load the application.'} onRetry={reload} />
        )}
        {(status === 'ready' || status === 'empty') && app && (
          <>
            {/* Identity */}
            <div className="person">
              <span className="avatar" aria-hidden="true">{initials(app.applicantName)}</span>
              <div>
                <p className="person-name">{app.applicantName}</p>
                <p className="person-id">{app.studentId}</p>
              </div>
            </div>

            {/* Application facts */}
            <dl className="facts">
              <div>
                <dt>Position</dt>
                <dd>{app.positionTitle}</dd>
              </div>
              <div>
                <dt>E-mail</dt>
                <dd>{app.studentEmail}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{app.phone}</dd>
              </div>
              <div>
                <dt>Submitted at</dt>
                <dd>{fmtDateTime(app.submittedAt)}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <span className={statusBadgeClass(app.status)}>
                    {statusLabel(app.status)}
                  </span>
                </dd>
              </div>
            </dl>

            {/* Statement */}
            <section className="drawer-section" aria-labelledby="stmt-heading">
              <h3 id="stmt-heading">Motivation letter</h3>
              <blockquote className="statement">
                <p>{app.statement}</p>
              </blockquote>
            </section>

            {/* CV download */}
            <section className="drawer-section" aria-labelledby="cv-heading">
              <h3 id="cv-heading">CV</h3>
              <div className="file">
                <p className="file-name">cv-{appId}.pdf</p>
                <div className="file-actions">
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={handleDownloadCV}
                    disabled={downloading}
                    aria-busy={downloading}
                  >
                    {downloading ? 'Downloading…' : 'Download CV'}
                  </button>
                </div>
              </div>
              {downloadError && (
                <p className="field-error" role="alert">{downloadError}</p>
              )}
            </section>

            {/* Internal note — Executive only; never shown to Applicant or Interviewer */}
            <section className="drawer-section" aria-labelledby="note-heading">
              <h3 id="note-heading">Internal note</h3>
              <form onSubmit={handleNoteSave} noValidate>
                <div className="field">
                  <label htmlFor="note-textarea" className="sr-only">
                    Internal note (Executive only)
                  </label>
                  <textarea
                    id="note-textarea"
                    className="note-textarea"
                    rows={3}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    aria-describedby={noteFieldError ? 'note-field-error' : undefined}
                    placeholder="Add an internal note…"
                  />
                  {noteFieldError && (
                    <p id="note-field-error" className="field-error" role="alert">
                      {noteFieldError}
                    </p>
                  )}
                </div>
                {noteError && (
                  <p className="form-message" role="alert">{noteError}</p>
                )}
                <div className="file-actions">
                  <button
                    type="submit"
                    className="button button-secondary"
                    disabled={noteSubmitting}
                    aria-busy={noteSubmitting}
                  >
                    {noteSubmitting ? 'Saving…' : 'Save note'}
                  </button>
                </div>
              </form>
            </section>

            {/* Decision actions */}
            {decisionError && (
              <p className="form-message" role="alert">{decisionError}</p>
            )}
            <div className="actions drawer-actions">
              <button
                type="button"
                className="button button-primary"
                disabled={decisionSubmitting || app.status === 'shortlisted'}
                aria-busy={decisionSubmitting}
                onClick={() => handleDecision('shortlisted')}
              >
                Shortlist Candidate
              </button>
              <button
                type="button"
                className="button button-danger"
                disabled={decisionSubmitting || app.status === 'rejected'}
                aria-busy={decisionSubmitting}
                onClick={() => handleDecision('rejected')}
              >
                Reject
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/* ─── Main page ──────────────────────────────────────────────────────────── */
export default function ApplicationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { id: openAppId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  /* Search box local state; debounced before writing to URL */
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const debounceRef = useRef(null);

  /* Track which row's button to return focus to when the drawer closes */
  const openButtonRefs = useRef({});
  /* Track whether the current open was triggered by a row button click
     (true) or by the URL on mount/navigation (false). */
  const openedByClickRef = useRef(false);

  /* Exporting state */
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(null);

  /* ---- List load ---- */
  const listFetcher = useCallback(
    (signal) => {
      const qs = buildListParams(searchParams);
      return request(`/api/applications?${qs}`, { signal });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searchParams.toString()],
  );
  const listLoad = useLoad(listFetcher);
  const { status: listStatus, data: listData, error: listError, reload: listReload } = listLoad;

  /* ---- Positions for the filter dropdown, from the current campaign ----
     One request per load; a failure or an empty positions list simply
     leaves "All positions" as the only option. */
  const campaignFetcher = useCallback(
    (signal) => request('/api/campaigns/current', { signal }),
    [],
  );
  const campaignLoad = useLoad(campaignFetcher);
  const positions = campaignLoad.status === 'ready'
    ? (campaignLoad.data?.positions ?? [])
    : [];

  /* Keep search box in sync when params change externally (e.g. Back button) */
  useEffect(() => {
    setSearchInput(searchParams.get('q') || '');
  }, [searchParams]);

  /* ---- Helpers to update URL params ---- */
  function setParam(key, value) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        // Reset to page 1 on any filter change
        if (key !== 'page') next.set('page', '1');
        return next;
      },
      { replace: true },
    );
  }

  function setPage(page) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('page', String(page));
        return next;
      },
      { replace: true },
    );
  }

  function handleSearchChange(e) {
    const val = e.target.value;
    setSearchInput(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setParam('q', val);
    }, 300);
  }

  function handleSort(col) {
    const currentBy = searchParams.get('sortBy') || 'submittedAt';
    const currentDir = searchParams.get('sortDir') || 'asc';
    if (currentBy === col) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('sortDir', currentDir === 'asc' ? 'desc' : 'asc');
          next.set('page', '1');
          return next;
        },
        { replace: true },
      );
    } else {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('sortBy', col);
          next.set('sortDir', 'asc');
          next.set('page', '1');
          return next;
        },
        { replace: true },
      );
    }
  }

  function openDrawer(id) {
    openedByClickRef.current = true;
    navigate({ pathname: `/executive/applications/${id}`, search: location.search });
  }

  function closeDrawer() {
    const id = openAppId;
    const wasByClick = openedByClickRef.current;
    openedByClickRef.current = false;
    navigate({ pathname: '/executive/applications', search: location.search });
    // Return focus to the row's open button, but only when the drawer
    // was opened by that button (not when opened from the URL).
    if (wasByClick) {
      setTimeout(() => {
        openButtonRefs.current[id]?.focus();
      }, 0);
    }
  }

  /* Reset the "opened by click" flag when the drawer closes via the URL
     (Back/Forward), where closeDrawer never runs. */
  useEffect(() => {
    if (!openAppId) openedByClickRef.current = false;
  }, [openAppId]);

  /* When the drawer saves a decision/note, update the list row in-place
     without re-fetching the whole list. */
  const [localUpdates, setLocalUpdates] = useState({});
  function handleDrawerUpdated(updated) {
    setLocalUpdates((prev) => ({ ...prev, [updated.id]: updated }));
  }

  async function handleExport() {
    setExportError(null);
    setExporting(true);
    try {
      const qs = buildExportParams(searchParams);
      await downloadFile(`/api/applications/export${qs ? `?${qs}` : ''}`, 'applications.csv');
    } catch (err) {
      setExportError(err.message || 'Could not export the CSV.');
    } finally {
      setExporting(false);
    }
  }

  /* Derived values */
  const page = Number(searchParams.get('page') || '1');
  const limit = Number(searchParams.get('limit') || '10');
  const sortBy = searchParams.get('sortBy') || 'submittedAt';
  const sortDir = searchParams.get('sortDir') || 'asc';
  const positionId = searchParams.get('positionId') || '';
  const status = searchParams.get('status') || '';

  const items = listData?.items ?? [];
  const total = listData?.total ?? 0;
  const summary = Object.values(localUpdates).reduce((counts, updated) => {
    const previous = items.find((item) => item.id === updated.id);
    if (!previous || previous.status === updated.status) return counts;
    return {
      ...counts,
      [previous.status]: counts[previous.status] - 1,
      [updated.status]: counts[updated.status] + 1,
    };
  }, listData?.summary ?? { submitted: 0, shortlisted: 0, rejected: 0 });
  const totalPages = Math.max(1, Math.ceil(total / limit));

  function sortArrow(col) {
    if (sortBy !== col) return null;
    return sortDir === 'asc' ? ' ↑' : ' ↓';
  }

  return (
    <>
      <div className="page-title">
        <h1>Application Review</h1>
        <div className="file-actions">
          <button
            type="button"
            className="button button-secondary"
            onClick={handleExport}
            disabled={exporting}
            aria-busy={exporting}
          >
            {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
        </div>
      </div>

      {exportError && (
        <p className="form-message" role="alert">{exportError}</p>
      )}

      {/* Stats */}
      <StatsPanel summary={summary} />

      {/* Filters */}
      <form
        role="search"
        aria-label="Filter applications"
        className="filters"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="field">
          <label htmlFor="search-q">Search</label>
          <input
            id="search-q"
            type="search"
            value={searchInput}
            onChange={handleSearchChange}
            placeholder="Name, student ID, position…"
          />
        </div>
        <div className="field">
          <label htmlFor="filter-position">Position</label>
          <select
            id="filter-position"
            value={positionId}
            onChange={(e) => setParam('positionId', e.target.value)}
          >
            <option value="">All positions</option>
            {positions.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="filter-status">Status</label>
          <select
            id="filter-status"
            value={status}
            onChange={(e) => setParam('status', e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="submitted">Submitted</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </form>

      {/* Filter summary counts */}
      {listStatus === 'ready' && (
        <p className="apps-summary-counts" aria-live="polite">
          <span>Submitted: <strong>{summary.submitted}</strong></span>
          <span>Shortlisted: <strong>{summary.shortlisted}</strong></span>
          <span>Rejected: <strong>{summary.rejected}</strong></span>
        </p>
      )}

      {/* List + drawer layout */}
      <div className={`review${openAppId ? ' review-with-drawer' : ''}`}>
        {/* List area */}
        <div className="apps-list-area">
          {listStatus === 'loading' && <LoadingState message="Loading applications…" />}
          {listStatus === 'error' && (
            <ErrorState
              message={listError?.message || 'Could not load the applications.'}
              onRetry={listReload}
            />
          )}
          {(listStatus === 'ready' || listStatus === 'empty') && (
            <>
              <div className="table-wrap" role="region" aria-label="Applications list">
                <table>
                  <caption className="sr-only">List of applications</caption>
                  <thead>
                    <tr>
                      <th scope="col" aria-sort={sortBy === 'applicantName' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                        <button
                          type="button"
                          className="sort-btn"
                          onClick={() => handleSort('applicantName')}
                        >
                          Applicant{sortArrow('applicantName')}
                        </button>
                      </th>
                      <th scope="col" aria-sort={sortBy === 'positionTitle' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                        <button
                          type="button"
                          className="sort-btn"
                          onClick={() => handleSort('positionTitle')}
                        >
                          Position{sortArrow('positionTitle')}
                        </button>
                      </th>
                      <th scope="col" aria-sort={sortBy === 'submittedAt' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                        <button
                          type="button"
                          className="sort-btn"
                          onClick={() => handleSort('submittedAt')}
                        >
                          Submitted at{sortArrow('submittedAt')}
                        </button>
                      </th>
                      <th scope="col">Status</th>
                      <th scope="col">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={5}>
                          <EmptyState message="No applications match the current filters." />
                        </td>
                      </tr>
                    ) : (
                      items.map((rawItem) => {
                        const item = localUpdates[rawItem.id] ?? rawItem;
                        const isOpen = openAppId === item.id;
                        return (
                          <tr key={item.id} className={isOpen ? 'is-open' : ''}>
                            <td>
                              <span className="applicant-cell">
                                <span className="avatar-sm" aria-hidden="true">
                                  {initials(item.applicantName)}
                                </span>
                                <span>
                                  <span className="applicant-name">{item.applicantName}</span>
                                  <span className="cell-sub">{item.id}</span>
                                </span>
                              </span>
                            </td>
                            <td>{item.positionTitle}</td>
                            <td className="cell-date">{fmtDateTime(item.submittedAt)}</td>
                            <td>
                              <span className={statusBadgeClass(item.status)}>
                                {statusLabel(item.status)}
                              </span>
                            </td>
                            <td>
                              <button
                                ref={(el) => { openButtonRefs.current[item.id] = el; }}
                                type="button"
                                className="button button-secondary button-small"
                                aria-expanded={isOpen}
                                aria-controls="app-drawer"
                                onClick={() => (isOpen ? closeDrawer() : openDrawer(item.id))}
                              >
                                {isOpen ? 'Close' : 'Review'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {total > 0 && (
                <nav className="pager" aria-label="Application pagination">
                  <p className="pager-info">
                    Page {page} of {totalPages} · {total} applications
                  </p>
                  <div className="file-actions">
                    <button
                      type="button"
                      className="button button-secondary button-small"
                      onClick={() => setPage(page - 1)}
                      disabled={page <= 1}
                      aria-label="Previous page"
                    >
                      ← Previous
                    </button>
                    <button
                      type="button"
                      className="button button-secondary button-small"
                      onClick={() => setPage(page + 1)}
                      disabled={page >= totalPages}
                      aria-label="Next page"
                    >
                      Next →
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>

        {/* Drawer */}
        {openAppId && (
          <div id="app-drawer">
            <AppDrawer
              appId={openAppId}
              onClose={closeDrawer}
              onUpdated={handleDrawerUpdated}
              focusHeading={!openedByClickRef.current}
            />
          </div>
        )}
      </div>

      {/* Continue to Interview Scheduling */}
      <div className="actions">
        <Link to="/executive/schedule" className="button button-primary">
          Continue to Interview Scheduling
        </Link>
      </div>
    </>
  );
}
