import type { SimulatedCircuit } from "@/config/simulations";
import type { Period } from "@/lib/circuit-simulator";

/** What a measurement refers to: a node, or an element's current. */
export type Selection = { node: number } | { element: number };

/** Currents from 10 nA to about 3 mA are told apart by speed. */
const SMALLEST_CURRENT = 1e-8;
const DECADES = 5.5;
const DOT_SPACING = 3.6;
const DOT_SPEED = 13;
const SUPPLY_VOLTS = 9;
/** How far the lever of a switch is from the ends of its pins. */
const LEVER_START = 3.2;
const CONTACT_LENGTH = 2.5;
const VOLTAGE_COLORS = [
  [79, 140, 255],
  [192, 132, 252],
  [255, 138, 61],
];

type Track = {
  points: [number, number][];
  lengths: number[];
  length: number;
  /** Their currents add up to the current along the points. */
  pins: number[];
  sign: 1 | -1;
};

export type Drawing = {
  circuit: SimulatedCircuit;
  symbols: { element: number; stroke: Path2D; fill: Path2D }[];
  tracks: Track[];
  /** How far the dots of each track have moved. */
  offsets: Float32Array;
  pinOffsets: number[];
};

export function createDrawing(circuit: SimulatedCircuit): Drawing {
  const pinOffsets: number[] = [];
  let pins = 0;
  for (const { nodes } of circuit.elements) {
    pinOffsets.push(pins);
    pins += nodes.length;
  }
  const track = (
    points: [number, number][],
    trackPins: number[],
    sign: 1 | -1,
  ): Track => {
    const lengths = points
      .slice(1)
      .map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
    const length = lengths.reduce((sum, part) => sum + part, 0);
    return { points, lengths, length, pins: trackPins, sign };
  };
  const tracks = circuit.wires.map(({ points, pins }) =>
    track(points, pins, 1),
  );
  circuit.elements.forEach(({ type, pins: ends }, index) => {
    const first = pinOffsets[index];
    // The plates of a capacitor pass a current on without touching.
    if (ends.length === 2) {
      tracks.push(track([ends[0], ends[1]], [first + 1], 1));
    } else if (["pot", "npn", "njf", "nmos"].includes(type)) {
      const center: [number, number] = [
        ends.reduce((sum, [x]) => sum + x, 0) / ends.length,
        ends.reduce((sum, [, y]) => sum + y, 0) / ends.length,
      ];
      ends.forEach((end, pin) => {
        tracks.push(track([end, center], [first + pin], -1));
      });
    }
  });
  return {
    circuit,
    symbols: circuit.symbols.map(({ element, stroke, fill }) => ({
      element,
      stroke: new Path2D(stroke),
      fill: new Path2D(fill),
    })),
    tracks,
    offsets: new Float32Array(tracks.length),
    pinOffsets,
  };
}

export function pinCurrent(
  { pinOffsets, circuit }: Drawing,
  period: Period,
  step: number,
  element: number,
  pin: number,
) {
  const count =
    pinOffsets[pinOffsets.length - 1] +
    circuit.elements[circuit.elements.length - 1].nodes.length;
  return period.currents[step * count + pinOffsets[element] + pin];
}

function trackCurrent(track: Track, period: Period, step: number) {
  const count = period.currents.length / period.steps;
  let sum = 0;
  for (const pin of track.pins) sum += period.currents[step * count + pin];
  return sum * track.sign;
}

/** 0 for hardly any current, 1 for a lot. */
export function strength(amps: number, smallest = SMALLEST_CURRENT) {
  const decades = Math.log10(Math.max(Math.abs(amps), smallest) / smallest);
  return Math.min(1, decades / DECADES);
}

export function moveDots(
  { tracks, offsets }: Drawing,
  period: Period,
  step: number,
  seconds: number,
) {
  tracks.forEach((track, index) => {
    const amps = trackCurrent(track, period, step);
    offsets[index] +=
      Math.sign(amps) * strength(amps) * DOT_SPEED * Math.min(seconds, 0.1);
  });
}

function voltageColor(volts: number) {
  const position = Math.min(1, Math.max(0, volts / SUPPLY_VOLTS)) * 2;
  const index = Math.min(1, Math.floor(position));
  const [from, to] = [VOLTAGE_COLORS[index], VOLTAGE_COLORS[index + 1]];
  const mixed = from.map((value, i) =>
    Math.round(value + (to[i] - value) * (position - index)),
  );
  return `rgb(${mixed.join(" ")})`;
}

type View = {
  /** Pixels per unit of the schematic. */
  scale: number;
  left: number;
  top: number;
  pixelRatio: number;
  highlight: string;
  font: string;
  /** The outer pin that each switch connects to, 0 for none. */
  switches: Record<string, number>;
};

export function drawCircuit(
  context: CanvasRenderingContext2D,
  drawing: Drawing,
  period: Period,
  step: number,
  selection: Selection,
  { scale, left, top, pixelRatio, highlight, font, switches }: View,
) {
  const { circuit, symbols, tracks, offsets } = drawing;
  const [x0, y0] = circuit.viewBox;
  const { width, height } = context.canvas;
  const nodeCount = circuit.nodes.length;
  const volts = (node: number) => period.voltages[step * nodeCount + node];

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, width, height);
  const zoom = scale * pixelRatio;
  context.setTransform(
    zoom,
    0,
    0,
    zoom,
    -left * pixelRatio - x0 * zoom,
    -top * pixelRatio - y0 * zoom,
  );
  context.lineCap = "round";
  context.lineJoin = "round";

  // Diodes that conduct light up.
  circuit.elements.forEach(({ type, value, pins }, element) => {
    if (type !== "diode") return;
    const amps = pinCurrent(drawing, period, step, element, 1);
    const glow = amps > 0 ? Math.max(0, strength(amps, 1e-6) * 1.8 - 0.1) : 0;
    if (glow <= 0) return;
    const [x, y] = [
      (pins[0][0] + pins[1][0]) / 2,
      (pins[0][1] + pins[1][1]) / 2,
    ];
    const radius = value === "led" ? 9 : 5;
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    const color = value === "led" ? "#ff3b30" : highlight;
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "transparent");
    context.globalAlpha = Math.min(1, glow);
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    context.globalAlpha = 1;
  });

  const selectedNode = "node" in selection ? selection.node : -1;
  const selectedElement = "element" in selection ? selection.element : -1;

  for (const { node, points } of circuit.wires) {
    context.beginPath();
    points.forEach(([x, y]) => context.lineTo(x, y));
    if (node === selectedNode) {
      context.strokeStyle = "#ffffff";
      context.lineWidth = 1.7;
      context.stroke();
    }
    context.strokeStyle = node === 0 ? "#6f6861" : voltageColor(volts(node));
    context.lineWidth = 0.6;
    context.stroke();
  }
  for (const [x, y, node] of circuit.junctions) {
    context.fillStyle = node === 0 ? "#6f6861" : voltageColor(volts(node));
    context.beginPath();
    context.arc(x, y, 0.75, 0, 2 * Math.PI);
    context.fill();
  }

  for (const { element, stroke, fill } of symbols) {
    const isSelected = element >= 0 && element === selectedElement;
    const color = isSelected ? "#ffffff" : element < 0 ? "#a8a19a" : "#d6d0c9";
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = isSelected ? 0.8 : 0.4;
    context.stroke(stroke);
    context.fill(fill);
  }

  context.strokeStyle = highlight;
  context.lineWidth = 0.8;
  for (const { type, name, pins } of circuit.elements) {
    if (type !== "switch") continue;
    const [first, common, last] = pins;
    const across = [
      (first[0] + last[0]) / 2 - common[0],
      (first[1] + last[1]) / 2 - common[1],
    ];
    const length = Math.hypot(across[0], across[1]);
    const [dx, dy] = [across[0] / length, across[1] / length];
    const pin = switches[name];
    const [x, y] = pin
      ? pins[pin - 1]
      : [common[0] + across[0], common[1] + across[1]];
    context.beginPath();
    context.moveTo(common[0] + dx * LEVER_START, common[1] + dy * LEVER_START);
    context.lineTo(x - dx * CONTACT_LENGTH, y - dy * CONTACT_LENGTH);
    context.stroke();
  }

  // Text gets unreadable below about 5 pixels.
  for (const [x, y, text, size, rotation, anchor, element] of circuit.labels) {
    if (size * scale < 4) continue;
    context.save();
    context.translate(x, y);
    context.rotate((rotation * Math.PI) / 180);
    context.font = `${size * 1.15}px ${font}`;
    context.textAlign = anchor === "middle" ? "center" : anchor;
    context.fillStyle =
      element >= 0 && element === selectedElement ? "#ffffff" : "#a8a19a";
    context.fillText(text, 0, 0);
    context.restore();
  }

  context.fillStyle = "#ffffff";
  const dot = Math.max(0.42, 1.2 / scale);
  tracks.forEach((track, index) => {
    const share = strength(trackCurrent(track, period, step));
    if (share < 0.02) return;
    context.globalAlpha = 0.35 + 0.65 * share;
    let position = ((offsets[index] % DOT_SPACING) + DOT_SPACING) % DOT_SPACING;
    let start = 0;
    context.beginPath();
    track.lengths.forEach((length, part) => {
      const [ax, ay] = track.points[part];
      const [bx, by] = track.points[part + 1];
      for (; position <= start + length; position += DOT_SPACING) {
        const t = length ? (position - start) / length : 0;
        const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t];
        context.moveTo(x + dot, y);
        context.arc(x, y, dot, 0, 2 * Math.PI);
      }
      start += length;
    });
    context.fill();
  });
  context.globalAlpha = 1;
}

/** The element or wire next to a point of the schematic. */
export function findSelection(
  { circuit }: Drawing,
  x: number,
  y: number,
  reach: number,
): Selection | null {
  let best: Selection | null = null;
  let nearest = reach;
  const consider = (distance: number, selection: Selection) => {
    if (distance < nearest) {
      nearest = distance;
      best = selection;
    }
  };
  circuit.elements.forEach(({ type, pins }, element) => {
    if (type === "connector") return;
    const xs = pins.map((pin) => pin[0]);
    const ys = pins.map((pin) => pin[1]);
    const inset = 1.5;
    const outside = (value: number, values: number[]) =>
      Math.max(
        Math.min(...values) + inset - value,
        value - Math.max(...values) + inset,
        0,
      );
    consider(Math.hypot(outside(x, xs), outside(y, ys)), { element });
  });
  for (const { node, points } of circuit.wires) {
    points.slice(1).forEach(([bx, by], i) => {
      const [ax, ay] = points[i];
      const length = (bx - ax) ** 2 + (by - ay) ** 2;
      const t = length
        ? Math.min(
            1,
            Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length),
          )
        : 0;
      // Wires are thin, so they win close calls.
      const distance =
        Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) - 0.5;
      consider(distance, { node });
    });
  }
  return best;
}

type Trace = { values: Float32Array; color: string; width: number };

/** Draws two periods. Every trace has its own scale around its middle. */
export function drawScope(
  context: CanvasRenderingContext2D,
  traces: Trace[],
  phase: number,
) {
  const { width, height } = context.canvas;
  const unit = width / 350;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, width, height);
  context.strokeStyle = "#34302c";
  context.lineWidth = unit;
  context.beginPath();
  for (let i = 1; i < 8; i++) {
    context.moveTo((i * width) / 8, 0);
    context.lineTo((i * width) / 8, height);
  }
  for (let i = 1; i < 4; i++) {
    context.moveTo(0, (i * height) / 4);
    context.lineTo(width, (i * height) / 4);
  }
  context.stroke();

  for (const { values, color, width: lineWidth } of traces) {
    const { min, max } = range(values);
    // Keeps rounding errors of a steady voltage from filling the screen.
    const span = Math.max(max - min, 1e-9, Math.abs(max) * 1e-3);
    const toY = (value: number) =>
      height / 2 - ((value - (min + max) / 2) / span) * height * 0.8;
    context.strokeStyle = color;
    context.lineWidth = lineWidth * unit;
    context.beginPath();
    for (let i = 0; i <= 2 * values.length; i++) {
      context.lineTo(
        (i / (2 * values.length)) * width,
        toY(values[i % values.length]),
      );
    }
    context.stroke();
    context.fillStyle = color;
    context.beginPath();
    context.arc(
      (phase * width) / 2,
      toY(values[Math.floor(phase * values.length) % values.length]),
      4 * unit,
      0,
      2 * Math.PI,
    );
    context.fill();
  }
}

export function range(values: Float32Array) {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let sum = 0;
  for (const value of values) {
    min = Math.min(min, value);
    max = Math.max(max, value);
    sum += value;
  }
  return { min, max, mean: sum / values.length };
}
