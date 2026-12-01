import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { CATEGORIES } from './staffAuth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, 'data', 'events.json');

let writeChain = Promise.resolve();

function withLock(fn) {
  const run = writeChain.then(fn, fn);
  writeChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function emptyStore() {
  return { updatedAt: new Date().toISOString(), events: [] };
}

function readStoreSync() {
  try {
    const raw = fs.readFileSync(dataPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.events)) return emptyStore();
    return parsed;
  } catch (err) {
    if (err && err.code === 'ENOENT') return emptyStore();
    throw err;
  }
}

function writeStoreSync(store) {
  fs.mkdirSync(path.dirname(dataPath), { recursive: true });
  const payload = {
    updatedAt: new Date().toISOString(),
    events: store.events,
  };
  const tmp = `${dataPath}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(payload, null, 2)}\n`);
  fs.renameSync(tmp, dataPath);
  return payload;
}

function optionalDate(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  return value;
}

function cleanString(value, max = 8000) {
  if (value == null) return '';
  if (typeof value !== 'string') return null;
  return value.trim().slice(0, max);
}

export function normalizeEvent(input, existing = null) {
  const title = cleanString(input.title, 200);
  if (!title) return { error: 'Title is required' };

  const category = String(input.category || '').trim();
  if (!CATEGORIES.includes(category)) {
    return { error: 'Category must be clinic, show, banquet, or other' };
  }

  const startDate = optionalDate(input.startDate);
  const endDate = optionalDate(input.endDate);
  if (startDate === undefined || endDate === undefined) {
    return { error: 'Dates must be YYYY-MM-DD or empty' };
  }
  if (startDate && endDate && endDate < startDate) {
    return { error: 'End date cannot be before start date' };
  }

  const description = cleanString(input.description, 8000);
  const registrationNotes = cleanString(input.registrationNotes, 4000);
  const rangeLabel = cleanString(input.rangeLabel, 120);
  if (description === null || registrationNotes === null || rangeLabel === null) {
    return { error: 'Invalid text fields' };
  }

  return {
    event: {
      id: existing?.id || (typeof input.id === 'string' && input.id.trim() ? input.id.trim() : randomUUID()),
      title,
      startDate,
      endDate: endDate || startDate,
      category,
      description,
      lodgeBlocked: Boolean(input.lodgeBlocked),
      restaurantBooked: Boolean(input.restaurantBooked),
      registrationNotes,
      rangeLabel: rangeLabel || undefined,
      published: Boolean(input.published),
    },
  };
}

export function publicEvent(event) {
  return {
    id: event.id,
    title: event.title,
    startDate: event.startDate,
    endDate: event.endDate,
    category: event.category,
    description: event.description,
    lodgeBlocked: Boolean(event.lodgeBlocked),
    restaurantBooked: Boolean(event.restaurantBooked),
    registrationNotes: event.registrationNotes || '',
    rangeLabel: event.rangeLabel || '',
  };
}

export async function listEvents({ publishedOnly = false } = {}) {
  const store = readStoreSync();
  let events = store.events;
  if (publishedOnly) events = events.filter((e) => e.published);
  return sortEvents(events);
}

export async function getEvent(id) {
  const store = readStoreSync();
  return store.events.find((e) => e.id === id) || null;
}

export async function createEvent(input) {
  return withLock(() => {
    const store = readStoreSync();
    const { event, error } = normalizeEvent(input);
    if (error) return { error };
    store.events.push(event);
    writeStoreSync(store);
    return { event };
  });
}

export async function updateEvent(id, input) {
  return withLock(() => {
    const store = readStoreSync();
    const idx = store.events.findIndex((e) => e.id === id);
    if (idx === -1) return { error: 'Not found', status: 404 };
    const { event, error } = normalizeEvent({ ...store.events[idx], ...input, id }, store.events[idx]);
    if (error) return { error };
    store.events[idx] = event;
    writeStoreSync(store);
    return { event };
  });
}

export async function setPublished(id, published) {
  return withLock(() => {
    const store = readStoreSync();
    const event = store.events.find((e) => e.id === id);
    if (!event) return { error: 'Not found', status: 404 };
    event.published = Boolean(published);
    writeStoreSync(store);
    return { event };
  });
}

export async function deleteEvent(id) {
  return withLock(() => {
    const store = readStoreSync();
    const idx = store.events.findIndex((e) => e.id === id);
    if (idx === -1) return { error: 'Not found', status: 404 };
    store.events.splice(idx, 1);
    writeStoreSync(store);
    return { ok: true };
  });
}

function sortEvents(events) {
  return [...events].sort((a, b) => {
    if (!a.startDate && !b.startDate) return a.title.localeCompare(b.title);
    if (!a.startDate) return 1;
    if (!b.startDate) return -1;
    if (a.startDate !== b.startDate) return a.startDate.localeCompare(b.startDate);
    return a.title.localeCompare(b.title);
  });
}
