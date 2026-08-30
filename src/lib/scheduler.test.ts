import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backoffDelay, tickDelayFor, withJitter } from './scheduler.ts';

const HOUR = 3_600_000;
const DAY = 86_400_000;

test('backoff doubles from 2s and caps at 60s', () => {
  assert.equal(backoffDelay(0), 2_000);
  assert.equal(backoffDelay(1), 4_000);
  assert.equal(backoffDelay(3), 16_000);
  assert.equal(backoffDelay(10), 60_000);
});

test('tick cadence slows with age and stops past 7 days', () => {
  assert.equal(tickDelayFor(5 * 60_000), 30_000);
  assert.equal(tickDelayFor(5 * HOUR), 300_000);
  assert.equal(tickDelayFor(3 * DAY), HOUR);
  assert.equal(tickDelayFor(10 * DAY), null);
});

test('jitter stays within ±10%', () => {
  assert.equal(withJitter(60_000, 0), 54_000);
  assert.equal(withJitter(60_000, 1), 66_000);
  assert.equal(withJitter(60_000, 0.5), 60_000);
});
