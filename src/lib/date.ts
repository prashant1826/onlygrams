export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return toDateKey(dt);
}

export function getDateRangeKeys(endDateKey: string, days: number): string[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    keys.push(shiftDateKey(endDateKey, -i));
  }
  return keys;
}

export function getDayScrollerKeys(centerDateKey: string): string[] {
  const keys: string[] = [];
  for (let i = -3; i <= 3; i++) {
    keys.push(shiftDateKey(centerDateKey, i));
  }
  return keys;
}

export function formatShortWeekday(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString('en-IN', { weekday: 'short' });
}

export function formatDayNumber(dateKey: string): string {
  return String(parseDateKey(dateKey).getDate());
}

export function formatReadableDate(dateKey: string): string {
  const today = getTodayKey();
  if (dateKey === today) return 'Today';
  if (dateKey === shiftDateKey(today, -1)) return 'Yesterday';
  if (dateKey === shiftDateKey(today, 1)) return 'Tomorrow';
  return parseDateKey(dateKey).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function formatCompactDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}
