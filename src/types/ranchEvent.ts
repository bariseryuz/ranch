export type EventCategory = 'clinic' | 'show' | 'banquet' | 'other';

/** Staff-chosen size for a piece of text on the public event page. */
export type TextSize = 's' | 'm' | 'l' | 'xl';

export type EventPhoto = {
  url: string;
  alt: string;
};

export type ContentBlock =
  | { id: string; type: 'heading'; text: string; size: TextSize }
  | { id: string; type: 'text'; text: string; size: TextSize }
  | { id: string; type: 'list'; text: string; size: TextSize }
  | { id: string; type: 'signup'; label: string; intro: string; size: TextSize };

export type RanchEvent = {
  id: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  category: EventCategory;
  description: string;
  lodgeBlocked: boolean;
  restaurantBooked: boolean;
  registrationNotes: string;
  rangeLabel?: string;
  published?: boolean;
  venue?: string;
  address?: string;
  locationLabel?: string;
  clinicInfo?: string;
  hours?: string;
  cost?: string;
  included?: string;
  generalInfo?: string;
  /** Cover photo URL (`/api/event-photos/...`) or a bundled ranch image path. */
  image?: string;
  /** False when she has not added a sign-up form. Missing means the older always-on form. */
  registrationOpen?: boolean;
  /** Short copy on the public calendar card. */
  summary?: string;
  summarySize?: TextSize;
  titleSize?: TextSize;
  dateSize?: TextSize;
  photos?: EventPhoto[];
  /** Ordered page content, including an optional sign-up form. */
  blocks?: ContentBlock[];
};

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  clinic: 'Clinic weekends',
  show: 'Season local shows',
  banquet: 'Season banquet',
  other: 'Other gatherings',
};

export const CATEGORY_OPTIONS: { value: EventCategory; label: string }[] = [
  { value: 'clinic', label: 'Clinic' },
  { value: 'show', label: 'Show' },
  { value: 'banquet', label: 'Banquet' },
  { value: 'other', label: 'Other' },
];
