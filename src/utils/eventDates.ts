const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function parseLocalDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function formatEventDates(start?: string | null, end?: string | null): string {
  if (!start) return '';
  const from = parseLocalDate(start);
  if (!from) return start;
  const to = end ? parseLocalDate(end) || from : from;
  const sameDay =
    from.getFullYear() === to.getFullYear() &&
    from.getMonth() === to.getMonth() &&
    from.getDate() === to.getDate();
  const sameMonth = from.getFullYear() === to.getFullYear() && from.getMonth() === to.getMonth();
  const monthDay = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  if (sameDay) {
    return from.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }
  if (sameMonth) {
    return `${monthDay(from)}–${to.getDate()}, ${to.getFullYear()}`;
  }
  if (from.getFullYear() === to.getFullYear()) {
    return `${monthDay(from)}–${monthDay(to)}, ${to.getFullYear()}`;
  }
  return `${from.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}–${to.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`;
}

export function formatWeekdayRange(start?: string | null, end?: string | null): string {
  if (!start) return '';
  const from = parseLocalDate(start);
  if (!from) return '';
  const to = end ? parseLocalDate(end) || from : from;
  const a = WEEKDAYS[from.getDay()];
  const b = WEEKDAYS[to.getDay()];
  if (a === b && (!end || start === end)) return a;
  return `${a} through ${b}`;
}

export function publicDateLine(event: {
  startDate?: string | null;
  endDate?: string | null;
}): string {
  return formatEventDates(event.startDate, event.endDate);
}

export function publicRangeLine(event: {
  startDate?: string | null;
  endDate?: string | null;
  rangeLabel?: string;
}): string {
  if (event.rangeLabel?.trim()) return event.rangeLabel.trim();
  return formatWeekdayRange(event.startDate, event.endDate);
}
