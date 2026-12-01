import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { CATEGORIES } from './staffAuth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
/** Bundled seed shipped with the app (local default + first-boot copy for volumes). */
const seedPath = path.join(__dirname, 'data', 'events.json');

let writeChain = Promise.resolve();
let resolvedDataPath = null;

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

function directoryWritable(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.write-probe-${process.pid}`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolve where events.json is read/written.
 * Priority:
 * 1. EVENTS_DATA_PATH (Railway volume path recommended, e.g. /data/events.json)
 * 2. /data/events.json when /data exists and is writable (common volume mount)
 * 3. ./data/events.json under process.cwd() in production (writable layer, still ephemeral)
 * 4. Bundled server/data/events.json (local development)
 */
export function resolveEventsDataPath() {
  const fromEnv = (process.env.EVENTS_DATA_PATH || '').trim();
  if (fromEnv) {
    const resolved = path.resolve(fromEnv);
    if (directoryWritable(path.dirname(resolved))) return resolved;
    console.warn(
      `[events] EVENTS_DATA_PATH is not writable (${resolved}); falling back to a local data directory`,
    );
  }

  // Only use /data when a volume (or host mount) is already present — do not create it.
  if (fs.existsSync('/data') && directoryWritable('/data')) {
    return path.join('/data', 'events.json');
  }

  if (process.env.NODE_ENV === 'production') {
    const runtimeDir = path.join(process.cwd(), 'data');
    if (directoryWritable(runtimeDir)) {
      return path.join(runtimeDir, 'events.json');
    }
  }

  return seedPath;
}

export function getEventsDataPath() {
  if (!resolvedDataPath) resolvedDataPath = resolveEventsDataPath();
  return resolvedDataPath;
}

function ensureStoreFile() {
  const dataPath = getEventsDataPath();
  fs.mkdirSync(path.dirname(dataPath), { recursive: true });
  if (fs.existsSync(dataPath)) return dataPath;

  try {
    if (fs.existsSync(seedPath) && path.resolve(seedPath) !== path.resolve(dataPath)) {
      fs.copyFileSync(seedPath, dataPath);
      console.log(`[events] seeded ${dataPath} from ${seedPath}`);
    } else if (!fs.existsSync(dataPath)) {
      writeStoreSync(emptyStore());
      console.log(`[events] created empty store at ${dataPath}`);
    }
  } catch (err) {
    console.error('[events] failed to initialize store at', dataPath, err);
    throw err;
  }
  return dataPath;
}

/** Call once at server boot so path + writability are logged early. */
export function initEventsStore() {
  const dataPath = ensureStoreFile();
  const dir = path.dirname(dataPath);
  const writable = directoryWritable(dir);
  console.log(
    `[events] data file: ${dataPath}${writable ? '' : ' (NOT WRITABLE — publish will fail)'}`,
  );
  if (!writable) {
    throw new Error(
      `Events data directory is not writable: ${dir}. Set EVENTS_DATA_PATH to a writable volume (e.g. /data/events.json).`,
    );
  }
  // Round-trip only for runtime/volume paths — avoid rewriting the in-repo seed on every local boot.
  if (path.resolve(dataPath) !== path.resolve(seedPath)) {
    writeStoreSync(readStoreSync());
  }
  return dataPath;
}

function readStoreSync() {
  const dataPath = ensureStoreFile();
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
  const dataPath = getEventsDataPath();
  fs.mkdirSync(path.dirname(dataPath), { recursive: true });
  const payload = {
    updatedAt: new Date().toISOString(),
    events: store.events,
  };
  const content = `${JSON.stringify(payload, null, 2)}\n`;
  const tmp = `${dataPath}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, content);
    try {
      fs.renameSync(tmp, dataPath);
    } catch (renameErr) {
      // Some container filesystems reject rename over a lower-layer file.
      fs.writeFileSync(dataPath, content);
      try {
        fs.unlinkSync(tmp);
      } catch {
        /* ignore */
      }
      if (renameErr && renameErr.code !== 'EXDEV') {
        console.warn('[events] rename failed, used direct write:', renameErr.message);
      }
    }
  } catch (err) {
    try {
      fs.unlinkSync(tmp);
    } catch {
      /* ignore */
    }
    console.error('[events] write failed:', dataPath, err);
    throw err;
  }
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
