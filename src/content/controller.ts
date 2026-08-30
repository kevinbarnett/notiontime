import { fetchPageTimes, fetchUserNames, type PageTimes, type UserRef } from '../lib/notionApi.ts';
import type { BadgeData } from '../lib/labels.ts';
import { extractPageId } from '../lib/pageId.ts';
import { REFRESH_INTERVAL_MS, STALE_MS, backoffDelay, tickDelayFor, withJitter } from '../lib/scheduler.ts';
import { watchUrl } from '../lib/urlWatcher.ts';
import { log } from '../lib/log.ts';
import { findAnchor, waitForAnchor } from './anchor.ts';
import { createBadge, removeAllBadges, type BadgeHandle } from './badge.ts';

interface CacheEntry {
  times: PageTimes;
  fetchedAt: number;
}

const MAX_FETCH_ATTEMPTS = 5;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Orchestrates url -> id -> anchor -> fetch -> render around a navigation
 * epoch counter: every URL change bumps the epoch, and every async
 * continuation re-checks it before touching the DOM, so a slow fetch for
 * page A can never render into page B.
 */
export function start(onError: (e: unknown) => void): () => void {
  const cache = new Map<string, CacheEntry>();
  // Pages that answered auth-denied this session: don't retry until the next
  // full page load.
  const negative = new Set<string>();
  // notion_user id -> display name, for the tooltip's "by <name>". Names
  // essentially never change, so each user is fetched at most once per tab.
  const userNames = new Map<string, string>();

  function nameFor(ref?: UserRef): string | undefined {
    return ref?.table === 'notion_user' ? userNames.get(ref.id) : undefined;
  }

  function toBadgeData(times: PageTimes): BadgeData {
    return {
      createdTime: times.createdTime,
      lastEditedTime: times.lastEditedTime,
      createdByName: nameFor(times.createdBy),
      lastEditedByName: nameFor(times.lastEditedBy),
    };
  }

  // Names arrive one round trip after the timestamps: the badge renders
  // dates-only first, then refreshes once the referenced notion_user ids
  // resolve. Bots, unknown tables, and unreadable users stay nameless
  // (the tooltip just omits "by <name>"). fetchUserNames never throws.
  async function resolveNames(pageId: string, times: PageTimes, myEpoch: number) {
    const missing = [
      ...new Set(
        [times.createdBy, times.lastEditedBy]
          .filter((ref): ref is UserRef => ref?.table === 'notion_user' && !userNames.has(ref.id))
          .map((ref) => ref.id),
      ),
    ];
    if (missing.length === 0) return;
    const resolved = await fetchUserNames(location.origin, missing, abort.signal);
    if (resolved.size === 0) return;
    resolved.forEach((name, userId) => userNames.set(userId, name));
    if (myEpoch !== epoch || currentId !== pageId || !badge) return;
    badge.refresh(toBadgeData(times));
  }

  let epoch = 0;
  let abort = new AbortController();
  let badge: BadgeHandle | null = null;
  let currentId: string | null = null;
  let tickTimer: ReturnType<typeof setTimeout> | undefined;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;

  function hideBadge() {
    badge?.dispose();
    badge = null;
    clearTimeout(tickTimer);
  }

  function scheduleTick(id: string) {
    clearTimeout(tickTimer);
    const entry = cache.get(id);
    if (!entry || !badge) return;
    const delay = tickDelayFor(Date.now() - entry.times.lastEditedTime);
    if (delay == null) return;
    tickTimer = setTimeout(() => {
      badge?.tick();
      scheduleTick(id);
    }, delay);
  }

  /** Returns false when this fetch chain should stop (success, dead epoch, or definitive failure). */
  async function fetchOnce(id: string, myEpoch: number): Promise<boolean> {
    const result = await fetchPageTimes(location.origin, id, abort.signal);
    if (myEpoch !== epoch) return false;
    if (result.ok) {
      cache.set(id, { times: result.times, fetchedAt: Date.now() });
      const data = toBadgeData(result.times);
      if (badge) {
        badge.refresh(data);
      } else {
        const anchor = findAnchor();
        if (anchor) badge = createBadge(anchor, data);
      }
      scheduleTick(id);
      void resolveNames(id, result.times, myEpoch).catch(onError);
      return false;
    }
    // 'invalid' (well-formed but no usable record) is retryable too: a page
    // created moments ago is briefly absent from the server's record map,
    // which looks identical to a permission denial in the response. Retries
    // stop after the backoff run; only auth denials are pinned for the session.
    if (result.kind !== 'auth') return true;
    log('giving up on page', id, result.kind);
    negative.add(id);
    hideBadge();
    return false;
  }

  async function fetchWithRetry(id: string, myEpoch: number) {
    for (let attempt = 0; attempt < MAX_FETCH_ATTEMPTS; attempt++) {
      if (!(await fetchOnce(id, myEpoch))) return;
      await sleep(withJitter(backoffDelay(attempt)));
      if (myEpoch !== epoch) return;
    }
    log('retries exhausted for', id);
  }

  async function onNavigate(url: URL) {
    epoch++;
    const myEpoch = epoch;
    abort.abort();
    abort = new AbortController();
    hideBadge();
    removeAllBadges();

    currentId = extractPageId(url);
    if (!currentId) return;
    const id = currentId;
    log('navigated to page', id);

    const anchor = await waitForAnchor(abort.signal);
    if (myEpoch !== epoch || !anchor) return;

    const cached = cache.get(id);
    if (cached) {
      badge = createBadge(anchor, toBadgeData(cached.times));
      scheduleTick(id);
    }
    if (negative.has(id)) return;
    await fetchWithRetry(id, myEpoch);
  }

  function refetchIfStale() {
    if (document.visibilityState !== 'visible') return;
    const id = currentId;
    if (!id || negative.has(id)) return;
    badge?.tick();
    const entry = cache.get(id);
    if (!entry || Date.now() - entry.fetchedAt > STALE_MS) {
      void fetchWithRetry(id, epoch).catch(onError);
    }
  }

  function armRefresh() {
    refreshTimer = setTimeout(() => {
      try {
        if (document.visibilityState === 'visible' && document.hasFocus()) {
          const id = currentId;
          if (id && !negative.has(id)) void fetchWithRetry(id, epoch).catch(onError);
        }
      } catch (e) {
        onError(e);
      }
      armRefresh();
    }, withJitter(REFRESH_INTERVAL_MS));
  }

  const onVisibility = () => {
    try {
      refetchIfStale();
    } catch (e) {
      onError(e);
    }
  };

  const stopWatching = watchUrl((url) => {
    void onNavigate(url).catch(onError);
  });
  document.addEventListener('visibilitychange', onVisibility);
  addEventListener('focus', onVisibility);
  armRefresh();

  return () => {
    epoch++;
    abort.abort();
    stopWatching();
    document.removeEventListener('visibilitychange', onVisibility);
    removeEventListener('focus', onVisibility);
    clearTimeout(refreshTimer);
    hideBadge();
    removeAllBadges();
  };
}
