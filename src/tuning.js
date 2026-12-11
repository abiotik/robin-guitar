// ─── Tuner reading (no React, no audio): testable ───────────────────────
// Guitar mode measures against the pitch of the target string: the string
// the learner tapped, or the nearest string of the tuning. A string that is
// a semitone low reads 100 cents flat, not "in tune" on the next note down.
// Chromatic mode measures to the nearest semitone, for anything else.
export const IN_TUNE = 5; // cents

export function nearestString(strings, midi) {
  return strings.reduce((best, s, i) => (Math.abs(s - midi) < Math.abs(strings[best] - midi) ? i : best), 0);
}

// midi: the heard pitch as a fractional MIDI number.
// Returns { target (MIDI of what is being tuned to), string (index or null), cents }.
export function tunerReading(midi, { mode = 'guitar', strings, locked = null } = {}) {
  if (mode === 'chromatic' || !strings?.length) {
    const target = Math.round(midi);
    return { target, string: null, cents: Math.round((midi - target) * 100) };
  }
  const string = locked ?? nearestString(strings, midi);
  const target = strings[string];
  return { target, string, cents: Math.round((midi - target) * 100) };
}
