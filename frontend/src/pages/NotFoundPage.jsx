import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="card">
      <h1>Page Not Found</h1>
      <p className="muted">Sorry, the page you are looking for does not exist.</p>
      <Link className="btn btn-primary" to="/">
        Back to Dashboard
      </Link>
    </div>
  );
}
