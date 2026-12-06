import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, request } from '../api';
import { downloadFile } from '../download';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { useLoad } from '../components/useLoad';

const FieldError = ({ id, message }) =>
  message ? (
    <p className="field-error" id={id}>
      {message}
    </p>
  ) : null;
const formatDateTime = (value) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value));

function SubmittedAssessment({ assessment }) {
  return (
    <section className="card submitted-assessment" aria-labelledby="submitted-assessment-title">
      <h2 id="submitted-assessment-title">Submitted assessment</h2>
      <dl className="assessment-details">
        <div>
          <dt>Comment</dt>
          <dd>{assessment.comment}</dd>
        </div>
        <div>
          <dt>Score</dt>
          <dd>{assessment.score == null ? 'Not provided' : `${assessment.score} / 5`}</dd>
        </div>
        <div>
          <dt>Suggestion</dt>
          <dd>{assessment.suggestion ? (assessment.suggestion === 'pass' ? 'Pass' : 'Fail') : 'Not provided'}</dd>
        </div>
        <div>
          <dt>Submitted</dt>
          <dd>{formatDateTime(assessment.submittedAt)}</dd>
        </div>
      </dl>
    </section>
  );
}

export default function InterviewDetailPage() {
  const { interviewId } = useParams();
  const [values, setValues] = useState({ comment: '', score: '', suggestion: '' });
  const [errors, setErrors] = useState({});
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [assessment, setAssessment] = useState(null);
  const loadInterview = useCallback(
    async (signal) => {
      const interviews = await request('/api/interviews/mine', { signal });
      const interview = interviews.items.find((item) => item.id === interviewId);
      if (!interview) return null;
      const application = await request(`/api/applications/${interview.applicationId}`, { signal });
      return { interview, application };
    },
    [interviewId]
  );
  const { status, data, error, reload } = useLoad(loadInterview, [interviewId]);
  if (status === 'loading') return <LoadingState message="Loading the interview…" />;
  if (status === 'error') return <ErrorState message={error.message} onRetry={reload} />;
  if (status === 'empty')
    return (
      <section className="interviewer-page">
        <div className="page-title">
          <div>
            <h1>Interview not available</h1>
          </div>
        </div>
        <EmptyState message="You are not assigned to this interview." />
        <Link className="button button-secondary" to="/interviewer">
          Back to my interviews
        </Link>
      </section>
    );
  const submittedAssessment = assessment || data.interview.assessment;
  const visibleErrors = triedSubmit ? errors : {};
  const update = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));
  const validate = () => {
    const next = {};
    const comment = values.comment.trim();
    if (!comment) next.comment = 'Comment is required.';
    else if (comment.length > 2000) next.comment = 'Comment must be at most 2000 characters.';
    return next;
  };
  async function submit(event) {
    event.preventDefault();
    if (submitting || submittedAssessment) return;
    setTriedSubmit(true);
    setMessage('');
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const body = { comment: values.comment.trim() };
    if (values.score) body.score = Number(values.score);
    if (values.suggestion) body.suggestion = values.suggestion;
    setSubmitting(true);
    try {
      setAssessment(await request(`/api/interviews/${interviewId}/assessment`, { method: 'POST', body }));
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 400) setErrors(requestError.fields);
      else if (requestError instanceof ApiError && requestError.status === 409) {
        setMessage(requestError.message);
        reload();
      } else setMessage(requestError.message || 'Unable to submit the assessment.');
    } finally {
      setSubmitting(false);
    }
  }
  async function downloadCv() {
    if (downloading) return;
    setMessage('');
    setDownloading(true);
    try {
      await downloadFile(`/api/applications/${data.application.id}/cv`, `cv-${data.application.id}.pdf`);
    } catch (downloadError) {
      setMessage(downloadError.message || 'Unable to download the CV.');
    } finally {
      setDownloading(false);
    }
  }
  return (
    <section className="interviewer-page interview-detail-page">
      <div className="page-title">
        <div>
          <h1>Interview assessment</h1>
          <p className="lead">
            {data.application.applicantName} · {data.application.positionTitle}
          </p>
        </div>
      </div>
      <section className="card application-summary" aria-labelledby="application-title">
        <h2 id="application-title">Application</h2>
        <dl className="assessment-details">
          <div>
            <dt>Applicant</dt>
            <dd>{data.application.applicantName}</dd>
          </div>
          <div>
            <dt>Student ID</dt>
            <dd>{data.application.studentId}</dd>
          </div>
          <div>
            <dt>Submitted</dt>
            <dd>{formatDateTime(data.application.submittedAt)}</dd>
          </div>
          {data.application.interview && (
            <div>
              <dt>Interview</dt>
              <dd>
                {formatDateTime(data.application.interview.start)} · {data.application.interview.room}
              </dd>
            </div>
          )}
        </dl>
        <h3>Motivation statement</h3>
        <p className="preserve-lines">{data.application.statement}</p>
        <button className="button button-secondary" type="button" onClick={downloadCv} disabled={downloading}>
          {downloading ? 'Downloading CV…' : 'Download CV'}
        </button>
      </section>
      {message && (
        <p className="form-message" role="alert">
          {message}
        </p>
      )}
      {submittedAssessment ? (
        <SubmittedAssessment assessment={submittedAssessment} />
      ) : (
        <form className="card application-form assessment-form" onSubmit={submit} noValidate>
          <h2>Submit assessment</h2>
          <div className="field">
            <label htmlFor="assessment-comment">Comment</label>
            <textarea
              id="assessment-comment"
              name="comment"
              value={values.comment}
              onChange={update('comment')}
              aria-describedby={visibleErrors.comment ? 'assessment-comment-error' : 'assessment-comment-help'}
            />
            <p className="meta" id="assessment-comment-help">
              1–2000 characters
            </p>
            <FieldError id="assessment-comment-error" message={visibleErrors.comment} />
          </div>
          <div className="field">
            <label htmlFor="assessment-score">Score (optional)</label>
            <select
              id="assessment-score"
              name="score"
              value={values.score}
              onChange={update('score')}
              aria-describedby={visibleErrors.score ? 'assessment-score-error' : undefined}
            >
              <option value="">No score</option>
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5</option>
            </select>
            <FieldError id="assessment-score-error" message={visibleErrors.score} />
          </div>
          <fieldset className="availability" aria-describedby={visibleErrors.suggestion ? 'assessment-suggestion-error' : undefined}>
            <legend>Suggestion (optional)</legend>
            <label className="check-option">
              <input type="radio" name="suggestion" value="pass" checked={values.suggestion === 'pass'} onChange={update('suggestion')} /> Pass
            </label>
            <label className="check-option">
              <input type="radio" name="suggestion" value="fail" checked={values.suggestion === 'fail'} onChange={update('suggestion')} /> Fail
            </label>
            <label className="check-option">
              <input type="radio" name="suggestion" value="" checked={!values.suggestion} onChange={update('suggestion')} /> No suggestion
            </label>
            <FieldError id="assessment-suggestion-error" message={visibleErrors.suggestion} />
          </fieldset>
          <button className="button button-primary" type="submit" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit assessment'}
          </button>
        </form>
      )}
    </section>
  );
}
