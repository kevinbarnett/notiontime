import { defaultLocale, formatFullDate, formatRelative, formatTimeOfDay } from './relativeTime.ts';

/** Everything the badge renders. Names are optional: they resolve one round trip after the timestamps. */
export interface BadgeData {
  createdTime: number;
  lastEditedTime: number;
  createdByName?: string;
  lastEditedByName?: string;
}

/** Inline label below the title: relative times only, never names. */
export function inlineLabel(data: BadgeData, now: number, locale: string = defaultLocale()): string {
  return (
    `Edited ${formatRelative(data.lastEditedTime, now, locale)}` +
    ` · Created ${formatRelative(data.createdTime, now, locale)}`
  );
}

function tooltipLine(verb: string, ts: number, name: string | undefined, locale: string, timeZone?: string): string {
  const by = name ? `by ${name} ` : '';
  return `${verb} ${by}at ${formatTimeOfDay(ts, locale, timeZone)} on ${formatFullDate(ts, locale, timeZone)}`;
}

/** Hover tooltip: "Edited by <name> at <time> on <date>", the "by" part omitted when the name is unknown. */
export function tooltipText(data: BadgeData, locale: string = defaultLocale(), timeZone?: string): string {
  return (
    tooltipLine('Edited', data.lastEditedTime, data.lastEditedByName, locale, timeZone) +
    '\n' +
    tooltipLine('Created', data.createdTime, data.createdByName, locale, timeZone)
  );
}
