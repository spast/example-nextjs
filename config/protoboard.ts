import type { Design, PartType, PlacedPart } from "@/lib/breadboard";
import type { Netlist } from "@/lib/circuit-simulator";

export const DESIGN_COLOR = "#2dd4bf";

const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
const E6 = [1, 1.5, 2.2, 3.3, 4.7, 6.8];

function series(steps: number[], exponents: number[]) {
  return exponents.flatMap((exponent) =>
    // Avoids values such as 4.7000000000000004e-8.
    steps.map((step) => Number(`${step}e${exponent}`)),
  );
}

export type PartOption = {
  type: PartType;
  label: string;
  values: (number | string)[];
  initial: number | string;
  /** Names of the legs, in the order in which they are placed. */
  legs: string[];
  /** Legs next to each other, placed with a single tap. */
  isRigid?: boolean;
  hint: string;
};

export const partOptions: PartOption[] = [
  {
    type: "wire",
    label: "Kabel",
    values: [""],
    initial: "",
    legs: ["Anfang", "Ende"],
    hint: "Verbindet zwei Löcher, oder ein Loch mit einem Anschluss.",
  },
  {
    type: "resistor",
    label: "Widerstand",
    values: series(E12, [1, 2, 3, 4, 5, 6]),
    initial: 1e4,
    legs: ["Bein 1", "Bein 2"],
    hint: "Die Richtung ist egal.",
  },
  {
    type: "capacitor",
    label: "Kondensator",
    values: [...series(E6, [-11, -10, -9, -8, -7]), 1e-6],
    initial: 1e-7,
    legs: ["Bein 1", "Bein 2"],
    hint: "Die Richtung ist egal.",
  },
  {
    type: "electrolytic",
    label: "Elko",
    values: [1e-6, 2.2e-6, 4.7e-6, 1e-5, 2.2e-5, 4.7e-5, 1e-4, 2.2e-4],
    initial: 1e-5,
    legs: ["Plus (langes Bein)", "Minus"],
    hint: "Plus gehört an die höhere Spannung.",
  },
  {
    type: "diode",
    label: "Diode, LED",
    values: ["1N4148", "BAT41", "SM5817", "led"],
    initial: "1N4148",
    legs: ["Anode", "Kathode (Ring)"],
    hint: "Strom fließt von der Anode zur Kathode.",
  },
  {
    type: "npn",
    label: "NPN-Transistor",
    values: ["2N3904"],
    initial: "2N3904",
    legs: ["E", "B", "C"],
    isRigid: true,
    hint: "Von links: Emitter, Basis, Kollektor. Die flache Seite zeigt zu dir.",
  },
  {
    type: "pnp",
    label: "PNP-Transistor",
    values: ["2N3906"],
    initial: "2N3906",
    legs: ["E", "B", "C"],
    isRigid: true,
    hint: "Von links: Emitter, Basis, Kollektor. Umgekehrt wie beim NPN gehört der Emitter Richtung Plus.",
  },
  {
    type: "njf",
    label: "J-FET",
    values: ["2N5457"],
    initial: "2N5457",
    legs: ["D", "S", "G"],
    isRigid: true,
    hint: "Von links: Drain, Source, Gate. Die flache Seite zeigt zu dir.",
  },
  {
    type: "nmos",
    label: "MOSFET",
    values: ["2N7000"],
    initial: "2N7000",
    legs: ["S", "G", "D"],
    isRigid: true,
    hint: "N-Kanal. Von links: Source, Gate, Drain. Die flache Seite zeigt zu dir. Fass vorher etwas Geerdetes an, er ist empfindlich gegen statische Aufladung.",
  },
  {
    type: "switch",
    label: "Schalter",
    values: ["SPDT"],
    initial: "SPDT",
    legs: ["1", "2", "3"],
    isRigid: true,
    hint: "Schiebeschalter mit drei Beinen. Links verbindet er Bein 1 und 2, rechts Bein 2 und 3.",
  },
  {
    type: "opamp",
    label: "Op-Amp",
    values: ["TL072", "NE5532", "RC4558", "RC4580", "LM1458"],
    initial: "TL072",
    legs: ["1", "2", "3", "4", "5", "6", "7", "8"],
    isRigid: true,
    hint: "Zwei Verstärker in einem Chip. Er sitzt über der Mittelrinne, Bein 1 links unten.",
  },
];

export const POT_VALUES = [1e3, 5e3, 1e4, 2.5e4, 5e4, 1e5, 2.5e5, 5e5, 1e6];

const NAMES: Record<string, string> = {
  SM5817: "1N5817",
  led: "LED, rot",
  SPDT: "Ein/Ein (SPDT)",
};

export function formatValue(type: PartType | "pot", value: number | string) {
  if (typeof value === "string") return NAMES[value] ?? value;
  const isOhms = type === "resistor" || type === "pot";
  const units: [number, string][] = isOhms
    ? [
        [1e6, "MΩ"],
        [1e3, "kΩ"],
        [1, "Ω"],
      ]
    : [
        [1e-6, "µF"],
        [1e-9, "nF"],
        [1e-12, "pF"],
      ];
  const [size, unit] =
    units.find(([factor]) => value >= factor * 0.999) ?? units[2];
  return `${Number((value / size).toPrecision(3)).toLocaleString("de-DE")} ${unit}`;
}

type NewPart = [type: PartType, value: number | string, ...legs: string[]];

/** Both rails of a board connected to 9 V and ground. */
const POWER: NewPart[] = [
  ["wire", "", "9 V", "1o+3"],
  ["wire", "", "GND", "1u-3"],
];

type Template = {
  name: string;
  description: string;
  parts: NewPart[];
  pots?: Record<number, Design["pots"][number]>;
};

// Own layouts of common textbook circuits.
export const templates: Template[] = [
  {
    name: "Leeres Brett",
    description: "Nur 9 V oben und GND unten sind schon angeschlossen.",
    parts: POWER,
  },
  {
    name: "Booster",
    description: "Ein Transistor macht das Signal lauter. Gut zum Lernen.",
    parts: [
      ...POWER,
      ["wire", "", "IN", "1j5"],
      ["capacitor", 1e-7, "1g5", "1g11"],
      ["wire", "", "1f11", "1e11"],
      ["resistor", 4.7e5, "1j11", "1o+11"],
      ["resistor", 4.7e4, "1a11", "1u-11"],
      ["npn", "2N3904", "1c10", "1c11", "1c12"],
      ["resistor", 390, "1a10", "1u-9"],
      ["wire", "", "1e12", "1f12"],
      ["resistor", 1e4, "1o+13", "1j12"],
      ["capacitor", 1e-7, "1h12", "1h18"],
      ["wire", "", "1f18", "P1.3"],
      ["wire", "", "P1.2", "OUT"],
      ["wire", "", "P1.1", "1u-19"],
    ],
    pots: { 0: { ohms: 1e5, taper: "A" } },
  },
  {
    name: "Verzerrer",
    description: "Ein Op-Amp verstärkt, zwei Dioden kappen die Spitzen.",
    parts: [
      ...POWER,
      ["wire", "", "4,5 V", "1a30"],
      [
        "opamp",
        "TL072",
        ..."1e15 1e16 1e17 1e18 1f18 1f17 1f16 1f15".split(" "),
      ],
      ["wire", "", "1o+15", "1j15"],
      ["wire", "", "1a18", "1u-17"],
      // Not used, so it only passes on the 4.5 V.
      ["wire", "", "1g18", "1e30"],
      ["wire", "", "1i17", "1i16"],
      ["wire", "", "IN", "1a5"],
      ["capacitor", 1e-7, "1b5", "1b10"],
      ["wire", "", "1c10", "1c17"],
      ["resistor", 1e6, "1d17", "1d30"],
      // Pot 1 sets the gain.
      ["wire", "", "1a15", "P1.1"],
      ["wire", "", "1a16", "P1.2"],
      ["resistor", 4.7e3, "1b16", "1b22"],
      ["electrolytic", 1e-6, "1a22", "1u-22"],
      ["capacitor", 1e-6, "1d15", "1d35"],
      ["resistor", 1e3, "1a35", "1a40"],
      ["diode", "1N4148", "1b40", "1u-41"],
      ["diode", "1N4148", "1u-39", "1c40"],
      ["capacitor", 1e-8, "1e40", "1u-43"],
      ["wire", "", "1d40", "P2.3"],
      ["wire", "", "P2.2", "OUT"],
      ["wire", "", "P2.1", "1u-45"],
    ],
    pots: { 0: { ohms: 5e5, taper: "B" }, 1: { ohms: 1e5, taper: "A" } },
  },
];

export function createDesign(template: Template, id: string): Design {
  return {
    id,
    step: 0,
    name: template.name === "Leeres Brett" ? "Mein Pedal" : template.name,
    parts: template.parts.map(
      ([type, value, ...legs], index): PlacedPart => ({
        id: index + 1,
        type,
        value,
        legs,
      }),
    ),
    pots: Array.from(
      { length: 6 },
      (_, index) => template.pots?.[index] ?? { ohms: 1e5, taper: "B" },
    ),
  };
}

/** The guitar straight into the amplifier, to compare with. */
const BYPASS: Netlist = {
  nodes: ["GND", "9V", "IN", "OUT"],
  input: "IN",
  output: "OUT",
  supply: "9V",
  elements: [{ name: "R1", type: "R", value: 1, nodes: [2, 3] }],
};
export const loadBypass = async () => BYPASS;

// From the parts list by PedalPCB, revised 9/23/21.
export const protoboardParts = [
  "1 × ProtoBoard-Platine",
  "2 × Steckbrett MB-102, 830 Kontakte",
  "6 × Schraubklemme, 3-polig, 45° (EK500A)",
  "6 × Stiftleiste, 3-polig, 2,54 mm",
  "4 × Stiftleiste, 2 × 9-polig, 2,54 mm",
  "2 × Klinkenbuchse 6,35 mm, stereo, geschlossen",
  "1 × DC-Buchse, 2,1 mm",
  "2 × Kippschalter DPDT (Ein-Ein)",
  "1 × Ladungspumpe TC1044SCPA",
  "1 × Spannungsregler LD1117S33 (3,3 V)",
  "1 × Spannungsregler LD1117S50 (5 V)",
  "3 × Schottky-Diode 1N5817",
  "1 × Diode 1N4001",
  "2 × Widerstand 10 kΩ, ¼ W",
  "1 × Folienkondensator 100 nF, 25 V",
  "7 × Elko 10 µF, 25 V",
  "1 × Elko 47 µF, 25 V",
  "1 × Elko 100 µF, 25 V",
  "1 × Rückstellende Sicherung RUEF185 (1,85 A)",
];
