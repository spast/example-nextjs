import { formatValue, partOptions } from "@/config/protoboard";
import {
  buildCircuit,
  type Design,
  legLabel,
  parseHole,
  type PlacedPart,
  partNames,
  stripOf,
  VOLTAGES,
} from "@/lib/breadboard";

export type ListItem = {
  count: number;
  label: string;
  names: string[];
  /** How to recognize the part. */
  marking?: string;
};

export type GuideStep = {
  title: string;
  places: { label: string; place: string }[];
  hint: string;
  /** The part that is placed, if it is on a breadboard. */
  part?: PlacedPart;
  /** Index of the pot that is screwed on instead. */
  pot?: number;
};

const COLORS =
  "schwarz,braun,rot,orange,gelb,grün,blau,violett,grau,weiß".split(",");
const TAPER_NAMES = { A: "logarithmisch (A)", B: "linear (B)" };

/** Two digits and the number of zeros after them. */
function digits(value: number) {
  const [mantissa, exponent] = value.toExponential(1).split("e");
  return { digits: mantissa.replace(".", ""), zeros: Number(exponent) - 1 };
}

function marking({ type, value }: PlacedPart) {
  if (typeof value === "string") return undefined;
  if (type === "resistor") {
    const { digits: pair, zeros } = digits(value);
    const bands = [...pair, zeros].map((digit) => COLORS[Number(digit)]);
    return `Ringe: ${bands.join(", ")}`;
  }
  if (type === "capacitor") {
    const { digits: pair, zeros } = digits(value * 1e12);
    return `Aufdruck: ${pair}${zeros}`;
  }
  return undefined;
}

function optionOf({ type }: PlacedPart) {
  return partOptions.find((option) => option.type === type) ?? partOptions[0];
}

/** Everything that goes on the ProtoBoard, with equal parts together. */
export function listParts(design: Design): ListItem[] {
  const { parts, pots } = design;
  const names = partNames(parts);
  const items = new Map<string, ListItem>();
  const add = (label: string, name: string, mark?: string) => {
    const item = items.get(label) ?? {
      count: 0,
      label,
      names: [],
      marking: mark,
    };
    item.count++;
    item.names.push(name);
    items.set(label, item);
  };
  for (const { type } of partOptions) {
    if (type === "wire") continue;
    for (const part of parts.filter((other) => other.type === type)) {
      const value = formatValue(type, part.value);
      const { label } = optionOf(part);
      add(
        part.value === "led"
          ? value
          : `${type === "diode" ? "Diode" : label} ${value}`,
        names.get(part.id) ?? "",
        marking(part),
      );
    }
  }
  for (const index of buildCircuit(design).pots) {
    const { ohms, taper } = pots[index];
    add(
      `Poti ${formatValue("pot", ohms)}, ${TAPER_NAMES[taper]}`,
      `Poti ${index + 1}`,
    );
  }
  const wires = parts.filter(({ type }) => type === "wire").length;
  if (wires > 0)
    items.set("wire", { count: wires, label: "Steckkabel", names: [] });
  return [...items.values()];
}

/** From flat parts to tall ones. Power comes last. */
export function createSteps(
  design: Pick<Design, "parts" | "pots">,
  names = partNames(design.parts),
): GuideStep[] {
  const { parts, pots } = design;
  const order =
    "opamp,npn,pnp,njf,nmos,switch,resistor,diode,capacitor,electrolytic".split(
      ",",
    );
  const placed = parts
    .filter(({ type }) => type !== "wire")
    .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));

  function rank({ legs }: PlacedPart) {
    if (legs.some((leg) => leg in VOLTAGES && leg !== "GND")) return 4;
    if (legs.includes("GND")) return 3;
    if (legs.includes("IN") || legs.includes("OUT")) return 2;
    return legs.some((leg) => leg.startsWith("P")) ? 1 : 0;
  }
  const wires = parts
    .filter(({ type }) => type === "wire")
    .sort((a, b) => rank(a) - rank(b));

  const potSteps = buildCircuit(design).pots.map(
    (index): GuideStep => ({
      title: `Poti ${index + 1} anschrauben`,
      places: [
        { label: "Wert", place: formatValue("pot", pots[index].ohms) },
        { label: "Kennlinie", place: TAPER_NAMES[pots[index].taper] },
      ],
      hint: `In die ${index + 1}. Schraubklemme von links. Der eckige Lötpunkt an der Klemme ist Bein 1.`,
      pot: index,
    }),
  );

  return [
    ...placed.map((part): GuideStep => {
      const option = optionOf(part);
      const value = formatValue(part.type, part.value);
      const label = part.type === "diode" ? "" : `${option.label} `;
      const mark = marking(part);
      return {
        title: `${names.get(part.id)}: ${label}${value}`,
        places: part.legs.map((leg, index) => ({
          label: option.isRigid
            ? `Bein ${option.legs[index]}`
            : option.legs[index],
          place: legLabel(leg),
        })),
        hint: [mark && `${mark}.`, placingHint(part)].filter(Boolean).join(" "),
        part,
      };
    }),
    ...potSteps,
    ...wires.map((part): GuideStep => {
      const isPower = part.legs.some((leg) => leg in VOLTAGES);
      return {
        title: `Kabel ${names.get(part.id)}`,
        places: part.legs.map((leg, index) => ({
          label: index === 0 ? "Von" : "Nach",
          place: legLabel(leg),
        })),
        hint: [wireHint(part), isPower && "Der Schalter bleibt auf OFF."]
          .filter(Boolean)
          .join(" "),
        part,
      };
    }),
  ];
}

/** Terminals are pins, so they need a different plug than the holes. */
function wireHint({ legs }: PlacedPart) {
  const pins = legs.filter((leg) => !parseHole(leg)).length;
  if (pins === 0) return "Die Richtung ist egal.";
  return `Der Anschluss ist ein Stift. Nimm ein Kabel mit Buchse an ${pins === 1 ? "einem Ende" : "beiden Enden"}.`;
}

function placingHint({ type, value, legs }: PlacedPart) {
  switch (type) {
    case "opamp":
      return "Die Kerbe zeigt nach links. Bein 1 ist unten links, der Chip sitzt über der Mittelrinne.";
    case "npn":
    case "pnp":
    case "njf":
    case "nmos": {
      const [first, , last] = legs.map((leg) => parseHole(leg)?.column ?? 0);
      return `Die flache Seite zeigt ${first < last ? "zu dir" : "von dir weg"}. Vergleiche die Beine mit dem Datenblatt.`;
    }
    case "switch":
      return "Er passt in beide Richtungen, dann sind nur die Stellungen vertauscht.";
    case "electrolytic":
      return "Das lange Bein ist Plus, der Streifen am Gehäuse zeigt Minus.";
    case "diode":
      return value === "led"
        ? "Das lange Bein ist die Anode."
        : "Der Ring am Gehäuse zeigt die Kathode.";
    default:
      return "Die Richtung ist egal.";
  }
}

type Nets = { id: string; name: string; part?: PlacedPart; nets: number[] };

/** What every part does, along the signal path first. */
export function explain(
  design: Pick<Design, "parts" | "pots">,
  names = partNames(design.parts),
) {
  const { parts } = design;
  const { nodes, pots } = buildCircuit(design, names);
  const net = (leg: string) => nodes.get(stripOf(leg)) ?? -1;
  const ground = net("GND");
  const input = net("IN");
  const output = net("OUT");
  const supplies = new Map(
    Object.keys(VOLTAGES)
      .filter((name) => name !== "GND" && nodes.has(name))
      .map((name) => [net(name), name]),
  );
  const isFixed = (node: number) => node === ground || supplies.has(node);

  const all: Nets[] = [
    ...parts
      .filter(({ type }) => type !== "wire")
      .map((part) => ({
        id: `${part.id}`,
        name: names.get(part.id) ?? "",
        part,
        nets: part.legs.map(net),
      })),
    ...pots.map((index) => ({
      id: `P${index + 1}`,
      name: `Poti ${index + 1}`,
      nets: [1, 2, 3].map((leg) => net(`P${index + 1}.${leg}`)),
    })),
  ];
  const nodesOf = (type: string, ...legs: number[]) =>
    all
      .filter(({ part }) => part?.type === type)
      .flatMap(({ nets }) => legs.map((leg) => nets[leg]));
  const bases = [...nodesOf("npn", 1), ...nodesOf("pnp", 1)];
  const emitters = [...nodesOf("npn", 0), ...nodesOf("pnp", 0)];
  const collectors = [...nodesOf("npn", 2), ...nodesOf("pnp", 2)];
  const gates = [...nodesOf("njf", 2), ...nodesOf("nmos", 1)];
  const sources = [...nodesOf("njf", 1), ...nodesOf("nmos", 0)];
  const drains = [...nodesOf("njf", 0), ...nodesOf("nmos", 2)];
  // Output, minus and plus of both halves of every chip.
  const halves = all
    .filter(({ part }) => part?.type === "opamp")
    .flatMap(({ nets }) => [
      [nets[0], nets[1], nets[2]],
      [nets[6], nets[5], nets[4]],
    ]);
  const isFeedback = (nets: number[]) =>
    halves.some(
      ([out, minus]) =>
        out !== minus && nets.includes(out) && nets.includes(minus),
    );
  const isMinus = (node: number) => halves.some(([, minus]) => minus === node);

  /** The net itself and those that a switch can connect to it. */
  const reach = (node: number) => [
    node,
    ...all
      .filter(
        ({ part, nets }) => part?.type === "switch" && nets.includes(node),
      )
      .flatMap(({ nets }) => nets),
  ];

  function describe({ part, nets }: Nets): string {
    if (!part) {
      if (isFeedback(nets)) return "Regelt, wie stark der Op-Amp verstärkt.";
      if (nets[1] === output && (nets[0] === ground || nets[2] === ground)) {
        return "Regelt die Lautstärke am Ausgang.";
      }
      return "Ändert den Widerstand zwischen seinen Beinen.";
    }
    const { type, value } = part;
    const [a, b] = nets;
    const toGround = nets.includes(ground);
    const supply = nets.find((node) => supplies.has(node));
    const volts = supply === undefined ? "" : supplies.get(supply);
    // The leg that is not connected to a voltage.
    const free = isFixed(a) ? b : a;
    const isBetweenRails = isFixed(a) && isFixed(b);
    switch (type) {
      case "opamp": {
        const unused = [
          [nets[0], nets[1], nets[2]],
          [nets[6], nets[5], nets[4]],
        ].filter(([out, minus, plus]) => out === minus && isFixed(plus));
        return unused.length === 1
          ? "Eine Hälfte verstärkt das Signal. Die andere wird nicht gebraucht und ist stillgelegt."
          : "Verstärkt den Unterschied zwischen seinen Plus- und Minus-Eingängen.";
      }
      case "npn":
      case "pnp":
        return isFixed(nets[2])
          ? "Gibt das Signal am Emitter kräftiger weiter, aber nicht lauter."
          : "Verstärkt: Ein kleiner Strom an der Basis steuert einen großen am Kollektor.";
      case "switch":
        return "Schaltet zwischen zwei Verbindungen um, oder eine an und aus.";
      case "nmos":
        if (nets[1] === nets[2]) {
          return "Gate und Drain sind verbunden, so arbeitet er wie eine Diode.";
        }
        return isFixed(nets[2])
          ? "Gibt das Signal an der Source kräftiger weiter, aber nicht lauter."
          : "Verstärkt: Die Spannung am Gate steuert den Strom von Drain nach Source, fast ohne die Gitarre zu belasten.";
      case "njf":
        return "Die Spannung am Gate steuert den Strom von Drain nach Source.";
      case "diode":
        if (value === "led" && isBetweenRails)
          return "Leuchtet, sobald Strom fließt.";
        if (isFeedback(nets)) {
          return "Begrenzt die Verstärkung bei lauten Tönen. So verzerrt es weicher.";
        }
        return !isBetweenRails && nets.flatMap(reach).includes(ground)
          ? "Leitet zu hohe Spannung nach GND. Das kappt die Spitzen und verzerrt."
          : "Lässt Strom nur in eine Richtung durch.";
      case "resistor":
        if (isFeedback(nets))
          return "Legt mit fest, wie stark der Op-Amp verstärkt.";
        if (isBetweenRails) return "Liegt fest zwischen zwei Spannungen.";
        if (toGround || supply !== undefined) {
          if (bases.includes(free)) {
            return "Legt die Ruhespannung an der Basis mit fest.";
          }
          if (gates.includes(free))
            return "Hält das Gate in Ruhe auf fester Spannung.";
          if (halves.some(([, , plus]) => plus === free)) {
            return `Hält den Eingang des Op-Amps in Ruhe auf ${volts || "0 V"}.`;
          }
        }
        if (
          (toGround || supply !== undefined) &&
          [...collectors, ...drains].includes(free)
        ) {
          return "Hier entsteht aus dem Strom des Transistors das verstärkte Signal.";
        }
        if (
          (toGround || supply !== undefined) &&
          [...emitters, ...sources].includes(free)
        ) {
          return "Stellt den Ruhestrom des Transistors ein und bremst die Verstärkung.";
        }
        if (nets.some(isMinus))
          return "Legt mit fest, wie stark der Op-Amp verstärkt.";
        if (supply !== undefined)
          return `Verbindet diesen Punkt über einen Widerstand mit ${volts}.`;
        return toGround
          ? "Verbindet diesen Punkt über einen Widerstand mit GND."
          : "Begrenzt den Strom zwischen zwei Punkten.";
      default: {
        if (isBetweenRails) return "Glättet die Versorgung, gegen Brummen.";
        if (isFeedback(nets))
          return "Nimmt hohe Töne zurück und macht den Klang weicher.";
        // For tones, the supply is the same as ground.
        const isShunt = (node: number) => reach(node).some(isFixed);
        const signal = isShunt(a) ? b : a;
        if (isShunt(a) || isShunt(b)) {
          if (
            reach(signal).some((node) =>
              [...emitters, ...sources].includes(node),
            )
          ) {
            return "Überbrückt den Widerstand für Töne. Das macht den Transistor lauter.";
          }
          const isGainLeg = all.some(
            (other) =>
              (!other.part || other.part.type === "resistor") &&
              other.nets.includes(signal) &&
              other.nets.some(isMinus),
          );
          return isGainLeg
            ? "Lässt den Op-Amp nur Töne verstärken, keine Gleichspannung. Der Wert bestimmt den Bass mit."
            : "Leitet hohe Töne ab. Je größer, desto dunkler der Klang.";
        }
        if (nets.includes(input))
          return "Lässt den Ton herein und hält Gleichspannung draußen.";
        return "Lässt den Ton durch und sperrt Gleichspannung.";
      }
    }
  }

  /** Where the signal goes from a net. Transistors only work forwards. */
  function follow({ part, nets }: Nets, from: number): number[] {
    if (!nets.includes(from)) return [];
    switch (part?.type) {
      case "opamp":
        return [
          [nets[0], nets[1], nets[2]],
          [nets[6], nets[5], nets[4]],
        ].flatMap(([out, minus, plus]) =>
          minus === from || plus === from ? [out] : [],
        );
      case "npn":
      case "pnp":
        return from === nets[1] ? [nets[2], nets[0]] : [];
      case "switch":
        return from === nets[1] ? [nets[0], nets[2]] : [nets[1]];
      case "nmos":
        return from === nets[1] ? [nets[2], nets[0]] : [];
      case "njf":
        return from === nets[2] ? [nets[0], nets[1]] : [];
      default:
        return nets;
    }
  }
  // Breadth-first search for the shortest way from IN to OUT.
  type Hop = { item: Nets; from: number; to: number };
  let path: Hop[] | null = input === output ? [] : null;
  const seen = new Set([input]);
  let ways: { node: number; via: Hop[] }[] = [{ node: input, via: [] }];
  while (!path && ways.length > 0) {
    const next: typeof ways = [];
    for (const { node, via } of ways) {
      for (const item of all) {
        for (const target of follow(item, node)) {
          if (target < 0 || seen.has(target) || isFixed(target)) continue;
          seen.add(target);
          next.push({
            node: target,
            via: [...via, { item, from: node, to: target }],
          });
        }
      }
    }
    path = next.find(({ node }) => node === output)?.via ?? null;
    ways = next;
  }
  const inPath = [...new Set(path?.map(({ item }) => item))];
  const items = [...inPath, ...all.filter((item) => !inPath.includes(item))];
  return {
    path: path && ["IN", ...path.map(({ item }) => item.name), "OUT"],
    /** The same with ids of parts, such as "3" or "P1", and nodes. */
    route:
      path?.map(({ item, from, to }) => ({ id: item.id, from, to })) ?? null,
    parts: items.map((item) => ({ name: item.name, text: describe(item) })),
  };
}
