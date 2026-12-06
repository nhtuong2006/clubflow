import { useCallback, useId, useRef, useState } from 'react';
import { request } from '../api';

/* ─── helpers ─────────────────────────────────────────────────────────── */

/** Generate a position id as spec: "p-" + 8 hex chars from crypto.randomUUID */
function newPositionId() {
  const hex = crypto.randomUUID().replace(/-/g, '').slice(0, 8);
  return `p-${hex}`;
}

/** Convert a local datetime-local string ("2026-11-02T07:00") to an ISO 8601
 *  string with the Vietnam offset (+07:00). */
function localToVN(localStr) {
  if (!localStr) return null;
  return `${localStr}:00+07:00`;
}

/** Convert an ISO 8601 string with offset to the value expected by
 *  <input type="datetime-local">: "YYYY-MM-DDTHH:MM" in Vietnam time.
 *  We only need this when re-loading from the API response. */
function vnToLocal(isoStr) {
  if (!isoStr) return '';
  // The API returns +07:00; strip offset and seconds for the input value.
  return isoStr.slice(0, 16);
}

/** Format an ISO 8601 string for display (Vietnam locale). */
function formatVN(isoStr) {
  if (!isoStr) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(isoStr));
}

/** Build the JSON body to send for POST /api/campaigns and PUT /api/campaigns/:id */
function buildPayload(form) {
  return {
    name: form.name,
    club: form.club || undefined,
    description: form.description || undefined,
    instructions: form.instructions || undefined,
    opensAt: form.opensAt ? localToVN(form.opensAt) : undefined,
    closesAt: form.closesAt ? localToVN(form.closesAt) : undefined,
    positions: form.positions.map((p) => ({
      id: p.id,
      department: p.department || undefined,
      title: p.title || undefined,
      quota: p.quota !== '' ? Number(p.quota) : undefined,
      description: p.description || undefined,
      requirements: p.requirements || undefined
    }))
  };
}

/** Empty position row */
function emptyPosition() {
  return {
    id: newPositionId(),
    department: '',
    title: '',
    quota: '',
    description: '',
    requirements: ''
  };
}

/** Initial form state */
function initialForm() {
  return {
    name: '',
    club: '',
    description: '',
    instructions: '',
    opensAt: '',
    closesAt: '',
    positions: [emptyPosition()]
  };
}

/* ─── Preview overlay ──────────────────────────────────────────────────── */

function PreviewOverlay({ form, onClose }) {
  const positions = form.positions.filter((p) => p.title || p.department);
  return (
    <div className="preview-overlay" role="dialog" aria-modal="true" aria-label="Campaign preview">
      <div className="preview-panel">
        <div className="preview-header">
          <h2 className="preview-title">Preview: how visitors see this campaign</h2>
          <button type="button" className="button button-secondary" onClick={onClose}>
            Close preview
          </button>
        </div>

        <div className="preview-body">
          <h1 className="preview-campaign-name">{form.name || <em>(no name)</em>}</h1>

          {form.club && <p className="preview-club">{form.club}</p>}

          {(form.opensAt || form.closesAt) && (
            <p className="preview-dates">
              {form.opensAt && <>Opens: {formatVN(localToVN(form.opensAt))}</>}
              {form.opensAt && form.closesAt && ' · '}
              {form.closesAt && <>Closes: {formatVN(localToVN(form.closesAt))}</>}
            </p>
          )}

          {form.description && (
            <section className="preview-section">
              <h2>About this campaign</h2>
              <p>{form.description}</p>
            </section>
          )}

          {form.instructions && (
            <section className="preview-section">
              <h2>How to apply</h2>
              <p>{form.instructions}</p>
            </section>
          )}

          {positions.length > 0 && (
            <section className="preview-section">
              <h2>Open positions</h2>
              {positions.map((p) => (
                <div key={p.id} className="preview-position card">
                  <h3>{p.title || <em>(no title)</em>}</h3>
                  {p.department && <p className="meta">{p.department}</p>}
                  {p.quota && (
                    <p>
                      <strong>Openings:</strong> {p.quota}
                    </p>
                  )}
                  {p.description && <p>{p.description}</p>}
                  {p.requirements && (
                    <p>
                      <strong>Requirements:</strong> {p.requirements}
                    </p>
                  )}
                </div>
              ))}
            </section>
          )}

          {positions.length === 0 && <p className="meta">No positions added yet.</p>}
        </div>
      </div>
    </div>
  );
}

/* ─── Position row ────────────────────────────────────────────────────── */

function PositionRow({ pos, index, onChange, onRemove, canRemove, fieldErrors }) {
  const prefix = `positions[${index}]`;
  const deptId = useId();
  const titleId = useId();
  const quotaId = useId();
  const descId = useId();
  const reqId = useId();
  const deptErrId = `${deptId}-err`;
  const titleErrId = `${titleId}-err`;
  const quotaErrId = `${quotaId}-err`;
  const descErrId = `${descId}-err`;
  const reqErrId = `${reqId}-err`;

  const err = (key) => fieldErrors[`${prefix}.${key}`] || '';

  return (
    <div className="position-card" role="group" aria-label={`Position ${index + 1}`}>
      <div className="position-card-header">
        <div className="position-card-title">
          <span className="dept-icon" aria-hidden="true">
            {index + 1}
          </span>
          <div>
            <h3>{pos.title || `Position ${index + 1}`}</h3>
            {pos.department && <span className="dept-label">{pos.department}</span>}
          </div>
        </div>
        {canRemove && (
          <button type="button" className="button button-danger button-small" onClick={() => onRemove(index)} aria-label={`Remove position ${index + 1}`}>
            Remove row
          </button>
        )}
      </div>

      <div className="position-card-body">
        <div className="position-fields-row">
          {/* Title */}
          <div className="field">
            <label htmlFor={titleId}>
              Role title{' '}
              <span className="req" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id={titleId}
              type="text"
              value={pos.title}
              onChange={(e) => onChange(index, 'title', e.target.value)}
              aria-required="true"
              aria-describedby={err('title') ? titleErrId : undefined}
            />
            {err('title') && (
              <p id={titleErrId} className="field-error" role="alert">
                {err('title')}
              </p>
            )}
          </div>

          {/* Department */}
          <div className="field">
            <label htmlFor={deptId}>
              Department{' '}
              <span className="req" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id={deptId}
              type="text"
              value={pos.department}
              onChange={(e) => onChange(index, 'department', e.target.value)}
              aria-required="true"
              aria-describedby={err('department') ? deptErrId : undefined}
            />
            {err('department') && (
              <p id={deptErrId} className="field-error" role="alert">
                {err('department')}
              </p>
            )}
          </div>

          {/* Quota */}
          <div className="field field--quota">
            <label htmlFor={quotaId}>
              Quota{' '}
              <span className="req" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id={quotaId}
              type="number"
              min="1"
              step="1"
              value={pos.quota}
              onChange={(e) => onChange(index, 'quota', e.target.value)}
              aria-required="true"
              aria-describedby={err('quota') ? quotaErrId : undefined}
            />
            {err('quota') && (
              <p id={quotaErrId} className="field-error" role="alert">
                {err('quota')}
              </p>
            )}
          </div>
        </div>

        {/* Description */}
        <div className="field-row field-row--full">
          <div className="field">
            <label htmlFor={descId}>Description</label>
            <textarea
              id={descId}
              rows={3}
              value={pos.description}
              onChange={(e) => onChange(index, 'description', e.target.value)}
              aria-describedby={err('description') ? descErrId : undefined}
            />
            {err('description') && (
              <p id={descErrId} className="field-error" role="alert">
                {err('description')}
              </p>
            )}
          </div>
        </div>

        {/* Requirements */}
        <div className="field-row field-row--full">
          <div className="field">
            <label htmlFor={reqId}>Requirements</label>
            <textarea
              id={reqId}
              rows={3}
              value={pos.requirements}
              onChange={(e) => onChange(index, 'requirements', e.target.value)}
              aria-describedby={err('requirements') ? reqErrId : undefined}
            />
            {err('requirements') && (
              <p id={reqErrId} className="field-error" role="alert">
                {err('requirements')}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Main page ───────────────────────────────────────────────────────── */

export default function CampaignPage() {
  const [form, setForm] = useState(initialForm);
  const [campaignId, setCampaignId] = useState(null); // null = not yet created
  const [campaignStatus, setCampaignStatus] = useState(null); // draft | queued | published
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const abortRef = useRef(null);

  // IDs for top-level fields
  const nameId = useId();
  const clubId = useId();
  const descId = useId();
  const instrId = useId();
  const opensId = useId();
  const closesId = useId();

  const nameErrId = `${nameId}-err`;
  const clubErrId = `${clubId}-err`;
  const descErrId = `${descId}-err`;
  const instrErrId = `${instrId}-err`;
  const opensErrId = `${opensId}-err`;
  const closesErrId = `${closesId}-err`;
  const positionsErrId = 'positions-err';

  /* ── form helpers ── */

  const setField = useCallback((key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setFieldErrors((e) => {
      const n = { ...e };
      delete n[key];
      return n;
    });
    setFormError('');
    setSuccessMessage('');
  }, []);

  const setPositionField = useCallback((index, key, value) => {
    setForm((f) => {
      const positions = f.positions.map((p, i) => (i === index ? { ...p, [key]: value } : p));
      return { ...f, positions };
    });
    const errKey = `positions[${index}].${key}`;
    setFieldErrors((e) => {
      const n = { ...e };
      delete n[errKey];
      return n;
    });
    setFormError('');
    setSuccessMessage('');
  }, []);

  const addPosition = useCallback(() => {
    setForm((f) => ({ ...f, positions: [...f.positions, emptyPosition()] }));
  }, []);

  const removePosition = useCallback((index) => {
    setForm((f) => ({
      ...f,
      positions: f.positions.filter((_, i) => i !== index)
    }));
  }, []);

  /* ── browser-only validation for Save as Draft ── */
  function validateDraft() {
    const name = form.name.trim();
    if (name.length < 1 || name.length > 120) {
      setFieldErrors({ name: 'Campaign name must be between 1 and 120 characters.' });
      return false;
    }
    return true;
  }

  /* ── abort any in-flight request ── */
  function startRequest() {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy(true);
    setFormError('');
    setSuccessMessage('');
    setFieldErrors({});
    return ctrl.signal;
  }

  function endRequest() {
    setBusy(false);
  }

  /* ── apply API field errors ── */
  function applyFieldErrors(fields) {
    if (fields && typeof fields === 'object' && Object.keys(fields).length > 0) {
      setFieldErrors(fields);
    }
  }

  /* ── Save as Draft ── */
  async function handleDraft() {
    if (!validateDraft()) return;
    const signal = startRequest();
    try {
      const payload = buildPayload(form);
      let saved;
      if (!campaignId) {
        saved = await request('/api/campaigns', { method: 'POST', body: payload, signal });
        setCampaignId(saved.id);
      } else {
        saved = await request(`/api/campaigns/${campaignId}`, { method: 'PUT', body: payload, signal });
      }
      setCampaignStatus(saved.status);
      // Sync datetime fields back from the saved response so the form stays
      // consistent with what the server stored.
      setForm((f) => ({
        ...f,
        opensAt: vnToLocal(saved.opensAt),
        closesAt: vnToLocal(saved.closesAt)
      }));
      setSuccessMessage('Draft saved.');
    } catch (err) {
      if (err.name === 'AbortError') return;
      applyFieldErrors(err.fields);
      setFormError(err.message || 'Could not save the draft. Please try again.');
    } finally {
      endRequest();
    }
  }

  /* ── Publish ── */
  async function handlePublish() {
    // Save first
    if (!validateDraft()) return;
    const signal = startRequest();
    try {
      const payload = buildPayload(form);
      let saved;
      if (!campaignId) {
        saved = await request('/api/campaigns', { method: 'POST', body: payload, signal });
        setCampaignId(saved.id);
      } else {
        saved = await request(`/api/campaigns/${campaignId}`, { method: 'PUT', body: payload, signal });
      }
      setCampaignStatus(saved.status);
      setForm((f) => ({
        ...f,
        opensAt: vnToLocal(saved.opensAt),
        closesAt: vnToLocal(saved.closesAt)
      }));

      // Now publish
      const published = await request(`/api/campaigns/${saved.id}/publish`, {
        method: 'POST',
        signal
      });
      setCampaignStatus(published.status);
      setSuccessMessage(
        published.status === 'queued' ? 'Campaign is queued — it will go live when the current campaign ends.' : 'Campaign is published and accepting applications.'
      );
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (err.code === 'CONFLICT') {
        setFormError(err.message);
      } else {
        applyFieldErrors(err.fields);
        setFormError(err.message || 'Could not publish the campaign. Please try again.');
      }
    } finally {
      endRequest();
    }
  }

  /* ── render ── */
  const isPublished = campaignStatus === 'queued' || campaignStatus === 'published';

  return (
    <>
      {showPreview && <PreviewOverlay form={form} onClose={() => setShowPreview(false)} />}

      <section aria-labelledby="campaign-h1">
        {/* Page title + status */}
        <div className="campaign-page-title">
          <div className="campaign-status-bar">
            {campaignStatus && <span className={`status-tag status-tag-${campaignStatus === 'draft' ? 'draft' : 'club'}`}>{campaignStatus}</span>}
          </div>
          <h1 id="campaign-h1">Create Recruitment Campaign</h1>
        </div>

        {/* Top actions */}
        <div className="campaign-top-actions">
          <button type="button" className="button button-secondary" onClick={() => setShowPreview(true)} disabled={busy}>
            Preview Campaign
          </button>
          <button type="button" className="button button-secondary" onClick={handleDraft} disabled={busy || isPublished}>
            Save as Draft
          </button>
          <button type="button" className="button button-primary" onClick={handlePublish} disabled={busy || isPublished}>
            Publish Campaign
          </button>
        </div>

        {/* Global feedback */}
        {formError && (
          <p className="form-message" role="alert">
            {formError}
          </p>
        )}
        {successMessage && (
          <p className="form-message-success" role="status">
            {successMessage}
          </p>
        )}

        {/* ── Section 1: Campaign details ── */}
        <div className="form-section">
          <div className="form-section-header">
            <h2>1. Campaign details</h2>
            <p className="lead">Basic information visible to applicants.</p>
          </div>

          <div className="field-row field-row--name-host">
            <div className="field">
              <label htmlFor={nameId}>
                Campaign name{' '}
                <span className="req" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id={nameId}
                type="text"
                value={form.name}
                maxLength={120}
                onChange={(e) => setField('name', e.target.value)}
                aria-required="true"
                aria-describedby={fieldErrors.name ? nameErrId : undefined}
              />
              {fieldErrors.name && (
                <p id={nameErrId} className="field-error" role="alert">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor={clubId}>Host club</label>
              <input id={clubId} type="text" value={form.club} onChange={(e) => setField('club', e.target.value)} aria-describedby={fieldErrors.club ? clubErrId : undefined} />
              {fieldErrors.club && (
                <p id={clubErrId} className="field-error" role="alert">
                  {fieldErrors.club}
                </p>
              )}
            </div>
          </div>

          <div className="field-row field-row--full">
            <div className="field">
              <label htmlFor={descId}>Description</label>
              <textarea
                id={descId}
                rows={4}
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                aria-describedby={fieldErrors.description ? descErrId : undefined}
              />
              {fieldErrors.description && (
                <p id={descErrId} className="field-error" role="alert">
                  {fieldErrors.description}
                </p>
              )}
            </div>
          </div>

          <div className="field-row field-row--full">
            <div className="field">
              <label htmlFor={instrId}>Instructions for applicants</label>
              <textarea
                id={instrId}
                rows={3}
                value={form.instructions}
                onChange={(e) => setField('instructions', e.target.value)}
                aria-describedby={fieldErrors.instructions ? instrErrId : undefined}
              />
              {fieldErrors.instructions && (
                <p id={instrErrId} className="field-error" role="alert">
                  {fieldErrors.instructions}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ── Section 2: Dates ── */}
        <div className="form-section">
          <div className="form-section-header">
            <h2>2. Application dates</h2>
            <p className="lead">All times are in Vietnam time (UTC+7).</p>
          </div>

          <div className="field-row field-row--dates">
            <div className="field">
              <label htmlFor={opensId}>Opens at</label>
              <input
                id={opensId}
                type="datetime-local"
                value={form.opensAt}
                onChange={(e) => setField('opensAt', e.target.value)}
                aria-describedby={fieldErrors.opensAt ? opensErrId : undefined}
              />
              {fieldErrors.opensAt && (
                <p id={opensErrId} className="field-error" role="alert">
                  {fieldErrors.opensAt}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor={closesId}>Closes at</label>
              <input
                id={closesId}
                type="datetime-local"
                value={form.closesAt}
                onChange={(e) => setField('closesAt', e.target.value)}
                aria-describedby={fieldErrors.closesAt ? closesErrId : undefined}
              />
              {fieldErrors.closesAt && (
                <p id={closesErrId} className="field-error" role="alert">
                  {fieldErrors.closesAt}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ── Section 3: Positions ── */}
        <div className="form-section">
          <div className="form-section-header-row">
            <div>
              <h2>3. Positions</h2>
              <p className="lead">At least one position is required to publish.</p>
            </div>
            <button type="button" className="button button-secondary" onClick={addPosition} disabled={busy}>
              Add row
            </button>
          </div>

          {fieldErrors.positions && (
            <p id={positionsErrId} className="field-error" role="alert">
              {fieldErrors.positions}
            </p>
          )}

          {form.positions.map((pos, index) => (
            <PositionRow
              key={pos.id}
              pos={pos}
              index={index}
              onChange={setPositionField}
              onRemove={removePosition}
              canRemove={form.positions.length > 1}
              fieldErrors={fieldErrors}
            />
          ))}
        </div>

        {/* Bottom actions (mirrors top) */}
        <div className="campaign-bottom-actions">
          <button type="button" className="button button-secondary" onClick={() => setShowPreview(true)} disabled={busy}>
            Preview Campaign
          </button>
          <button type="button" className="button button-secondary" onClick={handleDraft} disabled={busy || isPublished}>
            Save as Draft
          </button>
          <button type="button" className="button button-primary" onClick={handlePublish} disabled={busy || isPublished}>
            Publish Campaign
          </button>
        </div>
      </section>
    </>
  );
}
