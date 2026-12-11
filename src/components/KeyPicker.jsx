import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { dn } from '../theory.js';
import { usePhone } from '../hooks.js';
import Sheet from './Sheet.jsx';

// Root-note choice. Wide screens: the grid of keys inline. Phones: one
// "Key: A" button that opens the same grid in a sheet, so the page opens on
// the diagram instead of a wall of keys.
// One name per key, as key signatures expect: D♭ (5 flats) rather than C♯
// (7 sharps), and F♯ for the six-sharp/six-flat key. A key already chosen
// under its other name stays listed so it can show as selected.
const OTHER_NAMES = ['C#', 'Gb'];

export default function KeyPicker({ roots, value, onChange, solfege, label = 'Root' }) {
  const phone = usePhone();
  const [open, setOpen] = useState(false);
  const keys = roots.filter((r) => !OTHER_NAMES.includes(r) || r === value);
  const grid = (after) => (
    <div className="seg key-grid" role="group" aria-label={label}>
      {keys.map((r) => (
        <button key={r} className={r === value ? 'active' : ''} aria-pressed={r === value} data-autofocus={after && r === value ? '' : undefined}
          onClick={() => { onChange(r); after?.(); }}>{dn(r, solfege)}</button>
      ))}
    </div>
  );
  if (!phone) return <div className="row key-row"><span className="muted">{label}</span>{grid()}</div>;
  return <div className="row key-row">
    <button className="btn key-btn" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      Key: <b>{dn(value, solfege)}</b> <ChevronDown aria-hidden="true" />
    </button>
    <Sheet open={open} title="Choose a key" onClose={() => setOpen(false)}>{grid(() => setOpen(false))}</Sheet>
  </div>;
}
