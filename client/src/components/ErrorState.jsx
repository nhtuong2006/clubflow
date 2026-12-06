export function ErrorState({ message, onRetry }) {
  return (
    <section className="state-message" aria-live="polite">
      <p>{message}</p>
      <button className="button button-secondary" type="button" onClick={onRetry}>
        Retry
      </button>
    </section>
  );
}
