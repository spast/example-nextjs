export const SAMPLE_RATE = 48000;

/** Low strings let ring together, or one after the other. */
export const PHRASES = {
  // E2, B2, E3, the notes of a power chord.
  chord: [
    { hertz: 82.41, start: 0 },
    { hertz: 123.47, start: 0.012 },
    { hertz: 164.81, start: 0.024 },
  ],
  // E2, G2, A2, E3.
  notes: [
    { hertz: 82.41, start: 0, end: 0.5 },
    { hertz: 98, start: 0.5, end: 1 },
    { hertz: 110, start: 1, end: 1.5 },
    { hertz: 164.81, start: 1.5 },
  ],
};

export type Phrase = keyof typeof PHRASES;

const SECONDS = 2.4;
const FADE_SECONDS = 0.02;

/** A synthetic guitar signal with the given peak voltage. */
export function createGuitarSignal(phrase: Phrase, peak: number) {
  const signal = new Float32Array(Math.round(SECONDS * SAMPLE_RATE));
  for (const note of PHRASES[phrase]) {
    const start = Math.round(note.start * SAMPLE_RATE);
    const end =
      "end" in note && note.end
        ? Math.round(note.end * SAMPLE_RATE)
        : signal.length;
    pluck(signal.subarray(start, end), note.hertz);
  }
  const loudest = signal.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  return signal.map((value) => (value / loudest) * peak);
}

/** Adds a plucked string (Karplus-Strong): a burst of noise in a loop. */
function pluck(target: Float32Array, hertz: number) {
  // The averaging below delays the loop by half a sample.
  const period = SAMPLE_RATE / hertz - 0.5;
  const length = Math.floor(period);
  const fraction = period - length;
  const string = new Float32Array(target.length + length + 2);
  let seed = 1;
  let smooth = 0;
  for (let i = 0; i < length + 2; i++) {
    seed = (seed * 16807) % 2147483647;
    // A pick is not as bright as noise.
    smooth += 0.25 * ((seed / 2147483647) * 2 - 1 - smooth);
    string[i] = smooth;
  }
  const mean =
    string.slice(0, length).reduce((sum, value) => sum + value, 0) / length;
  for (let i = 0; i < length + 2; i++) string[i] -= mean;

  const at = (i: number) =>
    string[i] * (1 - fraction) + (string[i - 1] ?? 0) * fraction;
  for (let i = length + 2; i < string.length; i++) {
    string[i] = 0.4985 * (at(i - length) + at(i - length - 1));
  }
  const fade = FADE_SECONDS * SAMPLE_RATE;
  for (let i = 0; i < target.length; i++) {
    const gain = Math.min(1, (target.length - i) / fade, i / 24);
    target[i] += string[i] * gain;
  }
}
