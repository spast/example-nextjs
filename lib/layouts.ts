// The format of config/layouts/circuits.ts, shared by the script that creates
// the schematics and boards and by the components that show them.

export type Kind =
  | "res"
  | "cap"
  | "elko"
  | "ind"
  | "diode"
  | "schottky"
  | "zener"
  | "npn"
  | "pnp"
  | "njf"
  | "opamp"
  | "opampc"
  | "ota"
  | "pot"
  | "trim"
  | "spdt"
  | "sp4t"
  | "port";

export type SourcePart = {
  name: string;
  kind: Kind;
  value: string;
  x: number;
  y: number;
  orientation: string;
  /** "-" for a pin without a connection. */
  nets: string[];
};

/** Pins of each symbol before turning, in the order used in the circuits. */
export const SYMBOL_PINS: Record<Kind, [x: number, y: number][]> = {
  res: twoPins(),
  // The plus side of electrolytic capacitors comes first.
  elko: twoPins(),
  cap: twoPins(),
  ind: twoPins(),
  // Anode, cathode.
  diode: twoPins(),
  schottky: twoPins(),
  zener: twoPins(),
  // Collector, base, emitter.
  npn: [
    [1, -2],
    [-2, 0],
    [1, 2],
  ],
  pnp: [
    [1, 2],
    [-2, 0],
    [1, -2],
  ],
  // Drain, gate, source.
  njf: [
    [1, -2],
    [-2, 0],
    [1, 2],
  ],
  // Plus, minus, output. The compensation pins come last.
  opamp: opampPins(),
  opampc: [...opampPins(), [-1, -3], [1, -3]],
  // Plus, minus, output, control current.
  ota: [...opampPins(), [0, 3]],
  // The wiper is in the middle.
  pot: potPins(),
  trim: potPins(),
  // Common pin, then the positions.
  spdt: [
    [-2, 0],
    [2, -1],
    [2, 1],
  ],
  sp4t: [
    [-3, 0],
    [3, -3],
    [3, -1],
    [3, 1],
    [3, 3],
  ],
  port: [[0, 0]],
};

function twoPins(): [number, number][] {
  return [
    [-2, 0],
    [2, 0],
  ];
}

function opampPins(): [number, number][] {
  return [
    [-3, 1],
    [-3, -1],
    [3, 0],
  ];
}

function potPins(): [number, number][] {
  return [
    [-2, 0],
    [0, -2],
    [2, 0],
  ];
}

/**
 * h: as drawn, v: turned with the first pin on top, r: reversed,
 * f: op amp with plus on top, b: pot with the wiper at the bottom,
 * m: wiper on the left.
 */
export function turn(
  kind: Kind,
  orientation: string,
  [x, y]: readonly [number, number],
): [number, number] {
  const has = (flag: string) => orientation.includes(flag);
  if (kind === "pot" || kind === "trim") {
    // Pin 1 of a vertical pot is at the bottom.
    if (has("v")) return [has("m") ? y : -y, -x];
    return [x, has("b") ? -y : y];
  }
  if (has("f")) return Math.abs(x) === 3 ? [x, -y] : [x, y];
  if (has("r")) [x, y] = [-x, y];
  return has("v") ? [-y, x] : [x, y];
}

export function parseParts(source: string): SourcePart[] {
  const names = new Set<string>();
  return source
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .filter((words) => words.length > 1)
    .map(([name, kind, value, x, y, orientation, ...nets]) => {
      const pins = SYMBOL_PINS[kind as Kind];
      if (pins?.length !== nets.length) {
        throw new Error(`${name}: ${nets.length} nets, ${pins?.length} pins`);
      }
      if (names.has(name)) throw new Error(`${name} exists twice`);
      names.add(name);
      return {
        name,
        kind: kind as Kind,
        value,
        x: Number(x),
        y: Number(y),
        orientation,
        nets,
      };
    });
}

const PREFIXES: Record<string, number> = {
  p: 1e-12,
  n: 1e-9,
  u: 1e-6,
  m: 1e-3,
  k: 1e3,
  M: 1e6,
};

/** Reads values like 4k7, 100n and 390. */
export function parseValue(value: string) {
  const [, whole, prefix = "", rest = ""] =
    /^(\d+)([pnumkM]?)(\d*)$/.exec(value) ?? [];
  return Number(`${whole}.${rest || 0}`) * (PREFIXES[prefix] ?? 1);
}

export type Point = [x: number, y: number];

export type Schematic = {
  /** Left, top, width and height. */
  box: [number, number, number, number];
  parts: SourcePart[];
  wires: { net: string; points: Point[] }[];
  junctions: Point[];
  /** Symbols of the rails, with the direction in which they point. */
  flags: { net: string; at: Point; towards: Point }[];
};

export type Footprint =
  | "res"
  | "ceramic"
  | "film"
  | "filmLarge"
  | "elko"
  | "ind"
  | "diode"
  | "diodeLarge"
  | "to92"
  | "trim"
  | "dip8"
  | "dip16"
  | "terminal";

export type PlacedPart = {
  name: string;
  footprint: Footprint;
  value: string;
  /** Column and row of the first pin, before turning by quarters. */
  at: Point;
  quarters: number;
  /** One hole per pin, with its net and what it is called. */
  pins: { hole: Point; net: string; label: string }[];
};

/** A board with a grid of holes. Rows count from the top. */
export type Board = {
  columns: number;
  rows: number;
  parts: PlacedPart[];
  /** Bare wire along the holes on the solder side. */
  traces: { net: string; points: Point[] }[];
  /** Insulated wires on the solder side. */
  wires: { net: string; from: Point; to: Point }[];
};

export type Layout = { schematic: Schematic; board: Board };

/** Pins and size of each part in holes. The first pin is at 0, 0. */
export const FOOTPRINTS: Record<
  Exclude<Footprint, "terminal">,
  { pins: Point[]; left: number; top: number; right: number; bottom: number }
> = {
  res: line(4),
  ceramic: line(2),
  film: line(2),
  filmLarge: { ...line(2), bottom: 1 },
  elko: { ...line(1), top: -1, bottom: 1 },
  ind: { ...line(4), top: -1, bottom: 1 },
  diode: line(3),
  diodeLarge: line(4),
  // Seen from the flat side, which is at the bottom.
  to92: { ...inline(3), top: -1 },
  trim: { ...inline(3), top: -1 },
  dip8: dip(8),
  dip16: dip(16),
};

function line(span: number) {
  const pins: Point[] = [
    [0, 0],
    [span, 0],
  ];
  return { pins, left: 0, top: 0, right: span, bottom: 0 };
}

function inline(count: number) {
  const pins = Array.from({ length: count }, (_, x): Point => [x, 0]);
  return { pins, left: 0, top: 0, right: count - 1, bottom: 0 };
}

/** The notch is on the left, pin 1 at the bottom left. */
function dip(count: number) {
  const half = count / 2;
  const pins = Array.from(
    { length: count },
    (_, i): Point => (i < half ? [i, 0] : [count - 1 - i, -3]),
  );
  return { pins, left: 0, top: -3, right: half - 1, bottom: 0 };
}

export function turnQuarters([x, y]: Point, quarters: number): Point {
  for (let i = 0; i < quarters % 4; i++) [x, y] = [-y, x];
  return [x === 0 ? 0 : x, y === 0 ? 0 : y];
}
