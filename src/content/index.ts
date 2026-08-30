import { log } from '../lib/log.ts';
import { start } from './controller.ts';

// Kill switch: if Notion changes internals and we start throwing, go
// invisible rather than degrade the page.
const MAX_ERRORS = 5;
let errorCount = 0;
let dispose: (() => void) | null = null;

function onError(e: unknown) {
  log('error', e);
  if (++errorCount >= MAX_ERRORS && dispose) {
    const d = dispose;
    dispose = null;
    try {
      d();
    } catch {
      // already broken; nothing left to clean up
    }
    log('too many errors, disabled for this tab');
  }
}

try {
  dispose = start(onError);
} catch (e) {
  log('bootstrap failed', e);
}
