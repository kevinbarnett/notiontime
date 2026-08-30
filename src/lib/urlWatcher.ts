/**
 * Identity of the "current page" for navigation purposes: origin + path + peek param.
 * Other query params (?pvs=, ?__dm_a=, view ids) and the hash churn without
 * changing which page is shown.
 */
export function navKey(url: URL): string {
  return `${url.origin}${url.pathname}|${url.searchParams.get('p') ?? ''}`;
}

interface NavigationLike {
  addEventListener(type: 'navigate', listener: () => void): void;
  removeEventListener(type: 'navigate', listener: () => void): void;
}

const POLL_INTERVAL_MS = 500;
const DEBOUNCE_MS = 150;

/**
 * Fires onChange (including once immediately) whenever the page identity changes.
 * Navigation API as primary signal, popstate as extra, and an always-on
 * location poll as the safety net. Returns a stop function.
 */
export function watchUrl(onChange: (url: URL) => void): () => void {
  let lastKey: string | null = null;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;

  const check = () => {
    const url = new URL(location.href);
    const key = navKey(url);
    if (key === lastKey) return;
    lastKey = key;
    onChange(url);
  };
  // Peek transitions fire bursts of replaceState; coalesce them.
  const schedule = () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(check, DEBOUNCE_MS);
  };

  const nav = (window as { navigation?: NavigationLike }).navigation;
  nav?.addEventListener('navigate', schedule);
  addEventListener('popstate', schedule);
  const poll = setInterval(check, POLL_INTERVAL_MS);
  check();

  return () => {
    nav?.removeEventListener('navigate', schedule);
    removeEventListener('popstate', schedule);
    clearInterval(poll);
    clearTimeout(debounceTimer);
  };
}
