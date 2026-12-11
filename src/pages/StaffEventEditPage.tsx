import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { RANCH_ADDRESS } from '../data/location.ts';
import {
  CATEGORY_OPTIONS,
  type ContentBlock,
  type EventCategory,
  type EventPhoto,
  type RanchEvent,
  type TextSize,
} from '../types/ranchEvent.ts';
import { staffRequest } from '../utils/staffApi.ts';
import './Staff.css';

const SIZES: { value: TextSize; label: string }[] = [
  { value: 's', label: 'Small' },
  { value: 'm', label: 'Medium' },
  { value: 'l', label: 'Large' },
  { value: 'xl', label: 'Extra large' },
];

type FormState = {
  title: string;
  titleSize: TextSize;
  startDate: string;
  endDate: string;
  dateSize: TextSize;
  category: EventCategory;
  summary: string;
  summarySize: TextSize;
  venue: string;
  address: string;
  locationLabel: string;
  rangeLabel: string;
  photos: EventPhoto[];
  image: string;
  blocks: ContentBlock[];
  lodgeBlocked: boolean;
  restaurantBooked: boolean;
  published: boolean;
};

const emptyForm: FormState = {
  title: '',
  titleSize: 'l',
  startDate: '',
  endDate: '',
  dateSize: 'm',
  category: 'other',
  summary: '',
  summarySize: 'm',
  venue: 'Briggs Brothers Ranch',
  address: RANCH_ADDRESS,
  locationLabel: 'Parrottsville, TN',
  rangeLabel: '',
  photos: [],
  image: '',
  blocks: [],
  lodgeBlocked: false,
  restaurantBooked: false,
  published: false,
};

function newId(): string {
  return crypto.randomUUID();
}

function blocksFrom(event: RanchEvent): ContentBlock[] {
  if (Array.isArray(event.blocks)) return event.blocks;
  const blocks: ContentBlock[] = [];
  if (event.clinicInfo?.trim()) {
    blocks.push({ id: newId(), type: 'heading', text: 'Details', size: 'm' });
    blocks.push({ id: newId(), type: 'list', text: event.clinicInfo, size: 'm' });
  }
  if (event.registrationOpen !== false) {
    blocks.push({
      id: newId(),
      type: 'signup',
      label: 'Sign up',
      intro:
        event.registrationNotes ||
        'Send your name to join this gathering. Ranch staff will follow up. This is not paid checkout.',
      size: 'm',
    });
  }
  return blocks;
}

function fromEvent(event: RanchEvent): FormState {
  return {
    title: event.title,
    titleSize: event.titleSize || 'l',
    startDate: event.startDate || '',
    endDate: event.endDate || '',
    dateSize: event.dateSize || 'm',
    category: event.category,
    summary: event.summary || event.description || '',
    summarySize: event.summarySize || 'm',
    venue: event.venue || 'Briggs Brothers Ranch',
    address: event.address || RANCH_ADDRESS,
    locationLabel: event.locationLabel || 'Parrottsville, TN',
    rangeLabel: event.rangeLabel || '',
    photos: event.photos || [],
    image: event.image || '',
    blocks: blocksFrom(event),
    lodgeBlocked: Boolean(event.lodgeBlocked),
    restaurantBooked: Boolean(event.restaurantBooked),
    published: Boolean(event.published),
  };
}

function SizePicker({
  value,
  onChange,
  label,
}: {
  value: TextSize;
  onChange: (size: TextSize) => void;
  label: string;
}) {
  return (
    <div className="size-picker" role="group" aria-label={label}>
      {SIZES.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

async function uploadPhoto(file: File): Promise<string> {
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Each photo needs to be under 8 MB.');
  }
  const res = await fetch('/api/staff/event-photos', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || 'Unable to upload that photo.');
  }
  return data.url;
}

export default function StaffEventEditPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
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

  const patchBlock = (blockId: string, next: ContentBlock) => {
    setForm((current) => ({
      ...current,
      blocks: current.blocks.map((block) => (block.id === blockId ? next : block)),
    }));
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    setForm((current) => {
      const blocks = [...current.blocks];
      const target = index + direction;
      if (target < 0 || target >= blocks.length) return current;
      const [item] = blocks.splice(index, 1);
      blocks.splice(target, 0, item);
      return { ...current, blocks };
    });
  };

  const addBlock = (block: ContentBlock) => {
    setForm((current) => ({ ...current, blocks: [...current.blocks, block] }));
  };

  const onPhotos = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const urls: string[] = [];
      for (const file of Array.from(list)) {
        urls.push(await uploadPhoto(file));
      }
      setForm((current) => {
        const photos = [
          ...current.photos,
          ...urls.map((url) => ({ url, alt: current.title || 'Event photo' })),
        ].slice(0, 16);
        return {
          ...current,
          photos,
          image: current.image || photos[0]?.url || '',
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload that photo.');
    } finally {
      setUploading(false);
    }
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
    const signup = form.blocks.find((block) => block.type === 'signup');
    const payload = {
      title: form.title.trim(),
      titleSize: form.titleSize,
      startDate: form.startDate || null,
      endDate: form.endDate || form.startDate || null,
      dateSize: form.dateSize,
      category: form.category,
      summary: form.summary,
      summarySize: form.summarySize,
      description: form.summary,
      venue: form.venue,
      address: form.address,
      locationLabel: form.locationLabel,
      rangeLabel: form.rangeLabel,
      photos: form.photos,
      image: form.image,
      blocks: form.blocks,
      registrationNotes: signup && signup.type === 'signup' ? signup.intro : '',
      lodgeBlocked: form.lodgeBlocked,
      restaurantBooked: form.restaurantBooked,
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

  const hasSignup = form.blocks.some((block) => block.type === 'signup');

  return (
    <>
      <div className="staff-head">
        <div>
          <h1>{isNew ? 'New event' : 'Edit event'}</h1>
          <p>
            Write the page, set how large each line is, add photos, and drop in a sign-up form.
            Guests see it only after you publish. This desk stays private.
          </p>
        </div>
      </div>
      <form className="staff-edit" onSubmit={onSubmit}>
        <label className={`staff-field staff-field--${form.titleSize}`}>
          <span>Title *</span>
          <SizePicker
            label="Title size"
            value={form.titleSize}
            onChange={(titleSize) => setForm({ ...form, titleSize })}
          />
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
        <div className="staff-field">
          <span>Date size on the public page</span>
          <SizePicker
            label="Date size"
            value={form.dateSize}
            onChange={(dateSize) => setForm({ ...form, dateSize })}
          />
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
          <span>Place on the calendar card</span>
          <input
            value={form.locationLabel}
            onChange={(e) => setForm({ ...form, locationLabel: e.target.value })}
            maxLength={120}
          />
        </label>
        <div className="staff-edit__grid">
          <label className="staff-field">
            <span>Venue on the event page</span>
            <input
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              maxLength={200}
            />
          </label>
          <label className="staff-field">
            <span>Address</span>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              maxLength={300}
            />
          </label>
        </div>
        <label className={`staff-field staff-field--${form.summarySize}`}>
          <span>Short description on the calendar card</span>
          <SizePicker
            label="Card description size"
            value={form.summarySize}
            onChange={(summarySize) => setForm({ ...form, summarySize })}
          />
          <textarea
            rows={3}
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
            maxLength={800}
          />
        </label>

        <fieldset className="staff-block">
          <legend>Photos</legend>
          <p className="staff-hint">
            Add the pictures for this event. The one marked “Card photo” is the large image on the
            calendar and at the top of the page.
          </p>
          <label className="staff-secondary staff-upload">
            {uploading ? 'Uploading…' : 'Add photos'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              disabled={uploading}
              onChange={(e) => {
                void onPhotos(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          {form.photos.length > 0 ? (
            <ul className="staff-photos">
              {form.photos.map((photo, index) => (
                <li key={photo.url}>
                  <img src={photo.url} alt={photo.alt || ''} />
                  <label>
                    <span>Caption</span>
                    <input
                      value={photo.alt}
                      maxLength={200}
                      onChange={(e) => {
                        const photos = form.photos.map((item, i) =>
                          i === index ? { ...item, alt: e.target.value } : item,
                        );
                        setForm({ ...form, photos });
                      }}
                    />
                  </label>
                  <label className="staff-photos__cover">
                    <input
                      type="radio"
                      name="cover"
                      checked={form.image === photo.url}
                      onChange={() => setForm({ ...form, image: photo.url })}
                    />
                    Card photo
                  </label>
                  <button
                    type="button"
                    className="staff-secondary"
                    onClick={() => {
                      const photos = form.photos.filter((_, i) => i !== index);
                      setForm({
                        ...form,
                        photos,
                        image: form.image === photo.url ? photos[0]?.url || '' : form.image,
                      });
                    }}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </fieldset>

        <fieldset className="staff-block">
          <legend>Event page</legend>
          <p className="staff-hint">
            Each block is a piece of the public page. Pick a text size, then write. Add the sign-up
            form where you want guests to join.
          </p>
          {form.blocks.map((block, index) => (
            <div key={block.id} className="staff-piece">
              <div className="staff-piece__bar">
                <strong>
                  {block.type === 'heading'
                    ? 'Heading'
                    : block.type === 'text'
                      ? 'Paragraph'
                      : block.type === 'list'
                        ? 'Bullet list'
                        : 'Sign-up form'}
                </strong>
                <div className="staff-piece__move">
                  <button type="button" onClick={() => moveBlock(index, -1)} disabled={index === 0}>
                    Up
                  </button>
                  <button
                    type="button"
                    onClick={() => moveBlock(index, 1)}
                    disabled={index === form.blocks.length - 1}
                  >
                    Down
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() =>
                      setForm({
                        ...form,
                        blocks: form.blocks.filter((item) => item.id !== block.id),
                      })
                    }
                  >
                    Remove
                  </button>
                </div>
              </div>
              <SizePicker
                label="Text size"
                value={block.size}
                onChange={(size) => patchBlock(block.id, { ...block, size })}
              />
              {block.type === 'signup' ? (
                <>
                  <label className="staff-field">
                    <span>Button label</span>
                    <input
                      value={block.label}
                      maxLength={80}
                      placeholder="Join this event"
                      onChange={(e) => patchBlock(block.id, { ...block, label: e.target.value })}
                    />
                  </label>
                  <label className={`staff-field staff-field--${block.size}`}>
                    <span>Text above the form</span>
                    <textarea
                      rows={3}
                      value={block.intro}
                      maxLength={2000}
                      onChange={(e) => patchBlock(block.id, { ...block, intro: e.target.value })}
                    />
                  </label>
                </>
              ) : (
                <label className={`staff-field staff-field--${block.size}`}>
                  <span>{block.type === 'list' ? 'One line per bullet' : 'Text'}</span>
                  <textarea
                    rows={block.type === 'heading' ? 2 : 4}
                    value={block.text}
                    maxLength={block.type === 'heading' ? 300 : 8000}
                    onChange={(e) => patchBlock(block.id, { ...block, text: e.target.value })}
                  />
                </label>
              )}
            </div>
          ))}
          <div className="staff-piece__add">
            <button
              type="button"
              className="staff-secondary"
              onClick={() => addBlock({ id: newId(), type: 'heading', text: '', size: 'l' })}
            >
              Add heading
            </button>
            <button
              type="button"
              className="staff-secondary"
              onClick={() => addBlock({ id: newId(), type: 'text', text: '', size: 'm' })}
            >
              Add paragraph
            </button>
            <button
              type="button"
              className="staff-secondary"
              onClick={() => addBlock({ id: newId(), type: 'list', text: '', size: 'm' })}
            >
              Add bullet list
            </button>
            <button
              type="button"
              className="staff-secondary"
              disabled={hasSignup}
              onClick={() =>
                addBlock({
                  id: newId(),
                  type: 'signup',
                  label: 'Sign up',
                  intro:
                    'Send your name to join this gathering. Ranch staff will follow up. This is not paid checkout.',
                  size: 'm',
                })
              }
            >
              {hasSignup ? 'Sign-up form added' : 'Add sign-up form'}
            </button>
          </div>
        </fieldset>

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
          <button className="staff-primary" type="submit" disabled={saving || uploading}>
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
