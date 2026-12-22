import type { Schematic } from "@/config/circuits";
import { getLayoutParts } from "@/config/layouts/parts";
import { type Part, type PartKind, parts } from "@/config/parts";

// Parts to solder by hand on the boards by Cleveland Music Co., with positions
// taken from their board files (commit d128145, CC BY-SA 4.0). All positions
// are in mm from the lower left corner, seen from the side with the small
// parts.

type Point = readonly [x: number, y: number];

export type Spot = {
  /** The view that shows the part itself. Others only show its joints. */
  view: string;
  center: Point;
  pads: Point[];
};

export type BoardPart = Part & { spots?: Spot[] };

export type BoardView = {
  id: string;
  label: string;
  /** Views of the same board share their solder joints. */
  board: string;
  width: number;
  height: number;
  mirrored?: boolean;
  /** Space above the board for parts that stick out. */
  overhang?: number;
  /** See public/pedals/boards/README.md for the attribution. */
  image?: Schematic["src"];
};

export type Board = { views: BoardView[]; parts: BoardPart[] };

type Details = Pick<BoardPart, "id" | "label" | "spots"> &
  Partial<Pick<BoardPart, "description" | "properties" | "control">>;

/** Based on the general part, with the details of this pedal. */
function part(kind: PartKind, details: Details): BoardPart {
  const general = parts.find((other) => other.kind === kind);
  return {
    kind,
    description: general?.description ?? "",
    control: general?.control,
    ...details,
    properties: details.properties ?? general?.properties ?? [],
  };
}

function sides(board: { width: number; height: number }, name?: string) {
  const image = (side: string) => name && `/pedals/boards/${name}-${side}.png`;
  const views: BoardView[] = [
    {
      ...board,
      id: "front",
      label: "Bestückungsseite",
      board: "main",
      image: image("front"),
    },
    {
      ...board,
      id: "back",
      label: "Rückseite",
      board: "main",
      mirrored: true,
      overhang: 22,
      // The source has no image of the back of this board.
      image: name === "four-stage-fuzz" ? undefined : image("back"),
    },
  ];
  return views;
}

function mainBoard(label = "Platine, bestückt"): BoardPart {
  return part("board", {
    id: "board",
    label,
    description:
      "Kommt mit allen kleinen Bauteilen vom Hersteller. Du ergänzt nur die großen.",
    properties: [
      { label: "Bestückungsseite", value: "Kleine Bauteile und Elkos" },
      { label: "Rückseite", value: "Potis und Schalter" },
    ],
    control: undefined,
  });
}

function electrolytic(
  id: string,
  value: string,
  diameter: string,
  plus: Point,
  minus: Point,
): BoardPart {
  return part("electrolytic", {
    id,
    label: `Elko ${id}, ${value}`,
    properties: [
      { label: "Wert", value },
      { label: "Spannung", value: "Mindestens 25 V" },
      { label: "Durchmesser", value: diameter },
      { label: "Minus", value: "Streifen und kürzeres Bein" },
    ],
    spots: [
      {
        view: "front",
        center: [(plus[0] + minus[0]) / 2, (plus[1] + minus[1]) / 2],
        pads: [plus, minus],
      },
    ],
  });
}

function resistance(ohms: number) {
  const [value, unit] =
    ohms >= 1e6
      ? [ohms / 1e6, "MΩ"]
      : ohms >= 1000
        ? [ohms / 1000, "kΩ"]
        : [ohms, "Ω"];
  return `${Number(value.toPrecision(2)).toLocaleString("de-DE")} ${unit}`;
}

/** Logarithmic (A) or linear (B). */
export type Taper = "A" | "B";

/** How much of the resistance is between pins 1 and 2, both in percent. */
export function turnToShare(percent: number, taper: Taper) {
  if (taper === "B") return percent;
  // Logarithmic pots are commonly made of two straight sections.
  return percent <= 50 ? percent * 0.3 : 15 + (percent - 50) * 1.7;
}

function turnControl(ohms: number, taper: Taper): Part["control"] {
  return {
    kind: "range",
    label: "Drehen",
    initial: 50,
    result: (percent) => {
      const share = turnToShare(percent, taper);
      const first = (ohms * share) / 100;
      return `${taper === "A" ? "Ungefähr " : ""}${resistance(first)} zwischen Bein 1 und 2, ${resistance(ohms - first)} zwischen Bein 2 und 3`;
    },
  };
}

function code(ohms: number, taper: Taper) {
  return `${taper}${ohms >= 1e6 ? `${ohms / 1e6}M` : `${ohms / 1000}K`}`;
}

export function pot(
  id: string,
  name: string,
  description: string,
  ohms: number,
  taper: Taper,
  // The middle one of the three pads.
  [x, y]: Point,
): BoardPart {
  return part("potentiometer", {
    id,
    label: `Poti ${name}, ${code(ohms, taper)}`,
    description,
    properties: [
      { label: "Wert", value: resistance(ohms) },
      { label: "Kennlinie", value: taper === "B" ? "Linear" : "Logarithmisch" },
      { label: "Bauform", value: "16 mm, für Platinen" },
    ],
    control: turnControl(ohms, taper),
    spots: [
      {
        view: "back",
        center: [x, y + 15.88],
        pads: [
          [x + 5.08, y],
          [x, y],
          [x - 5.08, y],
        ],
      },
    ],
  });
}

function toggle(
  id: string,
  label: string,
  description: string,
  type: string,
  control: Part["control"],
  pads: Point[],
): BoardPart {
  return part("toggle", {
    id,
    label,
    description,
    properties: [
      { label: "Typ", value: type },
      { label: "Einbau", value: "Auf der Rückseite" },
    ],
    control,
    spots: [{ view: "back", center: pads[1], pads }],
  });
}

const looseParts: BoardPart[] = [
  part("jacks", { id: "jacks", label: "2 Klinkenbuchsen 6,3 mm" }),
  part("power", { id: "power", label: "DC-Buchse 2,1 mm" }),
];

const VOLUME = "Regelt die Lautstärke am Ausgang.";

export const boards: Partial<Record<string, Board>> = {
  "mosfet-overdrive": {
    views: sides({ width: 54.61, height: 39.37 }, "mosfet-overdrive"),
    parts: [
      mainBoard(),
      electrolytic("C4", "100 µF", "6,3 mm", [31.43, 18.73], [33.97, 18.73]),
      electrolytic("C6", "47 µF", "5 mm", [28.57, 8.57], [28.57, 6.03]),
      pot("drive", "Drive", "Regelt die Verzerrung.", 5e5, "B", [10.79, 35.56]),
      pot(
        "tone",
        "Tone",
        "Nimmt Höhen weg. Im Uhrzeigersinn wird es heller.",
        5e4,
        "B",
        [10.79, 6.99],
      ),
      pot(
        "voice",
        "Voice",
        "Regelt den Bass vor der Verzerrung und damit auch, wie stark es verzerrt.",
        1e4,
        "B",
        [43.81, 6.99],
      ),
      pot("volume", "Volume", VOLUME, 1e5, "B", [43.81, 35.56]),
      ...looseParts,
      part("footswitch", { id: "footswitch", label: "Fußschalter 3PDT" }),
      part("enclosure", { id: "enclosure", label: "Gehäuse 125B" }),
    ],
  },
  "four-stage-fuzz": {
    views: sides({ width: 57.15, height: 45.72 }, "four-stage-fuzz"),
    parts: [
      mainBoard(),
      electrolytic("CX3", "100 µF", "6,3 mm", [26.04, 14.61], [26.04, 12.07]),
      pot(
        "sustain",
        "Sustain",
        "Regelt, wie stark es verzerrt und wie lange der Ton steht. Geht auch logarithmisch (A100K).",
        1e5,
        "B",
        [9.53, 13.34],
      ),
      pot(
        "tone",
        "Tone",
        "Blendet zwischen dumpfem und hellem Klang.",
        1e5,
        "B",
        [28.57, 41.91],
      ),
      pot(
        "volume",
        "Volume",
        `${VOLUME} Geht auch logarithmisch (A100K).`,
        1e5,
        "B",
        [47.62, 13.34],
      ),
      ...looseParts,
      part("footswitch", { id: "footswitch", label: "Fußschalter 3PDT" }),
      part("enclosure", {
        id: "enclosure",
        label: "Gehäuse",
        properties: [
          { label: "Größe", value: "In der Quelle nicht genannt" },
          { label: "Platine", value: "57 × 46 mm" },
        ],
      }),
    ],
  },
  "double-overdrive": {
    views: sides({ width: 109.22, height: 38.74 }, "double-overdrive"),
    parts: [
      mainBoard(),
      part("trimmer", {
        id: "trimmer",
        label: "Trimmer Lo Fine, 10 kΩ",
        description:
          "Stellt im Inneren den Bass vor der Verzerrung ein. Hilft bei kräftigen Humbuckern.",
        properties: [
          { label: "Wert", value: "10 kΩ linear" },
          { label: "Einbau", value: "Vor den Potis" },
        ],
        control: turnControl(1e4, "B"),
        spots: [
          {
            view: "front",
            center: [9.53, 25.4],
            pads: [
              [6.99, 25.4],
              [9.53, 27.94],
              [12.07, 25.4],
            ],
          },
        ],
      }),
      part("mica", {
        id: "C13",
        label: "Glimmerkondensator C13, 100 pF",
        description:
          "Nimmt der Verzerrung im ersten Overdrive die schärfsten Höhen.",
        properties: [
          { label: "Wert", value: "100 pF" },
          { label: "Polung", value: "Keine, Richtung egal" },
          { label: "Einbau", value: "Vor den Potis" },
        ],
        spots: [
          {
            view: "front",
            center: [32.38, 25.4],
            pads: [
              [32.38, 22.86],
              [32.38, 27.94],
            ],
          },
        ],
      }),
      electrolytic("C14", "47 µF", "5 mm", [6.99, 15.56], [6.99, 13.02]),
      electrolytic("C11", "47 µF", "5 mm", [92.71, 16.83], [92.71, 14.29]),
      part("led", {
        id: "clipping-leds",
        label: "2 rote LEDs, D10 und D11",
        description:
          "Begrenzen das Signal im zweiten Overdrive. Sie sitzen entgegengesetzt, jede kappt eine Hälfte der Welle.",
        properties: [
          { label: "Größe", value: "3 mm" },
          { label: "Plus", value: "Längeres Bein" },
          { label: "Einbau", value: "Vor den Potis" },
        ],
        control: {
          kind: "choices",
          label: "Einbaurichtung",
          choices: [
            {
              label: "Richtig herum",
              result: "Bei beiden sitzt das lange Bein im Loch mit dem Plus.",
            },
            {
              label: "Eine verdreht",
              result:
                "Dann kappen beide dieselbe Hälfte der Welle. Der Klang stimmt nicht mehr.",
              isMistake: true,
            },
          ],
        },
        spots: [
          {
            view: "front",
            center: [91.12, 30.8],
            pads: [
              [89.85, 30.8],
              [92.39, 30.8],
            ],
          },
          {
            view: "front",
            center: [91.12, 26.99],
            pads: [
              [92.39, 26.99],
              [89.85, 26.99],
            ],
          },
        ],
      }),
      pot(
        "drive-1",
        "Drive (1)",
        "Regelt die Verzerrung im ersten Overdrive.",
        1e6,
        "A",
        [9.53, 35.56],
      ),
      pot(
        "volume-1",
        "Volume (1)",
        "Regelt die Lautstärke des ersten Overdrives.",
        25e3,
        "A",
        [40.01, 35.56],
      ),
      pot(
        "bass-1",
        "Bass (1)",
        "Regelt den Bass im ersten Overdrive.",
        5e4,
        "B",
        [9.53, 6.35],
      ),
      pot(
        "treble-1",
        "Treble (1)",
        "Regelt die Höhen im ersten Overdrive.",
        5e4,
        "B",
        [40.01, 6.35],
      ),
      pot(
        "gain-2",
        "Gain (2)",
        "Regelt die Verzerrung im zweiten Overdrive.",
        1e5,
        "B",
        [69.22, 35.56],
      ),
      pot(
        "volume-2",
        "Volume (2)",
        "Regelt die Lautstärke des zweiten Overdrives.",
        1e5,
        "A",
        [99.69, 35.56],
      ),
      pot(
        "tone-2",
        "Tone (2)",
        "Regelt den Klang im zweiten Overdrive, von dumpf bis hell.",
        25e3,
        "B",
        [69.22, 6.35],
      ),
      pot(
        "presence-2",
        "Presence (2)",
        "Regelt die obersten Höhen im zweiten Overdrive.",
        5e4,
        "A",
        [99.69, 6.35],
      ),
      toggle(
        "clipping-1",
        "Kippschalter Clipping (1)",
        "Wählt, wie der erste Overdrive die Welle kappt.",
        "SPDT, Ein-Aus-Ein",
        {
          kind: "choices",
          label: "Stellung",
          choices: [
            {
              label: "Comp",
              result:
                "Kappt früh. Satt, komprimiert, am wenigsten transparent.",
            },
            {
              label: "Sym",
              result: "Kappt beide Hälften gleich. Weich, langes Sustain.",
            },
            {
              label: "Asym",
              result: "Kappt die Hälften ungleich. Offener Klang.",
            },
          ],
        },
        [
          [20.07, 36.2],
          [24.77, 36.2],
          [29.46, 36.2],
        ],
      ),
      toggle(
        "clipping-2",
        "Kippschalter Clipping (2)",
        "Wählt, welche Dioden im zweiten Overdrive die Welle kappen.",
        "SPDT, Ein-Ein",
        {
          kind: "choices",
          label: "Stellung",
          choices: [
            { label: "Comp", result: "Mit den kleinen Dioden. Satt." },
            {
              label: "Open",
              result: "Mit den roten LEDs. Heller, lauter und offener.",
            },
          ],
        },
        [
          [79.76, 36.2],
          [84.45, 36.2],
          [89.15, 36.2],
        ],
      ),
      part("diode", {
        id: "protection",
        label: "Schottky-Diode SM5817",
        description:
          "Schützt vor einem falsch gepolten Netzteil. Dieser Platine fehlt der Schutz, deshalb kommt die Diode in die Plusleitung.",
        properties: [
          { label: "Strich", value: "Zur Platine hin" },
          { label: "Ohne Strich", value: "Zur DC-Buchse hin" },
        ],
      }),
      ...looseParts,
      part("footswitch", {
        id: "footswitch",
        label: "2 Fußschalter",
        description:
          "Je einer pro Overdrive. Unsere Verdrahtung steht beim Schaltplan.",
        properties: [
          { label: "Typ", value: "3PDT, wie hier gezeigt" },
          { label: "Quelle", value: "Nennt noch keinen Typ" },
        ],
      }),
      part("enclosure", {
        id: "enclosure",
        label: "Gehäuse 1590BB",
        properties: [{ label: "Material", value: "Aluminiumguss" }],
      }),
    ],
  },
  digital: {
    views: [
      ...sides({ width: 57.15, height: 53.98 }),
      {
        id: "io",
        label: "Buchsen",
        board: "io",
        width: 48.9,
        height: 23.5,
        overhang: 11,
      },
      {
        id: "switching",
        label: "Fußtaster",
        board: "switching",
        width: 57.15,
        height: 24.77,
        mirrored: true,
      },
    ],
    parts: [
      mainBoard("Hauptplatine, bestückt"),
      electrolytic("C17", "100 µF", "6,3 mm", [17.14, 6.99], [19.68, 6.99]),
      part("header", {
        id: "headers",
        label: "2 Buchsenleisten, 20-polig",
        description:
          "Darin steckt das Daisy-Modul. So kannst du es jederzeit herausnehmen.",
        properties: [
          { label: "Raster", value: "2,54 mm" },
          { label: "Bauform", value: "Einreihig, weiblich" },
        ],
        spots: [
          {
            view: "front",
            center: [28.58, 33.02],
            pads: [25.4, 40.64].flatMap((y) =>
              Array.from({ length: 20 }, (_, i): Point => [4.45 + i * 2.54, y]),
            ),
          },
        ],
      }),
      part("daisy", {
        id: "daisy",
        label: "Electrosmith Daisy Seed",
        description:
          "Das Rechenmodul. Auf ihm läuft das Programm, das den Effekt erzeugt.",
        properties: [
          { label: "Pin 1", value: "An die Markierung 1" },
          { label: "Speicher", value: "65 MB, 1 MB reicht oft nicht" },
          { label: "Programm", value: "Über USB aufspielen" },
        ],
        control: {
          kind: "choices",
          label: "Einbaurichtung",
          choices: [
            {
              label: "Richtig herum",
              result: "Pin 1 sitzt an der Markierung 1.",
            },
            {
              label: "Verdreht",
              result: "So kann das Modul kaputtgehen.",
              isMistake: true,
            },
          ],
        },
        spots: [{ view: "front", center: [28.58, 33.02], pads: [] }],
      }),
      ...(
        [
          // Seen from the back, pot 1 is on the upper left.
          [1, 47.62, 46.35],
          [2, 28.57, 46.35],
          [3, 9.53, 46.35],
          [4, 47.62, 19.68],
          [5, 28.57, 19.68],
          [6, 9.53, 19.68],
        ] as const
      ).map(([number, x, y]) =>
        pot(
          `pot-${number}`,
          `${number}`,
          "Was dieser Regler macht, bestimmt das Programm auf dem Daisy-Modul.",
          1e4,
          "B",
          [x, y],
        ),
      ),
      ...([47.62, 28.57, 9.53] as const).map((x, index) =>
        toggle(
          `switch-${index + 1}`,
          `Kippschalter ${index + 1}`,
          "Was dieser Schalter macht, bestimmt das Programm auf dem Daisy-Modul.",
          "SPDT, Ein-Aus-Ein",
          {
            kind: "choices",
            label: "Stellung",
            choices: [
              { label: "Oben", result: "Das Programm erkennt: oben." },
              { label: "Mitte", result: "Kein Kontakt ist geschlossen." },
              { label: "Unten", result: "Das Programm erkennt: unten." },
            ],
          },
          [
            [x, 15.49],
            [x, 10.79],
            [x, 6.1],
          ],
        ),
      ),
      part("board", {
        id: "daughterboards",
        label: "2 Zusatzplatinen",
        description:
          "Eine trägt die Buchsen, die andere Fußtaster und LEDs. Beide kommen unbestückt.",
        properties: [
          { label: "Bauteile", value: "Seite PLACE PARTS THIS SIDE" },
          { label: "Löten", value: "Seite SOLDER THIS SIDE" },
        ],
        control: undefined,
      }),
      part("jacks", {
        id: "jacks",
        label: "2 Stereo-Klinkenbuchsen",
        properties: [
          { label: "Typ", value: "Neutrik NRJ6HM-1" },
          { label: "Spitze", value: "Links" },
          { label: "Ring", value: "Rechts" },
        ],
        spots: [
          {
            view: "io",
            center: [40.5, 18.9],
            pads: [34.68, 46.11].flatMap((x) =>
              [8.27, 14.62, 20.97].map((y): Point => [x, y]),
            ),
          },
          {
            view: "io",
            center: [8.1, 18.9],
            pads: [2.29, 13.72].flatMap((x) =>
              [8.27, 14.62, 20.97].map((y): Point => [x, y]),
            ),
          },
        ],
      }),
      part("power", {
        id: "power",
        label: "DC-Buchse 2,1 mm",
        spots: [
          {
            view: "io",
            center: [25.72, 19],
            pads: [
              [25.72, 18],
              [21.02, 14.95],
              [25.72, 12.03],
            ],
          },
        ],
      }),
      part("momentary", {
        id: "footswitches",
        label: "2 Fußtaster",
        description:
          "Schließen nur, solange du drauftrittst. Das Umschalten übernimmt das Programm.",
        properties: [
          { label: "Typ", value: "SPST, tastend" },
          { label: "Rastet ein", value: "Nein" },
        ],
        spots: [
          {
            view: "switching",
            center: [47.63, 7.62],
            pads: [
              [44.52, 10.62],
              [44.52, 4.62],
            ],
          },
          {
            view: "switching",
            center: [9.53, 7.62],
            pads: [
              [12.62, 4.62],
              [12.62, 10.62],
            ],
          },
        ],
      }),
      part("led", {
        id: "leds",
        label: "2 LEDs, 3 mm",
        description: "Zeigen zum Beispiel, ob der Effekt an ist.",
        properties: [
          { label: "Größe", value: "3 mm" },
          { label: "Plus", value: "Längeres Bein" },
        ],
        control: {
          kind: "choices",
          label: "Einbaurichtung",
          choices: [
            { label: "Richtig herum", result: "Die LED kann leuchten." },
            {
              label: "Eine verdreht",
              result: "Diese LED bleibt dunkel.",
              isMistake: true,
            },
          ],
        },
        spots: [47.62, 9.53].map((x) => ({
          view: "switching",
          center: [x, 19.68],
          pads: [
            [x, 18.41],
            [x, 20.95],
          ],
        })),
      }),
      part("ribbon", {
        id: "ribbons",
        label: "2 Flachbandkabel, 6-polig",
        description:
          "Verbinden die beiden Zusatzplatinen mit der Hauptplatine.",
        properties: [
          { label: "Längen", value: "1 Zoll und 2 Zoll" },
          { label: "Ausführung", value: "Prebond" },
        ],
      }),
      part("enclosure", { id: "enclosure", label: "Gehäuse 125B" }),
    ],
  },
};

/** Everything on the parts list of a pedal. */
export function getParts(pedalId: string): BoardPart[] {
  return boards[pedalId]?.parts ?? getLayoutParts(pedalId);
}
