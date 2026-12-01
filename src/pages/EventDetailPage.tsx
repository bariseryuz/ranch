import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import PageHero from '../components/PageHero.tsx';
import type { RanchEvent } from '../types/ranchEvent.ts';
import { publicDateLine, publicRangeLine } from '../utils/eventDates.ts';
import '../styles/editorial.css';
import '../components/InquiryForm.css';
import './Staff.css';

export default function EventDetailPage() {
  const { id } = useParams();
  const [event, setEvent] = useState<RanchEvent | null | undefined>(undefined);
  const [form, setForm] = useState({ name: '', email: '', phone: '', notes: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!id) {
      setEvent(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/events/${id}`)
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { event: RanchEvent };
        return data.event;
      })
      .then((found) => {
        if (!cancelled) setEvent(found);
      })
      .catch(() => {
        if (!cancelled) setEvent(null);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  usePageMeta({
    title: event?.title || 'Event details',
    description: event
      ? `${event.title} at Briggs Brothers Ranch.`
      : 'Ranch event details.',
  });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setStatus('sending');
    setFormError('');
    try {
      const res = await fetch(`/api/events/${id}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Unable to send.');
      setStatus('success');
    } catch (err) {
      setStatus('error');
      setFormError(err instanceof Error ? err.message : 'Unable to send your note.');
    }
  };

  if (event === undefined) {
    return (
      <article className="page-section">
        <p>Loading event…</p>
      </article>
    );
  }

  if (!event) {
    return (
      <>
        <PageHero
          title="Event"
          subtitle="This gathering is not on the public calendar"
          image={`${import.meta.env.BASE_URL}Weddings/Event%20Setup%201.png`}
          imageAlt="Event setup at Briggs Brothers Ranch"
        />
        <article className="page-section">
          <p>This event is not available. It may be unpublished or the date has not been set.</p>
          <p>
            <Link to="/events">Return to the Event Calendar</Link>
          </p>
        </article>
      </>
    );
  }

  const dates = publicDateLine(event);
  const range = publicRangeLine(event);

  return (
    <>
      <PageHero
        title={event.title}
        subtitle={dates || range || 'Briggs Brothers Ranch'}
        image={`${import.meta.env.BASE_URL}Weddings/Event%20Setup%201.png`}
        imageAlt="Event setup at Briggs Brothers Ranch"
      />
      <article className="page-section">
        {dates ? <p className="event-calendar__dates">{dates}</p> : null}
        {range ? <p>{range}</p> : null}
        {event.description ? <p>{event.description}</p> : null}
        <ul className="event-flags">
          {event.lodgeBlocked ? <li>Lodge rooms are held for this gathering.</li> : null}
          {event.restaurantBooked ? <li>The restaurant is booked that night.</li> : null}
        </ul>
        {event.registrationNotes ? <p>{event.registrationNotes}</p> : null}

        <section className="event-interest" aria-labelledby="interest-heading">
          <h3 id="interest-heading">Register interest</h3>
          <p>
            Share your name and a note. This is not paid checkout — ranch staff will follow up
            through the concierge inbox.
          </p>
          {status === 'success' ? (
            <p className="staff-msg staff-msg--ok" role="status">
              Thank you. We have your note and will be in touch.
            </p>
          ) : (
            <form className="inquiry-form inquiry-form--full" onSubmit={onSubmit}>
              <div className="form-grid">
                <label>
                  <span>Name *</span>
                  <input
                    required
                    value={form.name}
                    autoComplete="name"
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </label>
                <label>
                  <span>Email *</span>
                  <input
                    required
                    type="email"
                    value={form.email}
                    autoComplete="email"
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </label>
              </div>
              <label className="inquiry-form__full">
                <span>Phone</span>
                <input
                  type="tel"
                  value={form.phone}
                  autoComplete="tel"
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </label>
              <label className="inquiry-form__full">
                <span>Notes</span>
                <textarea
                  rows={5}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Riding level, horse coming with you, guest count, or questions"
                />
              </label>
              <button className="btn-primary inquiry-form__submit" type="submit" disabled={status === 'sending'}>
                {status === 'sending' ? 'Sending…' : 'Send note'}
              </button>
              {status === 'error' ? (
                <p className="inquiry-form__msg inquiry-form__msg--err" role="alert">
                  {formError}
                </p>
              ) : null}
            </form>
          )}
        </section>

        <p style={{ marginTop: '2rem' }}>
          <Link to="/events">Back to Event Calendar</Link>
        </p>
      </article>
    </>
  );
}
