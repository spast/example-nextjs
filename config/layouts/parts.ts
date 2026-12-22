import {
  formatPartValue,
  getLayout,
  holeName,
  isTerminal,
  voltages,
} from "@/config/layouts";
import {
  type Part,
  type PartKind,
  parts as generalParts,
} from "@/config/parts";
import { type Kind, type PlacedPart, parseValue } from "@/lib/layouts";

/** One line of the parts list. */
export type LayoutPart = Part & {
  /** Names of the parts on the board. */
  members: string[];
};

const GRID = 2.54;

const KINDS: Record<Kind, PartKind> = {
  res: "resistors",
  cap: "capacitors",
  elko: "electrolytic",
  ind: "inductor",
  diode: "diode",
  schottky: "diode",
  zener: "diode",
  npn: "transistor",
  pnp: "transistor",
  njf: "transistor",
  opamp: "chip",
  opampc: "chip",
  ota: "chip",
  pot: "potentiometer",
  trim: "trimmer",
  spdt: "toggle",
  sp4t: "rotary",
  port: "board",
};

/** From flat to tall, which is also the order in which to solder them. */
const ORDER: PartKind[] = [
  "resistors",
  "diode",
  "chip",
  "capacitors",
  "transistor",
  "trimmer",
  "electrolytic",
  "inductor",
  "potentiometer",
  "toggle",
  "rotary",
];

const NAMES: Partial<Record<PartKind, string>> = {
  resistors: "Widerstand",
  diode: "Diode",
  chip: "IC",
  capacitors: "Kondensator",
  transistor: "Transistor",
  trimmer: "Trimmer",
  electrolytic: "Elko",
  inductor: "Spule",
};

const COLORS = [
  "Schwarz",
  "Braun",
  "Rot",
  "Orange",
  "Gelb",
  "Grün",
  "Blau",
  "Violett",
  "Grau",
  "Weiß",
];

/** Color bands of a resistor with 5 % tolerance. */
export function getBands(ohms: number) {
  const exponent = Math.floor(Math.log10(ohms) + 1e-9) - 1;
  const digits = Math.round(ohms / 10 ** exponent);
  const multiplier = exponent < 0 ? "Gold" : COLORS[exponent];
  return [COLORS[Math.floor(digits / 10)], COLORS[digits % 10], multiplier];
}

/** Code printed on a capacitor. */
export function getCode(farads: number) {
  const picofarads = Math.round(farads * 1e12);
  if (picofarads < 100) return `${picofarads}`;
  const zeros = Math.floor(Math.log10(picofarads)) - 1;
  return `${Math.round(picofarads / 10 ** zeros)}${zeros}`;
}

const volts = (value: number) => `${value.toLocaleString("de-DE")} V`;

/** Where the pins of a part go. */
export function describePins({ footprint, pins }: PlacedPart) {
  const holes = pins.map(({ hole }) => holeName(hole));
  if (footprint === "to92") {
    return pins.map(({ label }, i) => `${label} ${holes[i]}`).join(", ");
  }
  if (footprint === "dip8" || footprint === "dip16") return `Pin 1 ${holes[0]}`;
  if (footprint === "elko") return `Plus ${holes[0]}, Minus ${holes[1]}`;
  if (footprint === "diode" || footprint === "diodeLarge") {
    return `Ring ${holes[1]}, andere Seite ${holes[0]}`;
  }
  return holes.join(" und ");
}

const general = (kind: PartKind) =>
  generalParts.find((part) => part.kind === kind);

const POLARITY: Part["control"] = {
  kind: "choices",
  label: "Einbaurichtung",
  choices: [
    {
      label: "Richtig herum",
      result: "Der Ring sitzt im Loch, das hier mit Ring angegeben ist.",
    },
    {
      label: "Verdreht",
      result: "So sperrt die Diode in der falschen Richtung.",
      isMistake: true,
    },
  ],
};

function createParts(pedalId: string): LayoutPart[] {
  const layout = getLayout(pedalId);
  if (!layout) return [];
  const { schematic, board } = layout;
  const measured = voltages[pedalId] ?? {};
  const groups = new Map<string, LayoutPart>();

  for (const part of schematic.parts) {
    const { name, value } = part;
    const kind = KINDS[part.kind];
    if (part.kind === "port") continue;
    const isControl = ["potentiometer", "toggle", "rotary"].includes(kind);
    // The halves of an IC are one part.
    const chip = part.kind === "opamp" ? name.replace(/[AB]$/, "") : name;
    const member = kind === "chip" ? chip : name;
    const id = isControl ? name : `${part.kind}-${value}`;
    const group = groups.get(id);
    if (group) {
      if (!group.members.includes(member)) group.members.push(member);
      continue;
    }
    const text = formatPartValue(part);
    groups.set(id, {
      id,
      kind,
      label: isControl
        ? `${kind === "potentiometer" ? "Poti" : "Schalter"} ${controlName(name)}${text && `, ${text}`}`
        : `${NAMES[kind]} ${text}`,
      members: [member],
      description: describe(part.kind, kind),
      properties: [],
    });
  }

  for (const group of groups.values()) {
    const { kind, members } = group;
    const source = schematic.parts.find(({ name }) =>
      [name, name.replace(/[AB]$/, "")].includes(members[0]),
    );
    if (!source) continue;
    const add = (label: string, value: string) =>
      group.properties.push({ label, value });
    const placed = board.parts.filter(({ name }) => members.includes(name));

    if (kind === "resistors") {
      group.marking = getBands(parseValue(source.value));
      add("Farbringe", [...group.marking, "Gold"].join(", "));
      add("Polung", "Keine, Richtung egal");
    } else if (kind === "capacitors") {
      group.marking = [getCode(parseValue(source.value))];
      add("Aufdruck", group.marking[0]);
      add(
        "Bauform",
        parseValue(source.value) <= 1.1e-9
          ? "Keramik, 5 mm Raster"
          : "Folie, 5 mm Raster",
      );
    } else if (kind === "electrolytic") {
      add("Spannung", "Mindestens 16 V");
      add("Minus", "Streifen und kürzeres Bein");
      group.control = general("electrolytic")?.control;
    } else if (kind === "diode") {
      add("Polung", "Ja, der Ring ist die Kathode");
      group.control = POLARITY;
    } else if (kind === "transistor") {
      const pins = placed[0].pins.map(({ label }) => label);
      group.marking = [source.value, pins.join("")];
      add(
        "Beine",
        source.value === "2N3819"
          ? "Gate in der Mitte, Drain und Source je nach Hersteller"
          : `Flache Seite zu dir, von links: ${pins.join(", ")}`,
      );
      add("Prüfen", "Die Reihenfolge mit dem Datenblatt vergleichen");
    } else if (kind === "chip") {
      group.marking = [source.value];
      add("Pin 1", "Links unten, wenn die Kerbe links liegt");
      add("Einbau", "In einen Sockel, erst nach dem ersten Test einstecken");
    } else if (kind === "potentiometer") {
      add(
        "Kennlinie",
        { A: "Logarithmisch (A)", B: "Linear (B)" }[source.value[0]] ??
          "Umgekehrt logarithmisch (C)",
      );
      group.control = {
        kind: "range",
        label: "Drehen",
        initial: 50,
        result: (percent) =>
          percent < 50
            ? "Der Schleifer steht näher an Bein 1."
            : percent > 50
              ? "Der Schleifer steht näher an Bein 3."
              : "Der Schleifer steht in der Mitte.",
      };
    } else if (kind === "trimmer") {
      add("Bauform", "Drei Beine in einer Reihe, 2,54 mm");
    } else if (kind === "rotary") {
      add("Typ", "Ein Schalter mit 3 Ebenen und 4 Stellungen");
      add("Ebene", members[0]);
    }
    for (const part of placed) {
      if (isTerminal(part)) {
        part.pins.forEach(({ hole, label }) =>
          add(terminalName(label), `Loch ${holeName(hole)}`),
        );
        continue;
      }
      add(part.name, describePins(part));
      const values = measured[part.name];
      if (values) {
        add(
          `${part.name} im Leerlauf`,
          Object.entries(values)
            .map(([pin, value]) => `${pin}: ${volts(value)}`)
            .join(", "),
        );
      }
    }
    if (members.length > 1) group.label = `${members.length} × ${group.label}`;
  }

  const sorted = [...groups.values()].sort(
    (a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind),
  );
  const loose = (["jacks", "power", "footswitch"] as const).flatMap((kind) => {
    const part = general(kind);
    return part ? [{ ...part, members: [] }] : [];
  });
  return [
    {
      id: "board",
      kind: "board",
      label: `Lochrasterplatine, ${board.columns} × ${board.rows} Löcher`,
      members: [],
      description:
        "Eine Platine mit Löchern im Raster. Alle Verbindungen lötest du selbst, eine bestellte Platine brauchst du nicht.",
      properties: [
        { label: "Größe", value: boardSize(pedalId) },
        { label: "Raster", value: "2,54 mm" },
        { label: "Lötseite", value: "Einzelne Lötpunkte, keine Streifen" },
      ],
      control: general("board")?.control,
    },
    ...sorted,
    {
      id: "led",
      kind: "led",
      label: "LED für „Effekt an“",
      members: ["LED"],
      description: "Leuchtet, wenn der Effekt an ist. Sie sitzt im Gehäuse.",
      properties: [
        { label: "Größe", value: "3 oder 5 mm" },
        { label: "Plus", value: "Längeres Bein" },
      ],
    },
    ...loose,
    enclosure(pedalId),
  ];
}

function describe(kind: Kind, partKind: PartKind) {
  switch (kind) {
    case "schottky":
      return "Lässt Strom nur in eine Richtung durch und verliert dabei wenig Spannung.";
    case "zener":
      return "Hält eine Spannung fest. Sie wird absichtlich gegen die übliche Richtung eingebaut.";
    case "diode":
      return "Lässt Strom nur in eine Richtung durch.";
    case "njf":
      return "Ein JFET. Eine Spannung am Gate (G) steuert, wie gut er zwischen Drain (D) und Source (S) leitet.";
    case "ind":
      return "Bildet mit einem Kondensator den Filter, der beim Wah so stimmhaft klingt.";
    case "opamp":
    case "opampc":
      return "Ein Operationsverstärker. Er verstärkt den Unterschied zwischen seinen zwei Eingängen.";
    case "ota":
      return "Ein Verstärker, dessen Stärke ein Steuerstrom bestimmt.";
    case "trim":
      return "Ein kleines Poti auf der Platine, das du nur einmal einstellst.";
    case "spdt":
      return "Ein Umschalter mit zwei Stellungen.";
    case "sp4t":
      return "Eine Ebene des Drehschalters für den Klang. Alle drei Ebenen drehen sich gemeinsam.";
    default:
      return general(partKind)?.description ?? "";
  }
}

const CONTROL_NAMES: Record<string, string> = {
  FUZZ: "Fuzz",
  TEMPO: "Tempo",
  SWA: "Klang, Ebene A",
  SWB: "Klang, Ebene B",
  SWC: "Klang, Ebene C",
  B100: "100 Hz",
  B200: "200 Hz",
  B400: "400 Hz",
  B800: "800 Hz",
  B1600: "1,6 kHz",
  B3200: "3,2 kHz",
  B6400: "6,4 kHz",
};

export const controlName = (name: string) =>
  CONTROL_NAMES[name] ?? name[0] + name.slice(1).toLowerCase();

/** "DRIVE 2+3" on the board is "Drive, Bein 2 und 3" in texts. */
export function terminalName(label: string) {
  const space = label.lastIndexOf(" ");
  const [name, pins] = [label.slice(0, space), label.slice(space + 1)];
  if (space < 0 || name.startsWith("+") || name === "LED") return label;
  const isSwitch = name.startsWith("SW") || name === "TEMPO";
  return `${controlName(name)}, ${isSwitch ? "Kontakt" : "Bein"} ${pins.split("+").join(" und ")}`;
}

export function boardSize(pedalId: string) {
  const board = getLayout(pedalId)?.board;
  if (!board) return "";
  const size = (holes: number) => Math.ceil(holes * GRID);
  return `Rund ${size(board.columns)} × ${size(board.rows)} mm`;
}

function enclosure(pedalId: string): LayoutPart {
  const layout = getLayout(pedalId);
  const part = general("enclosure");
  if (!layout || !part) throw new Error(`No enclosure for ${pedalId}`);
  const { board, schematic } = layout;
  const controls = schematic.parts.filter(({ kind }) => kind === "pot").length;
  const [width, height] = [board.columns * GRID, board.rows * GRID];
  const size =
    pedalId === "wah"
      ? { label: "Wippengehäuse", value: "Für Wah-Pedale, mit Zahnstange" }
      : controls > 5
        ? { label: "Gehäuse 1590DD", value: "Rund 188 × 120 × 38 mm" }
        : width <= 56 && height <= 52
          ? { label: "Gehäuse 125B", value: "Rund 122 × 66 × 39 mm" }
          : { label: "Gehäuse 1590BB", value: "Rund 120 × 94 × 34 mm" };
  return {
    ...part,
    members: [],
    label: size.label,
    properties: [
      { label: "Maße", value: size.value },
      { label: "Platine", value: boardSize(pedalId) },
      {
        label: "Passform",
        value: "Unser Vorschlag, nicht nachgebaut. Vor dem Bohren anhalten.",
      },
    ],
  };
}

const cache = new Map<string, LayoutPart[]>();

export function getLayoutParts(pedalId: string) {
  const parts = cache.get(pedalId) ?? createParts(pedalId);
  cache.set(pedalId, parts);
  return parts;
}
