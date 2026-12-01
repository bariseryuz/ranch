import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { CATEGORY_OPTIONS, type EventCategory, type RanchEvent } from '../types/ranchEvent.ts';
import { staffRequest } from '../utils/staffApi.ts';
import './Staff.css';

type FormState = {
  title: string;
  startDate: string;
  endDate: string;
  category: EventCategory;
  description: string;
  lodgeBlocked: boolean;
  restaurantBooked: boolean;
  registrationNotes: string;
  rangeLabel: string;
  published: boolean;
};

const emptyForm: FormState = {
  title: '',
  startDate: '',
  endDate: '',
  category: 'other',
  description: '',
  lodgeBlocked: false,
  restaurantBooked: false,
  registrationNotes: '',
  rangeLabel: '',
  published: false,
};

function fromEvent(event: RanchEvent): FormState {
  return {
    title: event.title,
    startDate: event.startDate || '',
    endDate: event.endDate || '',
    category: event.category,
    description: event.description || '',
    lodgeBlocked: Boolean(event.lodgeBlocked),
    restaurantBooked: Boolean(event.restaurantBooked),
    registrationNotes: event.registrationNotes || '',
    rangeLabel: event.rangeLabel || '',
    published: Boolean(event.published),
  };
}

export default function StaffEventEditPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  usePageMeta({
    title: isNew ? 'New event' : 'Edit event',
    description: 'Create or edit a ranch calendar event.',
  });

  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    staffRequest<{ event: RanchEvent }>(`/api/staff/events/${id}`)
      .then((data) => {
        if (!cancelled) setForm(fromEvent(data.event));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load event.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, isNew]);

  const validate = (): string | null => {
    if (!form.title.trim()) return 'Title is required.';
    if (form.endDate && !form.startDate) return 'Add a start date before the end date.';
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      return 'End date cannot be before the start date.';
    }
    return null;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const invalid = validate();
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError('');
    const payload = {
      title: form.title.trim(),
      startDate: form.startDate || null,
      endDate: form.endDate || form.startDate || null,
      category: form.category,
      description: form.description,
      lodgeBlocked: form.lodgeBlocked,
      restaurantBooked: form.restaurantBooked,
      registrationNotes: form.registrationNotes,
      rangeLabel: form.rangeLabel,
      published: form.published,
    };
    try {
      if (isNew) {
        await staffRequest('/api/staff/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } else {
        await staffRequest(`/api/staff/events/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      }
      navigate('/staff/events', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save event.');
      setSaving(false);
    }
  };

  if (loading) return <p>Loading event…</p>;

  return (
    <>
      <div className="staff-head">
        <div>
          <h1>{isNew ? 'New event' : 'Edit event'}</h1>
          <p>Live events appear on the public calendar. Drafts are visible only here.</p>
        </div>
      </div>
      <form className="staff-edit" onSubmit={onSubmit}>
        <label className="staff-field">
          <span>Title *</span>
          <input
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            maxLength={200}
          />
        </label>
        <div className="staff-edit__grid">
          <label className="staff-field">
            <span>Start date</span>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
          </label>
          <label className="staff-field">
            <span>End date</span>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
          </label>
        </div>
        <div className="staff-edit__grid">
          <label className="staff-field">
            <span>Category *</span>
            <select
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as EventCategory })}
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="staff-field">
            <span>Date label if dates are TBA</span>
            <input
              value={form.rangeLabel}
              onChange={(e) => setForm({ ...form, rangeLabel: e.target.value })}
              placeholder="Coming in 2027"
              maxLength={120}
            />
          </label>
        </div>
        <label className="staff-field">
          <span>Description</span>
          <textarea
            rows={5}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </label>
        <label className="staff-field">
          <span>Registration notes (shown on the public detail page)</span>
          <textarea
            rows={3}
            value={form.registrationNotes}
            onChange={(e) => setForm({ ...form, registrationNotes: e.target.value })}
            placeholder="What guests should mention when they register interest"
          />
        </label>
        <div className="staff-checks">
          <label>
            <input
              type="checkbox"
              checked={form.lodgeBlocked}
              onChange={(e) => setForm({ ...form, lodgeBlocked: e.target.checked })}
            />
            Lodge blocked for this gathering
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.restaurantBooked}
              onChange={(e) => setForm({ ...form, restaurantBooked: e.target.checked })}
            />
            Restaurant booked
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm({ ...form, published: e.target.checked })}
            />
            Published on the public calendar
          </label>
        </div>
        {error ? (
          <p className="staff-msg staff-msg--err" role="alert">
            {error}
          </p>
        ) : null}
        <div className="staff-edit__actions">
          <button className="staff-primary" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save event'}
          </button>
          <Link className="staff-secondary" to="/staff/events">
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
