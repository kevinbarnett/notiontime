import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inlineLabel, tooltipText } from './labels.ts';

const NOW = Date.UTC(2026, 7, 30, 12, 0, 0);
const EDITED = Date.UTC(2026, 7, 30, 11, 55, 0);
const CREATED = Date.UTC(2020, 5, 7, 9, 30, 0);

test('inline label shows relative times and never names', () => {
  const label = inlineLabel(
    { createdTime: NOW - 120_000, lastEditedTime: NOW, createdByName: 'Kevin Barnett', lastEditedByName: 'Kevin Barnett' },
    NOW,
    'en-US',
  );
  assert.equal(label, 'Edited now · Created 2 minutes ago');
});

test('tooltip includes by <name> when both names are known', () => {
  const text = tooltipText(
    { createdTime: CREATED, lastEditedTime: EDITED, createdByName: 'Ada Lovelace', lastEditedByName: 'Kevin Barnett' },
    'en-US',
    'UTC',
  );
  assert.equal(
    text,
    'Edited by Kevin Barnett at 11:55 AM on Sunday, August 30, 2026\n' +
      'Created by Ada Lovelace at 9:30 AM on Sunday, June 7, 2020',
  );
});

test('an unknown name omits just the by part of its line', () => {
  const text = tooltipText(
    { createdTime: CREATED, lastEditedTime: EDITED, createdByName: 'Ada Lovelace' },
    'en-US',
    'UTC',
  );
  assert.equal(
    text,
    'Edited at 11:55 AM on Sunday, August 30, 2026\n' +
      'Created by Ada Lovelace at 9:30 AM on Sunday, June 7, 2020',
  );
});

test('no names at all yields plain timestamps on both lines', () => {
  const text = tooltipText({ createdTime: CREATED, lastEditedTime: EDITED }, 'en-US', 'UTC');
  assert.equal(
    text,
    'Edited at 11:55 AM on Sunday, August 30, 2026\nCreated at 9:30 AM on Sunday, June 7, 2020',
  );
});
