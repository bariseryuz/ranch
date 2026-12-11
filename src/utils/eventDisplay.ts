import { RANCH_ADDRESS } from '../data/location.ts';
import type { ContentBlock, RanchEvent, TextSize } from '../types/ranchEvent.ts';

export const DEFAULT_VENUE = 'Briggs Brothers Ranch';
export const DEFAULT_PLACE = 'Parrottsville, TN';

const FALLBACK_PHOTOS = [
  'Weddings/Event Setup 1.png',
  'Weddings/Event Setup 2.png',
  'RanchLifestyle/4.jpg',
  'RanchLifestyle/2.png',
  'Barn/horse.jpg',
  'Barn/aisle.jpg',
  'CorporateRetreats/1.PNG',
  'Nature/accommodations-ranch.jpg',
];

const SIZES: TextSize[] = ['s', 'm', 'l', 'xl'];

export function textLines(value?: string): string[] {
  return (value || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function eventVenue(event: { venue?: string }): string {
  return event.venue?.trim() || DEFAULT_VENUE;
}

export function eventAddress(event: { address?: string }): string {
  return event.address?.trim() || RANCH_ADDRESS;
}

export function eventPlace(event: { locationLabel?: string }): string {
  return event.locationLabel?.trim() || DEFAULT_PLACE;
}

export function signupBlock(event: { blocks?: ContentBlock[] }): Extract<ContentBlock, { type: 'signup' }> | undefined {
  return event.blocks?.find((block): block is Extract<ContentBlock, { type: 'signup' }> => block.type === 'signup');
}

/** A saved page with blocks follows the sign-up block. Older events keep the form. */
export function eventHasSignup(event: Pick<RanchEvent, 'blocks' | 'registrationOpen'>): boolean {
  if (Array.isArray(event.blocks) && event.blocks.length > 0) {
    return event.blocks.some((block) => block.type === 'signup');
  }
  return event.registrationOpen !== false;
}

export function sizeClass(size?: TextSize, fallback: TextSize = 'm'): string {
  const chosen = size && SIZES.includes(size) ? size : fallback;
  return `ts-${chosen}`;
}

function publicAsset(assetPath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const encoded = assetPath
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');
  return `${base}${encoded}`;
}

export function eventImageSrc(event: { id: string; image?: string; photos?: { url: string }[] }): string {
  const uploaded = event.image?.trim() || event.photos?.find((photo) => photo.url)?.url || '';
  if (uploaded.startsWith('/api/event-photos/')) return uploaded;
  if (uploaded && !uploaded.includes('..') && !uploaded.startsWith('/') && !/^https?:/i.test(uploaded)) {
    return publicAsset(uploaded);
  }
  const hash = [...event.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return publicAsset(FALLBACK_PHOTOS[hash % FALLBACK_PHOTOS.length] || FALLBACK_PHOTOS[0]);
}
