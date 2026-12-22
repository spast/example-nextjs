// Creates config/layouts/*.json from config/layouts/circuits.ts:
//
//   node --experimental-transform-types scripts/create-layouts.ts [pedal...]
//
// With --keep-boards, only the schematics are drawn again.
//
// Wires the schematics, places the parts on a board and connects them. The
// result is checked against the circuit before it is saved.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  type CircuitSource,
  circuitSources,
} from "../config/layouts/circuits.ts";
import {
  type Board,
  type Footprint,
  FOOTPRINTS,
  type Layout,
  parseParts,
  parseValue,
  type PlacedPart,
  type Point,
  type Schematic,
  type SourcePart,
  SYMBOL_PINS,
  turn,
  turnQuarters,
} from "../lib/layouts.ts";

const DIRECTIONS: Point[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

const key = ([x, y]: Point) => `${x},${y}`;
const isRail = (circuit: CircuitSource, net: string) =>
  net === "0" || net in circuit.rails;

class Heap<T> {
  #items: { cost: number; value: T }[] = [];

  push(cost: number, value: T) {
    const items = this.#items;
    let index = items.push({ cost, value }) - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (items[parent].cost <= items[index].cost) break;
      [items[parent], items[index]] = [items[index], items[parent]];
      index = parent;
    }
  }

  pop() {
    const items = this.#items;
    const first = items[0];
    const last = items.pop();
    if (!last || items.length === 0) return first;
    items[0] = last;
    for (let index = 0; ; ) {
      const child = [2 * index + 1, 2 * index + 2]
        .filter((i) => i < items.length)
        .sort((a, b) => items[a].cost - items[b].cost)[0];
      if (child === undefined || items[child].cost >= items[index].cost) break;
      [items[child], items[index]] = [items[index], items[child]];
      index = child;
    }
    return first;
  }
}

/** Joins what is connected. */
class Groups {
  #parents = new Map<string, string>();

  find(name: string): string {
    const parent = this.#parents.get(name) ?? name;
    if (parent === name) return name;
    const root = this.find(parent);
    this.#parents.set(name, root);
    return root;
  }

  join(a: string, b: string) {
    this.#parents.set(this.find(a), this.find(b));
  }
}

function simplify(points: Point[]) {
  return points.filter((point, i) => {
    const [before, after] = [points[i - 1], points[i + 1]];
    if (!before || !after) return true;
    return !(
      (before[0] === point[0] && point[0] === after[0]) ||
      (before[1] === point[1] && point[1] === after[1])
    );
  });
}

// ---------------------------------------------------------------------------
// Schematic

type Pin = { part: SourcePart; index: number; net: string; at: Point };

function symbolPins(part: SourcePart): Pin[] {
  return part.nets.map((net, index) => {
    const [dx, dy] = turn(
      part.kind,
      part.orientation,
      SYMBOL_PINS[part.kind][index],
    );
    return { part, index, net, at: [part.x + dx, part.y + dy] };
  });
}

/** Which way a wire leaves the pin. */
function outwards({ part, at }: Pin, pins: Pin[]): Point {
  const [dx, dy] = [at[0] - part.x, at[1] - part.y];
  if (part.kind === "port") return part.orientation === "hr" ? [-1, 0] : [1, 0];
  const isMiddle = pins.length === 3 && pins[1].at === at;
  const vertical = ["npn", "pnp", "njf"].includes(part.kind)
    ? !isMiddle
    : ["opampc", "ota"].includes(part.kind)
      ? Math.abs(dy) === 3
      : dx === 0;
  return vertical ? [0, Math.sign(dy)] : [Math.sign(dx), 0];
}

class NoWayError extends Error {
  constructor(readonly net: string) {
    super(`No way for ${net}`);
  }
}

/** Starts again with the nets that got stuck, until all fit. */
function drawSchematic(circuit: CircuitSource, name: string): Schematic {
  const urgent: string[] = [];
  for (;;) {
    try {
      return drawWires(circuit, name, urgent);
    } catch (error) {
      if (!(error instanceof NoWayError) || urgent.length > 30) throw error;
      urgent.unshift(error.net);
    }
  }
}

function drawWires(
  circuit: CircuitSource,
  name: string,
  urgent: string[],
): Schematic {
  const parts = parseParts(circuit.parts);
  const pinsOf = new Map(parts.map((part) => [part, symbolPins(part)]));
  const pins = [...pinsOf.values()].flat();
  const blocked = new Set<string>();
  const avoided = new Map<string, number>();
  const avoid = (x: number, y: number, cost: number) =>
    avoided.set(key([x, y]), Math.max(avoided.get(key([x, y])) ?? 0, cost));

  for (const [part, own] of pinsOf) {
    const xs = own.map(({ at }) => at[0] - part.x);
    const ys = own.map(({ at }) => at[1] - part.y);
    const wide = own.length === 2 || part.kind === "port" ? 0 : 1;
    for (let x = Math.min(...xs, -wide); x <= Math.max(...xs, wide); x++) {
      for (let y = Math.min(...ys, -wide); y <= Math.max(...ys, wide); y++) {
        const isPin = own.some(
          ({ at }) => key(at) === key([part.x + x, part.y + y]),
        );
        if (!isPin) blocked.add(key([part.x + x, part.y + y]));
      }
    }
    // Room for the name and the value.
    if (part.kind === "port") continue;
    const isVertical = part.orientation.includes("v") || own.length > 2;
    for (let i = -2; i <= 2; i++) {
      if (isVertical) {
        for (let dx = 1; dx <= 4; dx++) {
          if (Math.abs(i) < 2) avoid(part.x + dx, part.y + i, 3);
        }
      } else {
        avoid(part.x + i, part.y - 1, 6);
        avoid(part.x + i, part.y + 1, 6);
        avoid(part.x + i, part.y + 2, 1);
      }
    }
  }
  const pinNets = new Map<string, string>();
  for (const { at, net, part } of pins) {
    const other = pinNets.get(key(at));
    if (other !== undefined && other !== net) {
      throw new Error(`${name}: ${part.name} touches ${other} with ${net}`);
    }
    if (blocked.has(key(at))) {
      throw new Error(`${name}: ${part.name} is under another part`);
    }
    pinNets.set(key(at), net);
  }

  const flags: Schematic["flags"] = [];
  for (const pin of pins) {
    if (!isRail(circuit, pin.net)) continue;
    if (flags.some(({ at }) => key(at) === key(pin.at))) continue;
    const shared = pins.filter(({ at }) => key(at) === key(pin.at)).length > 1;
    const towards: Point = shared
      ? [1, 0]
      : outwards(pin, pinsOf.get(pin.part) ?? []);
    flags.push({ net: pin.net, at: pin.at, towards });
    for (let i = 1; i <= 2; i++) {
      const [x, y] = [pin.at[0] + towards[0] * i, pin.at[1] + towards[1] * i];
      if (i === 1) {
        const other = pinNets.get(key([x, y]));
        if (blocked.has(key([x, y])) || (other && other !== pin.net)) {
          throw new Error(`${name}: no room at ${pin.part.name} ${pin.net}`);
        }
        blocked.add(key([x, y]));
      } else avoid(x, y, 8);
    }
  }

  // Which nets use a grid point, and in which direction.
  const used = new Map<string, { net: string; axis: number; fixed: boolean }>();
  const wires: Schematic["wires"] = [];
  const counts = new Map<string, number>();
  const nets = new Map<string, Pin[]>();
  for (const pin of pins) {
    if (pin.net === "-" || isRail(circuit, pin.net)) continue;
    nets.set(pin.net, [...(nets.get(pin.net) ?? []), pin]);
  }
  const distance = (a: Point, b: Point) =>
    Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  const span = (own: Pin[]) =>
    Math.max(...own.map(({ at }) => at[0])) -
    Math.min(...own.map(({ at }) => at[0])) +
    Math.max(...own.map(({ at }) => at[1])) -
    Math.min(...own.map(({ at }) => at[1]));

  const rank = (net: string) =>
    urgent.includes(net) ? urgent.indexOf(net) : urgent.length;
  const sorted = [...nets].sort(
    (a, b) => rank(a[0]) - rank(b[0]) || span(a[1]) - span(b[1]),
  );
  for (const [net, own] of sorted) {
    if (own.length < 2) throw new Error(`${name}: ${net} has a single pin`);
    const tree = new Set([key(own[0].at)]);
    const treePoints: Point[] = [own[0].at];
    const left = own.slice(1).filter(({ at }) => key(at) !== key(own[0].at));
    while (left.length > 0) {
      left.sort(
        (a, b) =>
          Math.min(...treePoints.map((p) => distance(p, a.at))) -
          Math.min(...treePoints.map((p) => distance(p, b.at))),
      );
      const pin = left.shift() as Pin;
      if (tree.has(key(pin.at))) continue;
      const path = findWire(
        pin.at,
        outwards(pin, pinsOf.get(pin.part) ?? []),
        net,
      );
      if (!path) throw new NoWayError(net);
      path.forEach((point, i) => {
        if (!tree.has(key(point))) treePoints.push(point);
        tree.add(key(point));
        const [before, after] = [path[i - 1], path[i + 1]];
        const isStraight =
          before &&
          after &&
          (before[0] === after[0] || before[1] === after[1]) &&
          !used.has(key(point));
        used.set(key(point), {
          net,
          axis: before ? (before[0] === point[0] ? 1 : 0) : 0,
          fixed: !isStraight,
        });
      });
      // Wires end at every pin on their way.
      let start = 0;
      path.forEach((point, i) => {
        if (i === 0 || (i < path.length - 1 && !pinNets.has(key(point))))
          return;
        const points = simplify(path.slice(start, i + 1));
        start = i;
        wires.push({ net, points });
        for (const end of [points[0], points[points.length - 1]]) {
          counts.set(key(end), (counts.get(key(end)) ?? 0) + 1);
        }
      });
    }

    function findWire(from: Point, first: Point, own: string) {
      const heap = new Heap<{ at: Point; direction: number }>();
      const best = new Map<string, number>();
      const previous = new Map<string, string>();
      const state = (at: Point, direction: number) => `${key(at)},${direction}`;
      const begin = DIRECTIONS.findIndex(
        ([x, y]) => x === first[0] && y === first[1],
      );
      for (const direction of [0, 1, 2, 3]) {
        const cost =
          direction === begin ? 0 : direction === (begin + 2) % 4 ? 12 : 3;
        best.set(state(from, direction), cost);
        heap.push(cost, { at: from, direction });
      }
      for (let item = heap.pop(); item; item = heap.pop()) {
        const { at, direction } = item.value;
        const id = state(at, direction);
        if (item.cost > (best.get(id) ?? Infinity)) continue;
        if (tree.has(key(at))) {
          const path: Point[] = [];
          for (
            let step: string | undefined = id;
            step;
            step = previous.get(step)
          ) {
            const [x, y] = step.split(",").map(Number);
            path.push([x, y]);
          }
          return path.reverse();
        }
        DIRECTIONS.forEach(([dx, dy], next) => {
          if (next === (direction + 2) % 4) return;
          const to: Point = [at[0] + dx, at[1] + dy];
          if (to[0] < -4 || to[0] > 160 || to[1] < -12 || to[1] > 90) return;
          // Wires of other nets are only crossed, not followed or turned on.
          const here = used.get(key(at));
          if (here && here.net !== own && next !== direction) return;
          const there = used.get(key(to));
          if (there && there.net !== own) {
            if (there.fixed || there.axis === next % 2) return;
          }
          const pinNet = pinNets.get(key(to));
          if (blocked.has(key(to)) || (pinNet && pinNet !== own)) return;
          const cost =
            item.cost +
            1 +
            (next === direction ? 0 : 3) +
            (there && there.net !== own ? 5 : 0) +
            (tree.has(key(to)) ? 0 : (avoided.get(key(to)) ?? 0));
          if (cost >= (best.get(state(to, next)) ?? Infinity)) return;
          best.set(state(to, next), cost);
          previous.set(state(to, next), id);
          heap.push(cost, { at: to, direction: next });
        });
      }
      return null;
    }
  }

  // A dot where more than two ends meet, or where a wire ends on another.
  const isInside = (point: Point, { points }: { points: Point[] }) =>
    points.some((to, i) => i > 0 && isBetween(point, points[i - 1], to)) &&
    key(point) !== key(points[0]) &&
    key(point) !== key(points[points.length - 1]);
  const ends = new Map<string, Point>();
  for (const { points } of wires) {
    ends.set(key(points[0]), points[0]);
    ends.set(key(points[points.length - 1]), points[points.length - 1]);
  }
  const junctions = [...ends.values()].filter((end) => {
    const pinCount = pins.filter(({ at }) => key(at) === key(end)).length;
    const passing = wires.filter((wire) => isInside(end, wire)).length;
    return (counts.get(key(end)) ?? 0) + pinCount + passing * 2 > 2;
  });

  const xs = [
    ...pins.map(({ at }) => at[0]),
    ...wires.flatMap(({ points }) => points.map(([x]) => x)),
  ];
  const ys = [
    ...pins.map(({ at }) => at[1]),
    ...wires.flatMap(({ points }) => points.map(([, y]) => y)),
  ];
  const [left, top] = [Math.min(...xs) - 5, Math.min(...ys) - 4];
  return {
    box: [left, top, Math.max(...xs) + 7 - left, Math.max(...ys) + 4 - top],
    parts,
    wires,
    junctions,
    flags,
  };
}

function isBetween([x, y]: Point, [x1, y1]: Point, [x2, y2]: Point) {
  return (
    x >= Math.min(x1, x2) &&
    x <= Math.max(x1, x2) &&
    y >= Math.min(y1, y2) &&
    y <= Math.max(y1, y2) &&
    (x1 === x2 ? x === x1 : y === y1)
  );
}

/** Reads the connections back from the drawing alone. */
function checkSchematic(circuit: CircuitSource, schematic: Schematic) {
  const groups = new Groups();
  const { wires, junctions, flags, parts } = schematic;
  const pins = parts.flatMap(symbolPins);
  wires.forEach(({ points }, i) => {
    const wire = `wire ${i}`;
    // Connected at its ends and at dots, not where it crosses another.
    for (const point of [points[0], points[points.length - 1], ...junctions]) {
      if (
        points.some((to, j) => j > 0 && isBetween(point, points[j - 1], to))
      ) {
        groups.join(wire, key(point));
      }
    }
    for (const { at, part } of pins) {
      const touches = points.some(
        (to, j) => j > 0 && isBetween(at, points[j - 1], to),
      );
      const isEnd = [points[0], points[points.length - 1], ...junctions].some(
        (end) => key(end) === key(at),
      );
      if (touches && !isEnd) throw new Error(`Wire runs over ${part.name}`);
    }
  });
  for (const { net, at } of flags) groups.join(`rail ${net}`, key(at));
  checkNets(
    pins.map(({ net, at }) => ({ net, group: groups.find(key(at)) })),
    "schematic",
  );
  for (const { net } of flags) {
    if (!isRail(circuit, net)) throw new Error(`${net} is not a rail`);
  }
}

function checkNets(pins: { net: string; group: string }[], where: string) {
  const byNet = new Map<string, string>();
  const byGroup = new Map<string, string>();
  for (const { net, group } of pins) {
    if (net === "-") continue;
    if ((byNet.get(net) ?? group) !== group) {
      throw new Error(`${where}: ${net} is interrupted`);
    }
    if ((byGroup.get(group) ?? net) !== net) {
      throw new Error(`${where}: ${net} touches ${byGroup.get(group)}`);
    }
    byNet.set(net, group);
    byGroup.set(group, net);
  }
}

// ---------------------------------------------------------------------------
// Board

type Unplaced = Omit<PlacedPart, "at" | "quarters" | "pins"> & {
  pins: { offset: Point; net: string; label: string }[];
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Terminals stay at an edge. */
  edge?: "top" | "bottom";
};

const LEFT_TO_RIGHT: Record<string, string> = {
  "2N3904": "EBC",
  "2N3906": "EBC",
  "2N5089": "EBC",
  MPSA13: "EBC",
  MPSA18: "EBC",
  BC547: "CBE",
  BC549: "CBE",
  "2N5458": "DSG",
  "2N3819": "DGS",
};

function footprintOf({
  kind,
  value,
}: SourcePart): Exclude<Footprint, "terminal" | "dip8" | "dip16"> {
  switch (kind) {
    case "res":
    case "elko":
    case "ind":
    case "trim":
      return kind;
    case "cap":
      return parseValue(value) <= 1.1e-9
        ? "ceramic"
        : parseValue(value) <= 1.1e-7
          ? "film"
          : "filmLarge";
    case "diode":
    case "schottky":
    case "zener":
      return /^1N(4148|914)|V/.test(value) ? "diode" : "diodeLarge";
    default:
      return "to92";
  }
}

function terminal(
  name: string,
  edge: "top" | "bottom",
  pins: { net: string; label: string }[],
): Unplaced {
  return {
    name,
    footprint: "terminal",
    value: "",
    pins: pins.map((pin, x) => ({ ...pin, offset: [x, 0] })),
    left: 0,
    top: 0,
    right: pins.length - 1,
    bottom: 0,
    edge,
  };
}

function collectParts(circuit: CircuitSource): Unplaced[] {
  const parts = parseParts(circuit.parts);
  const result: Unplaced[] = [];
  const add = (
    name: string,
    value: string,
    footprint: Exclude<Footprint, "terminal">,
    pins: { net: string; label: string }[],
  ) => {
    const { pins: offsets, ...size } = FOOTPRINTS[footprint];
    result.push({
      name,
      value,
      footprint,
      ...size,
      pins: pins.map((pin, i) => ({ ...pin, offset: offsets[i] })),
    });
  };

  const chips = new Map<string, SourcePart[]>();
  const shared = new Map<string, string>();
  for (const part of parts) {
    const { name, kind, value, nets } = part;
    switch (kind) {
      case "opamp":
      case "opampc":
      case "ota": {
        const chip = kind === "opamp" ? name.replace(/[AB]$/, "") : name;
        chips.set(chip, [...(chips.get(chip) ?? []), part]);
        break;
      }
      case "npn":
      case "pnp":
      case "njf": {
        const letters = kind === "njf" ? "DGS" : "CBE";
        const order = LEFT_TO_RIGHT[value];
        if (!order) throw new Error(`No pinout for ${value}`);
        add(
          name,
          value,
          "to92",
          [...order].map((label) => ({
            label,
            net: nets[letters.indexOf(label)],
          })),
        );
        break;
      }
      case "port": {
        const label = name === "LED" ? "LED +" : name === "9V" ? "+9 V" : name;
        result.push(terminal(name, "bottom", [{ net: nets[0], label }]));
        break;
      }
      case "pot":
      case "spdt":
      case "sp4t": {
        const isShared = circuit.shared?.pots.includes(name);
        const names =
          kind === "pot" ? ["1", "2", "3"] : ["Mitte", "1", "2", "3", "4"];
        const pads = new Map<string, string[]>();
        nets.forEach((net, i) => {
          if (net === "-") return;
          if (isShared && i !== 1) {
            shared.set(net, names[i]);
            return;
          }
          pads.set(net, [...(pads.get(net) ?? []), names[i]]);
        });
        result.push(
          terminal(
            name,
            "top",
            [...pads].map(([net, own]) => ({
              net,
              label: `${name} ${own.join("+")}`,
            })),
          ),
        );
        break;
      }
      default:
        add(
          name,
          value,
          footprintOf(part),
          nets.map((net, i) => ({
            net,
            label:
              kind === "elko"
                ? ["Plus", "Minus"][i]
                : ["diode", "schottky", "zener"].includes(kind)
                  ? ["Anode", "Kathode (Ring)"][i]
                  : `${i + 1}`,
          })),
        );
    }
  }
  if (shared.size > 0) {
    result.push(
      terminal(
        circuit.shared?.label ?? "",
        "top",
        [...shared].map(([net, pin]) => ({
          net,
          label: `${circuit.shared?.label} ${pin}`,
        })),
      ),
    );
  }
  result.push(terminal("GND", "bottom", [{ net: "0", label: "GND" }]));

  for (const [chip, units] of chips) {
    const [{ kind, value, nets }] = units;
    const pins = new Map<number, string>();
    if (kind === "ota") {
      const [plus, minus, out, control] = nets;
      const numbers: [number, string][] = [
        [1, control],
        [3, plus],
        [4, minus],
        [5, out],
        [6, "0"],
        [11, "V+"],
      ];
      numbers.forEach(([pin, net]) => pins.set(pin, net));
    } else if (value === "TL071" || value === "LM308") {
      const [plus, minus, out, first, last] = nets;
      const numbers: [number, string][] = [
        [2, minus],
        [3, plus],
        [4, "0"],
        [6, out],
        [7, "V+"],
      ];
      numbers.forEach(([pin, net]) => pins.set(pin, net));
      if (first && last) pins.set(1, first).set(8, last);
    } else {
      if (units.length !== 2) throw new Error(`${chip}: half is unused`);
      pins.set(4, "0").set(8, "V+");
      for (const { name, nets: own } of units) {
        // Plus, minus, output.
        const numbers = name.endsWith("A") ? [3, 2, 1] : [5, 6, 7];
        numbers.forEach((pin, i) => pins.set(pin, own[i]));
      }
    }
    const count = kind === "ota" ? 16 : 8;
    add(
      chip,
      value,
      count === 16 ? "dip16" : "dip8",
      Array.from({ length: count }, (_, i) => ({
        net: pins.get(i + 1) ?? "-",
        label: `${i + 1}`,
      })),
    );
  }
  return result;
}

/** Repeatable random numbers, so that boards only change with the circuit. */
function createRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function placeParts(
  parts: Unplaced[],
  columns: number,
  rows: number,
  random: () => number,
) {
  const grid = new Int16Array(columns * rows).fill(-1);
  const at: Point[] = [];
  const quarters: number[] = [];
  const nets = new Map<string, { part: number; pin: number }[]>();
  parts.forEach(({ pins }, part) =>
    pins.forEach(({ net }, pin) => {
      if (net === "-") return;
      nets.set(net, [...(nets.get(net) ?? []), { part, pin }]);
    }),
  );
  const list = [...nets].map(([net, pins]) => ({
    pins,
    weight: net === "0" || net === "V+" ? 0.5 : 1,
  }));
  const netsOf = parts.map((_, part) =>
    list.flatMap(({ pins }, i) =>
      pins.some((pin) => pin.part === part) ? [i] : [],
    ),
  );

  function cells(part: number, [x, y]: Point, turned: number) {
    const { left, top, right, bottom } = parts[part];
    const [a, b] = [
      turnQuarters([left, top], turned),
      turnQuarters([right, bottom], turned),
    ];
    const x1 = x + Math.min(a[0], b[0]);
    const x2 = x + Math.max(a[0], b[0]);
    const y1 = y + Math.min(a[1], b[1]);
    const y2 = y + Math.max(a[1], b[1]);
    if (x1 < 0 || y1 < 0 || x2 >= columns || y2 >= rows) return null;
    const { edge } = parts[part];
    if (edge === "top" && y1 !== 0) return null;
    if (edge === "bottom" && y2 !== rows - 1) return null;
    // The outer rows belong to the terminals.
    if (!edge && (y1 === 0 || y2 === rows - 1)) return null;
    const result: number[] = [];
    for (let cy = y1; cy <= y2; cy++) {
      for (let cx = x1; cx <= x2; cx++) result.push(cy * columns + cx);
    }
    return result;
  }

  const order = parts
    .map((part, i) => ({
      i,
      size: (part.right - part.left + 1) * (part.bottom - part.top + 1),
    }))
    .sort((a, b) => b.size - a.size);
  for (const { i } of order) {
    let placed = false;
    const tryAt = (point: Point, turned: number) => {
      const own = cells(i, point, turned);
      if (!own || own.some((cell) => grid[cell] >= 0)) return false;
      own.forEach((cell) => (grid[cell] = i));
      at[i] = point;
      quarters[i] = turned;
      return true;
    };
    for (let attempt = 0; attempt < 400 && !placed; attempt++) {
      placed = tryAt(
        [Math.floor(random() * columns), Math.floor(random() * rows)],
        parts[i].edge ? 0 : Math.floor(random() * 4),
      );
    }
    for (let y = 0; y < rows && !placed; y++) {
      for (let x = 0; x < columns && !placed; x++) {
        for (let q = 0; q < (parts[i].edge ? 1 : 4) && !placed; q++) {
          placed = tryAt([x, y], q);
        }
      }
    }
    if (!placed) return null;
  }

  const holeOf = (part: number, pin: number): Point => {
    const [dx, dy] = turnQuarters(parts[part].pins[pin].offset, quarters[part]);
    return [at[part][0] + dx, at[part][1] + dy];
  };
  // Length of the shortest tree for small nets, half the outline for others.
  function length(index: number) {
    const { pins, weight } = list[index];
    const holes = pins.map(({ part, pin }) => holeOf(part, pin));
    const reached = holes.map((_, i) =>
      i === 0 ? 0 : distanceTo(holes[0], holes[i]),
    );
    const done = holes.map((_, i) => i === 0);
    let total = 0;
    for (let count = 1; count < holes.length; count++) {
      let next = -1;
      for (let i = 0; i < holes.length; i++) {
        if (!done[i] && (next < 0 || reached[i] < reached[next])) next = i;
      }
      done[next] = true;
      total += reached[next];
      for (let i = 0; i < holes.length; i++) {
        if (!done[i])
          reached[i] = Math.min(reached[i], distanceTo(holes[next], holes[i]));
      }
    }
    return total * weight;
  }
  const lengths = list.map((_, i) => length(i));
  const rounds = 9000 * parts.length;
  for (let round = 0; round < rounds; round++) {
    const heat = 6 * (1 - round / rounds) ** 2 + 0.05;
    const part = Math.floor(random() * parts.length);
    const reach = Math.max(2, Math.round((1 - round / rounds) * columns * 0.6));
    const move = (range: number) => Math.round((random() * 2 - 1) * range);
    const swap = random() < 0.25 ? Math.floor(random() * parts.length) : -1;
    const changed: { i: number; at: Point; quarters: number }[] = [];
    if (swap >= 0) {
      if (swap === part) continue;
      changed.push({
        i: part,
        at: at[swap],
        quarters: parts[part].edge ? 0 : Math.floor(random() * 4),
      });
      changed.push({ i: swap, at: at[part], quarters: quarters[swap] });
    } else {
      changed.push({
        i: part,
        at: [
          at[part][0] + move(reach),
          parts[part].edge ? at[part][1] : at[part][1] + move(reach),
        ],
        quarters:
          parts[part].edge || random() < 0.5
            ? quarters[part]
            : Math.floor(random() * 4),
      });
    }
    const before = changed.map(({ i }) => ({
      i,
      at: at[i],
      quarters: quarters[i],
    }));
    const old = before.map(({ i }) => cells(i, at[i], quarters[i]) ?? []);
    const next = changed.map((change) =>
      cells(change.i, change.at, change.quarters),
    );
    old.forEach((own) => own.forEach((cell) => (grid[cell] = -1)));
    const isFree =
      next.every((own) => own?.every((cell) => grid[cell] < 0)) &&
      !(next.length > 1 && next[0]?.some((cell) => next[1]?.includes(cell)));
    let accepted = false;
    if (isFree) {
      for (const change of changed) {
        at[change.i] = change.at;
        quarters[change.i] = change.quarters;
      }
      const affected = [...new Set(changed.flatMap(({ i }) => netsOf[i]))];
      const updated = affected.map(length);
      const difference = affected.reduce(
        (sum, net, i) => sum + updated[i] - lengths[net],
        0,
      );
      accepted = difference <= 0 || random() < Math.exp(-difference / heat);
      if (accepted) affected.forEach((net, i) => (lengths[net] = updated[i]));
      else {
        for (const change of before) {
          at[change.i] = change.at;
          quarters[change.i] = change.quarters;
        }
      }
    }
    (accepted ? next : old).forEach((own, i) =>
      own?.forEach((cell) => (grid[cell] = changed[i].i)),
    );
  }
  return parts.map(
    ({ name, footprint, value, pins }, part): PlacedPart => ({
      name,
      footprint,
      value,
      at: at[part],
      quarters: quarters[part],
      pins: pins.map(({ net, label }, pin) => ({
        hole: holeOf(part, pin),
        net,
        label,
      })),
    }),
  );
}

function distanceTo(a: Point, b: Point) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
}

/** Bare wire where nets do not get in each other's way, insulated elsewhere. */
function connectParts(
  parts: PlacedPart[],
  columns: number,
  rows: number,
): Pick<Board, "traces" | "wires"> {
  const cell = ([x, y]: Point) => y * columns + x;
  const pointOf = (index: number): Point => [
    index % columns,
    Math.floor(index / columns),
  ];
  const pinNet = new Map<number, string>();
  const nets = new Map<string, number[]>();
  let unused = 0;
  for (const { pins } of parts) {
    for (const { hole, net } of pins) {
      pinNet.set(cell(hole), net === "-" ? `-${unused++}` : net);
      if (net !== "-") nets.set(net, [...(nets.get(net) ?? []), cell(hole)]);
    }
  }
  const history = new Float64Array(columns * rows);
  type Path = number[];
  let paths = new Map<string, Path[]>();

  function routeNet(
    net: string,
    holes: number[],
    users: Map<number, Set<string>>,
    pressure: number,
    strict: boolean,
  ) {
    const tree = new Set([holes[0]]);
    const left = new Set(holes.slice(1));
    const result: Path[] = [];
    const failed: number[] = [];
    while (left.size > 0) {
      const costs = new Map<number, number>();
      const previous = new Map<number, number>();
      const heap = new Heap<number>();
      for (const start of tree) {
        costs.set(start, 0);
        heap.push(0, start);
      }
      let found = -1;
      for (let item = heap.pop(); item; item = heap.pop()) {
        const here = item.value;
        if (item.cost > (costs.get(here) ?? Infinity)) continue;
        if (left.has(here)) {
          found = here;
          break;
        }
        const [x, y] = pointOf(here);
        for (const [dx, dy] of DIRECTIONS) {
          const [nx, ny] = [x + dx, y + dy];
          if (nx < 0 || ny < 0 || nx >= columns || ny >= rows) continue;
          const there = cell([nx, ny]);
          const owner = pinNet.get(there);
          if (owner !== undefined && owner !== net) continue;
          const others = [...(users.get(there) ?? [])].filter(
            (name) => name !== net,
          ).length;
          if (strict && others > 0) continue;
          const cost = item.cost + 1 + history[there] + others * pressure;
          if (cost >= (costs.get(there) ?? Infinity)) continue;
          costs.set(there, cost);
          previous.set(there, here);
          heap.push(cost, there);
        }
      }
      if (found < 0) {
        failed.push(...left);
        break;
      }
      left.delete(found);
      const path = [found];
      for (
        let step = previous.get(found);
        step !== undefined;
        step = previous.get(step)
      ) {
        path.push(step);
        if (tree.has(step)) break;
      }
      path.forEach((step) => {
        tree.add(step);
        left.delete(step);
      });
      result.push(path);
    }
    return { result, tree, failed };
  }

  const names = [...nets.keys()].filter(
    (net) => (nets.get(net)?.length ?? 0) > 1,
  );
  const users = new Map<number, Set<string>>();
  const setUse = (net: string, own: Path[], isUsed: boolean) => {
    for (const step of own.flat()) {
      const set = users.get(step) ?? new Set();
      if (isUsed) set.add(net);
      else set.delete(net);
      users.set(step, set);
    }
  };
  for (let round = 0; round < 60; round++) {
    for (const net of names) {
      setUse(net, paths.get(net) ?? [], false);
      const { result } = routeNet(
        net,
        nets.get(net) ?? [],
        users,
        0.5 + round * 0.6,
        false,
      );
      paths.set(net, result);
      setUse(net, result, true);
    }
    const crowded = [...users].filter(([, own]) => own.size > 1);
    if (crowded.length === 0) break;
    crowded.forEach(([step]) => (history[step] += 0.4));
  }

  // Drop the paths with the most conflicts, then connect what is left without
  // sharing any hole.
  for (;;) {
    let worst = { conflicts: 0, net: "", index: -1 };
    for (const [net, own] of paths) {
      own.forEach((path, index) => {
        const conflicts = path.filter(
          (step) => (users.get(step)?.size ?? 0) > 1,
        ).length;
        const score = conflicts / Math.sqrt(path.length);
        if (conflicts > 0 && score > worst.conflicts)
          worst = { conflicts: score, net, index };
      });
    }
    if (worst.index < 0) break;
    const own = paths.get(worst.net) ?? [];
    setUse(worst.net, own, false);
    own.splice(worst.index, 1);
    setUse(worst.net, own, true);
  }

  const wires: Board["wires"] = [];
  for (const net of names) {
    const own = paths.get(net) ?? [];
    const pieces = () => {
      const groups = new Groups();
      own.forEach((path) =>
        path.forEach((step) => groups.join(`${step}`, `${path[0]}`)),
      );
      const result = new Map<string, Set<number>>();
      for (const step of [...(nets.get(net) ?? []), ...own.flat()]) {
        const root = groups.find(`${step}`);
        result.set(root, (result.get(root) ?? new Set()).add(step));
      }
      return [...result.values()];
    };
    // A way that opened up after others were dropped.
    for (let current = pieces(), i = 1; i < current.length; ) {
      const path = shortest(net, current[0], current[i]);
      if (!path) {
        i++;
        continue;
      }
      own.push(path);
      setUse(net, [path], true);
      current = pieces();
      i = 1;
    }
    const current = pieces();
    while (current.length > 1) {
      let best = { length: Infinity, from: 0, to: 0, index: 1 };
      for (let index = 1; index < current.length; index++) {
        for (const from of current[0]) {
          for (const to of current[index]) {
            const [a, b] = [pointOf(from), pointOf(to)];
            const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
            if (length < best.length) best = { length, from, to, index };
          }
        }
      }
      wires.push({ net, from: pointOf(best.from), to: pointOf(best.to) });
      const [piece] = current.splice(best.index, 1);
      piece.forEach((step) => current[0].add(step));
    }
  }

  function shortest(net: string, from: Set<number>, to: Set<number>) {
    const previous = new Map<number, number>(
      [...from].map((step) => [step, -1]),
    );
    const queue = [...from];
    for (const here of queue) {
      if (to.has(here)) {
        const path = [here];
        for (
          let step = previous.get(here) ?? -1;
          step >= 0;
          step = previous.get(step) ?? -1
        ) {
          path.push(step);
        }
        return path;
      }
      const [x, y] = pointOf(here);
      for (const [dx, dy] of DIRECTIONS) {
        const [nx, ny] = [x + dx, y + dy];
        if (nx < 0 || ny < 0 || nx >= columns || ny >= rows) continue;
        const there = cell([nx, ny]);
        const owner = pinNet.get(there);
        if (previous.has(there) || (owner !== undefined && owner !== net))
          continue;
        if ([...(users.get(there) ?? [])].some((name) => name !== net))
          continue;
        previous.set(there, here);
        queue.push(there);
      }
    }
    return null;
  }

  return {
    traces: [...paths].flatMap(([net, own]) =>
      own.map((path) => ({ net, points: simplify(path.map(pointOf)) })),
    ),
    wires,
  };
}

function createBoard(circuit: CircuitSource, name: string): Board {
  const parts = collectParts(circuit);
  const cells = parts.reduce(
    (sum, { left, top, right, bottom, edge }) =>
      edge ? sum : sum + (right - left + 1) * (bottom - top + 1),
    0,
  );
  const edgeLength = parts.reduce(
    (sum, { edge, right }) => (edge === "top" ? sum + right + 1 : sum),
    0,
  );
  let best: { board: Board; score: number } | undefined;
  for (const fill of [0.58, 0.5, 0.43]) {
    const area = cells / fill;
    const columns = Math.max(
      edgeLength,
      Math.round(Math.sqrt(area * 1.25)),
      14,
    );
    const rows = Math.ceil(area / columns) + 2;
    for (let seed = 1; seed <= 12; seed++) {
      const placed = placeParts(parts, columns, rows, createRandom(seed));
      if (!placed) continue;
      const board = {
        columns,
        rows,
        parts: placed,
        ...connectParts(placed, columns, rows),
      };
      // An insulated wire is more work than a slightly larger board.
      const score = board.wires.length * 18 + columns * rows;
      if (!best || score < best.score) best = { board, score };
    }
  }
  if (!best) throw new Error(`${name}: the parts do not fit`);
  return best.board;
}

/** Reads the connections back from the finished board alone. */
function checkBoard(circuit: CircuitSource, board: Board) {
  const { columns, rows, parts, traces, wires } = board;
  const groups = new Groups();
  const owners = new Map<string, string>();
  for (const { net, points } of traces) {
    points.slice(1).forEach((to, i) => {
      const from = points[i];
      const steps = distanceTo(from, to);
      for (let step = 0; step <= steps; step++) {
        const at: Point = [
          from[0] + ((to[0] - from[0]) / steps) * step,
          from[1] + ((to[1] - from[1]) / steps) * step,
        ];
        if ((owners.get(key(at)) ?? net) !== net) {
          throw new Error(`board: ${net} runs over ${owners.get(key(at))}`);
        }
        owners.set(key(at), net);
        groups.join(key(at), key(from));
      }
    });
  }
  for (const { from, to } of wires) groups.join(key(from), key(to));

  const covered = new Set<string>();
  for (const { name, footprint, at, quarters, pins } of parts) {
    const size =
      footprint === "terminal"
        ? { left: 0, top: 0, right: pins.length - 1, bottom: 0 }
        : FOOTPRINTS[footprint];
    const [a, b] = [
      turnQuarters([size.left, size.top], quarters),
      turnQuarters([size.right, size.bottom], quarters),
    ];
    for (let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) {
      for (let y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]); y++) {
        const [cx, cy] = [at[0] + x, at[1] + y];
        const isOnBoard = cx >= 0 && cy >= 0 && cx < columns && cy < rows;
        if (!isOnBoard || covered.has(key([cx, cy]))) {
          throw new Error(`board: ${name} overlaps another part or the edge`);
        }
        covered.add(key([cx, cy]));
      }
    }
  }
  const pins = parts.flatMap((part) => part.pins);
  checkNets(
    pins.map(({ net, hole }) => ({ net, group: groups.find(key(hole)) })),
    "board",
  );
  // Every net of the circuit is on the board.
  const nets = new Set(pins.map(({ net }) => net));
  for (const { name, nets: own } of parseParts(circuit.parts)) {
    for (const net of own) {
      if (net !== "-" && !nets.has(net))
        throw new Error(`board: ${name} misses ${net}`);
    }
  }
}

// ---------------------------------------------------------------------------

const keepBoards = process.argv.includes("--keep-boards");
const selected = process.argv.slice(2).filter((name) => !name.startsWith("--"));

/** The board from last time, if it still belongs to the circuit. */
function readBoard(circuit: CircuitSource, file: URL) {
  if (!keepBoards || !existsSync(file)) return undefined;
  const { board }: Layout = JSON.parse(readFileSync(file, "utf8"));
  const describe = (parts: { name: string; value: string }[]) =>
    parts.map(({ name, value }) => `${name} ${value}`).join();
  return describe(board.parts) === describe(collectParts(circuit))
    ? board
    : undefined;
}

for (const [name, circuit] of Object.entries(circuitSources)) {
  if (selected.length > 0 && !selected.includes(name)) continue;
  const schematic = drawSchematic(circuit, name);
  checkSchematic(circuit, schematic);
  const file = new URL(`../config/layouts/${name}.json`, import.meta.url);
  const board = readBoard(circuit, file) ?? createBoard(circuit, name);
  checkBoard(circuit, board);
  const layout: Layout = { schematic, board };
  writeFileSync(file, `${JSON.stringify(layout)}\n`);
  console.log(
    `${name}: ${schematic.parts.length} parts, ${board.columns} × ${board.rows} holes, ${board.wires.length} insulated wires`,
  );
}
