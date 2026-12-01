// YIN difference function with cumulative mean normalization. Returns a
// fundamental frequency only when the periodic signal is sufficiently clear.
export function detectPitch(samples, sampleRate) {
  let power = 0;
  for (const x of samples) power += x*x;
  if (Math.sqrt(power / samples.length) < 0.008) return null;
  const min = Math.floor(sampleRate / 1100);
  const max = Math.min(Math.floor(sampleRate / 65), Math.floor(samples.length / 2)-1);
  const diff = new Float32Array(max+1);
  const count = samples.length-max;
  let sum = 0;
  for (let tau=1; tau<=max; tau++) {
    let d=0;
    for (let i=0; i<count; i++) { const delta=samples[i]-samples[i+tau]; d+=delta*delta; }
    sum+=d;
    diff[tau] = sum ? d*tau/sum : 1;
  }
  for (let tau=min; tau<max-1; tau++) {
    if (diff[tau]<0.15) {
      while (tau+1<max && diff[tau+1]<diff[tau]) tau++;
      const a=diff[tau-1], b=diff[tau], c=diff[tau+1];
      const denominator=2*(a-2*b+c);
      const refined=tau+(denominator ? (a-c)/denominator : 0);
      return sampleRate/refined;
    }
  }
  return null;
}
export const midiFrequency = midi => 440*2**((midi-69)/12);
export const noteName = midi => `${['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][((Math.round(midi)%12)+12)%12]}${Math.floor(Math.round(midi)/12)-1}`;
