import { useEffect } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';

// ─── Keep the screen on while the player's hands are on the guitar ──────
// Reasons (a backing track or metronome running, the microphone listening,
// a "play it on the guitar" card on screen) each hold a token; the screen
// may sleep again once none is held. Android uses a small native plugin
// (KeepAwakePlugin.java) that sets the window's keep-screen-on flag, so it
// does not depend on WebView support for the Screen Wake Lock API.
const holders = new Set();
const native = Capacitor.isNativePlatform() ? registerPlugin('KeepAwake') : null;
let lock = null;
let requesting = false;

async function apply() {
  const want = holders.size > 0;
  if (native) {
    try { await (want ? native.keepAwake() : native.allowSleep()); } catch { /* best effort */ }
    return;
  }
  if (typeof navigator === 'undefined' || !navigator.wakeLock) return;
  if (want && !lock && !requesting && document.visibilityState === 'visible') {
    requesting = true;
    try {
      const l = await navigator.wakeLock.request('screen');
      l.addEventListener('release', () => { if (lock === l) lock = null; });
      lock = l;
    } catch { lock = null; /* denied or unsupported: the screen just follows the system timeout */ }
    requesting = false;
    if (!holders.size) apply(); // every reason ended while the request was pending
  } else if (!want && lock) {
    const l = lock; lock = null;
    l.release().catch(() => {});
  }
}

// The browser drops the lock when the app is hidden; take it again on return.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') apply(); });
}

export function useKeepAwake(active) {
  useEffect(() => {
    if (!active) return undefined;
    const token = {};
    holders.add(token);
    apply();
    return () => { holders.delete(token); apply(); };
  }, [active]);
}
