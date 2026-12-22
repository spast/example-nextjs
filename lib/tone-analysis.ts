import {
  CircuitSimulator,
  type Controls,
  type Netlist,
  type Period,
} from "./circuit-simulator";

/** From the low E string to the highest overtones that matter. */
export const TONES = [82, 165, 330, 660, 1300, 2600, 5200];
/** The tone whose waveform and distortion are looked at. */
export const WAVE_TONE = 330;

const STEPS = 120;
const HARMONICS = 25;
const SETTLED = 1e-3;
const MAX_PERIODS = 80;

export type Tone = {
  /** Output level for each of the tones, in decibels. */
  levels: number[];
  /** One period of the output, in volts. */
  wave: number[];
  /** Overtones that the pedal adds, relative to the tone itself. */
  distortion: number;
};

/** Plays one tone after the other through the circuit, with pauses. */
export function* analyzeTone(
  netlist: Netlist,
  controls: Omit<Controls, "frequency">,
): Generator<undefined, Tone> {
  const tone: Tone = { levels: [], wave: [], distortion: 0 };
  const output = netlist.nodes.indexOf(netlist.output);
  for (const frequency of TONES) {
    const simulator = new CircuitSimulator(
      netlist,
      { ...controls, frequency },
      STEPS,
    );
    yield;
    let period: Period;
    let count = 0;
    do {
      period = yield* simulator.runPeriod();
      count++;
    } while (simulator.change > SETTLED && count < MAX_PERIODS);

    const { voltages } = period;
    const wave = Array.from(
      { length: STEPS },
      (_, step) => voltages[step * netlist.nodes.length + output],
    );
    const fundamental = amplitude(wave, 1);
    let overtones = 0;
    for (let n = 2; n <= HARMONICS; n++) overtones += amplitude(wave, n) ** 2;
    const rms = Math.sqrt((fundamental ** 2 + overtones) / 2);
    tone.levels.push(20 * Math.log10(Math.max(rms, 1e-6)));
    if (frequency === WAVE_TONE) {
      tone.wave = wave;
      tone.distortion = Math.sqrt(overtones) / Math.max(fundamental, 1e-6);
    }
  }
  return tone;
}

/** Strength of the n-th harmonic in one period of a signal. */
function amplitude(wave: number[], n: number) {
  let cosine = 0;
  let sine = 0;
  wave.forEach((value, step) => {
    const angle = (2 * Math.PI * n * step) / wave.length;
    cosine += value * Math.cos(angle);
    sine += value * Math.sin(angle);
  });
  return (2 * Math.hypot(cosine, sine)) / wave.length;
}
