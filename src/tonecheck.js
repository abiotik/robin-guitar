// ─── Note-by-note playing check (pure logic, no audio or DOM) ────────────
// Feed it one detected frequency per analysis frame (null = no clear pitch).
// It reports when the player has held the current target note long enough,
// in any octave, and when a different note is held instead.

export const pcOf = (frequency, a4 = 440) => {
  const midi = 69 + 12 * Math.log2(frequency / a4);
  const nearest = Math.round(midi);
  return { pc: ((nearest % 12) + 12) % 12, cents: Math.round((midi - nearest) * 100), midi };
};

// targets: [{ pc, label }]. Options:
//   stableFrames — consecutive matching frames needed (≈80 ms each)
//   toleranceCents — how far from the tempered pitch still counts
export function createToneTracker(targets, { stableFrames = 3, toleranceCents = 40, a4 = 440 } = {}) {
  let index = 0;
  let streakPc = null;
  let streak = 0;
  let reportedWrong = false;
  let needsChange = false; // after a hit, wait until the held note changes

  return {
    get index() { return index; },
    get done() { return index >= targets.length; },
    reset() { index = 0; streakPc = null; streak = 0; reportedWrong = false; needsChange = false; },
    feed(frequency) {
      if (index >= targets.length) return { event: null, index };
      if (!frequency || !Number.isFinite(frequency)) {
        streakPc = null; streak = 0; reportedWrong = false; needsChange = false;
        return { event: null, index };
      }
      const { pc, cents } = pcOf(frequency, a4);
      const inTune = Math.abs(cents) <= toleranceCents;
      if (!inTune) { streakPc = null; streak = 0; return { event: null, index, heardPc: pc, cents }; }
      if (pc === streakPc) streak += 1;
      else { streakPc = pc; streak = 1; reportedWrong = false; needsChange = false; }
      if (needsChange || streak < stableFrames) return { event: null, index, heardPc: pc, cents };
      if (pc === targets[index].pc) {
        const hit = index;
        index += 1;
        needsChange = true; // a ringing note must not also satisfy a repeated target
        return { event: 'hit', index, hit, heardPc: pc, cents };
      }
      if (!reportedWrong) { reportedWrong = true; return { event: 'wrong', index, heardPc: pc, cents }; }
      return { event: null, index, heardPc: pc, cents };
    },
  };
}
