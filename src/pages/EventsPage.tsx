import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import PageHero from '../components/PageHero.tsx';
import OpenConciergeButton from '../components/OpenConciergeButton.tsx';
import { CATEGORY_LABELS, type EventCategory, type RanchEvent } from '../types/ranchEvent.ts';
import { publicDateLine, publicRangeLine } from '../utils/eventDates.ts';
import '../styles/editorial.css';

const SECTION_ORDER: EventCategory[] = ['clinic', 'show', 'banquet', 'other'];

function eventNotes(event: RanchEvent): string[] {
  const notes: string[] = [];
  if (event.lodgeBlocked) notes.push('Lodge rooms are held for this gathering.');
  if (event.restaurantBooked) notes.push('The restaurant is booked that night.');
  return notes;
}

function EventList({ events }: { events: RanchEvent[] }) {
  return (
    <ol className="event-calendar">
      {events.map((event) => {
        const dates = publicDateLine(event);
        const range = publicRangeLine(event);
        const notes = eventNotes(event);
        return (
          <li key={event.id} className="event-calendar__item">
            {dates ? <p className="event-calendar__dates">{dates}</p> : null}
            <h4 className="event-calendar__title">{event.title}</h4>
            {range ? <p className="event-calendar__range">{range}</p> : null}
            {notes.map((note) => (
              <p key={note} className="event-calendar__note">
                {note}
              </p>
            ))}
            <Link
              to={`/events/${event.id}`}
              className="event-calendar__details"
              aria-label={`Click Here for Details — ${event.title}`}
            >
              Click Here for Details
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

export default function EventsPage() {
  usePageMeta({
    title: 'Event Calendar',
    description:
      'Event calendar for Briggs Brothers Ranch — clinic weekends, season local shows, and gatherings in Parrottsville, Tennessee.',
    keywords: 'briggs brothers ranch events, ranch event calendar, clinic weekend, season local shows',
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

  const grouped = useMemo(() => {
    const map = new Map<EventCategory, RanchEvent[]>();
    for (const category of SECTION_ORDER) map.set(category, []);
    for (const event of events || []) {
      const list = map.get(event.category) || map.get('other')!;
      list.push(event);
    }
    return map;
  }, [events]);

  return (
    <>
      <PageHero
        className="events-page-hero"
        title="Event Calendar"
        subtitle="Upcoming on the ranch"
        image={`${import.meta.env.BASE_URL}Weddings/Event%20Setup%201.png`}
        imageAlt="Event setup at Briggs Brothers Ranch"
      />
      <article className="page-section">
        <h2>Season calendar</h2>
        <p>
          Confirmed dates for gatherings on the ranch. Additional events will appear here as they
          are set.
        </p>

        {error ? <p role="alert">{error}</p> : null}
        {events === null && !error ? <p>Loading the calendar…</p> : null}

        {events && events.length === 0 ? (
          <p>No public events are listed yet. Please check back as dates are confirmed.</p>
        ) : null}

        {SECTION_ORDER.map((category) => {
          const list = grouped.get(category) || [];
          if (list.length === 0) return null;
          const headingId = `${category}-heading`;
          return (
            <section key={category} className="event-calendar-group" aria-labelledby={headingId}>
              <h3 id={headingId} className="event-calendar__section">
                {CATEGORY_LABELS[category]}
              </h3>
              {category === 'other' ? (
                <p className="event-calendar__lead">Please stay updated for upcoming dates.</p>
              ) : null}
              <EventList events={list} />
            </section>
          );
        })}

        <section className="event-calendar-group" aria-labelledby="lodge-availability-heading">
          <h3 id="lodge-availability-heading" className="event-calendar__section">
            Lodge availability
          </h3>
          <p>
            Current lodge openings are on the website — see the <Link to="/lodge">Lodge</Link> page
            and <Link to="/lodge#book-room">Book Room</Link>. Restaurant and grounds holds are not
            shown in the lodging calendar.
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
