import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

import express from 'express';

import {
  clientIp,
  createSessionToken,
  getStaffSession,
  loginRateLimited,
  requireStaff,
  sessionCookie,
  staffConfigured,
  verifyStaffCredentials,
} from './staffAuth.js';
import {
  createEvent,
  deleteEvent,
  getEvent,
  eventPhotosDir,
  listEvents,
  publicEvent,
  setPublished,
  updateEvent,
} from './eventsStore.js';
import { sendEventInterestEmail } from './mailer.js';

const registerAttempts = new Map();

function registerRateLimited(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const stamps = (registerAttempts.get(ip) || []).filter((t) => now - t < windowMs);
  if (stamps.length >= 12) {
    registerAttempts.set(ip, stamps);
    return true;
  }
  stamps.push(now);
  registerAttempts.set(ip, stamps);
  return false;
}

function isEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function registerEventsApi(app) {
  app.get('/api/events', async (_req, res) => {
    try {
      const events = await listEvents({ publishedOnly: true });
      return res.json({ events: events.map(publicEvent) });
    } catch (err) {
      console.error('[events] list public', err);
      return res.status(500).json({ error: 'Unable to load events' });
    }
  });

  app.get('/api/events/:id', async (req, res) => {
    try {
      const event = await getEvent(req.params.id);
      if (!event || !event.published) {
        return res.status(404).json({ error: 'Event not found' });
      }
      return res.json({ event: publicEvent(event) });
    } catch (err) {
      console.error('[events] get public', err);
      return res.status(500).json({ error: 'Unable to load event' });
    }
  });

  app.post('/api/events/:id/register', async (req, res) => {
    if (registerRateLimited(clientIp(req))) {
      return res.status(429).json({ error: 'Please wait a few minutes before sending another note.' });
    }
    const event = await getEvent(req.params.id);
    if (!event || !event.published) {
      return res.status(404).json({ error: 'Event not found' });
    }
    if (event.registrationOpen === false) {
      return res.status(403).json({ error: 'Registration is not open for this gathering yet.' });
    }
    const firstName = typeof req.body?.firstName === 'string' ? req.body.firstName.trim().slice(0, 80) : '';
    const lastName = typeof req.body?.lastName === 'string' ? req.body.lastName.trim().slice(0, 80) : '';
    const combined = [firstName, lastName].filter(Boolean).join(' ');
    const name = combined || (typeof req.body?.name === 'string' ? req.body.name.trim() : '');
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 40) : '';
    const ridingLevel = typeof req.body?.ridingLevel === 'string' ? req.body.ridingLevel.trim().slice(0, 40) : '';
    const bringingHorse = typeof req.body?.bringingHorse === 'string' ? req.body.bringingHorse.trim().slice(0, 20) : '';
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 2000) : '';
    if (!name || name.length > 160) {
      return res.status(400).json({ error: 'Please include your name.' });
    }
    if (!isEmail(email)) {
      return res.status(400).json({ error: 'Please include a valid email.' });
    }
    try {
      await sendEventInterestEmail({
        name,
        email,
        phone,
        ridingLevel,
        bringingHorse,
        notes,
        eventTitle: event.title,
        eventId: event.id,
        eventDates: [event.startDate, event.endDate].filter(Boolean).join(' – '),
      });
      return res.json({ ok: true });
    } catch (err) {
      console.error('[events] register', err);
      return res.status(500).json({ error: 'Unable to send your note. Please try again.' });
    }
  });

  app.post('/api/staff/login', (req, res) => {
    if (!staffConfigured()) {
      return res.status(503).json({
        error: 'Event desk sign-in is not configured. Set EVENT_MANAGER_EMAIL and a password on the server.',
      });
    }
    if (loginRateLimited(clientIp(req))) {
      return res.status(429).json({ error: 'Too many attempts. Please wait and try again.' });
    }
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyStaffCredentials(email, password)) {
      return res.status(401).json({ error: 'Those credentials were not recognized.' });
    }
    const token = createSessionToken(process.env.EVENT_MANAGER_EMAIL.trim().toLowerCase());
    res.setHeader('Set-Cookie', sessionCookie(token));
    return res.json({ ok: true, email: process.env.EVENT_MANAGER_EMAIL.trim().toLowerCase() });
  });

  app.post('/api/staff/logout', (_req, res) => {
    res.setHeader('Set-Cookie', sessionCookie('', { clear: true }));
    return res.json({ ok: true });
  });

  app.get('/api/staff/me', (req, res) => {
    const session = getStaffSession(req);
    if (!session) return res.status(401).json({ error: 'Sign in required' });
    return res.json({ email: session.email });
  });

  app.get('/api/staff/events', requireStaff, async (_req, res) => {
    try {
      const events = await listEvents({ publishedOnly: false });
      return res.json({ events });
    } catch (err) {
      console.error('[staff] list', err);
      return res.status(500).json({ error: 'Unable to load events' });
    }
  });

  app.get('/api/staff/events/:id', requireStaff, async (req, res) => {
    try {
      const event = await getEvent(req.params.id);
      if (!event) return res.status(404).json({ error: 'Event not found' });
      return res.json({ event });
    } catch (err) {
      console.error('[staff] get', err);
      return res.status(500).json({ error: 'Unable to load event' });
    }
  });

  app.post('/api/staff/events', requireStaff, async (req, res) => {
    try {
      const result = await createEvent(req.body || {});
      if (result.error) return res.status(400).json({ error: result.error });
      return res.status(201).json({ event: result.event });
    } catch (err) {
      console.error('[staff] create', err);
      return res.status(500).json({ error: 'Unable to save event' });
    }
  });

  app.put('/api/staff/events/:id', requireStaff, async (req, res) => {
    try {
      const result = await updateEvent(req.params.id, req.body || {});
      if (result.status === 404) return res.status(404).json({ error: result.error });
      if (result.error) return res.status(400).json({ error: result.error });
      return res.json({ event: result.event });
    } catch (err) {
      console.error('[staff] update', err);
      return res.status(500).json({ error: 'Unable to save event' });
    }
  });

  app.patch('/api/staff/events/:id/publish', requireStaff, async (req, res) => {
    try {
      const published = Boolean(req.body?.published);
      const result = await setPublished(req.params.id, published);
      if (result.status === 404) return res.status(404).json({ error: result.error });
      return res.json({ event: result.event });
    } catch (err) {
      console.error('[staff] publish', err);
      const detail = err && err.code === 'EROFS'
        ? ' Server storage is read-only — set EVENTS_DATA_PATH to a writable Railway volume (e.g. /data/events.json).'
        : '';
      return res.status(500).json({ error: `Unable to update publish state.${detail}` });
    }
  });

  app.delete('/api/staff/events/:id', requireStaff, async (req, res) => {
    try {
      const result = await deleteEvent(req.params.id);
      if (result.status === 404) return res.status(404).json({ error: result.error });
      return res.json({ ok: true });
    } catch (err) {
      console.error('[staff] delete', err);
      return res.status(500).json({ error: 'Unable to delete event' });
    }
  });

  app.post(
    '/api/staff/event-photos',
    requireStaff,
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/octet-stream'],
      limit: '8mb',
    }),
    (req, res) => {
      const buf = req.body;
      if (!Buffer.isBuffer(buf) || buf.length < 12) {
        return res.status(400).json({ error: 'Choose a JPEG, PNG, WebP, or GIF photo under 8 MB.' });
      }
      const ext = sniffImage(buf);
      if (!ext) {
        return res.status(400).json({ error: 'That file is not a JPEG, PNG, WebP, or GIF photo.' });
      }
      try {
        const dir = eventPhotosDir();
        fs.mkdirSync(dir, { recursive: true });
        const name = `${randomUUID()}.${ext}`;
        fs.writeFileSync(path.join(dir, name), buf);
        return res.status(201).json({ url: `/api/event-photos/${name}` });
      } catch (err) {
        console.error('[staff] photo upload', err);
        return res.status(500).json({ error: 'Unable to save that photo.' });
      }
    },
  );

  app.get('/api/event-photos/:name', (req, res) => {
    const name = req.params.name || '';
    if (!/^[a-zA-Z0-9-]+\.(jpg|jpeg|png|webp|gif)$/.test(name)) {
      return res.status(404).end();
    }
    const dir = path.resolve(eventPhotosDir());
    const file = path.resolve(dir, name);
    if (!file.startsWith(`${dir}${path.sep}`)) return res.status(404).end();
    if (!fs.existsSync(file)) return res.status(404).end();
    return res.sendFile(file);
  });
}

function sniffImage(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  if (buf.slice(0, 6).toString('ascii') === 'GIF87a' || buf.slice(0, 6).toString('ascii') === 'GIF89a') {
    return 'gif';
  }
  return null;
}
