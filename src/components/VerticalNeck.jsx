import React from 'react';
import { useSettings } from '../settings.js';
import { TUNING_LABELS, dn } from '../theory.js';

export default function VerticalNeck({dots, from, to, solfege, muted, title}) {
  const { settings } = useSettings();
  const strings = settings.leftHanded ? [5,4,3,2,1,0] : [0,1,2,3,4,5];
  const byCell = new Map(dots.map(d => [d.string + '-' + d.fret, d]));
  return <table className="box-neck" aria-label={title}>
    <thead><tr><th scope="col">Fret</th>{strings.map(s => <th key={s} scope="col" aria-label={`String ${6-s}, ${dn(TUNING_LABELS[s],solfege)}`}>{dn(TUNING_LABELS[s], solfege)}{muted.includes(s) && <small aria-label="muted">×</small>}</th>)}</tr></thead>
    <tbody>{Array.from({length:to-from+1}, (_,i) => from+i).map(f => <tr key={f}><th scope="row">{f || 'Open'}</th>{strings.map(s => {
      const d = byCell.get(s+'-'+f);
      return <td key={s}>{d && <span className={d.isRoot ? 'box-root' : ''}>{d.label}</span>}</td>;
    })}</tr>)}</tbody>
  </table>;
}
