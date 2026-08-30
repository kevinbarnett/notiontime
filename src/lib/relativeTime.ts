const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

const relativeFormatters = new Map<string, Intl.RelativeTimeFormat>();
const dateFormatters = new Map<string, Intl.DateTimeFormat>();

function relativeFormatter(locale: string): Intl.RelativeTimeFormat {
  let f = relativeFormatters.get(locale);
  if (!f) {
    f = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    relativeFormatters.set(locale, f);
  }
  return f;
}

function dateFormatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = locale + JSON.stringify(options);
  let f = dateFormatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, options);
    dateFormatters.set(key, f);
  }
  return f;
}

export function defaultLocale(): string {
  try {
    return typeof navigator !== 'undefined' ? navigator.language : 'en-US';
  } catch {
    return 'en-US';
  }
}

/**
 * "now", "3 minutes ago", "yesterday", ... and past 7 days an absolute
 * short date ("Jun 7" same year, "Jun 7, 2020" otherwise).
 * Future timestamps are clamped to "now" (clock skew).
 */
export function formatRelative(ts: number, now: number = Date.now(), locale: string = defaultLocale(), timeZone?: string): string {
  const f = relativeFormatter(locale);
  const elapsed = Math.max(0, now - ts);
  if (elapsed < 45_000) return f.format(0, 'second');
  if (elapsed < 90_000) return f.format(-1, 'minute');
  const minutes = Math.round(elapsed / MINUTE);
  if (minutes < 60) return f.format(-minutes, 'minute');
  const hours = Math.round(elapsed / HOUR);
  if (hours < 24) return f.format(-hours, 'hour');
  const days = Math.round(elapsed / DAY);
  if (days < 7) return f.format(-days, 'day');
  const sameYear = dateFormatter(locale, { year: 'numeric', timeZone }).format(ts)
    === dateFormatter(locale, { year: 'numeric', timeZone }).format(now);
  const options: Intl.DateTimeFormatOptions = sameYear
    ? { month: 'short', day: 'numeric', timeZone }
    : { month: 'short', day: 'numeric', year: 'numeric', timeZone };
  return dateFormatter(locale, options).format(ts);
}

/** Locale short time, e.g. "12:00 PM". */
export function formatTimeOfDay(ts: number, locale: string = defaultLocale(), timeZone?: string): string {
  return dateFormatter(locale, { timeStyle: 'short', timeZone }).format(ts);
}

/** Locale full date, e.g. "Sunday, August 30, 2026". */
export function formatFullDate(ts: number, locale: string = defaultLocale(), timeZone?: string): string {
  return dateFormatter(locale, { dateStyle: 'full', timeZone }).format(ts);
}
