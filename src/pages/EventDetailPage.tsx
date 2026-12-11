import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import PageHero from '../components/PageHero.tsx';
import type { ContentBlock, RanchEvent, TextSize } from '../types/ranchEvent.ts';
import { publicDateLine } from '../utils/eventDates.ts';
import {
  eventAddress,
  eventHasSignup,
  eventImageSrc,
  eventVenue,
  sizeClass,
  textLines,
} from '../utils/eventDisplay.ts';
import '../styles/editorial.css';
import '../components/InquiryForm.css';

type SignupCopy = {
  label: string;
  intro: string;
  size?: TextSize;
};

function SignupForm({ eventId, copy }: { eventId: string; copy: SignupCopy }) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    ridingLevel: '',
    bringingHorse: '',
    notes: '',
  });
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [formError, setFormError] = useState('');

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    setFormError('');
    try {
      const res = await fetch(`/api/events/${eventId}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Unable to send.');
      setStatus('success');
    } catch (err) {
      setStatus('error');
      setFormError(err instanceof Error ? err.message : 'Unable to send your sign-up.');
    }
  };

  return (
    <section className="clinic-signup" id="signup" aria-labelledby="signup-heading">
      <h2 id="signup-heading">{copy.label || 'Sign up'}</h2>
      <p className={sizeClass(copy.size)}>
        {copy.intro ||
          'Send your name to join this gathering. Ranch staff will follow up. This is not paid checkout.'}
      </p>
      {status === 'success' ? (
        <p className="inquiry-form__msg inquiry-form__msg--ok" role="status">
          Thank you. We have your sign-up and will be in touch.
        </p>
      ) : (
        <form className="inquiry-form inquiry-form--full" onSubmit={onSubmit}>
          <div className="form-grid">
            <label>
              <span>First name *</span>
              <input
                required
                value={form.firstName}
                autoComplete="given-name"
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              />
            </label>
            <label>
              <span>Last name *</span>
              <input
                required
                value={form.lastName}
                autoComplete="family-name"
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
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
            <label>
              <span>Phone</span>
              <input
                type="tel"
                value={form.phone}
                autoComplete="tel"
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>
            <label>
              <span>Riding experience</span>
              <select
                value={form.ridingLevel}
                onChange={(e) => setForm({ ...form, ridingLevel: e.target.value })}
              >
                <option value="">Select</option>
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </label>
            <label>
              <span>Bringing a horse</span>
              <select
                value={form.bringingHorse}
                onChange={(e) => setForm({ ...form, bringingHorse: e.target.value })}
              >
                <option value="">Select</option>
                <option>Yes</option>
                <option>No</option>
              </select>
            </label>
          </div>
          <label className="inquiry-form__full">
            <span>Notes</span>
            <textarea
              rows={5}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Questions, guest count, or anything staff should know"
            />
          </label>
          <button className="clinic-signup__submit" type="submit" disabled={status === 'sending'}>
            {status === 'sending' ? 'Sending…' : copy.label || 'Sign up'}
          </button>
          {status === 'error' ? (
            <p className="inquiry-form__msg inquiry-form__msg--err" role="alert">
              {formError}
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}

function BlockView({ block, eventId }: { block: ContentBlock; eventId: string }) {
  if (block.type === 'heading') {
    return <h2 className={sizeClass(block.size, 'l')}>{block.text}</h2>;
  }
  if (block.type === 'text') {
    return (
      <>
        {textLines(block.text).map((line, index) => (
          <p key={`${block.id}-${index}`} className={sizeClass(block.size)}>
            {line}
          </p>
        ))}
      </>
    );
  }
  if (block.type === 'list') {
    return (
      <ul className={`clinic-sheet__list ${sizeClass(block.size)}`}>
        {textLines(block.text).map((line, index) => (
          <li key={`${block.id}-${index}`}>{line}</li>
        ))}
      </ul>
    );
  }
  return (
    <SignupForm
      eventId={eventId}
      copy={{ label: block.label, intro: block.intro, size: block.size }}
    />
  );
}

function LegacyBody({ event }: { event: RanchEvent }) {
  const notes = [
    event.lodgeBlocked ? 'Lodge rooms are held for this gathering.' : '',
    event.restaurantBooked ? 'The restaurant is booked that night.' : '',
  ].filter(Boolean);
  const lists = [
    { title: 'Details', text: event.clinicInfo },
    { title: 'Included', text: event.included },
    { title: 'Good to know', text: event.generalInfo },
  ];
  return (
    <>
      {event.description ? <p>{event.description}</p> : null}
      {lists.map((section) => {
        const lines = textLines(section.text);
        if (lines.length === 0) return null;
        return (
          <section key={section.title}>
            <h2>{section.title}</h2>
            <ul className="clinic-sheet__list">
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        );
      })}
      {event.hours ? (
        <p>
          <strong>Hours. </strong>
          {event.hours}
        </p>
      ) : null}
      {event.cost ? (
        <p>
          <strong>Cost. </strong>
          {event.cost}
        </p>
      ) : null}
      {notes.length > 0 ? (
        <ul className="clinic-sheet__list">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}
      {eventHasSignup(event) ? (
        <SignupForm
          eventId={event.id}
          copy={{ label: 'Sign up', intro: event.registrationNotes || '' }}
        />
      ) : (
        <p className="clinic-sheet__soon">More information coming.</p>
      )}
    </>
  );
}

export default function EventDetailPage() {
  const { id } = useParams();
  const [event, setEvent] = useState<RanchEvent | null | undefined>(undefined);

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
    description: event ? `${event.title} at Briggs Brothers Ranch.` : 'Ranch event details.',
  });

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
            <Link to="/events">Return to Clinics & Events</Link>
          </p>
        </article>
      </>
    );
  }

  const dates = publicDateLine(event);
  const photos = (event.photos || []).filter((photo) => photo.url);
  const blocks = event.blocks || [];
  const useBlocks = blocks.length > 0;

  return (
    <article className="clinic-detail">
      <header
        className="clinic-detail__hero"
        style={{ backgroundImage: `url("${eventImageSrc(event)}")` }}
      >
        <div className="clinic-detail__hero-shade" />
        <div className="clinic-detail__hero-copy">
          <h1 className={sizeClass(event.titleSize, 'l')}>{event.title}</h1>
          {dates ? <p className={`clinic-detail__dates ${sizeClass(event.dateSize)}`}>{dates}</p> : null}
          <p className="clinic-detail__venue">{eventVenue(event)}</p>
          <p className="clinic-detail__address">{eventAddress(event)}</p>
        </div>
      </header>
      <div className="clinic-sheet">
        {photos.length > 1 ? (
          <ul className="clinic-gallery">
            {photos.map((photo) => (
              <li key={photo.url}>
                <img src={photo.url} alt={photo.alt || ''} />
              </li>
            ))}
          </ul>
        ) : null}
        {useBlocks ? (
          blocks.map((block) => <BlockView key={block.id} block={block} eventId={event.id} />)
        ) : (
          <LegacyBody event={event} />
        )}
        {useBlocks && !eventHasSignup(event) ? (
          <p className="clinic-sheet__soon">More information coming.</p>
        ) : null}
        <p className="clinic-sheet__back">
          <Link to="/events">Back to Clinics & Events</Link>
        </p>
      </div>
    </article>
  );
}
