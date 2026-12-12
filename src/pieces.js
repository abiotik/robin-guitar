// ─── "Use it" pieces ────────────────────────────────────────────────────
// One short original backing track per theory course, played in Play-along
// with the scale guide, so what the course taught ends up on the guitar.
// Index i belongs to COURSES[i]. All progressions are written for Robin.

const c = (root, sym = '') => ({ root, sym });

export const PIECES = [
  {
    id: 'letter-walk', name: 'Letter walk', root: 'C', tempo: 72,
    why: 'Uses the seven note letters and the two pairs that are only one fret apart.',
    try: 'Find C on the 3rd fret of the A string. Each bar, move up one letter on that string (C, D, E, F, G, A, B, C) and say its name. E to F and B to C are one fret; the rest are two.',
    bars: [[c('C')], [c('C')], [c('F')], [c('G')], [c('A', 'm')], [c('F')], [c('G')], [c('C')]],
  },
  {
    id: 'scale-song', name: 'First scale song', root: 'G', tempo: 80,
    why: 'Uses the major scale you built with the whole–half pattern.',
    try: 'Play the G major scale up for four bars and back down for four, one note per beat. On the next pass, start each bar on the root of its chord, marked R in the guide.',
    bars: [[c('G')], [c('C')], [c('G')], [c('D')], [c('E', 'm')], [c('C')], [c('D')], [c('G')]],
  },
  {
    id: 'three-notes', name: 'Three notes each', root: 'D', tempo: 76,
    why: 'Uses the triads you spelled: every chord here belongs to D major.',
    try: 'Strum each chord once on beat 1. On the next pass, play only its three notes (1, 3 and 5), one per beat. Switch the guide to Arpeggio to see them.',
    bars: [[c('D')], [c('B', 'm')], [c('G')], [c('A')], [c('D')], [c('B', 'm')], [c('G'), c('A')], [c('D')]],
  },
  {
    id: 'two-five-walk', name: 'Two-five-one walk', root: 'F', tempo: 92,
    why: 'Uses seventh-chord symbols and the ii–V–I, twice in F and once in B♭.',
    try: 'Say each bar’s Roman numeral as it passes: ii, V, I. Then play only the root of each chord on beat 1 and its 7th on beat 3.',
    bars: [[c('G', 'm7')], [c('C', '7')], [c('F', 'maj7')], [c('F', 'maj7')], [c('C', 'm7')], [c('F', '7')], [c('Bb', 'maj7')], [c('Bb', 'maj7')],
      [c('G', 'm7')], [c('C', '7')], [c('F', 'maj7')], [c('G', 'm7'), c('C', '7')]],
  },
  {
    id: 'guide-tone-line', name: 'Guide-tone line', root: 'C', tempo: 96,
    why: 'Uses guide tones and extended chords: ninths and a thirteenth.',
    try: 'Play only the 3rd and 7th of each chord and hold them for the whole bar. Listen to each one stay put or move by a half step into the next chord.',
    bars: [[c('D', 'm9')], [c('G', '13')], [c('C', 'maj9')], [c('A', '7')], [c('D', 'm9')], [c('G', '13')], [c('C', 'maj9')], [c('C', 'maj9')],
      [c('E', 'm7')], [c('A', '7')], [c('D', 'm7'), c('G', '7')], [c('C', 'maj7')]],
  },
];

export const pieceForCourse = (course) => PIECES[course] || null;

// Learn hands a piece to Play-along through this key, read once on arrival.
export const PIECE_HANDOFF = 'gl-play-piece';
export function queuePiece(course) {
  const piece = pieceForCourse(course);
  if (!piece) return;
  try { sessionStorage.setItem(PIECE_HANDOFF, `piece:${piece.id}`); } catch { /* ignore */ }
}
// Read during render (a render can be thrown away while the page loads), so
// the page clears the hand-off once it is on screen.
export function peekQueuedPiece() {
  try {
    const id = sessionStorage.getItem(PIECE_HANDOFF);
    return id && PIECES.some((p) => `piece:${p.id}` === id) ? id : null;
  } catch { return null; }
}
export function clearQueuedPiece() {
  try { sessionStorage.removeItem(PIECE_HANDOFF); } catch { /* ignore */ }
}
