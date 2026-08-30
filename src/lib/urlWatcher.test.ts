import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navKey } from './urlWatcher.ts';

const HEX = 'de4af187848f480b8e552e7ef7216c1d';
const OTHER = '067dd719a912471ea9a3ac10710e7fdf';

test('query churn does not change the page identity', () => {
  const base = navKey(new URL(`https://app.notion.com/p/Page-${HEX}`));
  assert.equal(navKey(new URL(`https://app.notion.com/p/Page-${HEX}?pvs=4`)), base);
  assert.equal(navKey(new URL(`https://app.notion.com/p/Page-${HEX}?__dm_a=1`)), base);
  assert.equal(navKey(new URL(`https://app.notion.com/p/Page-${HEX}#block-anchor`)), base);
});

test('opening and closing a peek changes the identity', () => {
  const closed = navKey(new URL(`https://app.notion.com/p/Db-${HEX}`));
  const open = navKey(new URL(`https://app.notion.com/p/Db-${HEX}?p=${OTHER}&pm=s`));
  assert.notEqual(open, closed);
});

test('different paths differ', () => {
  assert.notEqual(
    navKey(new URL(`https://app.notion.com/p/A-${HEX}`)),
    navKey(new URL(`https://app.notion.com/p/B-${OTHER}`))
  );
});
