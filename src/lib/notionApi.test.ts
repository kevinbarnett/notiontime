import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRecordValues, parseUserNames } from './notionApi.ts';

const ID = 'de4af187-848f-480b-8e55-2e7ef7216c1d';
const USER = '58d57abe-0632-46be-a0b7-71582167dcc4';

test('parses the recordMap __version__ 3 double-wrapped shape, with user refs', () => {
  const json = {
    recordMap: {
      __version__: 3,
      block: {
        [ID]: {
          spaceId: 'abc',
          value: {
            role: 'editor',
            value: {
              id: ID,
              type: 'page',
              created_time: 1687337802855,
              last_edited_time: 1687337811306,
              created_by_table: 'notion_user',
              created_by_id: USER,
              last_edited_by_table: 'bot',
              last_edited_by_id: 'bot-1',
            },
          },
        },
      },
    },
  };
  assert.deepEqual(parseRecordValues(json, ID), {
    createdTime: 1687337802855,
    lastEditedTime: 1687337811306,
    createdBy: { table: 'notion_user', id: USER },
    lastEditedBy: { table: 'bot', id: 'bot-1' },
  });
});

test('user refs are optional; missing or malformed by-fields are dropped', () => {
  const json = {
    recordMap: {
      block: {
        [ID]: {
          value: {
            value: { created_time: 100, last_edited_time: 200, created_by_id: USER },
          },
        },
      },
    },
  };
  // created_by_id without created_by_table is not a usable ref.
  assert.deepEqual(parseRecordValues(json, ID), { createdTime: 100, lastEditedTime: 200 });
});

test('parses the older flat shape', () => {
  const json = {
    recordMap: {
      block: {
        [ID]: { role: 'editor', value: { id: ID, created_time: 100, last_edited_time: 200 } },
      },
    },
  };
  assert.deepEqual(parseRecordValues(json, ID), { createdTime: 100, lastEditedTime: 200 });
});

test('permission denial (role none, no inner value) yields null', () => {
  const json = { recordMap: { __version__: 3, block: { [ID]: { value: { role: 'none' } } } } };
  assert.equal(parseRecordValues(json, ID), null);
});

test('missing entry, empty recordMap, and garbage yield null', () => {
  assert.equal(parseRecordValues({ recordMap: { __version__: 3 } }, ID), null);
  assert.equal(parseRecordValues({}, ID), null);
  assert.equal(parseRecordValues(null, ID), null);
  assert.equal(parseRecordValues('nope', ID), null);
});

test('non-numeric timestamps yield null', () => {
  const json = {
    recordMap: {
      block: { [ID]: { value: { value: { created_time: 'x', last_edited_time: 200 } } } },
    },
  };
  assert.equal(parseRecordValues(json, ID), null);
});

test('parseUserNames reads the name field from the double-wrapped shape', () => {
  const json = {
    recordMap: {
      __version__: 3,
      notion_user: {
        [USER]: { value: { role: 'editor', value: { id: USER, name: 'Kevin Barnett', email: 'k@example.com' } } },
      },
    },
  };
  assert.deepEqual(parseUserNames(json, [USER]), new Map([[USER, 'Kevin Barnett']]));
});

test('parseUserNames falls back to given/family name', () => {
  const json = {
    recordMap: {
      notion_user: {
        [USER]: { value: { value: { id: USER, given_name: 'Kevin', family_name: 'Barnett' } } },
        'u-2': { value: { value: { id: 'u-2', given_name: 'Ada' } } },
      },
    },
  };
  assert.deepEqual(
    parseUserNames(json, [USER, 'u-2']),
    new Map([
      [USER, 'Kevin Barnett'],
      ['u-2', 'Ada'],
    ]),
  );
});

test('parseUserNames skips unreadable users, blank names, and garbage', () => {
  const json = {
    recordMap: {
      notion_user: {
        [USER]: { value: { role: 'none' } },
        'u-2': { value: { value: { id: 'u-2', name: '   ' } } },
      },
    },
  };
  assert.deepEqual(parseUserNames(json, [USER, 'u-2', 'u-absent']), new Map());
  assert.deepEqual(parseUserNames({}, [USER]), new Map());
  assert.deepEqual(parseUserNames(null, [USER]), new Map());
});
