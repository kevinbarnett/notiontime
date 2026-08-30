const BARE_HEX32 = /^[0-9a-f]{32}$/;
const DASHED_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// The id must sit at the end of a segment, preceded by start-of-segment or a dash,
// so the trailing 32 chars of a longer hex run never match.
const SEGMENT_HEX32 = /(?:^|-)([0-9a-f]{32})$/;

export function toDashedUuid(raw: string): string | null {
  const s = raw.toLowerCase();
  if (DASHED_UUID.test(s)) return s;
  if (BARE_HEX32.test(s)) {
    return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
  }
  return null;
}

/**
 * Extracts the page ID as a dashed UUID, or null on non-page routes.
 * `?p=` (peek/modal view) takes precedence over the path.
 * `?v=` is a collection view ID, never a page ID - deliberately ignored.
 */
export function extractPageId(url: URL): string | null {
  const peek = url.searchParams.get('p');
  if (peek) {
    const id = toDashedUuid(peek);
    if (id) return id;
  }
  const segments = url.pathname.toLowerCase().split('/');
  for (let i = segments.length - 1; i >= 0; i--) {
    const segment = segments[i]!;
    if (DASHED_UUID.test(segment)) return segment;
    const match = SEGMENT_HEX32.exec(segment);
    if (match) return toDashedUuid(match[1]!);
  }
  return null;
}
