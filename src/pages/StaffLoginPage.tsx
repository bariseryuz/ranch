import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { staffRequest } from '../utils/staffApi.ts';
import './Staff.css';

const EVENT_DESK = '/staff/events';

function staffLandingPath(from: unknown): string {
  if (typeof from !== 'string' || !from.startsWith('/staff')) return EVENT_DESK;
  if (from === '/staff' || from === '/staff/' || from.startsWith('/staff/login')) {
    return EVENT_DESK;
  }
  return from;
}

export default function StaffLoginPage() {
  usePageMeta({
    title: 'Event desk',
    description: 'Private event desk sign-in for Briggs Brothers Ranch staff.',
  });

  const location = useLocation();
  const navigate = useNavigate();
  const from = staffLandingPath((location.state as { from?: string } | null)?.from);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'checking' | 'authed' | 'ready'>('checking');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    staffRequest<{ email: string }>('/api/staff/me')
      .then(() => {
        if (!cancelled) setStatus('authed');
      })
      .catch(() => {
        if (!cancelled) setStatus('ready');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (status === 'authed') {
    return <Navigate to={from} replace />;
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      await staffRequest('/api/staff/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      navigate(EVENT_DESK, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
      setSending(false);
    }
  };

  return (
    <div
      className="staff-login"
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(45, 28, 12, 0.55), rgba(93, 58, 26, 0.72)), url(${import.meta.env.BASE_URL}Weddings/Event%20Setup%201.png)`,
      }}
    >
      <div className="staff-login__card">
        <p className="staff-login__eyebrow">Briggs Brothers Ranch</p>
        <h1>Event desk</h1>
        <p>Private sign-in for the ranch event calendar. Guests use the public site.</p>
        <p className="staff-login__hint">
          Use the www link:{' '}
          <a href="https://www.briggsbrothersranch.com/staff/login">
            www.briggsbrothersranch.com/staff/login
          </a>
          . Without www, the registrar returns a 404.
        </p>
        {status === 'checking' ? (
          <p>Checking session…</p>
        ) : (
          <form className="staff-form" onSubmit={onSubmit}>
            <label>
              <span>Email</span>
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              <span>Password</span>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button className="staff-submit" type="submit" disabled={sending}>
              {sending ? 'Signing in…' : 'Sign in'}
            </button>
            {error ? (
              <p className="staff-msg staff-msg--err" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        )}
      </div>
    </div>
  );
}
