import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatFullDate, formatRelative, formatTimeOfDay } from './relativeTime.ts';

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

// Noon UTC, so UTC-formatted dates are unambiguous.
const NOW = Date.UTC(2026, 7, 30, 12, 0, 0);
const rel = (ageMs: number) => formatRelative(NOW - ageMs, NOW, 'en-US', 'UTC');

test('under 45s reads as now', () => {
  assert.equal(rel(0), 'now');
  assert.equal(rel(44_000), 'now');
});

test('minutes', () => {
  assert.equal(rel(60_000), '1 minute ago');
  assert.equal(rel(30 * MINUTE), '30 minutes ago');
});

test('hours', () => {
  assert.equal(rel(2 * HOUR), '2 hours ago');
  assert.equal(rel(23 * HOUR), '23 hours ago');
});

test('days, with numeric:auto wording', () => {
  assert.equal(rel(30 * HOUR), 'yesterday');
  assert.equal(rel(3 * DAY), '3 days ago');
});

test('7 days and beyond switches to a short date', () => {
  assert.equal(rel(10 * DAY), 'Aug 20');
});

test('a different year includes the year', () => {
  assert.equal(formatRelative(Date.UTC(2020, 5, 7, 12), NOW, 'en-US', 'UTC'), 'Jun 7, 2020');
});

test('future timestamps clamp to now (clock skew)', () => {
  assert.equal(formatRelative(NOW + 3 * MINUTE, NOW, 'en-US', 'UTC'), 'now');
});

test('absolute parts: short time and full date', () => {
  assert.equal(formatTimeOfDay(NOW, 'en-US', 'UTC'), '12:00 PM');
  assert.equal(formatFullDate(NOW, 'en-US', 'UTC'), 'Sunday, August 30, 2026');
});
