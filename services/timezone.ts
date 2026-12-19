export const getZonedParts = (timeZone: string, date: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    // h23 keeps midnight as 00; hour12: false can report it as 24
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value ?? '';

  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    second: Number(get('second')),
    weekday: get('weekday'),
  };
};

// Minutes east of UTC for the zone at the given instant
const getUtcOffsetMinutes = (timeZone: string, date: Date) => {
  const p = getZonedParts(timeZone, date);
  const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const wholeSeconds = Math.floor(date.getTime() / 1000) * 1000;
  return (wallAsUtc - wholeSeconds) / 60000;
};

// Hours the zone is ahead of the browser's own timezone at the given instant
export const getHoursFromLocal = (timeZone: string, date: Date) =>
  (getUtcOffsetMinutes(timeZone, date) + date.getTimezoneOffset()) / 60;

export const formatTime = (hour: number, minute: number, use24Hour: boolean) => {
  const mm = minute.toString().padStart(2, '0');
  if (use24Hour) return `${hour.toString().padStart(2, '0')}:${mm}`;
  return `${hour % 12 || 12}:${mm} ${hour < 12 ? 'AM' : 'PM'}`;
};

// Resolving through Intl lets aliases (e.g. Asia/Calcutta, Asia/Kolkata) compare equal
const canonicalTimeZone = (timeZone?: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone }).resolvedOptions().timeZone;

export const isLocalTimeZone = (timeZone: string) => {
  try {
    return canonicalTimeZone(timeZone.trim()) === canonicalTimeZone();
  } catch {
    return false;
  }
};

export const formatOffset = (ms: number) => {
  const mins = Math.round(Math.abs(ms) / 60000);
  if (mins < 1) return 'Now';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const body = h && m ? `${h}h ${m}m` : h ? `${h}h` : `${m}m`;
  return `${ms > 0 ? '+' : '-'}${body} from now`;
};
