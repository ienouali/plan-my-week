const pad = (n: number) => String(n).padStart(2, '0');

export function toId(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromId(id: string): Date {
  const [y, m, d] = id.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(id: string, n: number): string {
  const d = fromId(id);
  d.setDate(d.getDate() + n);
  return toId(d);
}

export function mondayOf(date: Date): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toId(d);
}

/** The first plan week: this week, or next week when today is Sunday. */
export function planStart(today = new Date()): string {
  return today.getDay() === 0 ? addDays(toId(today), 1) : mondayOf(today);
}

export const todayId = () => toId(new Date());

export function fmt(id: string, opts: Intl.DateTimeFormatOptions): string {
  return fromId(id).toLocaleDateString('en-GB', opts);
}

export function weekLabel(weekId: string): string {
  const end = addDays(weekId, 6);
  const sameMonth = fromId(weekId).getMonth() === fromId(end).getMonth();
  const start = fmt(weekId, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' });
  return `${start} – ${fmt(end, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}
