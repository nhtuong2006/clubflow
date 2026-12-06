import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, request } from '../api';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { useLoad } from '../components/useLoad';

const MAX_CV_BYTES = 5 * 1024 * 1024;
const wordCount = (value) => (value.trim() ? value.trim().split(/\s+/).length : 0);
const formatSlot = (slot) => {
  const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(slot.start));
  const time = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(slot.end));
  return `${date}–${time}`;
};
const FieldError = ({ id, message }) =>
  message ? (
    <p className="field-error" id={id}>
      {message}
    </p>
  ) : null;

export default function ApplicationFormPage() {
  const { positionId } = useParams();
  const navigate = useNavigate();
  const [values, setValues] = useState({ studentId: '', studentEmail: '', phone: '', statement: '', availability: [] });
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const loadForm = useCallback(async (signal) => {
    const campaign = await request('/api/campaigns/current', { signal });
    const slotAnswer = await request(`/api/campaigns/${campaign.id}/slots`, { signal });
    return { campaign, slots: slotAnswer.slots };
  }, []);
  const { status, data, error, reload } = useLoad(loadForm, []);

  if (status === 'loading') return <LoadingState message="Loading the application form…" />;
  if (status === 'error') return <ErrorState message={error.message} onRetry={reload} />;
  if (status === 'empty') return <EmptyState message="There is no open campaign." />;
  const position = data.campaign.positions.find((item) => item.id === positionId);
  if (!position)
    return (
      <section>
        <div className="page-title">
          <div>
            <h1>Position not found</h1>
          </div>
        </div>
        <p>
          The requested position is not in this campaign. <Link to="/">Return to the campaign</Link>
        </p>
      </section>
    );
  if (!data.slots.length)
    return (
      <section>
        <div className="page-title">
          <div>
            <h1>Apply for {position.title}</h1>
          </div>
        </div>
        <EmptyState message="The interview slots are not published yet" />
      </section>
    );

  const words = wordCount(values.statement);
  const showErrors = submitted ? errors : {};
  const update = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));
  const toggleSlot = (slotId) => (event) =>
    setValues((current) => ({ ...current, availability: event.target.checked ? [...current.availability, slotId] : current.availability.filter((value) => value !== slotId) }));
  const validate = () => {
    const next = {};
    if (!values.studentId.trim()) next.studentId = 'Student ID is required.';
    else if (values.studentId.trim().length > 20) next.studentId = 'Student ID must be at most 20 characters.';
    if (!values.studentEmail.trim()) next.studentEmail = 'E-mail is required.';
    else if (!/^\S+@\S+\.\S+$/.test(values.studentEmail)) next.studentEmail = 'Enter a valid e-mail address.';
    if (!values.phone.trim()) next.phone = 'Phone is required.';
    else if (values.phone.trim().length > 20) next.phone = 'Phone must be at most 20 characters.';
    if (!values.statement.trim()) next.statement = 'Motivation statement is required.';
    else if (words > 300) next.statement = 'Motivation statement must be at most 300 words.';
    if (!values.availability.length) next.availability = 'Choose at least one available interview slot.';
    if (!file) next.cv = 'CV is required.';
    else if (!(file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'))) next.cv = 'CV must be a PDF.';
    else if (file.size > MAX_CV_BYTES) next.cv = 'CV must be at most 5 MB.';
    return next;
  };
  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    setSubmitted(true);
    const nextErrors = validate();
    setErrors(nextErrors);
    setMessage('');
    if (Object.keys(nextErrors).length) return;
    const formData = new FormData();
    formData.append('campaignId', data.campaign.id);
    formData.append('positionId', position.id);
    formData.append('studentId', values.studentId.trim());
    formData.append('studentEmail', values.studentEmail.trim());
    formData.append('phone', values.phone.trim());
    formData.append('statement', values.statement);
    formData.append('availability', JSON.stringify(values.availability));
    formData.append('cv', file);
    setSubmitting(true);
    try {
      const answer = await request('/api/applications', { method: 'POST', body: formData });
      sessionStorage.setItem('clubflow-application-notice', 'Your application was submitted.');
      navigate(`/applicant?open=${encodeURIComponent(answer.id)}`, { replace: true });
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 400) setErrors(requestError.fields);
      else if (requestError instanceof ApiError && requestError.status === 409 && requestError.existingId) {
        sessionStorage.setItem('clubflow-application-notice', 'This application already exists.');
        navigate(`/applicant?open=${encodeURIComponent(requestError.existingId)}`, { replace: true });
      } else setMessage(requestError.message || 'Unable to submit your application.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="application-page">
      <div className="page-title">
        <div>
          <h1>Apply for {position.title}</h1>
          <p className="lead">{position.department}</p>
        </div>
      </div>
      <form className="card application-form" onSubmit={submit} noValidate>
        {message && (
          <p className="form-message" role="alert">
            {message}
          </p>
        )}
        <div className="field">
          <label htmlFor="student-id">Student ID</label>
          <input
            id="student-id"
            name="studentId"
            value={values.studentId}
            onChange={update('studentId')}
            aria-describedby={showErrors.studentId ? 'student-id-error' : undefined}
          />
          <FieldError id="student-id-error" message={showErrors.studentId} />
        </div>
        <div className="field">
          <label htmlFor="student-email">E-mail</label>
          <input
            id="student-email"
            name="studentEmail"
            type="email"
            value={values.studentEmail}
            onChange={update('studentEmail')}
            aria-describedby={showErrors.studentEmail ? 'student-email-error' : undefined}
          />
          <FieldError id="student-email-error" message={showErrors.studentEmail} />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone</label>
          <input id="phone" name="phone" type="tel" value={values.phone} onChange={update('phone')} aria-describedby={showErrors.phone ? 'phone-error' : undefined} />
          <FieldError id="phone-error" message={showErrors.phone} />
        </div>
        <div className="field">
          <label htmlFor="statement">Motivation statement</label>
          <textarea
            id="statement"
            name="statement"
            value={values.statement}
            onChange={update('statement')}
            aria-describedby={showErrors.statement ? 'statement-error' : 'statement-count'}
          />
          <p className="meta" id="statement-count">
            {words} / 300 words
          </p>
          <FieldError id="statement-error" message={showErrors.statement} />
        </div>
        <fieldset className="availability" aria-describedby={showErrors.availability ? 'availability-error' : undefined}>
          <legend>Availability</legend>
          {data.slots.map((slot) => (
            <label key={slot.id} className="check-option">
              <input type="checkbox" checked={values.availability.includes(slot.id)} onChange={toggleSlot(slot.id)} /> {formatSlot(slot)}
            </label>
          ))}
          <FieldError id="availability-error" message={showErrors.availability} />
        </fieldset>
        <div className="field">
          <label htmlFor="cv">CV</label>
          <input
            id="cv"
            name="cv"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
            aria-describedby={showErrors.cv ? 'cv-error' : undefined}
          />
          <FieldError id="cv-error" message={showErrors.cv} />
        </div>
        <button className="button button-primary" type="submit" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit application'}
        </button>
      </form>
    </section>
  );
}
