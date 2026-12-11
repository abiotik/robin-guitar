import React from 'react';
import { statChips } from '../stats.js';

// A drill's running stats, showing only numbers that mean something yet.
export default function StatLine({ stats }) {
  const c = statChips(stats);
  if (!c.total) return null;
  return (
    <div className="statline">
      {c.streak !== null && <span className="chip accent">{c.streak} in a row</span>}
      {c.best !== null && <span className="chip amber">best {c.best}</span>}
      <span className="chip">{c.accuracy !== null ? `${c.accuracy}% · ` : ''}{c.total} answered</span>
    </div>
  );
}
