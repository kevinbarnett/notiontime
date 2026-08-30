import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractPageId, toDashedUuid } from './pageId.ts';

const HEX = 'de4af187848f480b8e552e7ef7216c1d';
const DASHED = 'de4af187-848f-480b-8e55-2e7ef7216c1d';
const OTHER_HEX = '067dd719a912471ea9a3ac10710e7fdf';
const OTHER_DASHED = '067dd719-a912-471e-a9a3-ac10710e7fdf';

test('toDashedUuid dashes a bare 32-hex id', () => {
  assert.equal(toDashedUuid(HEX), DASHED);
});

test('toDashedUuid passes through an already-dashed id, lowercased', () => {
  assert.equal(toDashedUuid(DASHED.toUpperCase()), DASHED);
});

test('toDashedUuid rejects wrong lengths and non-hex', () => {
  assert.equal(toDashedUuid(HEX.slice(1)), null);
  assert.equal(toDashedUuid(`xx${HEX}`), null);
  assert.equal(toDashedUuid('not-a-uuid'), null);
});

test('extracts from the current /p/<Slug>-<hex> shape', () => {
  const url = new URL(`https://app.notion.com/p/Manager-Transition-Meeting-${HEX}`);
  assert.equal(extractPageId(url), DASHED);
});

test('extracts from a workspace-prefixed legacy path', () => {
  const url = new URL(`https://www.notion.so/myworkspace/Some-Page-${HEX}`);
  assert.equal(extractPageId(url), DASHED);
});

test('extracts a bare-hex segment and ignores junk params', () => {
  const url = new URL(`https://app.notion.com/p/${HEX}?__dm_a=1&pvs=4`);
  assert.equal(extractPageId(url), DASHED);
});

test('extracts an already-dashed segment', () => {
  const url = new URL(`https://app.notion.com/p/${DASHED}`);
  assert.equal(extractPageId(url), DASHED);
});

test('?p= (peek view) takes precedence over the path', () => {
  const url = new URL(`https://app.notion.com/p/Parent-Db-${HEX}?p=${OTHER_HEX}&pm=s`);
  assert.equal(extractPageId(url), OTHER_DASHED);
});

test('an invalid ?p= falls back to the path', () => {
  const url = new URL(`https://app.notion.com/p/Page-${HEX}?p=garbage`);
  assert.equal(extractPageId(url), DASHED);
});

test('?v= (collection view id) is never used as the page id', () => {
  const url = new URL(`https://app.notion.com/p/Db-${HEX}?v=${OTHER_HEX}`);
  assert.equal(extractPageId(url), DASHED);
  assert.equal(extractPageId(new URL(`https://app.notion.com/myws?v=${OTHER_HEX}`)), null);
});

test('the hash (copy-link-to-block) is ignored', () => {
  const url = new URL(`https://app.notion.com/p/Page-${HEX}#${OTHER_HEX}`);
  assert.equal(extractPageId(url), DASHED);
});

test('a longer hex run does not match its trailing 32 chars', () => {
  const url = new URL(`https://app.notion.com/p/ab${HEX}`);
  assert.equal(extractPageId(url), null);
});

test('non-page routes yield null', () => {
  for (const path of ['/', '/login', '/onboarding', '/market', '/myworkspace']) {
    assert.equal(extractPageId(new URL(`https://app.notion.com${path}`)), null, path);
  }
});
