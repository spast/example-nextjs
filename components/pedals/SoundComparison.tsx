import { useEffect, useRef, useState } from "react";
import { IconPlay } from "@/components/icons/Play";
import { ChipGroup } from "@/components/pedals/SimulationControls";
import { applyMods, type Mod } from "@/config/mods";
import type { SimulatedCircuit } from "@/config/simulations";
import { CircuitSimulator, type Controls } from "@/lib/circuit-simulator";
import {
  createGuitarSignal,
  type Phrase,
  SAMPLE_RATE,
} from "@/lib/guitar-sound";

/** Leaves some of a frame to the rest of the page. */
const MILLISECONDS_PER_FRAME = 12;

const PHRASES: { label: string; phrase: Phrase }[] = [
  { label: "Powerchord", phrase: "chord" },
  { label: "Einzelne Töne", phrase: "notes" },
];

// A guitar speaker hardly plays anything beyond this range.
const SPEAKER = { lowest: 75, highest: 5000 };
const PEAK_GAIN = 0.6;

type Version = "original" | "modded";
type Sounds = Record<Version, Float32Array<ArrayBuffer>>;

type Props = {
  circuit: SimulatedCircuit;
  mods: Mod[];
  /** Controls without the frequency, as JSON. */
  controls: string;
};

/** Plays a synthetic guitar through the original and the modded circuit. */
export function SoundComparison({ circuit, mods, controls }: Props) {
  const [phrase, setPhrase] = useState<Phrase>("chord");
  const [playing, setPlaying] = useState<Version | null>(null);
  /** From 0 to 1 while calculating. */
  const [progress, setProgress] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const context = useRef<AudioContext | null>(null);
  const source = useRef<AudioBufferSourceNode | null>(null);
  const frame = useRef(0);
  const cache = useRef(new Map<string, Float32Array<ArrayBuffer>>());

  function stop() {
    cancelAnimationFrame(frame.current);
    if (source.current) source.current.onended = null;
    source.current?.stop();
    source.current = null;
    setPlaying(null);
    setProgress(null);
  }

  // Other mods or another phrase make the current sound outdated.
  useEffect(() => stop, [mods, phrase]);
  useEffect(
    () => () => {
      context.current?.close();
      context.current = null;
    },
    [],
  );

  function* render(): Generator<number, Sounds> {
    const parsed: Omit<Controls, "frequency"> = JSON.parse(controls);
    const signal = createGuitarSignal(phrase, parsed.amplitude);
    const versions = [
      { key: phrase, netlist: circuit },
      {
        key: [phrase, ...mods.map(({ summary }) => summary)].join(),
        netlist: applyMods(circuit, mods),
      },
    ];
    const sounds: Float32Array<ArrayBuffer>[] = [];
    const missing = versions.filter(({ key }) => !cache.current.has(key));
    let done = 0;
    for (const { key, netlist } of versions) {
      let sound = cache.current.get(key);
      if (!sound) {
        const simulator = new CircuitSimulator(netlist, {
          ...parsed,
          frequency: 1,
        });
        const run = simulator.runSignal(signal, SAMPLE_RATE);
        let result = run.next();
        while (!result.done) {
          yield (done + result.value) / missing.length;
          result = run.next();
        }
        sound = result.value;
        cache.current.set(key, sound);
        done++;
      }
      sounds.push(sound);
    }
    return { original: sounds[0], modded: sounds[1] };
  }

  function play(version: Version) {
    const wasPlaying = playing === version;
    stop();
    if (wasPlaying) return;
    setFailed(false);
    // Browsers only allow sound that starts with a click.
    context.current ??= new AudioContext();
    context.current.resume();
    const run = render();
    let shown = -1;

    function work() {
      const end = performance.now() + MILLISECONDS_PER_FRAME;
      try {
        while (performance.now() < end) {
          const { done, value } = run.next();
          if (done) {
            setProgress(null);
            start(version, value);
            return;
          }
          const percent = Math.floor(value * 100);
          if (percent !== shown) {
            shown = percent;
            setProgress(value);
          }
        }
      } catch {
        setProgress(null);
        setFailed(true);
        return;
      }
      frame.current = requestAnimationFrame(work);
    }
    work();
  }

  function start(version: Version, sounds: Sounds) {
    const audio = context.current;
    if (!audio) return;
    const sound = sounds[version];
    const buffer = audio.createBuffer(1, sound.length, SAMPLE_RATE);
    buffer.copyToChannel(sound, 0);
    const node = audio.createBufferSource();
    node.buffer = buffer;
    const low = audio.createBiquadFilter();
    low.type = "highpass";
    low.frequency.value = SPEAKER.lowest;
    const high = audio.createBiquadFilter();
    high.type = "lowpass";
    high.frequency.value = SPEAKER.highest;
    const gain = audio.createGain();
    // The same for both, so that differences in loudness stay audible.
    gain.gain.value =
      PEAK_GAIN / Math.max(peak(sounds.original), peak(sounds.modded), 1e-3);
    node.connect(low).connect(high).connect(gain).connect(audio.destination);
    node.onended = () => {
      source.current = null;
      setPlaying(null);
    };
    node.start();
    source.current = node;
    setPlaying(version);
  }

  const buttons: { version: Version; label: string }[] = [
    { version: "original", label: "Original" },
    { version: "modded", label: "Mit Umbau" },
  ];

  return (
    <div className="sound-comparison">
      <ChipGroup
        label="Anhören"
        options={PHRASES.map(({ label }) => label)}
        selected={PHRASES.findIndex((option) => option.phrase === phrase)}
        onSelect={(index) => setPhrase(PHRASES[index].phrase)}
      />
      <div className="sound-buttons">
        {buttons.map(({ version, label }) => (
          <button
            key={version}
            type="button"
            className="sound-button"
            aria-pressed={playing === version}
            disabled={
              progress !== null || (version === "modded" && mods.length === 0)
            }
            onClick={() => play(version)}
          >
            {playing === version ? (
              <span className="sound-stop" />
            ) : (
              <IconPlay />
            )}
            {label}
          </button>
        ))}
      </div>
      {progress !== null && (
        <progress className="sound-progress" value={progress} />
      )}
      <p className="pedal-caption" role="status">
        {failed
          ? "Der Klang konnte nicht berechnet werden."
          : progress !== null
            ? "Rechnet den Klang aus. Das dauert ein paar Sekunden …"
            : "Künstliche Gitarre, durch die simulierte Schaltung gerechnet. Über einen vereinfachten Gitarrenlautsprecher, mit derselben Verstärkung für beide."}
      </p>
    </div>
  );
}

function peak(sound: Float32Array) {
  return sound.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
}
