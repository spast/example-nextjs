// Finds a place in the breadboard for every part of the effects in
// config/effects/circuits.ts and writes them to config/effects/<effect>.json.
//
//   node --experimental-transform-types scripts/create-breadboards.ts [effect...]
//
// The connections are read back from the holes and compared with the circuit.

import { writeFileSync } from "node:fs";
import {
  effectCircuits,
  type EffectCircuit,
} from "../config/effects/circuits.ts";

/** Above or below the gap. */
type Half = 0 | 1;
/** Five connected holes. */
type Strip = { net: string; half: Half; column: number };
type Item = { name: string; type: string; value: string; nets: string[] };
/** The strip is -1 for rails and the pins of pots. */
type Leg = { net: string; strip: number };
type Flexible = Item & { legs: Leg[] };
type Rigid = Item & { first: number; isReversed: boolean };
type Placed = {
  name: string;
  type: string;
  value: number | string;
  legs: string[];
};

/** Rails of the upper and the lower half. */
const RAILS: Record<string, [string, string]> = {
  "0": ["o-", "u-"],
  "V+": ["o+", "o+"],
  VB: ["u+", "u+"],
};
/** Rows of both halves, in the order in which parts along the board use them. */
const FLAT_ROWS = ["ihgfj", "bcdea"];
const ROWS_FROM_RAIL = ["jihgf", "abcde"];
const ROWS_FROM_GAP = ["fghij", "edcba"];
const TRANSISTOR_ROWS = [
  { legs: "g", body: "h" },
  { legs: "c", body: "d" },
];
const RIGID = ["npn", "pnp", "njf", "nmos", "opamp"];
const MAX_WIDTH = 58;
const ITERATIONS = 120_000;
const SEEDS = 4;

const isRail = (net: string) => net in RAILS;
const isPin = (net: string) => /^P\d\.\d$/.test(net);

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parse({ parts }: EffectCircuit): Item[] {
  return parts
    .trim()
    .split("\n")
    .map((line) => {
      const [name, type, value, ...nets] = line.trim().split(/\s+/);
      return { name, type, value, nets };
    });
}

/** Simulated annealing. */
function createBlock(effect: EffectCircuit, seed: number) {
  const next = random(seed);
  const pick = (count: number) => Math.floor(next() * count);
  const items = parse(effect);
  const strips: Strip[] = [];

  const rigids: Rigid[] = [];
  for (const item of items.filter(({ type }) => RIGID.includes(type))) {
    const rigid = { ...item, first: strips.length, isReversed: false };
    for (const net of item.nets) strips.push({ net, half: 0, column: 0 });
    moveRigid(rigid, 1 + rigids.length * 5, (rigids.length % 2) as Half);
    rigids.push(rigid);
  }
  const rigidStrips = strips.length;

  const isOutAtPot = !items.some(({ nets }) => nets.includes("OUT"));
  const pins: Item[] = [
    ...items.filter(({ type }) => !RIGID.includes(type)),
    ...effect.pots
      .flatMap(({ nets }, pot) =>
        nets.map((net, leg) => ({
          name: "",
          type: "wire",
          value: "",
          nets: [`P${pot + 1}.${leg + 1}`, net],
        })),
      )
      .filter(({ nets }) => !(isOutAtPot && nets.includes("OUT"))),
    // The effects before and after this one are plugged in here.
    ...["IN", ...(isOutAtPot ? [] : ["OUT"])].map((port) => ({
      name: port,
      type: "port",
      value: "",
      nets: [port],
    })),
  ];
  const wanted = new Map<string, number>();
  for (const net of pins.flatMap(({ nets }) => nets)) {
    if (!isRail(net) && !isPin(net)) {
      wanted.set(net, (wanted.get(net) ?? 0) + 1);
    }
  }
  for (const [net, count] of wanted) {
    const own = strips.filter((strip) => strip.net === net).length;
    // Transistors leave three holes free. Wires between strips need two.
    let free = own * 3 - Math.max(0, own - 1) * 2;
    let isFirst = own === 0;
    while (free < count) {
      strips.push({ net, half: pick(2) as Half, column: 1 + pick(30) });
      free += isFirst ? 5 : 3;
      isFirst = false;
    }
  }

  function anyStrip(net: string) {
    if (isRail(net) || isPin(net)) return -1;
    const own = strips.flatMap((strip, index) =>
      strip.net === net ? [index] : [],
    );
    return own[pick(own.length)];
  }
  const flexibles: Flexible[] = pins.map((item) => ({
    ...item,
    legs: item.nets.map((net) => ({ net, strip: anyStrip(net) })),
  }));
  const choices = flexibles.flatMap(({ legs }) =>
    legs.filter(
      ({ net, strip }) =>
        strip >= 0 && strips.filter((other) => other.net === net).length > 1,
    ),
  );

  function moveRigid(
    { type, first, isReversed }: Rigid,
    to: number,
    half: Half,
  ) {
    const isChip = type === "opamp";
    for (let i = 0; i < (isChip ? 8 : 3); i++) {
      const strip = strips[first + i];
      if (isChip) {
        strip.half = i < 4 ? 1 : 0;
        strip.column = to + (i < 4 ? i : 7 - i);
      } else {
        strip.half = half;
        strip.column = to + (isReversed ? 2 - i : i);
      }
    }
  }

  /** Puts everything into holes. The cost counts what does not fit. */
  function assign() {
    const taken = new Set<string>();
    const placed: Placed[] = [];
    const ports: Record<string, string> = {};
    let cost = 0;
    let faults = 0;
    const fault = (penalty: number) => {
      cost += penalty;
      faults++;
    };

    const seen = new Set<string>();
    let width = 0;
    for (const { half, column } of strips) {
      width = Math.max(width, column);
      const key = `${half}${column}`;
      if (seen.has(key)) fault(60);
      seen.add(key);
      if (column < 1 || column > MAX_WIDTH) fault(200);
    }
    cost += width * 0.7;

    function take(hole: string) {
      taken.add(hole);
      return hole;
    }
    function anyHole({ half, column }: Strip, order: string[]) {
      for (const row of order[half]) {
        if (!taken.has(row + column)) return take(row + column);
      }
      fault(40);
      return `${order[half][0]}${column}`;
    }
    function add({ name, type, value }: Item, legs: string[]) {
      const number = value === "" ? Number.NaN : Number(value);
      placed.push({
        name,
        type,
        value: Number.isNaN(number) ? value : number,
        legs,
      });
    }
    const addWire = (...legs: string[]) =>
      add({ name: "", type: "wire", value: "", nets: [] }, legs);

    for (const rigid of rigids) {
      const own = strips.slice(rigid.first, rigid.first + rigid.nets.length);
      if (rigid.type === "opamp") {
        add(
          rigid,
          own.map(({ half, column }) => take((half ? "e" : "f") + column)),
        );
        continue;
      }
      const rows = TRANSISTOR_ROWS[own[0].half];
      add(
        rigid,
        own.map(({ column }) => take(rows.legs + column)),
      );
      for (const { column } of own) take(rows.body + column);
    }

    const flat: { part: Flexible; a: Strip; b: Strip; length: number }[] = [];
    const others: Flexible[] = [];
    for (const part of flexibles) {
      const [a, b] = part.legs.map(({ strip }) => strips[strip]);
      if (a && b && a.half === b.half) {
        flat.push({ part, a, b, length: Math.abs(a.column - b.column) });
      } else {
        others.push(part);
      }
    }
    flat.sort((one, two) => one.length - two.length);
    for (const { part, a, b, length } of flat) {
      cost += length < 4 ? (4 - length) * 6 : (length - 4) * 1.5;
      const from = Math.min(a.column, b.column);
      const row = [...FLAT_ROWS[a.half]].find((name) => {
        for (let i = 0; i <= length; i++) {
          if (taken.has(name + (from + i))) return false;
        }
        return true;
      });
      if (row) for (let i = 0; i <= length; i++) take(row + (from + i));
      else fault(35);
      const name = row ?? FLAT_ROWS[a.half][0];
      add(part, [name + a.column, name + b.column]);
    }
    for (const part of others) {
      const { legs, name, type } = part;
      if (type === "port") {
        const strip = strips[legs[0].strip];
        ports[name] = anyHole(strip, ROWS_FROM_RAIL);
        cost += strip.column * 0.1;
        continue;
      }
      const isWire = type === "wire";
      if (legs.every(({ strip }) => strip >= 0)) {
        const [a, b] = legs.map(({ strip }) => strips[strip]);
        cost += 3 + Math.abs(a.column - b.column) * 1.5;
        add(
          part,
          [a, b].map((strip) => {
            const hole = anyHole(strip, ROWS_FROM_GAP);
            if (!/[ef]/.test(hole[0])) cost += 6;
            return hole;
          }),
        );
        continue;
      }
      const strip = strips[Math.max(...legs.map((leg) => leg.strip))];
      add(
        part,
        legs.map((leg) => {
          if (leg.strip >= 0) {
            const hole = anyHole(strip, ROWS_FROM_RAIL);
            // Its body would cover the holes on the way to the rail.
            if (!isWire && !/[aj]/.test(hole[0])) cost += 14;
            return hole;
          }
          if (isPin(leg.net)) {
            if (strip?.half) cost += 3;
            return leg.net;
          }
          const rail = RAILS[leg.net][strip?.half ?? 0];
          if (strip && (rail[0] === "u") !== (strip.half === 1)) {
            cost += isWire ? 6 : 25;
          }
          return `${rail}${strip?.column ?? 1}`;
        }),
      );
    }

    // From legs of chips and transistors to the rails.
    for (const strip of strips) {
      if (!isRail(strip.net)) continue;
      const rail = RAILS[strip.net][strip.half];
      if ((rail[0] === "u") !== (strip.half === 1)) cost += 6;
      addWire(anyHole(strip, ROWS_FROM_RAIL), `${rail}${strip.column}`);
    }
    // The shortest wires that connect all strips of a net.
    for (const net of new Set(strips.map((strip) => strip.net))) {
      if (isRail(net)) continue;
      const open = strips.filter((strip) => strip.net === net);
      const joined = open.splice(0, 1);
      while (open.length > 0) {
        let best = { length: Number.POSITIVE_INFINITY, from: joined[0], to: 0 };
        open.forEach((to, index) => {
          for (const from of joined) {
            const length =
              Math.abs(from.column - to.column) +
              (from.half === to.half ? 0 : 3);
            if (length < best.length) best = { length, from, to: index };
          }
        });
        const [to] = open.splice(best.to, 1);
        cost += 4 + best.length;
        addWire(anyHole(best.from, ROWS_FROM_GAP), anyHole(to, ROWS_FROM_GAP));
        joined.push(to);
      }
    }
    // One of six columns has no holes in the rails.
    const railHoles = width - Math.ceil(width / 6);
    for (const rail of ["o+", "o-", "u+", "u-"]) {
      const count = placed
        .flatMap(({ legs }) => legs)
        .filter((leg) => leg.startsWith(rail)).length;
      if (count > railHoles) fault((count - railHoles) * 20);
    }
    return { cost, faults, placed, ports, width };
  }

  const save = () => ({
    strips: strips.map((strip) => ({ ...strip })),
    legs: flexibles.map(({ legs }) => legs.map(({ strip }) => strip)),
    reversed: rigids.map(({ isReversed }) => isReversed),
  });
  let current = assign().cost;
  let best = current;
  let bestState = save();
  const limit = Math.min(MAX_WIDTH, Math.ceil(strips.length / 2) + 12);
  for (let i = 0; i < ITERATIONS; i++) {
    const heat = 14 * (1 - i / ITERATIONS) ** 2 + 0.05;
    const kind = next();
    let undo: () => void;
    if (kind < 0.25 && rigids.length > 0) {
      const rigid = rigids[pick(rigids.length)];
      const own = strips.slice(rigid.first, rigid.first + rigid.nets.length);
      const before = own.map((strip) => ({ ...strip }));
      const wasReversed = rigid.isReversed;
      const left = Math.min(...own.map(({ column }) => column));
      const { half } = own[0];
      if (next() < 0.3) rigid.isReversed = !wasReversed;
      moveRigid(
        rigid,
        Math.max(1, next() < 0.5 ? left + pick(7) - 3 : 1 + pick(limit)),
        next() < 0.25 ? ((1 - half) as Half) : half,
      );
      undo = () => {
        rigid.isReversed = wasReversed;
        own.forEach((strip, index) => Object.assign(strip, before[index]));
      };
    } else if (kind < 0.8 && strips.length > rigidStrips) {
      const any = () => strips[rigidStrips + pick(strips.length - rigidStrips)];
      const [strip, other] = [any(), any()];
      const [before, otherBefore] = [{ ...strip }, { ...other }];
      if (next() < 0.25) {
        strip.half = otherBefore.half;
        strip.column = otherBefore.column;
        other.half = before.half;
        other.column = before.column;
      } else {
        strip.column = Math.max(
          1,
          next() < 0.6 ? strip.column + pick(7) - 3 : 1 + pick(limit),
        );
        if (next() < 0.3) strip.half = (1 - strip.half) as Half;
      }
      undo = () => {
        Object.assign(other, otherBefore);
        Object.assign(strip, before);
      };
    } else if (choices.length > 0) {
      const leg = choices[pick(choices.length)];
      const before = leg.strip;
      leg.strip = anyStrip(leg.net);
      undo = () => {
        leg.strip = before;
      };
    } else {
      continue;
    }
    const { cost } = assign();
    if (cost <= current || next() < Math.exp((current - cost) / heat)) {
      current = cost;
      if (cost < best) {
        best = cost;
        bestState = save();
      }
    } else {
      undo();
    }
  }

  strips.forEach((strip, i) => Object.assign(strip, bestState.strips[i]));
  flexibles.forEach(({ legs }, i) =>
    legs.forEach((leg, j) => {
      leg.strip = bestState.legs[i][j];
    }),
  );
  const { cost, faults, placed, ports, width } = assign();
  const left = Math.min(...strips.map(({ column }) => column)) - 1;
  const shift = (leg: string) =>
    isPin(leg)
      ? leg
      : leg.replace(/\d+$/, (column) => `${Number(column) - left}`);
  const outPot = effect.pots.findIndex(({ nets }) => nets.includes("OUT"));
  return {
    cost,
    faults,
    block: {
      width: width - left,
      in: shift(ports.IN),
      out: isOutAtPot ? `P${outPot + 1}.2` : shift(ports.OUT),
      parts: placed.map((part) => ({ ...part, legs: part.legs.map(shift) })),
    },
  };
}

type Block = ReturnType<typeof createBlock>["block"];

/** Compares the connections in the holes with the circuit. */
function check(effect: EffectCircuit, block: Block) {
  const fail = (text: string) => {
    throw new Error(`${effect.id}: ${text}`);
  };
  const parents = new Map<string, string>();
  function root(key: string): string {
    const parent = parents.get(key);
    return parent === undefined || parent === key ? key : root(parent);
  }
  function stripOf(leg: string) {
    if (isPin(leg)) return leg;
    if (/^[ou]-/.test(leg)) return "ground";
    if (/^[ou]\+/.test(leg)) return leg.slice(0, 2);
    return `${leg[0] <= "e" ? "a" : "f"}${leg.slice(1)}`;
  }

  const legs = [
    ...block.parts.flatMap((part) => part.legs),
    block.in,
    block.out,
  ];
  const holes = legs.filter((leg) => !/^[ou][+-]/.test(leg));
  if (new Set(holes).size !== holes.length) fail("a hole is used twice");
  for (const part of block.parts) {
    if (part.type === "wire") {
      parents.set(root(stripOf(part.legs[0])), root(stripOf(part.legs[1])));
    }
  }

  const places = new Map([
    ["0", root("ground")],
    ["V+", root("o+")],
    ["VB", root("u+")],
  ]);
  function connect(net: string, leg: string, label: string) {
    const place = root(stripOf(leg));
    if ((places.get(net) ?? place) !== place) {
      fail(`${label} is not connected to ${net}`);
    }
    places.set(net, place);
  }
  for (const { name, nets } of parse(effect)) {
    const part = block.parts.find((other) => other.name === name);
    if (!part) return fail(`${name} is missing`);
    nets.forEach((net, i) => connect(net, part.legs[i], `${name}.${i + 1}`));
  }
  effect.pots.forEach(({ nets, name }, pot) =>
    nets.forEach((net, leg) =>
      connect(net, `P${pot + 1}.${leg + 1}`, `${name}.${leg + 1}`),
    ),
  );
  connect("IN", block.in, "IN");
  connect("OUT", block.out, "OUT");
  if (new Set(places.values()).size !== places.size) fail("nets are shorted");
}

const selected = process.argv.slice(2);
for (const effect of effectCircuits) {
  if (selected.length > 0 && !selected.includes(effect.id)) continue;
  const [best] = Array.from({ length: SEEDS }, (_, index) =>
    createBlock(effect, index + 1),
  ).sort((a, b) => a.cost - b.cost);
  if (best.faults > 0) throw new Error(`${effect.id}: parts do not fit`);
  check(effect, best.block);
  writeFileSync(
    new URL(`../config/effects/${effect.id}.json`, import.meta.url),
    `${JSON.stringify(best.block)}\n`,
  );
  console.log(
    `${effect.id}: ${best.block.width} columns, ${best.block.parts.length} parts, cost ${best.cost.toFixed(0)}`,
  );
}
