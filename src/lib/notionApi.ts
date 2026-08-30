export interface UserRef {
  // "notion_user" for people; integrations edit as "bot". Only notion_user
  // ids are resolvable to names with the reader's session.
  table: string;
  id: string;
}

export interface PageTimes {
  createdTime: number;
  lastEditedTime: number;
  createdBy?: UserRef;
  lastEditedBy?: UserRef;
}

export type FetchResult =
  | { ok: true; times: PageTimes }
  // auth: 401/403. invalid: 200 but no readable record (role "none", shape change).
  // transient: network error, timeout, 429, 5xx.
  | { ok: false; kind: 'auth' | 'invalid' | 'transient' };

/** Unwrap one recordMap entry: __version__ 3 double-wraps (entry.value.value), older shapes don't. */
function unwrapRecord(entry: unknown): Record<string, unknown> | null {
  const value = (entry as { value?: { value?: Record<string, unknown> } & Record<string, unknown> })?.value;
  if (!value) return null;
  return (value.value ?? value) as Record<string, unknown>;
}

function userRef(record: Record<string, unknown>, prefix: 'created_by' | 'last_edited_by'): UserRef | undefined {
  const id = record[`${prefix}_id`];
  const table = record[`${prefix}_table`];
  return typeof id === 'string' && typeof table === 'string' ? { table, id } : undefined;
}

/**
 * Tolerant extraction from a syncRecordValues response. Permission denial is
 * { value: { role: "none" } } with no inner value - yields null here.
 */
export function parseRecordValues(json: unknown, id: string): PageTimes | null {
  const entry = (json as { recordMap?: { block?: Record<string, unknown> } })?.recordMap?.block?.[id];
  const record = unwrapRecord(entry);
  if (!record) return null;
  const createdTime = Number(record['created_time']);
  const lastEditedTime = Number(record['last_edited_time']);
  if (!Number.isFinite(createdTime) || !Number.isFinite(lastEditedTime)) return null;
  const times: PageTimes = { createdTime, lastEditedTime };
  const createdBy = userRef(record, 'created_by');
  if (createdBy) times.createdBy = createdBy;
  const lastEditedBy = userRef(record, 'last_edited_by');
  if (lastEditedBy) times.lastEditedBy = lastEditedBy;
  return times;
}

/**
 * Extract id -> display name from a notion_user syncRecordValues response.
 * Users the session cannot read (e.g. removed guests) are simply absent.
 */
export function parseUserNames(json: unknown, ids: string[]): Map<string, string> {
  const names = new Map<string, string>();
  const users = (json as { recordMap?: { notion_user?: Record<string, unknown> } })?.recordMap?.notion_user;
  if (!users) return names;
  for (const id of ids) {
    const record = unwrapRecord(users[id]);
    if (!record) continue;
    const name =
      typeof record['name'] === 'string' && record['name'].trim()
        ? record['name'].trim()
        : [record['given_name'], record['family_name']]
            .filter((part): part is string => typeof part === 'string' && part.trim() !== '')
            .join(' ');
    if (name) names.set(id, name);
  }
  return names;
}

const FETCH_TIMEOUT_MS = 8_000;

interface Pointer {
  table: string;
  id: string;
}

/** POST to syncRecordValuesMain. json is null on a non-2xx status; the whole result is null on network error/timeout. */
async function postSyncRecordValues(
  origin: string,
  pointers: Pointer[],
  outerSignal?: AbortSignal,
): Promise<{ status: number; json: unknown } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  const onOuterAbort = () => controller.abort();
  outerSignal?.addEventListener('abort', onOuterAbort, { once: true });
  try {
    const res = await fetch(`${origin}/api/v3/syncRecordValuesMain`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ requests: pointers.map((pointer) => ({ pointer, version: -1 })) }),
      signal: controller.signal,
    });
    if (!res.ok) return { status: res.status, json: null };
    return { status: res.status, json: await res.json() };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    outerSignal?.removeEventListener('abort', onOuterAbort);
  }
}

export async function fetchPageTimes(origin: string, id: string, outerSignal?: AbortSignal): Promise<FetchResult> {
  const res = await postSyncRecordValues(origin, [{ table: 'block', id }], outerSignal);
  if (!res) return { ok: false, kind: 'transient' };
  if (res.status === 401 || res.status === 403) return { ok: false, kind: 'auth' };
  if (res.json === null) return { ok: false, kind: 'transient' };
  const times = parseRecordValues(res.json, id);
  return times ? { ok: true, times } : { ok: false, kind: 'invalid' };
}

/** Resolve notion_user ids to display names in one batched call. Any failure yields an empty map. */
export async function fetchUserNames(origin: string, ids: string[], outerSignal?: AbortSignal): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const res = await postSyncRecordValues(
    origin,
    ids.map((id) => ({ table: 'notion_user', id })),
    outerSignal,
  );
  if (!res || res.json === null) return new Map();
  return parseUserNames(res.json, ids);
}
