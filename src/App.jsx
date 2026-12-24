import React, { Suspense, createContext, lazy, useEffect, useRef, useState } from 'react';
import {
  GraduationCap, Dumbbell, BookOpen, Layers, LayoutGrid, Target, Ear, Repeat, Guitar, Timer, BarChart3,
  Settings as SettingsIcon, Gauge, MoreHorizontal, X, Music2,
  Info, Search,
} from 'lucide-react';
import TodayTab, { ChordSession } from './tabs/Today.jsx';
// Learn (the home page) ships in the main file; every other page is its own
// chunk, fetched in idle time after the first screen (see the preload below).
const page = (load) => { const C = lazy(load); C.preload = load; return C; };
const JourneyTab = page(() => import('./tabs/Journey.jsx'));
const TheoryTab = page(() => import('./tabs/Theory.jsx'));
const ReferenceTab = page(() => import('./tabs/Reference.jsx'));
const BoxesTab = page(() => import('./tabs/Boxes.jsx'));
const ChordFinderTab = page(() => import('./tabs/ChordFinder.jsx'));
const DrillTab = page(() => import('./tabs/Drill.jsx'));
const EarTab = page(() => import('./tabs/EarTraining.jsx'));
const TwoFiveOneTab = page(() => import('./tabs/TwoFiveOne.jsx'));
const FretboardTab = page(() => import('./tabs/Fretboard.jsx'));
const MetronomeTab = page(() => import('./tabs/Metronome.jsx'));
const TunerTab = page(() => import('./tabs/Tuner.jsx'));
const ProgressTab = page(() => import('./tabs/Progress.jsx'));
import { stopAll, loadTone } from './audio.js';
import SettingsDialog from './components/SettingsDialog.jsx';
import Sheet from './components/Sheet.jsx';
import Logo from './components/Logo.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Welcome from './components/Welcome.jsx';
import { applyStart } from './start.js';
import { SettingsContext, useSettingsState } from './settings.js';
import { useBackToClose, useHashRoute, useTransportRunning } from './hooks.js';
import { useKeepAwake } from './keepAwake.js';
import { openedFromReminder, reminderSupported, syncReminder } from './reminder.js';
import { Capacitor } from '@capacitor/core';

// The phone app has no tuner and no metronome (the owner's choice); the
// web and desktop versions keep both.
const NATIVE = Capacitor.isNativePlatform();

// Kept for existing components: true when solfège note names are on.
export const SolfegeContext = createContext(false);

// Every page. `parent` is the hub a page is reached from: the hub stays
// highlighted in the navigation while the page is open.
const ALL_TABS = [
  { id: 'today', label: 'Learn', icon: GraduationCap, comp: TodayTab },
  { id: 'journey', label: 'Practice', icon: Dumbbell, comp: JourneyTab },
  { id: 'theory', label: 'Library', icon: BookOpen, comp: TheoryTab },
  { id: 'progress', label: 'Progress', icon: BarChart3, comp: ProgressTab },
  { id: 'session', label: 'Chord session', icon: Music2, comp: ChordSession, parent: 'journey' },
  { id: 'drill', label: 'Chord drill', icon: Target, comp: DrillTab, parent: 'journey' },
  { id: 'ear', label: 'Ear training', icon: Ear, comp: EarTab, parent: 'journey' },
  { id: 'fretboard', label: 'Fretboard notes', icon: Guitar, comp: FretboardTab, parent: 'journey' },
  { id: '251', label: 'ii–V–I', icon: Repeat, comp: TwoFiveOneTab, parent: 'journey' },
  { id: 'reference', label: 'Scales & chords', icon: Layers, comp: ReferenceTab, parent: 'theory' },
  { id: 'boxes', label: 'Boxes & grips', icon: LayoutGrid, comp: BoxesTab, parent: 'theory' },
  { id: 'chords', label: 'Find a chord', icon: Search, comp: ChordFinderTab, parent: 'theory' },
  { id: 'metronome', label: 'Metronome', icon: Timer, comp: MetronomeTab },
  { id: 'tuner', label: 'Tuner', icon: Gauge, comp: TunerTab },
];
const TABS = NATIVE ? ALL_TABS.filter((t) => t.id !== 'tuner' && t.id !== 'metronome') : ALL_TABS;
const byId = (id) => TABS.find((t) => t.id === id);
// Desktop sidebar: one learning home, two hubs, progress, and the tools.
const SIDEBAR = NATIVE
  ? [{ label: null, items: ['today', 'journey', 'theory', 'progress'] }]
  : [
    { label: null, items: ['today', 'journey', 'theory', 'progress'] },
    { label: 'Tools', items: ['metronome', 'tuner'] },
  ];
// Phone "More" sheet: only pages nothing else on the phone links to. The
// practice tools open from Practice and the reference pages from Library
// (both in the bottom bar), so they are not repeated here.
// The phone app has no sheet: Progress sits in its bottom bar instead.
const SHEET = NATIVE ? [] : [
  { label: 'Tools', items: ['metronome'] },
  { label: 'You', items: ['progress'] },
];
// Phone bottom bar: the three learning hubs and the tuner. Practice tools
// (Fretboard, Chord drill …) open from the Practice hub; the metronome
// leads the More sheet.
// In the phone app, which has no tools, Progress takes the tuner's place.
const BOTTOM = ['today', 'journey', 'theory', NATIVE ? 'progress' : 'tuner'];
// Pages that were removed: old links and the last saved page open these instead.
// Play-along (#/prog) was removed in 4.2.8.
const MOVED = NATIVE ? { prog: 'journey', tuner: 'today', metronome: 'today' } : { prog: 'journey' };

// While a page chunk loads: nothing for 300 ms (no flicker), then a quiet line.
function PageLoading() {
  const [show, setShow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShow(true), 300); return () => clearTimeout(t); }, []);
  return show ? <p className="muted page-loading" role="status">Loading this page…</p> : null;
}

export default function App() {
  const { settings, update } = useSettingsState();
  const [tab, navigateRaw] = useHashRoute(TABS.map((t) => t.id), 'today', MOVED);
  const hub = byId(tab)?.parent || tab; // highlighted in the navigation
  // A first visit through a direct link to a tool (#/tuner) opens that tool;
  // the starting choices wait until the learner opens Learn.
  const [directLink] = useState(() => tab !== 'today'); // opened on a page other than Learn
  const [choosingStart, setChoosingStart] = useState(false);
  const showWelcome = choosingStart || (!settings.welcomed && !(directLink && tab !== 'today'));
  const [moreOpen, setMoreOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [audioFallback, setAudioFallback] = useState('');
  const [loadingSounds, setLoadingSounds] = useState('');
  const mainRef = useRef(null);
  // After the first screen: fetch the other pages while the phone is idle,
  // so later taps are instant.
  useEffect(() => {
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const id = idle(() => { TABS.forEach((t) => t.comp.preload?.().catch(() => {})); }, { timeout: 4000 });
    // The sound engine creates an audio context when it loads, which browsers
    // allow only after a tap: load it on the first tap or key press.
    const warm = () => { loadTone().catch(() => {}); };
    window.addEventListener('pointerdown', warm, { once: true });
    window.addEventListener('keydown', warm, { once: true });
    return () => { cancel(id); window.removeEventListener('pointerdown', warm); window.removeEventListener('keydown', warm); };
  }, []);

  // Back closes Settings before it changes the page (the More sheet's Sheet does the same).
  useBackToClose(settingsOpen, () => setSettingsOpen(false));
  // A page chosen in the More sheet replaces the sheet's history entry, so
  // Back from that page returns to the page under the sheet.
  const pendingNav = useRef(null);
  useEffect(() => {
    const onPop = () => { const id = pendingNav.current; pendingNav.current = null; if (id) navigateRaw(id); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [navigateRaw]);
  // Metronome and backing tracks: hands are on the guitar.
  useKeepAwake(useTransportRunning());

  // Instrument samples: a status after 150 ms, so fast loads show nothing.
  useEffect(() => {
    const pending = new Set(); let timer;
    const NAMES = { guitar: 'guitar', nylon: 'nylon guitar', piano: 'piano', bass: 'bass' };
    const onLoad = (e) => {
      const { name, on } = e.detail || {};
      if (on) pending.add(name); else pending.delete(name);
      clearTimeout(timer);
      if (!pending.size) { setLoadingSounds(''); return; }
      timer = setTimeout(() => setLoadingSounds([...pending].map((n) => NAMES[n] || n).join(' and ')), 150);
    };
    window.addEventListener('gl-audio-loading', onLoad);
    return () => { window.removeEventListener('gl-audio-loading', onLoad); clearTimeout(timer); };
  }, []);

  useEffect(() => {
    const onError = () => setStorageError(true);
    const onFb = (e) => setAudioFallback(e.detail || 'guitar');
    const unavailable = () => setAudioFallback('unavailable');
    window.addEventListener('audio-unavailable', unavailable);
    window.addEventListener('gl-storage-error', onError);
    window.addEventListener('audio-fallback', onFb);
    return () => { window.removeEventListener('gl-storage-error', onError); window.removeEventListener('audio-fallback', onFb); window.removeEventListener('audio-unavailable', unavailable); };
  }, []);

  // New page: stop sound, scroll to the top and move focus to the heading.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    stopAll();
    mainRef.current?.scrollTo?.(0, 0);
    window.scrollTo(0, 0);
    // Pages load on demand: wait for the heading if it is not there yet.
    const focusHeading = () => {
      const h = mainRef.current?.querySelector('h1');
      if (!h) return false;
      h.tabIndex = -1; h.focus({ preventScroll: true });
      return true;
    };
    if (focusHeading() || !mainRef.current) return undefined;
    const obs = new MutationObserver(() => { if (focusHeading()) obs.disconnect(); });
    obs.observe(mainRef.current, { childList: true, subtree: true });
    const t = setTimeout(() => obs.disconnect(), 5000);
    return () => { obs.disconnect(); clearTimeout(t); };
  }, [tab, showWelcome]);

  const navigate = (id) => {
    if (moreOpen && window.history.state?.overlay) { pendingNav.current = id; setMoreOpen(false); return; }
    setMoreOpen(false); navigateRaw(id);
  };
  const active = TABS.find((t) => t.id === tab) || TABS[0];
  const Comp = active.comp;

  // Daily reminder (Android): keep its text and last practice day current,
  // and open Learn when the app was opened from the notification.
  const reminderOn = !!settings.reminder?.on;
  useEffect(() => {
    if (!reminderSupported()) return undefined;
    const check = () => { if (document.visibilityState === 'visible') openedFromReminder().then((yes) => { if (yes) navigateRaw('today'); }); };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!reminderOn) return undefined;
    syncReminder();
    window.addEventListener('gl-data-change', syncReminder);
    return () => window.removeEventListener('gl-data-change', syncReminder);
  }, [reminderOn]);

  useEffect(() => {
    document.title = showWelcome ? 'Welcome · Robin Guitar'
      : active.id === 'today' ? 'Robin Guitar — Free Guitar Theory App' : `${active.label} · Robin Guitar`;
  }, [active, showWelcome]);

  const navGroup = (g, highlight) => (
    <div className="nav-group" key={g.label || 'main'}>
      {g.label && <div className="nav-group-label">{g.label}</div>}
      {g.items.map((id) => {
        const t = byId(id); const Icon = t.icon;
        const on = id === tab || (highlight && id === hub);
        return (
          <button key={id} aria-current={id === tab ? 'page' : on ? 'true' : undefined}
            className={on ? 'active' : ''} onClick={() => navigate(id)}>
            <Icon aria-hidden="true" /> <span className="label">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
  const navList = (groups, highlight) => (
    <nav className="nav" aria-label="Main navigation">
      {groups.map((g) => navGroup(g, highlight))}
    </nav>
  );

  // First launch: one full screen with the starting choices, no navigation.
  if (showWelcome) {
    return (
      <SettingsContext.Provider value={{ settings, update }}>
        <Welcome onCancel={choosingStart ? () => setChoosingStart(false) : undefined} onChoose={(choice) => {
          setChoosingStart(false);
          applyStart(choice);
          update({ welcomed: true });
          navigateRaw('today');
        }} />
      </SettingsContext.Provider>
    );
  }

  return (
    <SettingsContext.Provider value={{ settings, update }}>
      <SolfegeContext.Provider value={settings.solfege}>
        <div className="app">
          <a className="skip-link" href="#main-content" onClick={(e) => { e.preventDefault(); const h = mainRef.current?.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus(); } }}>Skip to content</a>

          <aside className="sidebar" aria-label="Sidebar">
            <div className="brand"><Logo /> <span>Robin Guitar<small>guitar theory · practice</small></span></div>
            {navList(SIDEBAR, true)}
            <a className="nav-settings about-link" href="./about.html" aria-label="About Robin Guitar" title="About Robin Guitar"><Info aria-hidden="true" /> <span className="label">About Robin Guitar</span></a>
            <button className="nav-settings" onClick={() => setSettingsOpen(true)}><SettingsIcon aria-hidden="true" /> <span className="label">Settings</span></button>
          </aside>

          <main className="main" id="main-content" ref={mainRef}>
            {/* Phones: no brand bar. Settings sits beside the page title. */}
            <button className="icon-btn page-settings" aria-label="Open settings" data-tip="Open settings" onClick={() => setSettingsOpen(true)}><SettingsIcon aria-hidden="true" /></button>
            {audioFallback && (
              <div className="banner warn" role="alert">
                {audioFallback === 'unavailable'
                  ? 'Audio couldn’t start. Check your connection and reload the app if the problem continues.'
                  : `The ${audioFallback} sound couldn’t load. Robin will use another sound for now.`}
                <button className="icon-btn" aria-label="Dismiss message" data-tip="Dismiss message" onClick={() => setAudioFallback('')}><X aria-hidden="true" /></button>
              </div>
            )}
            {storageError && <div className="banner warn" role="alert">Some answers are only in memory. Export a backup from Progress before closing or reloading the app.</div>}
            <ErrorBoundary resetKey={active.id}>
              <Suspense fallback={<PageLoading />}><Comp key={active.id} onNavigate={navigate} /></Suspense>
            </ErrorBoundary>
          </main>

          <nav className="bottom-nav" aria-label="Quick navigation">
            {BOTTOM.map((id) => {
              const t = byId(id); const Icon = t.icon;
              const on = !moreOpen && (tab === id || (hub === id && !BOTTOM.includes(tab)));
              return (
                <button key={id} className={on ? 'active' : ''} aria-current={tab === id ? 'page' : on ? 'true' : undefined} onClick={() => navigate(id)}>
                  <Icon aria-hidden="true" /><span>{t.label}</span>
                </button>
              );
            })}
            {SHEET.length > 0 && (
              <button className={moreOpen || !BOTTOM.includes(hub) ? 'active' : ''} aria-expanded={moreOpen} aria-controls="more-sheet" onClick={() => setMoreOpen(!moreOpen)}>
                <MoreHorizontal aria-hidden="true" /><span>More</span>
              </button>
            )}
          </nav>
          {/* The shared Sheet: a modal dialog that keeps focus inside, closes on
              Escape and Back, and returns focus to the More button. */}
          {SHEET.length > 0 && (
            <Sheet id="more-sheet" className="more-sheet" open={moreOpen} title="All sections" onClose={() => setMoreOpen(false)}>
              {navList(SHEET, false)}
            </Sheet>
          )}
          {loadingSounds && <div className="audio-loading" role="status"><span className="spinner" aria-hidden="true" /> Loading {loadingSounds} sounds…</div>}
          <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)}
            onStart={() => { setSettingsOpen(false); setChoosingStart(true); }} />
        </div>
      </SolfegeContext.Provider>
    </SettingsContext.Provider>
  );
}
