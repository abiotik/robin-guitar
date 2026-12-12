import { useEffect, useRef, useState } from 'react';

// ─── Hash router: #/journey, #/tuner … ─────────────────────────────────
// Hash URLs work from file:// (Electron), Capacitor and static hosting.
const readHash = () => window.location.hash.replace(/^#\/?/, '').split(/[?/]/)[0];

// moved: { oldId: newId } for pages that no longer exist, so old links and
// bookmarks land on a real page instead of a blank screen.
export function useHashRoute(valid, fallback, moved = {}) {
  const resolve = (id) => (Object.hasOwn(moved, id) ? moved[id] : id);
  const initial = () => {
    const h = resolve(readHash());
    if (valid.includes(h)) return h;
    let last = null;
    try { last = resolve(localStorage.getItem('gl-tab')); } catch { /* ignore */ }
    return valid.includes(last) ? last : fallback;
  };
  const [route, setRoute] = useState(initial);
  useEffect(() => {
    const onHash = () => {
      const raw = readHash(); const h = resolve(raw);
      if (!valid.includes(h)) return;
      if (raw !== h) window.history.replaceState(null, '', `#/${h}`);
      setRoute(h);
    };
    window.addEventListener('hashchange', onHash);
    if (readHash() !== route) window.history.replaceState(null, '', `#/${route}`);
    return () => window.removeEventListener('hashchange', onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { try { localStorage.setItem('gl-tab', route); } catch { /* ignore */ } }, [route]);
  const navigate = (id) => {
    if (id === route) return;
    window.location.hash = `#/${id}`; // pushes history so Back works
    setRoute(id);
  };
  return [route, navigate];
}

// ─── Back closes an overlay ────────────────────────────────────────────
// An open sheet or dialog adds one history entry, so the Android Back button
// (or the browser's Back) closes the overlay instead of changing the page
// underneath it. Closing the overlay any other way removes that entry again.
export function useBackToClose(open, close) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return undefined;
    window.history.pushState({ overlay: true }, '');
    let popped = false;
    const onPop = () => { popped = true; closeRef.current(); };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (!popped && window.history.state?.overlay) window.history.back();
    };
  }, [open]);
}

// ─── Keyboard shortcuts ─────────────────────────────────────────────────
// map: { '1': fn, Enter: fn, ' ': fn, r: fn }. Ignored while typing in a field
// or when a modal dialog or sheet is open.
// Inputs that are clicked, not typed into: shortcuts still apply when they have focus.
const CLICK_INPUTS = new Set(['checkbox', 'radio', 'range', 'button', 'submit', 'reset']);

// Elements that got focus from a tap or click rather than Tab. (Chromium
// starts matching :focus-visible on any key press, so it can't tell these apart.)
const pointerFocused = new WeakSet();
let pointerAt = 0;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => { pointerAt = Date.now(); }, true);
  window.addEventListener('focusin', (e) => {
    if (Date.now() - pointerAt < 1000) pointerFocused.add(e.target); else pointerFocused.delete(e.target);
  }, true);
}

// Single-character shortcuts (1–9, R, T, + and -) can be turned off in
// Settings, so speech input or a stray key never triggers them. Space, Enter,
// arrows and Page Down stay: they are what foot pedals send.
export const singleKeysOff = () => {
  try { return JSON.parse(localStorage.getItem('gl-settings-v1'))?.singleKeys === false; } catch { return false; }
};
export function useHotkeys(map, enabled = true) {
  const ref = useRef(map);
  ref.current = map;
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      const tag = t?.tagName;
      if (t?.isContentEditable || tag === 'TEXTAREA' || (tag === 'INPUT' && !CLICK_INPUTS.has(t.type))) return;
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const fn = ref.current[key];
      if (!fn) return;
      if (key.length === 1 && key !== ' ' && singleKeysOff()) return;
      // Sliders, radios and selects use the arrow keys (and selects type-ahead) themselves.
      const ownsArrows = tag === 'SELECT' || (tag === 'INPUT' && (t.type === 'range' || t.type === 'radio'));
      if (ownsArrows && key.startsWith('Arrow')) return;
      if (tag === 'SELECT' && key.length === 1 && key !== ' ') return;
      // Space / Enter on a focused control: a keyboard user who tabbed there
      // gets that control. After a tap or click, the page's shortcut wins, so
      // the Space bar or a foot pedal starts/stops the metronome instead of
      // repeating the last button pressed (e.g. "+5").
      const control = tag === 'BUTTON' || tag === 'SELECT' || tag === 'SUMMARY' || tag === 'A' || tag === 'INPUT';
      if ((key === ' ' || key === 'Enter') && control && !pointerFocused.has(t)) return;
      e.preventDefault();
      fn(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

// Re-render on app data changes (progress writes, imports, resets).
export function useDataVersion() {
  const [v, setV] = useState(0);
  useEffect(() => {
    const on = () => setV((n) => n + 1);
    window.addEventListener('gl-data-change', on);
    return () => window.removeEventListener('gl-data-change', on);
  }, []);
  return v;
}

// Whether the shared audio transport (metronome / backing / progression) runs.
export function useTransportRunning(initial = false) {
  const [running, setRunning] = useState(initial);
  useEffect(() => {
    const on = (e) => setRunning(!!e.detail?.running);
    window.addEventListener('gl-audio-state', on);
    return () => window.removeEventListener('gl-audio-state', on);
  }, []);
  return running;
}

// ─── Phone layout ───────────────────────────────────────────────────────
// True at the phone breakpoint used in styles.css (max-width: 700px).
export const PHONE_QUERY = '(max-width: 700px)';
// query: another media query for a page that wants the phone layout in more
// cases.
export function usePhone(query = PHONE_QUERY) {
  const mq = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query) : null);
  const [phone, setPhone] = useState(() => !!mq()?.matches);
  useEffect(() => {
    const m = mq(); if (!m) return undefined;
    const on = () => setPhone(m.matches);
    on(); m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  return phone;
}

// After Next: focus moves to the new question (not on the first one), so a
// keyboard or screen-reader user hears it and is not left on the body.
export function useFocusOnChange(dep) {
  const ref = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const el = ref.current;
    if (!el) return;
    if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
    el.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: 'nearest' });
  }, [dep]);
  return ref;
}
