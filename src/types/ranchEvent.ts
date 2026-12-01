export type EventCategory = 'clinic' | 'show' | 'banquet' | 'other';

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
