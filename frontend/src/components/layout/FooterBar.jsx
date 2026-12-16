import { Link } from 'react-router-dom';
import './layout.css';

export default function FooterBar() {
  const year = new Date().getFullYear();
  return (
    <footer className="footer">
      <span>&copy; {year} BenchRig &mdash; Client-side diagnostics.</span>
      <span className="footer-links">
        <Link to="/solutions">Knowledge Base</Link>
        <Link to="/forum">Community</Link>
        <Link to="/donate">Support the project</Link>
      </span>
    </footer>
  );
}
