import { useEffect, useRef, useState } from 'react';

// ─── Hash router: #/journey, #/tuner … ─────────────────────────────────
// Hash URLs work from file:// (Electron), Capacitor and static hosting.
const readHash = () => window.location.hash.replace(/^#\/?/, '').split(/[?/]/)[0];

export function useHashRoute(valid, fallback) {
  const initial = () => {
    const h = readHash();
    if (valid.includes(h)) return h;
    let last = null;
    try { last = localStorage.getItem('gl-tab'); } catch { /* ignore */ }
    return valid.includes(last) ? last : fallback;
  };
  const [route, setRoute] = useState(initial);
  useEffect(() => {
    const onHash = () => { const h = readHash(); if (valid.includes(h)) setRoute(h); };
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

// ─── Keyboard shortcuts ─────────────────────────────────────────────────
// map: { '1': fn, Enter: fn, ' ': fn, r: fn }. Ignored while typing in a field
// or when a modal dialog is open (unless allowInDialog).
export function useHotkeys(map, enabled = true) {
  const ref = useRef(map);
  ref.current = map;
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      const tag = t?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
      if (document.querySelector('dialog[open]')) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const fn = ref.current[key];
      if (!fn) return;
      // let a focused button handle its own Space/Enter activation
      if ((key === ' ' || key === 'Enter') && tag === 'BUTTON') return;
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
