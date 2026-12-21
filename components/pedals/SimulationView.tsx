import { type MouseEvent, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  createDrawing,
  type Drawing,
  drawCircuit,
  drawScope,
  findSelection,
  moveDots,
  pinCurrent,
  range,
  type Selection,
} from "@/components/pedals/drawCircuit";
import { turnToShare } from "@/config/boards";
import type { SimulatedCircuit, Simulation } from "@/config/simulations";
import {
  CircuitSimulator,
  type CircuitElement,
  type Controls,
  type Period,
} from "@/lib/circuit-simulator";

/** Leaves most of a frame to the rest of the page. */
const MILLISECONDS_PER_FRAME = 6;
/** The signal repeats itself up to this difference in volts. */
const SETTLED = 2e-3;
const MAX_PERIODS = 600;
/** Pixels per unit of the schematic. The first level shows all of it. */
const ZOOM_LEVELS = [0, 3.4, 5.5, 9];
const VOLUMES = [
  { label: "Leise", volts: 0.05 },
  { label: "Normal", volts: 0.15 },
  { label: "Kräftig", volts: 0.4 },
];
const TONES = [
  { label: "Tief, 82 Hz", hertz: 82 },
  { label: "Mittel, 220 Hz", hertz: 220 },
  { label: "Hoch, 880 Hz", hertz: 880 },
];
const SPEEDS = [
  { label: "Langsam", seconds: 9 },
  { label: "Schneller", seconds: 3 },
];
/** The pin whose current is shown for parts with more than two. */
const MAIN_PINS: Partial<Record<string, number>> = { pot: 1, switch: 1 };
/** From this current on, a diode counts as conducting. */
const CONDUCTING = 1e-6;

type Props = {
  simulation: Simulation;
};

export function SimulationView({ simulation }: Props) {
  const { knobs, switches, probes, load } = simulation;
  const [turns, setTurns] = useState<Record<string, number>>({});
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [volts, setVolts] = useState(VOLUMES[1].volts);
  const [hertz, setHertz] = useState(TONES[1].hertz);
  const [playing, setPlaying] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [seconds, setSeconds] = useState(SPEEDS[0].seconds);
  const [level, setLevel] = useState(1);
  const [circuit, setCircuit] = useState<SimulatedCircuit | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [status, setStatus] = useState<"busy" | "settled" | "failed">("busy");
  const [reading, setReading] = useState<Reading | null>(null);

  const simulator = useRef<CircuitSimulator | null>(null);
  const run = useRef<ReturnType<CircuitSimulator["runPeriod"]> | null>(null);
  const periods = useRef(0);
  const drawing = useRef<Drawing | null>(null);
  const period = useRef<Period | null>(null);
  const phase = useRef(0);
  const viewport = useRef<HTMLDivElement>(null);
  const schematic = useRef<HTMLCanvasElement>(null);
  const scope = useRef<HTMLCanvasElement>(null);

  const controls: Controls = {
    pots: Object.fromEntries(
      knobs.map(({ element, taper, start = 50 }) => [
        element,
        turnToShare(turns[element] ?? start, taper) / 100,
      ]),
    ),
    switches: Object.fromEntries(
      switches.map(({ element, choices: options }) => [
        element,
        options[choices[element] ?? 0].pin,
      ]),
    ),
    amplitude: volts,
    frequency: hertz,
  };
  const serializedControls = JSON.stringify(controls);
  const latestControls = useRef(controls);
  latestControls.current = controls;

  useEffect(() => {
    let cancelled = false;
    load().then(
      (loaded) => {
        if (cancelled) return;
        try {
          simulator.current = new CircuitSimulator(
            loaded,
            latestControls.current,
          );
        } catch {
          setStatus("failed");
          return;
        }
        drawing.current = createDrawing(loaded);
        setCircuit(loaded);
        setSelection(probeSelection(loaded, probes[0]));
      },
      () => !cancelled && setStatus("failed"),
    );
    return () => {
      cancelled = true;
    };
  }, [load, probes]);

  useEffect(() => {
    simulator.current?.setControls(JSON.parse(serializedControls));
    periods.current = 0;
    setStatus((last) => (last === "failed" ? last : "busy"));
  }, [serializedControls]);

  // Starts where the signal gets distorted.
  useEffect(() => {
    if (!circuit || !viewport.current) return;
    const [left, top, width, height] = circuit.viewBox;
    const pins = circuit.elements
      .filter(isClippingDiode)
      .flatMap((element) => element.pins);
    const center = (axis: 0 | 1) =>
      pins.reduce((sum, pin) => sum + pin[axis], 0) / pins.length;
    scrollToShare(
      viewport.current,
      (center(0) - left) / width,
      (center(1) - top) / height,
    );
  }, [circuit]);

  // Simulates a few steps per frame until the signal repeats itself.
  useEffect(() => {
    if (status !== "busy") return;
    let frame = 0;

    function simulate() {
      frame = requestAnimationFrame(simulate);
      if (!simulator.current) return;
      const end = performance.now() + MILLISECONDS_PER_FRAME;
      while (performance.now() < end) {
        run.current ??= simulator.current.runPeriod();
        const { done, value } = run.current.next();
        if (!done) continue;
        run.current = null;
        period.current = value;
        periods.current++;
        if (
          simulator.current.change < SETTLED ||
          periods.current >= MAX_PERIODS
        ) {
          setStatus("settled");
          return;
        }
      }
    }

    frame = requestAnimationFrame(simulate);
    return () => cancelAnimationFrame(frame);
  }, [status]);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let lastReading = 0;

    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      // The first frame can have started before the effect ran.
      const elapsed = Math.max(0, now - last) / 1000;
      last = now;
      const current = period.current;
      const element = viewport.current;
      const canvas = schematic.current;
      const scopeCanvas = scope.current;
      const scopeFrame = scopeCanvas?.parentElement;
      if (
        !drawing.current ||
        !current ||
        !selection ||
        !element ||
        !canvas ||
        !scopeCanvas ||
        !scopeFrame
      ) {
        return;
      }
      if (playing) phase.current = (phase.current + elapsed / seconds) % 2;
      const step = Math.floor(phase.current * current.steps) % current.steps;
      if (playing) moveDots(drawing.current, current, step, elapsed);

      const style = getComputedStyle(element);
      const highlight = style.getPropertyValue("--pedal-highlight").trim();
      const pixelRatio = Math.min(devicePixelRatio, 2);
      resize(canvas, element, pixelRatio);
      resize(scopeCanvas, scopeFrame, pixelRatio);
      const context = canvas.getContext("2d");
      const scopeContext = scopeCanvas.getContext("2d");
      if (!context || !scopeContext) return;
      drawCircuit(context, drawing.current, current, step, selection, {
        ...visiblePart(element, drawing.current.circuit),
        pixelRatio,
        highlight,
        font: style.fontFamily,
        switches: latestControls.current.switches,
      });
      const { circuit } = drawing.current;
      const input = nodeValues(
        current,
        circuit.nodes.length,
        circuit.nodes.indexOf(circuit.input),
      );
      const measured = measure(drawing.current, current, selection);
      drawScope(
        scopeContext,
        [
          { values: input, color: "#8c857d", width: 1.5 },
          { values: measured, color: highlight, width: 2.5 },
        ],
        phase.current,
      );
      if (now - lastReading > 150) {
        lastReading = now;
        const inputRange = range(input);
        setReading({
          ...range(measured),
          now: measured[step],
          input: inputRange.max - inputRange.min,
          clipping: clippingShare(drawing.current, current),
        });
      }
    }

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [playing, seconds, selection]);

  function zoomTo(nextLevel: number) {
    const element = viewport.current;
    if (!element) return;
    const x =
      (element.scrollLeft + element.clientWidth / 2) / element.scrollWidth;
    const y =
      (element.scrollTop + element.clientHeight / 2) / element.scrollHeight;
    flushSync(() => setLevel(nextLevel));
    scrollToShare(element, x, y);
  }

  function select(event: MouseEvent) {
    const element = viewport.current;
    if (!element || !drawing.current) return;
    const { circuit } = drawing.current;
    const { scale, left, top } = visiblePart(element, circuit);
    const box = element.getBoundingClientRect();
    const found = findSelection(
      drawing.current,
      circuit.viewBox[0] + (event.clientX - box.left + left) / scale,
      circuit.viewBox[1] + (event.clientY - box.top + top) / scale,
      16 / scale,
    );
    if (found) setSelection(found);
  }

  const isCurrent = selection !== null && "element" in selection;
  const unit = isCurrent ? "A" : "V";
  const probeIndex = circuit
    ? probes.findIndex((probe) => {
        const candidate = probeSelection(circuit, probe);
        return (
          selection &&
          "node" in selection &&
          "node" in candidate &&
          candidate.node === selection.node
        );
      })
    : -1;
  const selectionLabel =
    !circuit || !selection
      ? ""
      : "element" in selection
        ? `Strom durch ${circuit.elements[selection.element].name}`
        : (probes[probeIndex]?.label ??
          (selection.node === 0 ? "Masse" : "Leitung"));

  return (
    <>
      <div className="simulation">
        <div className="pedal-row">
          <button
            type="button"
            className="pedal-chip"
            onClick={() => setPlaying(!playing)}
          >
            {playing ? "Anhalten" : "Abspielen"}
          </button>
          <div className="image-viewer-zoom">
            <button
              type="button"
              aria-label="Schaltung verkleinern"
              disabled={level === 0}
              onClick={() => zoomTo(level - 1)}
            >
              −
            </button>
            <button
              type="button"
              aria-label="Schaltung vergrößern"
              disabled={level === ZOOM_LEVELS.length - 1}
              onClick={() => zoomTo(level + 1)}
            >
              +
            </button>
          </div>
        </div>
        <div
          ref={viewport}
          className="simulation-viewport"
          role="region"
          aria-label="Animierter Schaltplan"
          tabIndex={0}
          onClick={select}
        >
          <div
            className="simulation-area"
            style={
              circuit
                ? {
                    width: circuit.viewBox[2] * ZOOM_LEVELS[level],
                    aspectRatio: `${circuit.viewBox[2]} / ${circuit.viewBox[3]}`,
                  }
                : undefined
            }
          >
            <canvas ref={schematic} className="simulation-canvas" />
          </div>
        </div>
        <div className="simulation-legend">
          <span>0 V</span>
          <span className="simulation-scale" />
          <span>9 V</span>
          <span className="simulation-legend-dots">
            Punkte: Strom, schneller heißt mehr
          </span>
        </div>
      </div>

      <section className="pedal-card simulation-card">
        <label className="simulation-field">
          <span className="pedal-label">Messen</span>
          <select
            className="simulation-select"
            value={
              isCurrent
                ? `element-${selection.element}`
                : probeIndex >= 0
                  ? `probe-${probeIndex}`
                  : "other"
            }
            onChange={({ target }) => {
              if (!circuit) return;
              const [kind, index] = target.value.split("-");
              if (kind === "probe") {
                setSelection(probeSelection(circuit, probes[Number(index)]));
              } else if (kind === "element") {
                setSelection({ element: Number(index) });
              }
            }}
          >
            {!isCurrent && probeIndex < 0 && (
              <option value="other">{selectionLabel}</option>
            )}
            <optgroup label="Spannung">
              {probes.map(({ label }, index) => (
                <option key={label} value={`probe-${index}`}>
                  {label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Strom">
              {circuit?.elements.map(({ name, type }, index) =>
                type === "connector" ? null : (
                  <option key={name} value={`element-${index}`}>
                    {name}
                  </option>
                ),
              )}
            </optgroup>
          </select>
        </label>
        <div className="simulation-scope">
          <canvas
            ref={scope}
            role="img"
            aria-label={`Signalverlauf: ${selectionLabel}`}
          />
        </div>
        <div className="simulation-traces">
          <span className="simulation-trace-input">
            Eingang {reading && formatUnit(reading.input, "V")}
          </span>
          <span className="simulation-trace-measured">
            {selectionLabel}{" "}
            {reading && formatUnit(reading.max - reading.min, unit)}
          </span>
        </div>
        <dl className="part-dialog-properties">
          <div>
            <dt>Gerade jetzt</dt>
            <dd>{reading ? formatUnit(reading.now, unit) : "…"}</dd>
          </div>
          <div>
            <dt>Mittelwert</dt>
            <dd>{reading ? formatUnit(reading.mean, unit) : "…"}</dd>
          </div>
          <div>
            <dt>Clipping-Dioden leiten</dt>
            <dd>
              {reading
                ? `${Math.round(reading.clipping * 100)} % der Zeit`
                : "…"}
            </dd>
          </div>
        </dl>
        <p className="pedal-caption" role="status">
          {status === "failed"
            ? "Die Simulation konnte nicht gestartet werden."
            : status === "busy"
              ? "Die Schaltung schwingt sich ein …"
              : `Zeitlupe, ${Math.round(hertz * seconds).toLocaleString("de-DE")}-fach verlangsamt. Jede Kurve hat ihren eigenen Maßstab.`}
        </p>
      </section>

      <section className="pedal-card simulation-card">
        <h2 className="pedal-heading-small">Regler</h2>
        {knobs.map(({ element, label, start = 50 }) => (
          <label key={element} className="simulation-knob">
            <span>{label}</span>
            <input
              type="range"
              className="part-dialog-range"
              min="0"
              max="100"
              value={turns[element] ?? start}
              onChange={({ target }) =>
                setTurns({ ...turns, [element]: target.valueAsNumber })
              }
            />
            <span className="simulation-knob-value">
              {turns[element] ?? start} %
            </span>
          </label>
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
      </section>

      <section className="pedal-card simulation-card">
        <h2 className="pedal-heading-small">Signal</h2>
        <ChipGroup
          label="Anschlag"
          options={VOLUMES.map(({ label }) => label)}
          selected={VOLUMES.findIndex((option) => option.volts === volts)}
          onSelect={(index) => setVolts(VOLUMES[index].volts)}
        />
        <ChipGroup
          label="Ton"
          options={TONES.map(({ label }) => label)}
          selected={TONES.findIndex((option) => option.hertz === hertz)}
          onSelect={(index) => setHertz(TONES[index].hertz)}
        />
        <ChipGroup
          label="Zeitlupe"
          options={SPEEDS.map(({ label }) => label)}
          selected={SPEEDS.findIndex((option) => option.seconds === seconds)}
          onSelect={(index) => setSeconds(SPEEDS[index].seconds)}
        />
      </section>
    </>
  );
}

type ChipGroupProps = {
  label: string;
  options: string[];
  selected: number;
  onSelect: (index: number) => void;
};

function ChipGroup({ label, options, selected, onSelect }: ChipGroupProps) {
  return (
    <div className="simulation-field" role="group" aria-label={label}>
      <span className="pedal-label">{label}</span>
      <div className="pedal-chips">
        {options.map((option, index) => (
          <button
            key={option}
            type="button"
            className="pedal-chip"
            aria-pressed={index === selected}
            onClick={() => onSelect(index)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

type Reading = {
  min: number;
  max: number;
  mean: number;
  now: number;
  /** Height of the input signal, from peak to peak. */
  input: number;
  /** Share of the time in which diodes conduct. */
  clipping: number;
};

function probeSelection(
  { elements }: SimulatedCircuit,
  { element, pin }: Simulation["probes"][number],
): Selection {
  const found = elements.find(({ name }) => name === element);
  return { node: found?.nodes[pin] ?? 0 };
}

function nodeValues({ voltages, steps }: Period, count: number, node: number) {
  return Float32Array.from(
    { length: steps },
    (_, step) => voltages[step * count + node],
  );
}

function measure(drawing: Drawing, period: Period, selection: Selection) {
  const { elements, nodes } = drawing.circuit;
  if ("node" in selection) {
    return nodeValues(period, nodes.length, selection.node);
  }
  const { type } = elements[selection.element];
  const pin = MAIN_PINS[type] ?? 0;
  // Currents are stored flowing out of a pin. Op amps deliver theirs.
  const sign = type === "opamp" ? 1 : -1;
  return Float32Array.from(
    { length: period.steps },
    (_, step) =>
      sign * pinCurrent(drawing, period, step, selection.element, pin),
  );
}

function clippingShare(drawing: Drawing, period: Period) {
  const diodes = drawing.circuit.elements.flatMap((element, index) =>
    isClippingDiode(element) ? [index] : [],
  );
  let conducting = 0;
  for (let step = 0; step < period.steps; step++) {
    if (
      diodes.some(
        (index) => pinCurrent(drawing, period, step, index, 1) > CONDUCTING,
      )
    ) {
      conducting++;
    }
  }
  return conducting / period.steps;
}

/** Where the schematic is, in pixels. It is centered if there is room. */
function visiblePart(
  { scrollWidth, scrollLeft, scrollTop, clientHeight }: HTMLElement,
  { viewBox: [, , width, height] }: SimulatedCircuit,
) {
  const scale = scrollWidth / width;
  const room = Math.max(0, clientHeight - height * scale);
  return { scale, left: scrollLeft, top: scrollTop - room / 2 };
}

/** Fits the canvas into an element, at the resolution of the screen. */
function resize(
  canvas: HTMLCanvasElement,
  { clientWidth, clientHeight }: HTMLElement,
  pixelRatio: number,
) {
  canvas.style.width = `${clientWidth}px`;
  canvas.style.height = `${clientHeight}px`;
  const width = Math.round(clientWidth * pixelRatio);
  const height = Math.round(clientHeight * pixelRatio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

/** Scrolls until a point is in the center. Its position is from 0 to 1. */
function scrollToShare(element: HTMLElement, x: number, y: number) {
  element.scrollTo(
    x * element.scrollWidth - element.clientWidth / 2,
    y * element.scrollHeight - element.clientHeight / 2,
  );
}

function isClippingDiode({ type, value }: CircuitElement) {
  // The SM5817 only protects the supply.
  return type === "diode" && value !== "SM5817";
}

function formatUnit(value: number, unit: string) {
  const size = Math.abs(value);
  const [factor, prefix] =
    size >= 1
      ? [1, ""]
      : size >= 1e-3
        ? [1e3, "m"]
        : size >= 1e-6
          ? [1e6, "µ"]
          : size >= 1e-9
            ? [1e9, "n"]
            : [0, ""];
  const digits = size * factor >= 100 ? 0 : size * factor >= 10 ? 1 : 2;
  return `${(value * factor).toLocaleString("de-DE", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ${prefix}${unit}`;
}
