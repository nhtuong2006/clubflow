import { Link } from 'react-router-dom';
export default function NotFoundPage() {
  return (
    <section className="page-title">
      <div>
        <h1>Page not found</h1>
        <p>The page you requested does not exist.</p>
        <Link className="button button-primary" to="/">
          Go home
        </Link>
      </div>
    </section>
  );
}
