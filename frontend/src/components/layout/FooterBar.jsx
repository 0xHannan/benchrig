import { Link } from 'react-router-dom';
import './layout.css';

export default function FooterBar() {
  return (
    <footer className="footer">
      <span>&copy; {new Date().getFullYear()} BenchRig. Hardware diagnostics in your browser.</span>
      <span className="footer-links">
        <Link to="/solutions">Knowledge base</Link>
        <Link to="/forum">Community</Link>
        <Link to="/support">Support</Link>
        <Link to="/donate">Donate</Link>
      </span>
    </footer>
  );
}
