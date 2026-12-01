import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { CATEGORY_LABELS, type RanchEvent } from '../types/ranchEvent.ts';
import { publicDateLine, publicRangeLine } from '../utils/eventDates.ts';
import { staffRequest } from '../utils/staffApi.ts';
import './Staff.css';

export default function StaffEventsPage() {
  usePageMeta({ title: 'Event desk', description: 'Manage ranch events.' });
  const [events, setEvents] = useState<RanchEvent[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await staffRequest<{ events: RanchEvent[] }>('/api/staff/events');
      setEvents(data.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const togglePublish = async (event: RanchEvent) => {
    try {
      await staffRequest(`/api/staff/events/${event.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ published: !event.published }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update publish state.');
    }
  };

  const remove = async (event: RanchEvent) => {
    const ok = window.confirm(`Remove “${event.title}” from the calendar? This cannot be undone.`);
    if (!ok) return;
    try {
      await staffRequest(`/api/staff/events/${event.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete event.');
    }
  };

  return (
    <>
      <div className="staff-head">
        <div>
          <h1>Calendar</h1>
          <p>Drafts stay private until you publish them to the public Event Calendar.</p>
        </div>
        <div className="staff-head__actions">
          <a
            className="staff-secondary"
            href="/events"
            target="_blank"
            rel="noopener noreferrer"
          >
            Event calendar
          </a>
          <Link className="staff-primary" to="/staff/events/new">
            New event
          </Link>
        </div>
      </div>
      {error ? (
        <p className="staff-msg staff-msg--err" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? <p>Loading…</p> : null}
      {!loading && events.length === 0 ? (
        <p className="staff-empty">No events yet. Add the first gathering for the season.</p>
      ) : null}
      {events.length > 0 ? (
        <>
          <table className="staff-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Dates</th>
                <th>Category</th>
                <th>Status</th>
                <th> </th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td>
                    <div className="staff-table__title">{event.title}</div>
                  </td>
                  <td>
                    {publicDateLine(event) || publicRangeLine(event) || 'Date to come'}
                  </td>
                  <td>{CATEGORY_LABELS[event.category]}</td>
                  <td>
                    <span className={`staff-badge ${event.published ? 'staff-badge--live' : 'staff-badge--draft'}`}>
                      {event.published ? 'Live' : 'Draft'}
                    </span>
                  </td>
                  <td>
                    <div className="staff-row-actions">
                      <Link to={`/staff/events/${event.id}`}>Edit</Link>
                      {event.published ? (
                        <a
                          href={`/events/${event.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          View on site
                        </a>
                      ) : (
                        <span
                          className="staff-row-actions__disabled"
                          title="Publish this event to open it on the public calendar"
                        >
                          View on site
                        </span>
                      )}
                      <button type="button" onClick={() => void togglePublish(event)}>
                        {event.published ? 'Unpublish' : 'Publish'}
                      </button>
                      <button type="button" className="danger" onClick={() => void remove(event)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="staff-cards">
            {events.map((event) => (
              <article key={event.id} className="staff-card">
                <div className="staff-table__title">{event.title}</div>
                <p>
                  {publicDateLine(event) || publicRangeLine(event) || 'Date to come'}
                  {' · '}
                  {CATEGORY_LABELS[event.category]}
                </p>
                <span className={`staff-badge ${event.published ? 'staff-badge--live' : 'staff-badge--draft'}`}>
                  {event.published ? 'Live' : 'Draft'}
                </span>
                <div className="staff-row-actions" style={{ marginTop: '0.75rem' }}>
                  <Link to={`/staff/events/${event.id}`}>Edit</Link>
                  {event.published ? (
                    <a href={`/events/${event.id}`} target="_blank" rel="noopener noreferrer">
                      View on site
                    </a>
                  ) : (
                    <span
                      className="staff-row-actions__disabled"
                      title="Publish this event to open it on the public calendar"
                    >
                      View on site
                    </span>
                  )}
                  <button type="button" onClick={() => void togglePublish(event)}>
                    {event.published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button type="button" className="danger" onClick={() => void remove(event)}>
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
