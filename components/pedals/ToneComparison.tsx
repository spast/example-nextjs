import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ChipGroup,
  Knob,
  VOLUMES,
} from "@/components/pedals/SimulationControls";
import { SoundComparison } from "@/components/pedals/SoundComparison";
import { turnToShare } from "@/config/boards";
import type { Simulation } from "@/config/simulations";
import type { Netlist } from "@/lib/circuit-simulator";
import { analyzeTone, TONES, type Tone, WAVE_TONE } from "@/lib/tone-analysis";

/** Leaves some of a frame to the rest of the page. */
const MILLISECONDS_PER_FRAME = 9;

const WIDTH = 330;
const LEFT = 34;
const RIGHT = 322;
const LEVELS_HEIGHT = 150;
const WAVE_HEIGHT = 110;

// Averages of the levels at these positions in TONES.
const BANDS = [
  { label: "Bass", tones: [0, 1] },
  { label: "Mitten", tones: [2, 3, 4] },
  { label: "Höhen", tones: [5, 6] },
];

type Comparison = { before: Tone; after: Tone };

type Props<Circuit extends Netlist> = Pick<Simulation, "knobs" | "switches"> & {
  title: string;
  /** Names of the two circuits. */
  labels: { before: string; after: string };
  /** What the second circuit is compared to, for example "dem Original". */
  reference: string;
  load: () => Promise<Circuit>;
  /** Returns the second circuit. Null if there is none yet. */
  change: ((circuit: Circuit) => Netlist) | null;
};

/** Compares two circuits. `load` and `change` have to be kept. */
export function ToneComparison<Circuit extends Netlist>({
  title,
  labels,
  reference,
  load,
  change,
  knobs,
  switches,
}: Props<Circuit>) {
  const [circuit, setCircuit] = useState<Circuit | null>(null);
  const [turns, setTurns] = useState<Record<string, number>>({});
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [volts, setVolts] = useState(VOLUMES[1].volts);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [status, setStatus] = useState<"busy" | "ready" | "failed">("busy");
  const [touched, setTouched] = useState<number | null>(null);
  const changed = useMemo(
    () => circuit && change && change(circuit),
    [circuit, change],
  );
  // The original only changes with the controls.
  const original = useRef<{ key: string; tone: Tone } | null>(null);

  const key = JSON.stringify({
    pots: Object.fromEntries(
      knobs.map(({ element, taper, start = 50 }) => [
        element,
        turnToShare(turns[element] ?? start, taper) / 100,
      ]),
    ),
    switches: Object.fromEntries(
      switches.map(({ element, choices: options }) => [
        element,
        (options[choices[element]] ?? options[0]).pin,
      ]),
    ),
    amplitude: volts,
  });

  useEffect(() => {
    let cancelled = false;
    load().then(
      (loaded) => !cancelled && setCircuit(loaded),
      () => !cancelled && setStatus("failed"),
    );
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    if (!circuit) return;
    setStatus("busy");
    const run = compare(circuit);
    let frame = requestAnimationFrame(work);

    function* compare(source: Netlist) {
      const controls = JSON.parse(key);
      if (original.current?.key !== key) {
        const tone = yield* analyzeTone(source, controls);
        original.current = { key, tone };
      }
      const before = original.current.tone;
      const after = changed ? yield* analyzeTone(changed, controls) : before;
      return { before, after };
    }

    function work() {
      const end = performance.now() + MILLISECONDS_PER_FRAME;
      try {
        while (performance.now() < end) {
          const { done, value } = run.next();
          if (done) {
            setComparison(value);
            setStatus("ready");
            return;
          }
        }
      } catch {
        setStatus("failed");
        return;
      }
      frame = requestAnimationFrame(work);
    }

    return () => cancelAnimationFrame(frame);
  }, [circuit, key, changed]);

  return (
    <section
      className="pedal-card simulation-card"
      aria-busy={status === "busy"}
    >
      <h2 className="pedal-heading-small">{title}</h2>
      {comparison && (
        <>
          <div className="mod-legend">
            <span>
              <svg viewBox="0 0 24 4" aria-hidden="true">
                <path className="mod-line-before" d="M1 2H23" />
              </svg>
              {labels.before}
            </span>
            <span>
              <svg viewBox="0 0 24 4" aria-hidden="true">
                <path className="mod-line-after" d="M1 2H23" />
              </svg>
              {labels.after}
              {!change && " (noch keiner gewählt)"}
            </span>
          </div>
          <LevelChart
            {...comparison}
            reference={reference}
            touched={touched}
            onTouched={setTouched}
          />
          <WaveChart {...comparison} />
          <ComparisonTable {...comparison} />
        </>
      )}
      <p className="pedal-caption" role="status">
        {status === "failed"
          ? "Der Vergleich konnte nicht berechnet werden."
          : status === "busy"
            ? "Rechnet …"
            : "1 dB hörst du kaum, 3 dB deutlich."}
      </p>
      {circuit && (
        // Everything calculated in there belongs to these controls.
        <SoundComparison
          key={key}
          before={circuit}
          after={changed}
          labels={labels}
          controls={key}
        />
      )}
      {knobs.map(({ element, label, start = 50 }) => (
        <Knob
          key={element}
          label={label}
          value={turns[element] ?? start}
          onChange={(value) => setTurns({ ...turns, [element]: value })}
        />
      ))}
      {switches.map(({ element, label, choices: options }) => (
        <ChipGroup
          key={element}
          label={label}
          options={options.map((option) => option.label)}
          selected={choices[element] ?? 0}
          onSelect={(index) => setChoices({ ...choices, [element]: index })}
        />
      ))}
      <ChipGroup
        label="Anschlag"
        options={VOLUMES.map(({ label }) => label)}
        selected={VOLUMES.findIndex((option) => option.volts === volts)}
        onSelect={(index) => setVolts(VOLUMES[index].volts)}
      />
    </section>
  );
}

type LevelChartProps = Comparison & {
  reference: string;
  touched: number | null;
  onTouched: (tone: number | null) => void;
};

/** Levels relative to the loudest tone of the original. */
function LevelChart({
  before,
  after,
  reference,
  touched,
  onTouched,
}: LevelChartProps) {
  const loudest = Math.max(...before.levels);
  const all = [...before.levels, ...after.levels].map((l) => l - loudest);
  const top = Math.ceil(Math.max(...all) / 5) * 5;
  const bottom = Math.min(top - 15, Math.floor(Math.min(...all) / 5) * 5);
  const interval = top - bottom > 30 ? 10 : 5;
  const lines: number[] = [];
  for (let level = top; level >= bottom; level -= interval) lines.push(level);
  const x = (index: number) =>
    LEFT + 8 + (index / (TONES.length - 1)) * (RIGHT - LEFT - 16);
  const y = (level: number) =>
    10 + ((top - level) / (top - bottom)) * (LEVELS_HEIGHT - 34);
  const line = ({ levels }: Tone) =>
    levels
      .map((level, i) => `${i ? "L" : "M"}${x(i)} ${y(level - loudest)}`)
      .join("");

  function touch({ currentTarget, clientX }: PointerEvent<SVGSVGElement>) {
    const box = currentTarget.getBoundingClientRect();
    const position = ((clientX - box.left) / box.width) * WIDTH;
    const index = Math.round((position - x(0)) / (x(1) - x(0)));
    onTouched(Math.min(TONES.length - 1, Math.max(0, index)));
  }

  return (
    <figure className="simulation-field">
      <figcaption className="pedal-label">
        Lautstärke je Tonhöhe in dB
      </figcaption>
      <svg
        className="mod-chart"
        viewBox={`0 0 ${WIDTH} ${LEVELS_HEIGHT}`}
        role="img"
        aria-label="Lautstärke je Tonhöhe, Zahlen in der Tabelle darunter"
        onPointerDown={touch}
        onPointerMove={touch}
        onPointerLeave={() => onTouched(null)}
      >
        {lines.map((level) => (
          <g key={level}>
            <path
              className="mod-chart-grid"
              d={`M${LEFT} ${y(level)}H${RIGHT}`}
            />
            <text x={LEFT - 6} y={y(level) + 4} textAnchor="end">
              {level}
            </text>
          </g>
        ))}
        {TONES.map((hertz, index) => (
          <text
            key={hertz}
            x={x(index)}
            y={LEVELS_HEIGHT - 4}
            textAnchor="middle"
          >
            {formatHertz(hertz)}
          </text>
        ))}
        {touched !== null && (
          <path
            className="mod-chart-grid"
            d={`M${x(touched)} 10V${LEVELS_HEIGHT - 24}`}
          />
        )}
        <path className="mod-line-after" d={line(after)} />
        <path className="mod-line-before" d={line(before)} />
      </svg>
      <span className="pedal-caption" aria-live="polite">
        {touched === null
          ? "Tippe in die Kurve für genaue Werte."
          : `${formatHertz(TONES[touched])}: ${formatChange(after.levels[touched] - before.levels[touched])} gegenüber ${reference}`}
      </span>
    </figure>
  );
}

function WaveChart({ before, after }: Comparison) {
  const peak = Math.max(...[...before.wave, ...after.wave].map(Math.abs));
  const line = ({ wave }: Tone) =>
    Array.from({ length: 2 * wave.length + 1 }, (_, i) => {
      const x = (i / (2 * wave.length)) * WIDTH;
      const y =
        WAVE_HEIGHT / 2 -
        (wave[i % wave.length] / peak) * (WAVE_HEIGHT / 2 - 4);
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join("");

  return (
    <figure className="simulation-field">
      <figcaption className="pedal-label">
        Wellenform bei {WAVE_TONE} Hz
      </figcaption>
      <svg
        className="mod-chart"
        viewBox={`0 0 ${WIDTH} ${WAVE_HEIGHT}`}
        role="img"
        aria-label="Wellenform vorher und nachher im selben Maßstab"
      >
        <path className="mod-chart-grid" d={`M0 ${WAVE_HEIGHT / 2}H${WIDTH}`} />
        <path className="mod-line-after" d={line(after)} />
        <path className="mod-line-before" d={line(before)} />
      </svg>
    </figure>
  );
}

function ComparisonTable({ before, after }: Comparison) {
  return (
    <table className="mod-table">
      <tbody>
        {BANDS.map(({ label, tones }) => {
          const mean = ({ levels }: Tone) =>
            tones.reduce((sum, tone) => sum + levels[tone], 0) / tones.length;
          return (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{formatChange(mean(after) - mean(before))}</td>
            </tr>
          );
        })}
        <tr>
          <th scope="row">Verzerrung (Klirrfaktor)</th>
          <td>
            {Math.round(before.distortion * 100)} % →{" "}
            {Math.round(after.distortion * 100)} %
          </td>
        </tr>
      </tbody>
    </table>
  );
}

function formatHertz(hertz: number) {
  return hertz < 1000
    ? `${hertz} Hz`
    : `${(hertz / 1000).toLocaleString("de-DE")} kHz`;
}

function formatChange(decibels: number) {
  const rounded = Math.round(decibels * 10) / 10;
  if (rounded === 0) return "gleich";
  return `${rounded.toLocaleString("de-DE", {
    signDisplay: "always",
    minimumFractionDigits: 1,
  })} dB`;
}
