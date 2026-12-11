import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import PageHero from '../components/PageHero.tsx';
import OpenConciergeButton from '../components/OpenConciergeButton.tsx';
import type { RanchEvent } from '../types/ranchEvent.ts';
import { publicDateLine } from '../utils/eventDates.ts';
import {
  eventHasSignup,
  eventImageSrc,
  eventPlace,
  signupBlock,
  sizeClass,
} from '../utils/eventDisplay.ts';
import '../styles/editorial.css';

export default function EventsPage() {
  usePageMeta({
    title: 'Clinics & Events',
    description:
      'Upcoming clinics, shows, and gatherings at Briggs Brothers Ranch in Parrottsville, Tennessee.',
    keywords: 'briggs brothers ranch events, ranch clinics, horsemanship clinic, Parrottsville',
  });

  const [events, setEvents] = useState<RanchEvent[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/events')
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load the calendar.');
        return (await res.json()) as { events: RanchEvent[] };
      })
      .then((data) => {
        if (!cancelled) setEvents(data.events);
      })
      .catch(() => {
        if (!cancelled) setError('The calendar could not be loaded just now. Please try again shortly.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageHero
        className="events-page-hero events-page-hero--board"
        title="Clinics & Events"
        subtitle="Briggs Brothers Ranch"
        image={`${import.meta.env.BASE_URL}RanchLifestyle/4.jpg`}
        imageAlt="Life on the ranch at Briggs Brothers Ranch"
      />
      <article className="page-section page-section--board">
        <h2>Upcoming</h2>
        <p>Gatherings on the ranch. Open a date to read the details or sign up when registration is on.</p>

        {error ? <p role="alert">{error}</p> : null}
        {events === null && !error ? <p>Loading the calendar…</p> : null}
        {events && events.length === 0 ? (
          <p>No public events are listed yet. Please check back as dates are confirmed.</p>
        ) : null}

        {events && events.length > 0 ? (
          <div className="clinic-list">
            {events.map((event) => {
              const dates = publicDateLine(event);
              const open = eventHasSignup(event);
              const label = signupBlock(event)?.label || 'Sign up';
              const blurb = event.summary || event.description;
              return (
                <article key={event.id} className="clinic-card">
                  <div className="clinic-card__photo">
                    <img src={eventImageSrc(event)} alt="" />
                  </div>
                  <div className="clinic-card__body">
                    <h3 className={`clinic-card__title ${sizeClass(event.titleSize, 'l')}`}>{event.title}</h3>
                    {dates ? (
                      <p className={`clinic-card__dates ${sizeClass(event.dateSize)}`}>{dates}</p>
                    ) : null}
                    {blurb ? (
                      <p className={`clinic-card__blurb ${sizeClass(event.summarySize)}`}>{blurb}</p>
                    ) : null}
                    <p className="clinic-card__place">{eventPlace(event)}</p>
                    <Link
                      className={`clinic-card__cta ${open ? '' : 'clinic-card__cta--soon'}`}
                      to={`/events/${event.id}${open ? '#signup' : ''}`}
                    >
                      {open ? label : 'More information coming'}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}

        <section className="event-calendar-group" aria-labelledby="lodge-availability-heading">
          <h3 id="lodge-availability-heading" className="event-calendar__section">
            Lodge availability
          </h3>
          <p>
            Current lodge openings are on the website — see the <Link to="/lodge">Lodge</Link> page
            and <Link to="/lodge#book-room">Book Room</Link>.
          </p>
        </section>

        <div className="cta-row">
          <OpenConciergeButton className="primary">Inquire about an event</OpenConciergeButton>
          <Link to="/lodge#book-room" className="secondary">
            Book a lodge room
          </Link>
        </div>
      </article>
    </>
  );
}
