/**
 * The badge is inserted as the previous sibling of the anchor element,
 * which places it directly below the page title. Candidates are tried in
 * order within the active surface; extend this list if Notion adds layouts.
 */
const ANCHOR_SELECTORS = ['.notion-page-content'];

const WAIT_TIMEOUT_MS = 10_000;

/** The pane that owns the current page: an open peek modal wins over the main frame. */
export function resolveSurface(): Element {
  const peek = document.querySelector('.notion-peek-renderer');
  if (peek && peek.childElementCount > 0) return peek;
  return document.querySelector('.notion-frame') ?? document.body;
}

export function findAnchor(): HTMLElement | null {
  const surface = resolveSurface();
  for (const selector of ANCHOR_SELECTORS) {
    const el = surface.querySelector<HTMLElement>(selector);
    if (el) return el;
  }
  return null;
}

/**
 * Resolves the anchor once it exists, or null on timeout/abort (fail silent).
 * Notion's tree mutates constantly, so observer callbacks are coalesced
 * through requestAnimationFrame and the observer disconnects on first match.
 */
export function waitForAnchor(signal: AbortSignal, timeoutMs: number = WAIT_TIMEOUT_MS): Promise<HTMLElement | null> {
  const immediate = findAnchor();
  if (immediate) return Promise.resolve(immediate);
  if (signal.aborted) return Promise.resolve(null);

  return new Promise((resolve) => {
    let rafId = 0;
    let settled = false;

    const finish = (el: HTMLElement | null) => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      clearTimeout(timer);
      if (rafId) cancelAnimationFrame(rafId);
      signal.removeEventListener('abort', onAbort);
      resolve(el);
    };
    const onAbort = () => finish(null);

    const observer = new MutationObserver(() => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const el = findAnchor();
        if (el) finish(el);
      });
    });
    const timer = setTimeout(() => finish(null), timeoutMs);
    signal.addEventListener('abort', onAbort, { once: true });
    observer.observe(document.body, { childList: true, subtree: true });
  });
}
