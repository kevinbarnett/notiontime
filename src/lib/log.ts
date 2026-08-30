const enabled = (() => {
  try {
    return localStorage.getItem('notiontime_debug') === '1';
  } catch {
    return false;
  }
})();

export function log(...args: unknown[]): void {
  if (enabled) console.debug('[notiontime]', ...args);
}
