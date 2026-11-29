import { useCallback, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, request } from '../api';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { useLoad } from '../components/useLoad';

/* ─── constants ─────────────────────────────────────────────────────────── */

const FIXED_ROOMS = ['Room A-101', 'Room A-102', 'Room B-201', 'Room B-202', 'Room C-301'];
const DURATION_OPTIONS = [15, 20, 30];
const TZ = 'Asia/Ho_Chi_Minh';

/* ─── helpers ───────────────────────────────────────────────────────────── */

function formatSlotLabel(slot) {
  const fmtDate = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    month: 'short',
    day: 'numeric',
  }).format(new Date(slot.start));
  const fmtStart = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(slot.start));
  const fmtEnd = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(slot.end));
  return `${fmtDate} · ${fmtStart}–${fmtEnd}`;
}

const FieldError = ({ id, message }) =>
  message ? (
    <p className="field-error" id={id} role="alert">
      {message}
    </p>
  ) : null;

/* ─── SetupForm ─────────────────────────────────────────────────────────── */
/* Rendered only after data has loaded. Receives campaignId, the loaded
   interview-setup object, and the list of available slots from GET /slots. */

function SetupForm({ campaignId, setup, availableSlots }) {
  const uid = useId();
  const eid = (suffix) => `${uid}-${suffix}`;

  /* ── local state ─────────────────────────────────────────────────────── */
  const [slotDuration, setSlotDuration] = useState(setup.slotDuration ?? 20);
  const [selectedRooms, setSelectedRooms] = useState(setup.rooms ?? []);
  const [interviewers, setInterviewers] = useState(
    (setup.interviewers ?? []).map((iv) => ({
      userId: iv.userId,
      name: iv.name,
      positions: iv.positions ?? [],
      availableSlots: iv.availableSlots ?? [],
    }))
  );

  const [fieldErrors, setFieldErrors] = useState({});
  const [bannerMessage, setBannerMessage] = useState('');
  const [isLocked, setIsLocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);

  /* ── derived ─────────────────────────────────────────────────────────── */
  const noInterviewers = interviewers.length === 0;
  const disabled = saving || isLocked;

  /* ── handlers ────────────────────────────────────────────────────────── */

  function toggleRoom(room) {
    setSelectedRooms((prev) =>
      prev.includes(room) ? prev.filter((r) => r !== room) : [...prev, room]
    );
  }

  function toggleInterviewerSlot(userId, slotId) {
    setInterviewers((prev) =>
      prev.map((iv) =>
        iv.userId !== userId
          ? iv
          : {
              ...iv,
              availableSlots: iv.availableSlots.includes(slotId)
                ? iv.availableSlots.filter((s) => s !== slotId)
                : [...iv.availableSlots, slotId],
            }
      )
    );
  }

  async function handleSave(event) {
    event.preventDefault();
    if (saving || isLocked) return;

    /* browser-side required checks */
    const next = {};
    if (!slotDuration) next.slotDuration = 'Please choose a slot duration.';
    if (selectedRooms.length === 0) next.rooms = 'Please select at least one room.';
    if (Object.keys(next).length) {
      setFieldErrors(next);
      return;
    }

    setFieldErrors({});
    setBannerMessage('');
    setSaving(true);

    /* Build slot payload: send start/end only; server assigns IDs.
       The interviewer availableSlots are IDs from the current slot list.
       The server re-assigns the same IDs (s-1, s-2, …) in the same order,
       so the existing IDs remain valid after the round-trip. */
    const payload = {
      slotDuration,
      slots: availableSlots.map((s) => ({ start: s.start, end: s.end })),
      rooms: selectedRooms,
      interviewers: interviewers.map((iv) => ({
        userId: iv.userId,
        positions: iv.positions,
        availableSlots: iv.availableSlots,
      })),
    };

    try {
      const saved = await request(
        `/api/campaigns/${campaignId}/interview-setup`,
        { method: 'PUT', body: payload }
      );
      /* Sync local interviewer state with server response (IDs may change) */
      setInterviewers(
        (saved.interviewers ?? []).map((iv) => ({
          userId: iv.userId,
          name: iv.name,
          positions: iv.positions ?? [],
          availableSlots: iv.availableSlots ?? [],
        }))
      );
      setSelectedRooms(saved.rooms ?? []);
      setSlotDuration(saved.slotDuration ?? slotDuration);
      setFieldErrors({});
      setBannerMessage('');
      setSavedOnce(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && err.code === 'VALIDATION') {
        setFieldErrors(err.fields ?? {});
      } else if (err instanceof ApiError && err.status === 409) {
        setBannerMessage(
          err.message || 'The setup is locked because the schedule has been confirmed.'
        );
        setIsLocked(true);
      } else {
        setBannerMessage(err.message || 'Unable to save the interview setup. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  /* ── render ──────────────────────────────────────────────────────────── */
  return (
    <form onSubmit={handleSave} noValidate aria-label="Interview setup form">

      {/* 409 locked banner */}
      {isLocked && (
        <div className="setup-banner setup-banner--locked" role="status" aria-live="polite">
          <p>{bannerMessage}</p>
        </div>
      )}

      {/* generic error banner (non-409, non-validation) */}
      {!isLocked && bannerMessage && (
        <div className="setup-banner setup-banner--error" role="alert" aria-live="assertive">
          <p>{bannerMessage}</p>
        </div>
      )}

      {/* ── Section 1: Slot Duration ─────────────────────────────────── */}
      <fieldset
        className="form-section setup-section"
        disabled={disabled}
        aria-describedby={fieldErrors.slotDuration ? eid('dur-error') : undefined}
      >
        <legend className="setup-section-legend">
          <span className="setup-section-num" aria-hidden="true">1</span>
          Slot Duration
        </legend>
        <p className="lead">Choose how long each interview slot will be.</p>
        <div className="setup-radios">
          {DURATION_OPTIONS.map((min) => (
            <label key={min} className="setup-radio-label">
              <input
                type="radio"
                name="slotDuration"
                value={min}
                checked={slotDuration === min}
                onChange={() => setSlotDuration(min)}
              />
              {min} minutes
            </label>
          ))}
        </div>
        <FieldError id={eid('dur-error')} message={fieldErrors.slotDuration} />
      </fieldset>

      {/* ── Section 2: Rooms ─────────────────────────────────────────── */}
      <fieldset
        className="form-section setup-section"
        disabled={disabled}
        aria-describedby={fieldErrors.rooms ? eid('rooms-error') : undefined}
      >
        <legend className="setup-section-legend">
          <span className="setup-section-num" aria-hidden="true">2</span>
          Rooms
        </legend>
        <p className="lead">Select the rooms available on the interview day.</p>
        <div className="setup-checks">
          {FIXED_ROOMS.map((room) => (
            <label key={room} className="check-option">
              <input
                type="checkbox"
                checked={selectedRooms.includes(room)}
                onChange={() => toggleRoom(room)}
              />
              {room}
            </label>
          ))}
        </div>
        <FieldError id={eid('rooms-error')} message={fieldErrors.rooms} />
      </fieldset>

      {/* ── Section 3: Interviewers ───────────────────────────────────── */}
      <section className="form-section setup-section" aria-label="Interviewers">
        <h2 className="setup-section-legend-static">
          <span className="setup-section-num" aria-hidden="true">3</span>
          Interviewers
        </h2>
        <p className="lead">Each interviewer's positions and slot availability.</p>

        {noInterviewers ? (
          <EmptyState message="No interviewers have been assigned to this campaign yet." />
        ) : (
          <div className="setup-interviewer-list">
            {interviewers.map((iv, ivIdx) => {
              const slotErrorKey = `interviewers[${ivIdx}].availableSlots`;
              const slotError = fieldErrors[slotErrorKey];
              const slotDescId = slotError ? eid(`iv-slot-err-${ivIdx}`) : undefined;

              return (
                <div key={iv.userId} className="setup-interviewer-card">
                  <div className="setup-interviewer-header">
                    <span className="setup-interviewer-name">{iv.name}</span>
                  </div>

                  {/* Positions covered */}
                  <div className="setup-interviewer-section">
                    <span className="setup-interviewer-label">Positions covered</span>
                    {iv.positions.length === 0 ? (
                      <span className="meta">No positions assigned.</span>
                    ) : (
                      <ul className="setup-tag-list" aria-label="Positions covered">
                        {iv.positions.map((posId) => (
                          <li key={posId} className="setup-tag">
                            {posId}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Slot availability */}
                  <fieldset
                    className="setup-slots-fieldset"
                    disabled={disabled}
                    aria-describedby={slotDescId}
                  >
                    <legend className="setup-interviewer-label">Available slots</legend>
                    {availableSlots.length === 0 ? (
                      <p className="meta">No time slots have been configured yet.</p>
                    ) : (
                      <div className="setup-slot-checks">
                        {availableSlots.map((slot) => (
                          <label key={slot.id} className="check-option">
                            <input
                              type="checkbox"
                              checked={iv.availableSlots.includes(slot.id)}
                              onChange={() =>
                                toggleInterviewerSlot(iv.userId, slot.id)
                              }
                            />
                            {formatSlotLabel(slot)}
                          </label>
                        ))}
                      </div>
                    )}
                    <FieldError id={slotDescId} message={slotError} />
                  </fieldset>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Bottom actions ───────────────────────────────────────────── */}
      <div className="setup-bottom-actions">
        <button
          className="button button-primary"
          type="submit"
          disabled={disabled}
        >
          {saving ? 'Saving…' : 'Save Setup'}
        </button>

        {savedOnce ? (
          <Link className="button button-secondary" to="/executive/schedule">
            Continue to Interview Scheduling
          </Link>
        ) : (
          <button
            type="button"
            className="button button-secondary setup-link-disabled"
            disabled
          >
            Continue to Interview Scheduling
          </button>
        )}
      </div>
    </form>
  );
}

/* ─── SetupPage ─────────────────────────────────────────────────────────── */

export default function SetupPage() {
  /* Load campaign ID first, then setup + slots in parallel */
  const loadAll = useCallback(async (signal) => {
    const campaign = await request('/api/campaigns/current', { signal });
    const [setup, slotsAnswer] = await Promise.all([
      request(`/api/campaigns/${campaign.id}/interview-setup`, { signal }),
      request(`/api/campaigns/${campaign.id}/slots`, { signal }),
    ]);
    return { campaignId: campaign.id, setup, availableSlots: slotsAnswer.slots ?? [] };
  }, []);

  const { status, data, error, reload } = useLoad(loadAll, []);

  if (status === 'loading') return <LoadingState message="Loading interview setup…" />;
  if (status === 'error') return <ErrorState message={error.message} onRetry={reload} />;

  /* useLoad marks empty when data itself is null/empty-array; our data object
     is always non-null on success, so status will be 'ready'. Handle the
     case where there is no campaign: */
  if (status === 'empty') return <EmptyState message="There is no active campaign." />;

  return (
    <section className="setup-page">
      <div className="page-title">
        <div>
          <h1>Interview Setup</h1>
          <p className="lead">
            Configure interviewers, rooms, and slot duration for the interview day.
          </p>
        </div>
      </div>
      <SetupForm
        campaignId={data.campaignId}
        setup={data.setup}
        availableSlots={data.availableSlots}
      />
    </section>
  );
}
