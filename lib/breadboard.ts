import {
  type CircuitElement,
  CircuitSimulator,
  type ElementType,
  type Netlist,
} from "@/lib/circuit-simulator";

// Two solderless breadboards of the type MB-102, and the circuit that results
// from the parts in their holes.

export const COLUMNS = 63;
export const POTS = 6;
/** Rows from top to bottom, with their distance from the top in holes. */
const ROWS: Record<string, number> = {
  "o+": 0,
  "o-": 1,
  j: 3,
  i: 4,
  h: 5,
  g: 6,
  f: 7,
  e: 10,
  d: 11,
  c: 12,
  b: 13,
  a: 14,
  "u+": 16,
  "u-": 17,
};
/** Height in holes. */
export const HEIGHT = 17;

/** Fixed voltages of the ProtoBoard by terminal. */
export const VOLTAGES = {
  GND: 0,
  "3,3 V": 3.3,
  "4,5 V": 4.5,
  "5 V": 5,
  "9 V": 9,
  "18 V": 18,
  "−9 V": -9,
};
type Voltage = keyof typeof VOLTAGES;
const voltageNames = Object.keys(VOLTAGES) as Voltage[];
export const terminals = ["IN", "OUT", ...voltageNames];

export type PartType =
  | "wire"
  | "resistor"
  | "capacitor"
  | "electrolytic"
  | "diode"
  | "npn"
  | "pnp"
  | "njf"
  | "nmos"
  | "switch"
  | "opamp";

/**
 * A leg is in a hole, such as "1a12" for board 1, row a, column 12. Wires can
 * also end at a terminal, such as "9 V", or "P1.2" for leg 2 of pot 1.
 */
export type PlacedPart = {
  id: number;
  type: PartType;
  /** Ohms, farads or the name of the part. */
  value: number | string;
  legs: string[];
};

export type Taper = "A" | "B";

export type Design = {
  id: string;
  name: string;
  parts: PlacedPart[];
  pots: { ohms: number; taper: Taper }[];
  /** How many steps of the building guide are done. */
  step: number;
};

type Hole = { board: number; row: string; column: number };

export function parseHole(leg: string): Hole | null {
  const match = /^([12])([ou][+-]|[a-j])([1-9]\d?)$/.exec(leg);
  if (!match) return null;
  const hole = {
    board: Number(match[1]),
    row: match[2],
    column: Number(match[3]),
  };
  return isHole(hole.row, hole.column) ? hole : null;
}

export function isRail(row: string) {
  return row.length === 2;
}

export function isHole(row: string, column: number) {
  if (!(row in ROWS) || column < 1 || column > COLUMNS) return false;
  // The rails have ten groups of five holes.
  return !isRail(row) || (column > 2 && column < 62 && (column - 2) % 6 !== 0);
}

export function isTerminal(leg: string) {
  return terminals.includes(leg) || /^P[1-6]\.[123]$/.test(leg);
}

/** Position in holes from the upper left corner. */
export function holePosition({ row, column }: Omit<Hole, "board">) {
  return { x: column, y: ROWS[row] };
}

export function holeAt(board: number, x: number, y: number) {
  const column = Math.round(x);
  const row = Object.keys(ROWS).find((name) => ROWS[name] === Math.round(y));
  return row && isHole(row, column) ? `${board}${row}${column}` : null;
}

/** For people: "a12", or "oben + 12" for the rails. */
export function legLabel(leg: string) {
  const hole = parseHole(leg);
  if (!hole) return leg.replace(/^P(\d)\.(\d)$/, "Poti $1, Bein $2");
  const { board, row, column } = hole;
  const place = isRail(row)
    ? `${row[0] === "o" ? "oben" : "unten"} ${row[1] === "-" ? "−" : "+"}, ${column}`
    : `${row}${column}`;
  return `${place} (Brett ${board})`;
}

/** Holes with the same strip are connected inside the board. */
export function stripOf(leg: string) {
  const hole = parseHole(leg);
  if (!hole) return leg;
  const { board, row, column } = hole;
  if (isRail(row)) return `${board}${row}`;
  return `${board}${row <= "e" ? "a" : "f"}${column}`;
}

/** Legs of a part with fixed spacing, whose first leg is in the given hole. */
export function legsFrom(type: PartType, leg: string): string[] | string {
  const hole = parseHole(leg);
  if (!hole) return "Dieses Teil braucht ein Loch im Steckbrett.";
  const { board, row, column } = hole;
  const isIc = type === "opamp";
  if (isRail(row)) return "In den Stromschienen wären alle Beine verbunden.";
  if (column + (isIc ? 3 : 2) > COLUMNS) {
    return "Rechts ist zu wenig Platz für alle Beine.";
  }
  if (!isIc) return [0, 1, 2].map((i) => `${board}${row}${column + i}`);
  // Chips sit across the gap, with pin 1 on the lower left.
  return [
    ...[0, 1, 2, 3].map((i) => `${board}e${column + i}`),
    ...[3, 2, 1, 0].map((i) => `${board}f${column + i}`),
  ];
}

const PREFIXES: Record<PartType, string> = {
  wire: "K",
  resistor: "R",
  capacitor: "C",
  electrolytic: "C",
  diode: "D",
  npn: "Q",
  pnp: "Q",
  njf: "Q",
  nmos: "Q",
  switch: "S",
  opamp: "IC",
};

/** Names such as "R1", by part id. */
export function partNames(parts: PlacedPart[]) {
  const counts: Record<string, number> = {};
  return new Map(
    parts.map(({ id, type }) => {
      const prefix = PREFIXES[type];
      counts[prefix] = (counts[prefix] ?? 0) + 1;
      return [id, `${prefix}${counts[prefix]}`];
    }),
  );
}

const ELEMENTS: Record<
  Exclude<PartType, "wire">,
  { type: ElementType; order?: number[]; watts: number }
> = {
  resistor: { type: "R", watts: 0.25 },
  capacitor: { type: "C", watts: 1 },
  electrolytic: { type: "C", watts: 1 },
  diode: { type: "diode", watts: 0.3 },
  // From E, B, C on the 2N3904 to C, B, E.
  npn: { type: "npn", order: [2, 1, 0], watts: 0.6 },
  // Same for the 2N3906.
  pnp: { type: "pnp", order: [2, 1, 0], watts: 0.6 },
  // From D, S, G on the 2N5457 to D, G, S.
  njf: { type: "njf", order: [0, 2, 1], watts: 0.3 },
  // From S, G, D on the 2N7000 to D, G, S.
  nmos: { type: "nmos", order: [2, 1, 0], watts: 0.35 },
  // At 0.3 A, the limit of small slide switches.
  switch: { type: "switch", watts: 0.009 },
  opamp: { type: "opamp", watts: 0.6 },
};
const LED_WATTS = 0.06;

// The parts list of the ProtoBoard has two resistors of 10 kΩ. They are
// assumed to make the 4.5 V, with one of its 10 µF capacitors.
const REFERENCE = { ohms: 1e4, farads: 1e-5 };

export type Problem = {
  /** The circuit is not calculated because of errors. */
  isError: boolean;
  text: string;
};

export type Circuit = {
  netlist: Netlist;
  /** Pots with at least two connected legs. */
  pots: number[];
  /** Names of the switches. */
  switches: string[];
  problems: Problem[];
  /** Node index by strip or terminal. */
  nodes: Map<string, number>;
};

/** Returns a function that names the net of a strip or terminal. */
export function joinStrips(parts: PlacedPart[]) {
  const parents = new Map<string, string>();
  function root(strip: string): string {
    const parent = parents.get(strip);
    if (parent === undefined || parent === strip) return strip;
    const top = root(parent);
    parents.set(strip, top);
    return top;
  }
  for (const { type, legs } of parts) {
    if (type !== "wire") continue;
    parents.set(root(stripOf(legs[0])), root(stripOf(legs[1])));
  }
  return root;
}

/** Finds out what is connected with what. */
export function buildCircuit(
  { parts, pots }: Pick<Design, "parts" | "pots">,
  names = partNames(parts),
): Circuit {
  const root = joinStrips(parts);
  const wires = parts.filter(({ type }) => type === "wire");

  const problems: Problem[] = [];
  const error = (text: string) => problems.push({ isError: true, text });
  const warn = (text: string) => problems.push({ isError: false, text });

  const wired = new Set(wires.flatMap(({ legs }) => legs));
  const potLegs = pots.map((_, index) =>
    [1, 2, 3].map((leg) => `P${index + 1}.${leg}`),
  );
  const usedPots = pots.flatMap((_, index) => {
    const count = potLegs[index].filter((leg) => wired.has(leg)).length;
    if (count === 1) {
      warn(
        `Poti ${index + 1}: Nur ein Bein ist verbunden, so regelt es nichts.`,
      );
    }
    return count > 1 ? [index] : [];
  });

  // How many legs of parts are connected to each net.
  const legCounts = new Map<string, number>();
  const count = (leg: string) => {
    const net = root(stripOf(leg));
    legCounts.set(net, (legCounts.get(net) ?? 0) + 1);
  };
  const components = parts.filter(({ type }) => type !== "wire");
  for (const { legs } of components) legs.forEach(count);
  for (const index of usedPots) {
    potLegs[index].filter((leg) => wired.has(leg)).forEach(count);
  }

  voltageNames.forEach((name, index) => {
    for (const other of voltageNames.slice(index + 1)) {
      if (root(name) === root(other)) {
        error(`Kurzschluss: ${name} und ${other} sind direkt verbunden.`);
      }
    }
    for (const [terminal, label] of [
      ["IN", "Der Eingang"],
      ["OUT", "Der Ausgang"],
    ]) {
      if (root(name) === root(terminal)) {
        error(`${label} ist direkt mit ${name} verbunden.`);
      }
    }
  });
  const isBypassed = root("IN") === root("OUT");
  for (const terminal of ["IN", "OUT"]) {
    if (!isBypassed && !legCounts.has(root(terminal))) {
      error(`${terminal} ist noch mit keinem Teil verbunden.`);
    }
  }
  const fixed = new Set([...terminals.map(root)]);
  for (const { id, type, legs } of components) {
    const nets = legs.map((leg) => root(stripOf(leg)));
    const name = names.get(id);
    if (new Set(nets).size === 1) {
      warn(`${name} ist wirkungslos: Alle Beine sind miteinander verbunden.`);
      continue;
    }
    const loose = nets.flatMap((net, index) =>
      legCounts.get(net) === 1 && !fixed.has(net) ? [index + 1] : [],
    );
    if (type === "switch") {
      // An unused outer leg turns it into a simple on-off switch.
      if (loose.includes(2) || loose.length > 1) {
        warn(`${name} schaltet nichts: Verbinde Bein 2 und ein äußeres Bein.`);
      }
    } else if (loose.length > 0) {
      warn(
        `${name}: Bein ${loose.join(", ")} ${loose.length > 1 ? "sind" : "ist"} mit nichts verbunden.`,
      );
    }
    if (type === "opamp" && (loose.includes(4) || loose.includes(8))) {
      error(`${name} hat keinen Strom. Bein 8 braucht Plus, Bein 4 GND.`);
    }
  }

  const nodes = new Map<string, number>();
  const nodeNames: string[] = [];
  function node(leg: string) {
    const net = root(stripOf(leg));
    let index = nodes.get(net);
    if (index === undefined) {
      index = nodeNames.length;
      nodes.set(net, index);
      nodeNames.push(`N${index}`);
    }
    return index;
  }
  // Ground has to be the first.
  for (const terminal of ["GND", "9 V", "IN", "OUT"]) node(terminal);
  const supplies = voltageNames.filter(
    (name) =>
      !["GND", "9 V", "4,5 V"].includes(name) && legCounts.has(root(name)),
  );
  const elements: CircuitElement[] = components.map(
    ({ id, type, value, legs }) => {
      const element = ELEMENTS[type as Exclude<PartType, "wire">];
      const order = element.order ?? legs.map((_, index) => index);
      return {
        name: names.get(id) ?? "",
        type: element.type,
        value,
        nodes: order.map((index) => node(legs[index])),
      };
    },
  );
  for (const index of usedPots) {
    elements.push({
      name: `P${index + 1}`,
      type: "pot",
      value: pots[index].ohms,
      nodes: potLegs[index].map(node),
    });
  }
  if (legCounts.has(root("4,5 V"))) {
    const middle = node("4,5 V");
    const { ohms, farads } = REFERENCE;
    elements.push(
      { name: "Teiler 1", type: "R", value: ohms, nodes: [1, middle] },
      { name: "Teiler 2", type: "R", value: ohms, nodes: [middle, 0] },
      { name: "Teiler 3", type: "C", value: farads, nodes: [middle, 0] },
    );
  }
  const netlist: Netlist = {
    input: nodeNames[node("IN")],
    output: nodeNames[node("OUT")],
    supply: nodeNames[node("9 V")],
    moreSupplies: supplies.map((name) => ({
      node: nodeNames[node(name)],
      volts: VOLTAGES[name],
    })),
    nodes: nodeNames,
    elements,
  };
  // Every wired hole gets the node of its net.
  for (const leg of [...parts.flatMap(({ legs }) => legs), ...terminals]) {
    const index = nodes.get(root(stripOf(leg)));
    if (index !== undefined) nodes.set(stripOf(leg), index);
  }
  const switches = elements.flatMap((element) =>
    element.type === "switch" ? [element.name] : [],
  );
  return { netlist, pots: usedPots, switches, problems, nodes };
}

/** Checks a circuit without errors at rest, in the outer positions. */
export function checkAtRest(
  { netlist, pots, switches }: Circuit,
  parts: PlacedPart[],
  names = partNames(parts),
) {
  const problems = new Map<string, Problem>();
  let voltages: number[] = [];
  const byName = new Map(parts.map((part) => [names.get(part.id), part]));
  try {
    // All switches to the right and to the left, each with all pots. The
    // voltages of the last positions are shown.
    const positions = (switches.length > 0 ? [3, 1] : [1]).flatMap((pin) =>
      [0, 1, 0.5].map((share) => ({ pin, share })),
    );
    for (const { pin: contact, share } of positions) {
      const simulator = new CircuitSimulator(netlist, {
        pots: Object.fromEntries(pots.map((pot) => [`P${pot + 1}`, share])),
        switches: Object.fromEntries(switches.map((name) => [name, contact])),
        amplitude: 0,
        frequency: 1000,
      });
      const rest = simulator.rest();
      voltages = rest.voltages;
      let pin = 0;
      for (const { name, nodes } of netlist.elements) {
        let watts = 0;
        for (const node of nodes)
          watts -= voltages[node] * rest.currents[pin++];
        const part = byName.get(name);
        if (!part || part.type === "wire") {
          if (name.startsWith("P") && watts > 0.1) {
            const text = `Poti ${name.slice(1)} wird je nach Stellung zu heiß.`;
            problems.set(text, { isError: false, text });
          }
          continue;
        }
        const limit =
          part.value === "led" ? LED_WATTS : ELEMENTS[part.type].watts;
        if (part.type === "switch") {
          if (watts > limit) {
            const text = `Über ${name} fließt je nach Stellung zu viel Strom. Er schließt vermutlich eine Spannung kurz.`;
            problems.set(name, { isError: true, text });
          }
          continue;
        }
        if (watts > limit) {
          const text =
            part.type === "diode"
              ? `${name} bekommt zu viel Strom. Setze einen Widerstand davor.`
              : `${name} wird zu heiß: etwa ${formatWatts(watts)}, erlaubt sind ${formatWatts(limit)}.`;
          // One message is enough for all positions of the pots.
          problems.set(name, { isError: false, text });
        }
        if (
          part.type === "electrolytic" &&
          voltages[nodes[1]] - voltages[nodes[0]] > 0.5
        ) {
          const text = `${name} ist verpolt. Drehe den Elko um, sonst kann er platzen.`;
          problems.set(`${name} +`, { isError: false, text });
        }
      }
      const output = voltages[netlist.nodes.indexOf(netlist.output)];
      if (Math.abs(output) > 0.05) {
        const text =
          "Am Ausgang liegt Gleichspannung. Setze einen Kondensator vor OUT, sonst knackt es.";
        problems.set(text, { isError: false, text });
      }
    }
  } catch {
    const text = "Diese Schaltung lässt sich nicht berechnen.";
    return { voltages: [], problems: [{ isError: true, text }] };
  }
  return { voltages, problems: [...problems.values()] };
}

function formatWatts(watts: number) {
  const milliwatts = watts * 1000;
  return milliwatts < 1000
    ? `${Math.round(milliwatts)} mW`
    : `${watts.toLocaleString("de-DE", { maximumFractionDigits: 1 })} W`;
}
