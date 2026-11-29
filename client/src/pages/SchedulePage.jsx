import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { request } from '../api';
import { downloadFile } from '../download';
import { useLoad } from '../components/useLoad';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import { EmptyState } from '../components/EmptyState';

/* ─── Constants ─────────────────────────────────────────────────────────── */

const VN_TZ = 'Asia/Ho_Chi_Minh';
const CAMPAIGN_ID = 'c-2026'; // one campaign per app per spec

/* ─── Helpers ────────────────────────────────────────────────────────────── */

function fmtTime(iso) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

function fmtDate(isoOrDate) {
  if (!isoOrDate) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(isoOrDate.length === 10 ? isoOrDate + 'T00:00:00+07:00' : isoOrDate));
}

function fmtTimeRange(start, end) {
  if (!start || !end) return '—';
  return `${fmtTime(start)} – ${fmtTime(end)}`;
}

function statusBadgeClass(s) {
  if (s === 'proposed') return 'badge badge-ok';
  if (s === 'confirmed') return 'badge badge-info';
  if (s === 'conflict') return 'badge badge-no';
  if (s === 'unassigned') return 'badge badge-pending';
  return 'badge';
}

function statusLabel(s) {
  if (s === 'proposed') return 'Proposed';
  if (s === 'confirmed') return 'Confirmed';
  if (s === 'conflict') return 'Conflict';
  if (s === 'unassigned') return 'Unassigned';
  return s;
}

function rowClass(s) {
  if (s === 'conflict') return 'row-conflict';
  if (s === 'unassigned') return 'row-unassigned';
  return '';
}

/* ─── Entry Edit/Resolve/Assign Modal ─────────────────────────────────── */

function EntryModal({ entry, setup, onClose, onSave }) {
  const uid = useId();
  const rooms = setup?.rooms ?? [];
  const interviewers = setup?.interviewers ?? [];
  const slots = setup?.slots ?? [];

  const [form, setForm] = useState({
    interviewerId: entry.interviewerId ?? '',
    slotId: '',
    room: entry.room ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (fieldErrors[name]) setFieldErrors((fe) => ({ ...fe, [name]: '' }));
    setSubmitError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setFieldErrors({});
    setSubmitError('');

    // Build patch body — only send changed/new values
    const body = {};
    if (form.interviewerId !== (entry.interviewerId ?? '')) {
      body.interviewerId = form.interviewerId || null;
    }
    if (form.slotId) body.slotId = form.slotId;
    if (form.room !== (entry.room ?? '')) body.room = form.room || null;

    try {
      const updated = await request(`/api/schedule/entries/${entry.id}`, {
        method: 'PATCH',
        body,
      });
      onSave(updated);
    } catch (err) {
      if (err.fields && Object.keys(err.fields).length > 0) {
        setFieldErrors(err.fields);
      } else {
        setSubmitError(err.message || 'An error occurred.');
      }
    } finally {
      setBusy(false);
    }
  }

  const isUnassigned = entry.status === 'unassigned';
  const isConflict = entry.status === 'conflict';
  const modalTitle = isUnassigned ? '+ Assign Slot' : isConflict ? 'Resolve' : 'Edit';

  return (
    <div
      className="sched-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${uid}-title`}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="sched-modal">
        <div className="sched-modal-header">
          <h2 id={`${uid}-title`} className="sched-modal-title">
            {modalTitle}: {entry.applicantName} – {entry.positionTitle}
          </h2>
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <form className="sched-modal-body" onSubmit={handleSubmit} noValidate>
          {submitError && (
            <p className="form-message" role="alert">{submitError}</p>
          )}

          {entry.reason && (
            <p className="sched-modal-reason">{entry.reason}</p>
          )}

          {/* Interviewer */}
          <div className="field">
            <label htmlFor={`${uid}-iv`}>Interviewer</label>
            <select
              id={`${uid}-iv`}
              name="interviewerId"
              value={form.interviewerId}
              onChange={handleChange}
              disabled={busy}
              aria-describedby={fieldErrors.interviewerId ? `${uid}-iv-err` : undefined}
            >
              <option value="">— Unassigned —</option>
              {interviewers.map((iv) => (
                <option key={iv.userId} value={iv.userId}>{iv.name}</option>
              ))}
            </select>
            {fieldErrors.interviewerId && (
              <p id={`${uid}-iv-err`} className="field-error">{fieldErrors.interviewerId}</p>
            )}
          </div>

          {/* Slot */}
          <div className="field">
            <label htmlFor={`${uid}-slot`}>Interview slot</label>
            <select
              id={`${uid}-slot`}
              name="slotId"
              value={form.slotId}
              onChange={handleChange}
              disabled={busy}
              aria-describedby={fieldErrors.slotId ? `${uid}-slot-err` : undefined}
            >
              <option value="">— Select a slot —</option>
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {fmtTimeRange(s.start, s.end)} ({s.id})
                </option>
              ))}
            </select>
            {fieldErrors.slotId && (
              <p id={`${uid}-slot-err`} className="field-error">{fieldErrors.slotId}</p>
            )}
          </div>

          {/* Room */}
          <div className="field">
            <label htmlFor={`${uid}-room`}>Room</label>
            <select
              id={`${uid}-room`}
              name="room"
              value={form.room}
              onChange={handleChange}
              disabled={busy}
              aria-describedby={fieldErrors.room ? `${uid}-room-err` : undefined}
            >
              <option value="">— Unassigned —</option>
              {rooms.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            {fieldErrors.room && (
              <p id={`${uid}-room-err`} className="field-error">{fieldErrors.room}</p>
            )}
          </div>

          <div className="sched-modal-footer">
            <button
              type="button"
              className="button button-secondary"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </button>
            <button type="submit" className="button button-primary" disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Generate Form ──────────────────────────────────────────────────────── */

function GenerateForm({ setupSlotDuration, hasExistingDraft, onGenerated }) {
  const uid = useId();
  const [form, setForm] = useState({
    date: '',
    windowStart: '',
    windowEnd: '',
    slotDuration: setupSlotDuration ? String(setupSlotDuration) : '',
  });
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (fieldErrors[name]) setFieldErrors((fe) => ({ ...fe, [name]: '' }));
    setSubmitError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setFieldErrors({});
    setSubmitError('');
    const body = {
      date: form.date,
      windowStart: form.windowStart,
      windowEnd: form.windowEnd,
      slotDuration: Number(form.slotDuration),
    };
    if (hasExistingDraft) body.confirm = true;

    try {
      const schedule = await request(`/api/campaigns/${CAMPAIGN_ID}/schedule/generate`, {
        method: 'POST',
        body,
      });
      onGenerated(schedule);
    } catch (err) {
      if (err.fields && Object.keys(err.fields).length > 0) {
        setFieldErrors(err.fields);
      } else {
        setSubmitError(err.message || 'An error occurred.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="params-section" aria-labelledby={`${uid}-gen`}>
      <div className="params-header">
        <h2 id={`${uid}-gen`}>Schedule parameters</h2>
      </div>
      <form onSubmit={handleSubmit} noValidate>
        {submitError && (
          <p className="form-message" role="alert">{submitError}</p>
        )}
        <div className="params-fields">
          <div className="field">
            <label htmlFor={`${uid}-date`}>
              Interview date <span className="req" aria-hidden="true">*</span>
            </label>
            <input
              id={`${uid}-date`}
              type="date"
              name="date"
              value={form.date}
              onChange={handleChange}
              required
              aria-required="true"
              disabled={busy}
              aria-describedby={fieldErrors.date ? `${uid}-date-err` : undefined}
            />
            {fieldErrors.date && (
              <p id={`${uid}-date-err`} className="field-error">{fieldErrors.date}</p>
            )}
          </div>

          <div className="field">
            <label htmlFor={`${uid}-ws`}>
              Window start <span className="req" aria-hidden="true">*</span>
            </label>
            <input
              id={`${uid}-ws`}
              type="time"
              name="windowStart"
              value={form.windowStart}
              onChange={handleChange}
              required
              aria-required="true"
              disabled={busy}
              aria-describedby={fieldErrors.windowStart ? `${uid}-ws-err` : undefined}
            />
            {fieldErrors.windowStart && (
              <p id={`${uid}-ws-err`} className="field-error">{fieldErrors.windowStart}</p>
            )}
          </div>

          <div className="field">
            <label htmlFor={`${uid}-we`}>
              Window end <span className="req" aria-hidden="true">*</span>
            </label>
            <input
              id={`${uid}-we`}
              type="time"
              name="windowEnd"
              value={form.windowEnd}
              onChange={handleChange}
              required
              aria-required="true"
              disabled={busy}
              aria-describedby={fieldErrors.windowEnd ? `${uid}-we-err` : undefined}
            />
            {fieldErrors.windowEnd && (
              <p id={`${uid}-we-err`} className="field-error">{fieldErrors.windowEnd}</p>
            )}
          </div>

          <div className="field">
            <label htmlFor={`${uid}-dur`}>
              Slot duration (minutes) <span className="req" aria-hidden="true">*</span>
            </label>
            <select
              id={`${uid}-dur`}
              name="slotDuration"
              value={form.slotDuration}
              onChange={handleChange}
              required
              aria-required="true"
              disabled={busy}
              aria-describedby={fieldErrors.slotDuration ? `${uid}-dur-err` : undefined}
            >
              <option value="">— Select —</option>
              <option value="15">15 minutes</option>
              <option value="20">20 minutes</option>
              <option value="30">30 minutes</option>
            </select>
            {fieldErrors.slotDuration && (
              <p id={`${uid}-dur-err`} className="field-error">{fieldErrors.slotDuration}</p>
            )}
          </div>
        </div>

        <div className="sched-gen-actions">
          <button type="submit" className="button button-primary" disabled={busy}>
            {busy ? 'Generating…' : 'Generate'}
          </button>
          {hasExistingDraft && (
            <p className="meta">Note: generating again will replace the current draft.</p>
          )}
        </div>
      </form>
    </section>
  );
}

/* ─── Summary cards ──────────────────────────────────────────────────────── */

function SummaryCards({ summary }) {
  return (
    <dl className="stats schedule-summary-cards">
      <div className="stat card">
        <dt className="stat-label">Total slots</dt>
        <dd><span className="stat-value">{summary.total}</span></dd>
      </div>
      <div className="stat card">
        <dt className="stat-label">Proposed</dt>
        <dd><span className="stat-value">{summary.proposed}</span></dd>
      </div>
      <div className={`stat card${summary.unassigned > 0 ? ' stat-conflict' : ''}`}>
        <dt className="stat-label">Unassigned</dt>
        <dd><span className="stat-value">{summary.unassigned}</span></dd>
      </div>
      <div className={`stat card${summary.conflict > 0 ? ' stat-conflict' : ''}`}>
        <dt className="stat-label">Conflict</dt>
        <dd><span className="stat-value">{summary.conflict}</span></dd>
      </div>
      {summary.confirmed > 0 && (
        <div className="stat card">
          <dt className="stat-label">Confirmed</dt>
          <dd><span className="stat-value">{summary.confirmed}</span></dd>
        </div>
      )}
    </dl>
  );
}

/* ─── Schedule Table ─────────────────────────────────────────────────────── */

function ScheduleTable({ schedule, confirmed, onEdit }) {
  const { entries, date, windowStart, windowEnd, slotDuration } = schedule;

  return (
    <section className="schedule-section" aria-labelledby="sched-tbl-h">
      <h2 id="sched-tbl-h" className="sr-only">Interview schedule entries</h2>
      <div className="table-wrap" role="region" aria-label="Interview schedule entries">
        <table>
          <caption>
            Interview schedule — {fmtDate(date)} · {windowStart}–{windowEnd} · {slotDuration} min/slot
          </caption>
          <thead>
            <tr>
              <th scope="col">Applicant / Position</th>
              <th scope="col">Start</th>
              <th scope="col">End</th>
              <th scope="col">Interviewer</th>
              <th scope="col">Room</th>
              <th scope="col">Status</th>
              {!confirmed && <th scope="col">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className={rowClass(entry.status)}>
                <td>
                  <span className="applicant-name">{entry.applicantName}</span>
                  <span className="cell-sub">{entry.positionTitle}</span>
                  {entry.reason && (
                    <span className="cell-reason">{entry.reason}</span>
                  )}
                </td>
                <td className="time-slot cell-date">
                  {entry.start
                    ? fmtTime(entry.start)
                    : <span className="cell-unassigned">—</span>}
                </td>
                <td className="time-slot cell-date">
                  {entry.end
                    ? fmtTime(entry.end)
                    : <span className="cell-unassigned">—</span>}
                </td>
                <td>{entry.interviewerName ?? <span className="cell-unassigned">—</span>}</td>
                <td>{entry.room ?? <span className="cell-unassigned">—</span>}</td>
                <td>
                  <span className={statusBadgeClass(entry.status)}>
                    {statusLabel(entry.status)}
                  </span>
                </td>
                {!confirmed && (
                  <td>
                    {entry.status === 'unassigned' && (
                      <button
                        type="button"
                        className="button button-small button-secondary"
                        onClick={() => onEdit(entry)}
                        aria-label={`Assign slot for ${entry.applicantName} (${entry.positionTitle})`}
                      >
                        + Assign Slot
                      </button>
                    )}
                    {entry.status === 'conflict' && (
                      <button
                        type="button"
                        className="button button-small button-danger"
                        onClick={() => onEdit(entry)}
                        aria-label={`Resolve conflict for ${entry.applicantName} (${entry.positionTitle})`}
                      >
                        Resolve
                      </button>
                    )}
                    {entry.status === 'proposed' && (
                      <button
                        type="button"
                        className="button button-small button-secondary"
                        onClick={() => onEdit(entry)}
                        aria-label={`Edit slot for ${entry.applicantName} (${entry.positionTitle})`}
                      >
                        Edit
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="schedule-table-footer">
        <p className="table-count-note">
          {entries.length} slot{entries.length !== 1 ? 's' : ''} · {schedule.summary.proposed} proposed ·{' '}
          {schedule.summary.unassigned} unassigned · {schedule.summary.conflict} conflict
          {schedule.summary.confirmed > 0 && ` · ${schedule.summary.confirmed} confirmed`}
        </p>
        {!confirmed && (
          <ul className="legend" aria-label="Status colour legend">
            <li className="legend-item">
              <span className="legend-dot legend-dot-proposed" aria-hidden="true" />
              Proposed
            </li>
            <li className="legend-item">
              <span className="legend-dot legend-dot-conflict" aria-hidden="true" />
              Conflict
            </li>
            <li className="legend-item">
              <span className="legend-dot legend-dot-unassigned" aria-hidden="true" />
              Unassigned
            </li>
          </ul>
        )}
      </div>
    </section>
  );
}

/* ─── Confirm Section (C9) ──────────────────────────────────────────────── */

function ConfirmSection({ campaign, schedule, onConfirm }) {
  const [closeBusy, setCloseBusy] = useState(false);
  const [closeError, setCloseError] = useState('');
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  const [blockingItems, setBlockingItems] = useState([]);
  const [isClosed, setIsClosed] = useState(!campaign.acceptingApplications);

  async function handleClose() {
    setCloseBusy(true);
    setCloseError('');
    // PUT the campaign with closesAt in the past to close it immediately.
    // All fields sent unchanged per the contract example in 05-schedule.md.
    const payload = {
      name: campaign.name,
      club: campaign.club,
      description: campaign.description,
      instructions: campaign.instructions,
      opensAt: campaign.opensAt,
      closesAt: '2026-11-14T00:00:00+07:00',
      positions: campaign.positions,
    };
    try {
      await request(`/api/campaigns/${CAMPAIGN_ID}`, { method: 'PUT', body: payload });
      setIsClosed(true);
    } catch (err) {
      setCloseError(err.message || 'Could not close the campaign.');
    } finally {
      setCloseBusy(false);
    }
  }

  async function handleConfirm() {
    setConfirmBusy(true);
    setConfirmError('');
    setBlockingItems([]);
    try {
      const confirmed = await request(`/api/campaigns/${CAMPAIGN_ID}/schedule/confirm`, {
        method: 'POST',
      });
      onConfirm(confirmed);
    } catch (err) {
      if (err.status === 409) {
        setConfirmError(err.message || 'The schedule cannot be confirmed.');
        // Extract blocking entry/app references from the message (e.g. "e-02 (A02)")
        const matches = (err.message ?? '').match(/(?:e-\w+|A\d+)\s*\([^)]*\)/g) ?? [];
        setBlockingItems(matches);
      } else {
        setConfirmError(err.message || 'An error occurred.');
      }
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <section className="sched-confirm-section" aria-labelledby="confirm-h">
      <h2 id="confirm-h">Approve &amp; Confirm Schedule</h2>

      {/* Step 1: Close applications */}
      <div className="sched-confirm-step">
        <h3>Step 1: Close applications</h3>
        {isClosed ? (
          <p className="sched-confirm-done">✓ Applications are closed.</p>
        ) : (
          <>
            <p>
              Before confirming the schedule, the campaign must stop accepting applications.
            </p>
            {closeError && (
              <p className="form-message" role="alert">{closeError}</p>
            )}
            <button
              type="button"
              className="button button-secondary"
              onClick={handleClose}
              disabled={closeBusy}
            >
              {closeBusy ? 'Closing…' : 'Close applications'}
            </button>
          </>
        )}
      </div>

      {/* Step 2: Confirm */}
      <div className="sched-confirm-step">
        <h3>Step 2: Confirm schedule</h3>
        <p>
          Summary: {schedule.summary.total} slot{schedule.summary.total !== 1 ? 's' : ''} · {schedule.summary.proposed} proposed ·{' '}
          {schedule.summary.unassigned} unassigned · {schedule.summary.conflict} conflict.
        </p>

        {confirmError && (
          <div className="sched-confirm-error" role="alert">
            <p className="form-message">{confirmError}</p>
            {blockingItems.length > 0 && (
              <ul className="sched-blocking-list">
                {blockingItems.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <button
          type="button"
          className="button button-primary"
          onClick={handleConfirm}
          disabled={confirmBusy}
        >
          {confirmBusy ? 'Confirming…' : 'Approve & Confirm Schedule'}
        </button>

        {!isClosed && (
          <p className="meta">
            Note: applications must be closed first; confirmation will be refused until then.
          </p>
        )}
        {isClosed && (schedule.summary.unassigned > 0 || schedule.summary.conflict > 0) && (
          <p className="meta">
            {schedule.summary.unassigned + schedule.summary.conflict} slot{(schedule.summary.unassigned + schedule.summary.conflict) !== 1 ? 's are' : ' is'} still unresolved; confirmation will be refused until they are all resolved.
          </p>
        )}
      </div>
    </section>
  );
}

/* ─── Main Page ──────────────────────────────────────────────────────────── */

export default function SchedulePage() {
  // Load campaign + setup + schedule in one fetcher to satisfy "one request per load"
  // (we use Promise.all; schedule 404 is treated as "not yet generated")
  const fetcher = useCallback(async (signal) => {
    const [campaign, setup, scheduleResult] = await Promise.all([
      request('/api/campaigns/current', { signal }),
      request(`/api/campaigns/${CAMPAIGN_ID}/interview-setup`, { signal }),
      request(`/api/campaigns/${CAMPAIGN_ID}/schedule`, { signal }).catch((err) => {
        if (err.status === 404) return null;
        throw err;
      }),
    ]);
    return { campaign, setup, schedule: scheduleResult };
  }, []);

  const { status, data, error, reload } = useLoad(fetcher);

  // Locally-managed schedule state (updated by generate/PATCH/save/confirm)
  const [schedule, setSchedule] = useState(null);
  const [editEntry, setEditEntry] = useState(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveMsg, setSaveMsg] = useState(''); // 'saved' | 'error:<msg>' | ''
  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState('');

  // Hydrate schedule from load result (once)
  const hydrated = useRef(false);
  useEffect(() => {
    if (status === 'ready' && !hydrated.current) {
      hydrated.current = true;
      if (data?.schedule) setSchedule(data.schedule);
    }
    // On reload (hydrated reset needed)
    if (status === 'loading') hydrated.current = false;
  }, [status, data]);

  /* ── actions ── */

  function handleGenerated(newSchedule) {
    setSchedule(newSchedule);
    setSaveMsg('');
  }

  function handleEntryPatched(newSchedule) {
    setSchedule(newSchedule);
    setEditEntry(null);
    setSaveMsg('');
  }

  async function handleSave() {
    setSaveBusy(true);
    setSaveMsg('');
    try {
      const saved = await request(`/api/campaigns/${CAMPAIGN_ID}/schedule/save`, {
        method: 'POST',
      });
      setSchedule(saved);
      setSaveMsg('saved');
    } catch (err) {
      setSaveMsg('error:' + (err.message || 'Could not save.'));
    } finally {
      setSaveBusy(false);
    }
  }

  async function handleExport() {
    setExportBusy(true);
    setExportError('');
    try {
      await downloadFile(
        `/api/campaigns/${CAMPAIGN_ID}/schedule/export`,
        `schedule-${CAMPAIGN_ID}.csv`,
      );
    } catch (err) {
      setExportError(err.message || 'Could not export the CSV.');
    } finally {
      setExportBusy(false);
    }
  }

  function handleConfirmed(confirmedSchedule) {
    setSchedule(confirmedSchedule);
    setSaveMsg('');
  }

  /* ── render ── */

  if (status === 'loading') {
    return (
      <main className="app-main" id="main-content">
        <h1>Interview Schedule</h1>
        <LoadingState message="Loading the interview schedule…" />
      </main>
    );
  }

  if (status === 'error') {
    return (
      <main className="app-main" id="main-content">
        <h1>Interview Schedule</h1>
        <ErrorState message={error?.message || 'Could not load the data.'} onRetry={reload} />
      </main>
    );
  }

  const campaign = data?.campaign;
  const setup = data?.setup;
  const confirmed = schedule?.state === 'confirmed';

  return (
    <main className="app-main" id="main-content">
      {/* Modal for Edit / Resolve / + Assign Slot */}
      {editEntry && setup && (
        <EntryModal
          entry={editEntry}
          setup={setup}
          onClose={() => setEditEntry(null)}
          onSave={handleEntryPatched}
        />
      )}

      {/* Title */}
      <div className="schedule-title-row">
        <div>
          <h1>Interview Schedule</h1>
          {campaign && <p className="lead">{campaign.name}</p>}
        </div>
        {schedule && (
          <div className="schedule-title-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={handleExport}
              disabled={exportBusy}
            >
              {exportBusy ? 'Exporting…' : 'Export CSV'}
            </button>
          </div>
        )}
      </div>

      {exportError && (
        <p className="form-message" role="alert">{exportError}</p>
      )}

      {/* Confirmed banner */}
      {confirmed && (
        <div className="sched-confirmed-banner" role="status">
          <span className="sched-confirmed-icon" aria-hidden="true">✓</span>
          <div>
            <strong>The interview schedule has been confirmed.</strong>
            <p>No further edits are possible. Applicants have been notified.</p>
          </div>
        </div>
      )}

      {/* Summary stats */}
      {schedule && <SummaryCards summary={schedule.summary} />}

      {/* Generate form — hidden when confirmed */}
      {!confirmed && (
        <GenerateForm
          setupSlotDuration={setup?.slotDuration}
          hasExistingDraft={!!schedule && schedule.state === 'draft'}
          onGenerated={handleGenerated}
        />
      )}

      {/* Empty state: no schedule yet */}
      {!schedule && (
        <EmptyState message="No schedule yet. Enter the parameters above and click Generate to create a draft." />
      )}

      {/* Schedule table */}
      {schedule && (
        <ScheduleTable
          schedule={schedule}
          confirmed={confirmed}
          onEdit={setEditEntry}
        />
      )}

      {/* Save Changes — draft only */}
      {schedule && !confirmed && (
        <div className="schedule-bottom-actions">
          <button
            type="button"
            className="button button-primary"
            onClick={handleSave}
            disabled={saveBusy}
          >
            {saveBusy ? 'Saving…' : 'Save Changes'}
          </button>
          {saveMsg === 'saved' && (
            <p className="form-message-success" role="status">Draft saved.</p>
          )}
          {saveMsg.startsWith('error:') && (
            <p className="form-message" role="alert">{saveMsg.slice(6)}</p>
          )}
        </div>
      )}

      {/* C9: Approve & Confirm — draft only */}
      {schedule && !confirmed && campaign && (
        <ConfirmSection
          campaign={campaign}
          schedule={schedule}
          onConfirm={handleConfirmed}
        />
      )}
    </main>
  );
}
