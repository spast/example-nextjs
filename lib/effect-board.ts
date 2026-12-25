import { type Effect, getEffect } from "@/config/effects";
import {
  buildCircuit,
  COLUMNS,
  type Design,
  isHole,
  joinStrips,
  type PlacedPart,
  POTS,
  stripOf,
} from "@/lib/breadboard";
import { createSteps, explain, type GuideStep } from "@/lib/build-guide";
import { CircuitSimulator, type Netlist } from "@/lib/circuit-simulator";

// Several effects side by side in the ProtoBoard, one after the other in the
// path of the signal.

export type BoardEffect = {
  id: string;
  board: number;
  /** Its first column. */
  column: number;
  /** Indices of its pots. */
  pots: number[];
};

export type EffectBoard = {
  /** In the order of the signal. */
  effects: BoardEffect[];
  /** Keys of the parts that are in the real board. */
  placed: string[];
};

export const EMPTY_BOARD: EffectBoard = { effects: [], placed: [] };

/** The columns before are for the wires that power the rails. */
const FIRST_COLUMN = 5;
const GAP = 2;
const BOARDS = [1, 2];

const widthOf = (id: string) => getEffect(id)?.block.width ?? 0;

function isFree(
  effects: BoardEffect[],
  board: number,
  column: number,
  width: number,
) {
  return (
    column >= FIRST_COLUMN &&
    column + width - 1 <= COLUMNS - 1 &&
    effects.every(
      (other) =>
        other.board !== board ||
        column >= other.column + widthOf(other.id) + GAP ||
        other.column >= column + width + GAP,
    )
  );
}

/** Whether saved effects still fit side by side. */
export function isPossible(effects: BoardEffect[]) {
  const pots = effects.flatMap((effect) => effect.pots);
  return (
    new Set(effects.map(({ id }) => id)).size === effects.length &&
    new Set(pots).size === pots.length &&
    pots.every((pot) => pot >= 0 && pot < POTS) &&
    effects.every(({ id, board, column, pots: own }, index) => {
      const effect = getEffect(id);
      return (
        effect !== undefined &&
        own.length === effect.pots.length &&
        BOARDS.includes(board) &&
        isFree(effects.slice(0, index), board, column, effect.block.width)
      );
    })
  );
}

/** Puts an effect at the end of the chain. Returns why if it does not fit. */
export function addEffect(plan: EffectBoard, id: string): EffectBoard | string {
  const effect = getEffect(id);
  if (!effect) return "Diesen Effekt gibt es nicht.";
  const used = plan.effects.flatMap(({ pots }) => pots);
  const pots = Array.from({ length: POTS }, (_, index) => index)
    .filter((index) => !used.includes(index))
    .slice(0, effect.pots.length);
  if (pots.length < effect.pots.length) {
    return `Zu wenig freie Potis: ${effect.name} braucht ${effect.pots.length}, frei ${pots.length === 1 ? "ist" : "sind"} ${pots.length} von ${POTS}.`;
  }
  // Nothing that is already plugged in has to move.
  for (const board of BOARDS) {
    for (let column = FIRST_COLUMN; column < COLUMNS; column++) {
      if (!isFree(plan.effects, board, column, effect.block.width)) continue;
      return clean({
        ...plan,
        effects: [...plan.effects, { id, board, column, pots }],
      });
    }
  }
  return "Auf den Steckbrettern ist kein Platz mehr.";
}

export function removeEffect(plan: EffectBoard, id: string): EffectBoard {
  return clean({
    ...plan,
    effects: plan.effects.filter((effect) => effect.id !== id),
  });
}

/** Drops keys of parts that are no longer needed. */
export function clean(plan: EffectBoard): EffectBoard {
  const keys = new Set(createPlan(plan.effects).steps.map(({ key }) => key));
  return { ...plan, placed: plan.placed.filter((key) => keys.has(key)) };
}

export type PlanStep = GuideStep & { key: string; effect: Effect | null };

export type Plan = {
  parts: PlacedPart[];
  pots: Design["pots"];
  /** For the drawing. Several effects can have an R1. */
  names: Map<number, string>;
  /** With the effect. */
  fullNames: Map<number, string>;
  effectOf: Map<number, Effect>;
  steps: PlanStep[];
  /** Leg where the signal leaves each effect. */
  outputs: { effect: Effect; leg: string }[];
};

/** All parts of the chosen effects with their holes. */
export function createPlan(chosen: BoardEffect[]): Plan {
  const parts: PlacedPart[] = [];
  const keys = new Map<number, string>();
  const names = new Map<number, string>();
  const fullNames = new Map<number, string>();
  const effectOf = new Map<number, Effect>();
  const steps: PlanStep[] = [];
  const outputs: Plan["outputs"] = [];
  const pots: Design["pots"] = Array.from({ length: POTS }, () => ({
    ohms: 1e5,
    taper: "B",
  }));
  let wires = 0;

  function add(
    key: string,
    part: Omit<PlacedPart, "id">,
    name: string,
    effect?: Effect,
  ) {
    const id = parts.length + 1;
    const isWire = part.type === "wire";
    const label = isWire ? `K${++wires}` : name;
    const placed = { id, ...part };
    parts.push(placed);
    keys.set(id, key);
    names.set(id, label);
    fullNames.set(id, effect && !isWire ? `${effect.name} ${label}` : label);
    if (effect) effectOf.set(id, effect);
    return placed;
  }
  function addSteps(own: PlacedPart[], effect: Effect | null, all: number[]) {
    for (const step of createSteps({ parts: own, pots }, fullNames)) {
      const pot = all.indexOf(step.pot ?? -1);
      const key = step.part
        ? (keys.get(step.part.id) ?? "")
        : `${effect?.id}:P${pot + 1}`;
      const knob = effect?.pots[pot];
      const title =
        knob && step.pot !== undefined
          ? `${effect.name} ${knob.name}: Poti ${step.pot + 1} anschrauben`
          : step.title;
      steps.push({ ...step, title, key, effect });
    }
  }

  const ends: { effect: Effect; in: string; out: string }[] = [];
  for (const { id, board, column, pots: own } of chosen) {
    const effect = getEffect(id);
    if (!effect) continue;
    effect.pots.forEach(({ ohms, taper }, index) => {
      pots[own[index]] = { ohms, taper };
    });
    const taken = new Set<string>();
    const { block } = effect;
    const place = (leg: string) => {
      const pot = /^P(\d)\.(\d)$/.exec(leg);
      if (pot) return `P${own[Number(pot[1]) - 1] + 1}.${pot[2]}`;
      const [, row, relative] = /^(\D+?)(\d+)$/.exec(leg) ?? ["", "", "0"];
      const wanted = column + Number(relative) - 1;
      if (row.length === 1) return `${board}${row}${wanted}`;
      // The rails have gaps, so this is the nearest free hole.
      const [nearest = wanted] = Array.from(
        { length: block.width },
        (_, index) => column + index,
      )
        .filter((hole) => isHole(row, hole) && !taken.has(row + hole))
        .sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
      taken.add(row + nearest);
      return `${board}${row}${nearest}`;
    };
    const added = block.parts.map(({ name, type, value, legs }) =>
      add(
        `${id}:${name || legs.join("-")}`,
        { type, value, legs: legs.map(place) },
        name,
        effect,
      ),
    );
    addSteps(added, effect, own);
    ends.push({ effect, in: place(block.in), out: place(block.out) });
  }

  const wire = (key: string, from: string, to: string) =>
    add(key, { type: "wire", value: "", legs: [from, to] }, "");
  const links = ends.map(({ effect, in: to }, index) => {
    const previous = ends[index - 1];
    return wire(
      `link:${previous?.effect.id ?? "IN"}:${effect.id}`,
      previous?.out ?? "IN",
      to,
    );
  });
  const last = ends[ends.length - 1];
  if (last) links.push(wire(`link:${last.effect.id}:OUT`, last.out, "OUT"));
  addSteps(links, null, []);

  const used = new Set(parts.flatMap(({ legs }) => legs.map(stripOf)));
  const rails = BOARDS.flatMap((board) =>
    [
      ["GND", "o-"],
      ["GND", "u-"],
      ["4,5 V", "u+"],
      ["9 V", "o+"],
    ]
      .filter(([, rail]) => used.has(`${board}${rail}`))
      .map(([terminal, rail]) =>
        wire(`rail:${board}${rail}`, terminal, `${board}${rail}3`),
      ),
  );
  addSteps(rails, null, []);
  for (const { effect, out } of ends) outputs.push({ effect, leg: out });
  return { parts, pots, names, fullNames, effectOf, steps, outputs };
}

/** The parts that are in the real board so far. */
export function placedParts({ steps }: Plan, placed: string[]) {
  return steps.flatMap(({ key, part }) =>
    part && placed.includes(key) ? [part] : [],
  );
}

export type PathCheck = {
  /** Connected points and all of them. */
  done: number;
  total: number;
  /** Where the path is interrupted, and by which step. */
  gap: { after: string; step: PlanStep } | null;
  /** What belongs to the path when everything is in place. */
  parts: Set<number>;
  strips: Set<string>;
};

/** Follows power, ground and the signal through what is already in place. */
export function checkPaths(plan: Plan, placed: string[]) {
  const { parts, steps, fullNames } = plan;
  const isPlaced = new Set(placed);
  const wanted = joinStrips(parts);
  const now = joinStrips(placedParts(plan, placed));
  const net = (leg: string) => wanted(stripOf(leg));
  const connected = (a: string, b: string) =>
    now(stripOf(a)) === now(stripOf(b));
  const wires = parts.filter(({ type }) => type === "wire");
  const stepOf = new Map(steps.map((step) => [idOf(step), step]));

  const stripsOf = (nets: Set<string>) =>
    new Set(
      [...parts.flatMap(({ legs }) => legs)]
        .map(stripOf)
        .filter((strip) => nets.has(wanted(strip))),
    );
  const wiresOf = (nets: Set<string>) =>
    wires.filter(({ legs }) => nets.has(net(legs[0]))).map(({ id }) => id);

  type Component = {
    step: PlanStep;
    id: number | null;
    name: string;
    legs: string[];
  };
  /** Everything with legs, also pots. */
  const components = steps.flatMap((step): Component[] => {
    if (step.pot !== undefined) {
      const legs = [1, 2, 3].map((leg) => `P${(step.pot ?? 0) + 1}.${leg}`);
      return [{ step, id: null, name: `Poti ${step.pot + 1}`, legs }];
    }
    const { part } = step;
    if (!part || part.type === "wire") return [];
    return [
      {
        step,
        id: part.id,
        name: fullNames.get(part.id) ?? "",
        legs: part.legs,
      },
    ];
  });

  /** The first wire that is missing between two legs. */
  function missingWire(from: string, to: string) {
    const own = wires.filter(({ legs }) => net(legs[0]) === net(from));
    const open = own.filter(
      ({ id }) => !isPlaced.has(stepOf.get(`${id}`)?.key ?? ""),
    );
    // The one that continues from the side that is already reached.
    const next =
      open.find(({ legs }) => legs.some((leg) => connected(leg, from))) ??
      open.find(({ legs }) => legs.some((leg) => connected(leg, to))) ??
      open[0];
    return next && stepOf.get(`${next.id}`);
  }

  function checkSupply(terminals: string[]): PathCheck {
    const check: PathCheck = {
      done: 0,
      total: 0,
      gap: null,
      parts: new Set(),
      strips: new Set(),
    };
    const nets = new Set(terminals.map(net));
    for (const { step, id, name, legs } of components) {
      for (const leg of legs) {
        const terminal = terminals.find((other) => net(other) === net(leg));
        if (!terminal) continue;
        check.total++;
        if (id !== null) check.parts.add(id);
        const hasPart = isPlaced.has(step.key);
        if (hasPart && connected(leg, terminal)) {
          check.done++;
          continue;
        }
        const missing = hasPart ? missingWire(terminal, leg) : step;
        // A missing wire at a part that is there matters more.
        if (missing && (!check.gap || (hasPart && check.gap.after === ""))) {
          check.gap = { after: hasPart ? name : "", step: missing };
        }
      }
    }
    check.strips = stripsOf(nets);
    for (const id of wiresOf(nets)) check.parts.add(id);
    return check;
  }

  function checkSignal(): PathCheck {
    const { route } = explain(plan, fullNames);
    const { nodes } = buildCircuit(plan, fullNames);
    const node = (leg: string) => nodes.get(stripOf(leg));
    const check: PathCheck = {
      done: 0,
      total: (route?.length ?? 0) + 1,
      gap: null,
      parts: new Set(),
      strips: new Set(),
    };
    let after = "IN";
    let exits = ["IN"];
    const nets = new Set([net("IN"), net("OUT")]);
    const hops = [
      ...(route ?? []).map(({ id, from, to }) => ({ id, from, to })),
      { id: "OUT", from: node("OUT"), to: undefined },
    ];
    for (const { id, from, to } of hops) {
      const component = components.find(({ step }) => idOf(step) === id);
      const legs = component?.legs ?? ["OUT"];
      const entries = legs.filter((leg) => node(leg) === from);
      for (const leg of legs) {
        if (node(leg) === from || node(leg) === to) nets.add(net(leg));
      }
      if (component?.id) check.parts.add(component.id);
      if (check.gap) continue;
      if (component && !isPlaced.has(component.step.key)) {
        check.gap = { after, step: component.step };
      } else if (
        !exits.some((exit) => entries.some((entry) => connected(exit, entry)))
      ) {
        const step = missingWire(exits[0], entries[0]);
        if (step) check.gap = { after, step };
      }
      if (check.gap) continue;
      check.done++;
      after = component?.name ?? "OUT";
      exits = legs.filter((leg) => node(leg) === to);
    }
    check.strips = stripsOf(nets);
    for (const id of wiresOf(nets)) check.parts.add(id);
    return check;
  }

  return {
    power: checkSupply(["9 V", "4,5 V"]),
    ground: checkSupply(["GND"]),
    signal: checkSignal(),
  };
}

const idOf = ({ part, pot }: GuideStep) =>
  part ? `${part.id}` : `P${(pot ?? -1) + 1}`;

const TEST_VOLTS = 0.1;
const TEST_HERTZ = 440;
const MAX_PERIODS = 60;
/** Less than that is lost. */
const AUDIBLE_VOLTS = 0.002;

export type SignalLevel = { effect: Effect; volts: number; isAudible: boolean };

/** Sends a tone through the finished board, with pauses. */
export function* measureSignal(
  netlist: Netlist,
  nodes: Map<string, number>,
  { outputs }: Plan,
): Generator<undefined, SignalLevel[]> {
  const steps = 160;
  const simulator = new CircuitSimulator(
    netlist,
    { pots: {}, switches: {}, amplitude: TEST_VOLTS, frequency: TEST_HERTZ },
    steps,
  );
  yield;
  let period = yield* simulator.runPeriod();
  for (let i = 0; i < MAX_PERIODS && simulator.change > 1e-3; i++) {
    period = yield* simulator.runPeriod();
  }
  const { voltages } = period;
  const count = netlist.nodes.length;
  const levels = outputs.map(({ effect, leg }) => {
    const node = nodes.get(stripOf(leg)) ?? 0;
    const wave = Array.from(
      { length: steps },
      (_, step) => voltages[step * count + node],
    );
    const volts = (Math.max(...wave) - Math.min(...wave)) / 2;
    return { effect, volts };
  });
  // Some effects take current, so there is hardly any voltage before them.
  return levels.map((level, index) => ({
    ...level,
    isAudible: levels.slice(index).some(({ volts }) => volts > AUDIBLE_VOLTS),
  }));
}
