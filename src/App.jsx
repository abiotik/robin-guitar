import React, { createContext, useEffect, useRef, useState } from 'react';
import {
  Sun, Route, BookOpen, Layers, LayoutGrid, Target, Ear, Repeat, ListMusic, Guitar, Timer, BarChart3,
  Settings as SettingsIcon, Gauge, MoreHorizontal, X,
} from 'lucide-react';
import TodayTab from './tabs/Today.jsx';
import JourneyTab from './tabs/Journey.jsx';
import TheoryTab from './tabs/Theory.jsx';
import ReferenceTab from './tabs/Reference.jsx';
import BoxesTab from './tabs/Boxes.jsx';
import DrillTab from './tabs/Drill.jsx';
import EarTab from './tabs/EarTraining.jsx';
import TwoFiveOneTab from './tabs/TwoFiveOne.jsx';
import ProgressionsTab from './tabs/Progressions.jsx';
import FretboardTab from './tabs/Fretboard.jsx';
import MetronomeTab from './tabs/Metronome.jsx';
import TunerTab from './tabs/Tuner.jsx';
import ProgressTab from './tabs/Progress.jsx';
import { stopAll } from './audio.js';
import PracticeWidget from './components/PracticeWidget.jsx';
import SettingsDialog from './components/SettingsDialog.jsx';
import Logo from './components/Logo.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Welcome from './components/Welcome.jsx';
import { applyStart } from './start.js';
import { SettingsContext, useSettingsState } from './settings.js';
import { useHashRoute, useTransportRunning } from './hooks.js';
import { useKeepAwake } from './keepAwake.js';

// Kept for existing components: true when solfège note names are on.
export const SolfegeContext = createContext(false);

const GROUPS = [
  { label: 'Practice', items: [
    { id: 'today', label: 'Today', icon: Sun, comp: TodayTab },
    { id: 'journey', label: 'Journey', icon: Route, comp: JourneyTab },
    { id: 'progress', label: 'Progress', icon: BarChart3, comp: ProgressTab },
  ] },
  { label: 'Learn', items: [
    { id: 'theory', label: 'Theory', icon: BookOpen, comp: TheoryTab },
    { id: 'reference', label: 'Scales & chords', icon: Layers, comp: ReferenceTab },
    { id: 'boxes', label: 'Boxes & grips', icon: LayoutGrid, comp: BoxesTab },
  ] },
  { label: 'Train', items: [
    { id: 'drill', label: 'Chord drill', icon: Target, comp: DrillTab },
    { id: 'ear', label: 'Ear training', icon: Ear, comp: EarTab },
    { id: 'fretboard', label: 'Fretboard notes', icon: Guitar, comp: FretboardTab },
    { id: '251', label: 'ii–V–I', icon: Repeat, comp: TwoFiveOneTab },
  ] },
  { label: 'Play', items: [
    { id: 'prog', label: 'Play-along', icon: ListMusic, comp: ProgressionsTab },
    { id: 'metronome', label: 'Metronome', icon: Timer, comp: MetronomeTab },
    { id: 'tuner', label: 'Tuner', icon: Gauge, comp: TunerTab },
  ] },
];
const TABS = GROUPS.flatMap((g) => g.items);
// Phone bottom bar: the learning sections. Play-along, Tuner and the rest
// are in More. Short labels so six items fit a 360px-wide phone.
const BOTTOM = ['today', 'journey', 'fretboard', 'theory', 'drill'];
const SHORT = { fretboard: 'Fretboard', drill: 'Chords' };

export default function App() {
  const { settings, update } = useSettingsState();
  const [tab, navigateRaw] = useHashRoute(TABS.map((t) => t.id), 'today');
  const [moreOpen, setMoreOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [audioFallback, setAudioFallback] = useState('');
  const mainRef = useRef(null);
  const moreBtnRef = useRef(null);
  const sheetRef = useRef(null);
  // Metronome, play-along and backing tracks: hands are on the guitar.
  useKeepAwake(useTransportRunning());

  // More sheet behaves like a dialog: focus moves in, Escape closes it and
  // returns focus to the More button.
  useEffect(() => {
    if (!moreOpen) return undefined;
    sheetRef.current?.querySelector('button')?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); setMoreOpen(false); moreBtnRef.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  useEffect(() => {
    const onError = () => setStorageError(true);
    const onFb = (e) => setAudioFallback(e.detail || 'guitar');
    window.addEventListener('gl-storage-error', onError);
    window.addEventListener('audio-fallback', onFb);
    return () => { window.removeEventListener('gl-storage-error', onError); window.removeEventListener('audio-fallback', onFb); };
  }, []);

  // New page: stop sound, scroll to the top and move focus to the heading.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    stopAll();
    mainRef.current?.scrollTo?.(0, 0);
    window.scrollTo(0, 0);
    const h = mainRef.current?.querySelector('h1');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }, [tab]);

  const navigate = (id) => { setMoreOpen(false); navigateRaw(id); };
  const active = TABS.find((t) => t.id === tab) || TABS[0];
  const Comp = active.comp;

  useEffect(() => { document.title = settings.welcomed ? `${active.label} · Robin Guitar` : 'Welcome · Robin Guitar'; }, [active, settings.welcomed]);

  const navGroup = (g) => (
    <div className="nav-group" key={g.label}>
      <div className="nav-group-label">{g.label}</div>
      {g.items.map((t) => {
        const Icon = t.icon;
        return (
          <button key={t.id} title={t.label} aria-current={t.id === tab ? 'page' : undefined}
            className={t.id === tab ? 'active' : ''} onClick={() => navigate(t.id)}>
            <Icon aria-hidden="true" /> <span className="label">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
  const navList = () => (
    <nav className="nav" aria-label="Main navigation">
      {GROUPS.map(navGroup)}
    </nav>
  );

  // First launch: one full screen with the starting choices, no navigation.
  if (!settings.welcomed) {
    return (
      <SettingsContext.Provider value={{ settings, update }}>
        <Welcome onChoose={(choice) => {
          applyStart(choice);
          update({ welcomed: true, practiceTrack: 'basics' });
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
          <header className="mobile-header">
            <span className="brand-inline"><Logo /> Robin Guitar</span>
            <button className="icon-btn" aria-label="Settings" onClick={() => setSettingsOpen(true)}><SettingsIcon /></button>
          </header>

          <aside className="sidebar" aria-label="Sidebar">
            <div className="brand"><Logo /> <span>Robin Guitar<small>jazz guitar · practice</small></span></div>
            {navList()}
            <PracticeWidget />
            <button className="nav-settings" onClick={() => setSettingsOpen(true)}><SettingsIcon aria-hidden="true" /> <span className="label">Settings</span></button>
          </aside>

          <main className="main" id="main-content" ref={mainRef}>
            {audioFallback && (
              <div className="banner warn" role="alert">
                The {audioFallback} sound could not load, so a simpler substitute sound plays instead. Restart the app to try again.
                <button className="icon-btn" aria-label="Dismiss" onClick={() => setAudioFallback('')}><X /></button>
              </div>
            )}
            {storageError && <div className="banner warn" role="alert">Progress could not be saved. Free some device storage, then export a backup from Progress.</div>}
            <ErrorBoundary resetKey={active.id}
              onReset={active.id === 'today' ? () => { try { localStorage.removeItem('gl-daily-v1'); } catch { /* ignore */ } } : undefined}
              resetLabel="End today’s session">
              <Comp key={active.id} onNavigate={navigate} />
            </ErrorBoundary>
          </main>

          <nav className="bottom-nav" aria-label="Quick navigation">
            {BOTTOM.map((id) => {
              const t = TABS.find((x) => x.id === id); const Icon = t.icon;
              return (
                <button key={id} className={tab === id ? 'active' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => navigate(id)}
                  aria-label={SHORT[id] && t.label.startsWith(SHORT[id]) ? t.label : undefined}>
                  <Icon aria-hidden="true" /><span>{SHORT[id] || t.label}</span>
                </button>
              );
            })}
            <button ref={moreBtnRef} className={moreOpen || !BOTTOM.includes(tab) ? 'active' : ''} aria-expanded={moreOpen} aria-controls="more-sheet" onClick={() => setMoreOpen(!moreOpen)}>
              <MoreHorizontal aria-hidden="true" /><span>More</span>
            </button>
          </nav>
          {moreOpen && (
            <div className="sheet-backdrop" onClick={() => setMoreOpen(false)}>
              <div className="sheet" id="more-sheet" ref={sheetRef} role="dialog" aria-modal="true" aria-label="All sections" onClick={(e) => e.stopPropagation()}>
                {navList()}
                <PracticeWidget />
              </div>
            </div>
          )}
          <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
        </div>
      </SolfegeContext.Provider>
    </SettingsContext.Provider>
  );
}
