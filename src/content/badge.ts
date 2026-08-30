import { inlineLabel, tooltipText, type BadgeData } from '../lib/labels.ts';
import { defaultLocale } from '../lib/relativeTime.ts';
import { findAnchor } from './anchor.ts';

// Notion's editor reconciles the DOM against its document model and sweeps
// foreign nodes (and unknown attributes) out of the editable region within
// milliseconds - fighting that from a MutationObserver deadlocks the page.
// So the badge is not a DOM node: it is a ::before pseudo-element on
// .notion-page-content (see badge.css), driven by an inline CSS custom
// property, which the sweeper leaves alone. The only real DOM we own is an
// invisible hover strip in .notion-scroller (outside the swept region)
// that carries the native title tooltip with absolute timestamps.
const LABEL_PROP = '--notiontime-label';
const STRIP_ATTR = 'data-notiontime';
const MAINTAIN_INTERVAL_MS = 500;

export interface BadgeHandle {
  /** Replace the timestamps/names and re-render. */
  refresh(data: BadgeData): void;
  /** Re-render the labels from the current timestamps (relative time moved on). */
  tick(): void;
  dispose(): void;
}

export function removeAllBadges(): void {
  document.querySelectorAll<HTMLElement>('.notion-page-content').forEach((el) => {
    el.style.removeProperty(LABEL_PROP);
  });
  document.querySelectorAll(`[${STRIP_ATTR}]`).forEach((el) => el.remove());
}

/** Escape a string for use as a CSS <string> value, double-quoted. */
function cssString(text: string): string {
  return JSON.stringify(text);
}

export function createBadge(anchor: HTMLElement, data: BadgeData): BadgeHandle {
  const locale = defaultLocale();
  let current = data;
  let content = anchor;

  const strip = document.createElement('div');
  strip.setAttribute(STRIP_ATTR, '');
  strip.className = 'nt-hover-strip';
  let stripGeometry = '';

  const render = () => {
    const value = cssString(inlineLabel(current, Date.now(), locale));
    if (content.style.getPropertyValue(LABEL_PROP) !== value) {
      content.style.setProperty(LABEL_PROP, value);
    }
    strip.title = tooltipText(current, locale);
    position();
  };

  // Place the strip exactly over the pseudo-element's line. It scrolls with
  // the page because .notion-scroller is position: relative. Drift is
  // harmless (the strip is invisible), so a 500ms correction cadence is fine.
  const position = () => {
    const scroller = content.closest('.notion-scroller');
    if (!(scroller instanceof HTMLElement) || getComputedStyle(scroller).position === 'static') {
      strip.remove();
      return;
    }
    if (strip.parentElement !== scroller) scroller.appendChild(strip);
    const cs = getComputedStyle(content);
    const contentRect = content.getBoundingClientRect();
    const scrollerRect = scroller.getBoundingClientRect();
    const top = contentRect.top - scrollerRect.top + scroller.scrollTop + parseFloat(cs.paddingTop);
    const left = contentRect.left - scrollerRect.left + scroller.scrollLeft + parseFloat(cs.paddingLeft);
    const width = Math.max(0, content.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    const geometry = `${Math.round(top)}|${Math.round(left)}|${Math.round(width)}`;
    if (geometry !== stripGeometry) {
      stripGeometry = geometry;
      strip.style.top = `${Math.round(top)}px`;
      strip.style.left = `${Math.round(left)}px`;
      strip.style.width = `${Math.round(width)}px`;
    }
  };

  // Self-repair: if React replaces the content element (label vanishes with
  // it), re-resolve the anchor on the active surface and re-apply.
  const maintain = setInterval(() => {
    if (!content.isConnected) {
      const next = findAnchor();
      if (!next) return; // mid-transition; real navigations are handled upstream
      content = next;
    }
    render();
  }, MAINTAIN_INTERVAL_MS);

  render();

  return {
    refresh(d: BadgeData) {
      current = d;
      render();
    },
    tick: render,
    dispose() {
      clearInterval(maintain);
      content.style.removeProperty(LABEL_PROP);
      strip.remove();
    },
  };
}
