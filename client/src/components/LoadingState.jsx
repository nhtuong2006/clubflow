export function LoadingState({ message = 'Loading…' }) {
  return (
    <p className="state-message" role="status">
      {message}
    </p>
  );
}
