import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { staffRequest } from '../utils/staffApi.ts';
import './Staff.css';

export default function StaffLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState<string | null>(null);
  const [status, setStatus] = useState<'checking' | 'in' | 'out'>('checking');

  useEffect(() => {
    let cancelled = false;
    staffRequest<{ email: string }>('/api/staff/me')
      .then((data) => {
        if (cancelled) return;
        setEmail(data.email);
        setStatus('in');
      })
      .catch(() => {
        if (!cancelled) setStatus('out');
      });
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  if (status === 'out') {
    return <Navigate to="/staff/login" replace state={{ from: location.pathname }} />;
  }

  const signOut = async () => {
    try {
      await staffRequest('/api/staff/logout', { method: 'POST' });
    } catch {
      /* still leave */
    }
    navigate('/staff/login', { replace: true });
  };

  return (
    <div className="staff-shell">
      <header className="staff-bar">
        <Link to="/staff/events" className="staff-bar__brand">
          <span className="staff-bar__mark">Briggs Brothers Ranch</span>
          <span className="staff-bar__sub">Event desk</span>
        </Link>
        <nav className="staff-bar__nav" aria-label="Event desk">
          <Link to="/staff/events" className="staff-ghost">
            Calendar
          </Link>
          <a
            className="staff-ghost"
            href="/events"
            target="_blank"
            rel="noopener noreferrer"
          >
            View website
          </a>
        </nav>
        <div className="staff-bar__actions">
          {email ? <span className="staff-bar__email">{email}</span> : null}
          <button type="button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>
      <main className="staff-main">
        {status === 'checking' ? <p>Opening the event desk…</p> : <Outlet />}
      </main>
    </div>
  );
}
