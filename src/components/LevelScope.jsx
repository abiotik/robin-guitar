import React from 'react';

// "Your level" (choices from finished lessons) or "All" for a drill.
export default function LevelScope({ scope, onChange, summary }) {
  return <div className="level-scope">
    <div className="seg" role="group" aria-label="Answer choices">
      <button className={scope === 'level' ? 'active' : ''} aria-pressed={scope === 'level'} onClick={() => onChange('level')}>Your level</button>
      <button className={scope === 'all' ? 'active' : ''} aria-pressed={scope === 'all'} onClick={() => onChange('all')}>All</button>
    </div>
    <p className="muted small-text">{summary}</p>
  </div>;
}
