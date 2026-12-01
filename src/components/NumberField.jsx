import React, { useEffect, useState } from 'react';

// Number input that lets you type freely and only applies a valid value
// on Enter or when the field loses focus (out-of-range values are clamped).
export default function NumberField({ value, min, max, onChange, step = 1, ...rest }) {
  const [text, setText] = useState(String(value));
  useEffect(() => { setText(String(value)); }, [value]);
  const commit = () => {
    const n = Number(text);
    if (text.trim() === '' || !Number.isFinite(n)) { setText(String(value)); return; }
    const v = Math.min(max, Math.max(min, Math.round(n / step) * step));
    setText(String(v));
    if (v !== value) onChange(v);
  };
  return (
    <input type="number" inputMode="numeric" min={min} max={max} step={step} value={text}
      onChange={(e) => setText(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') { commit(); e.currentTarget.blur(); } }} {...rest} />
  );
}
