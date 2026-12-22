export type PartKind =
  | "board"
  | "resistors"
  | "capacitors"
  | "electrolytic"
  | "transistor"
  | "potentiometer"
  | "jacks"
  | "power"
  | "footswitch"
  | "enclosure"
  // Only on the boards in config/boards.ts.
  | "led"
  | "mica"
  | "trimmer"
  | "toggle"
  | "header"
  | "daisy"
  | "momentary"
  | "diode"
  | "ribbon"
  // Only on the boards in config/layouts.
  | "chip"
  | "inductor"
  | "rotary";

type Choice = {
  label: string;
  /** What this choice means, shown below the control. */
  result: string;
  /** Shown as a warning instead of a plain result. */
  isMistake?: boolean;
};

export type Part = {
  id: string;
  kind: PartKind;
  label: string;
  description: string;
  properties: { label: string; value: string }[];
  /** Color bands, or what is printed on the part. */
  marking?: string[];
  control?:
    | { kind: "choices"; label: string; choices: Choice[] }
    | {
        kind: "range";
        label: string;
        initial: number;
        result: (percent: number) => string;
      };
};

// The values to choose from are common examples, not those of a specific
// circuit.
export const parts: Part[] = [
  {
    id: "board",
    kind: "board",
    label: "Platine",
    description:
      "Trägt die Bauteile und verbindet sie über Kupferbahnen miteinander.",
    properties: [
      { label: "Bauteile", value: "Von der Bestückungsseite einstecken" },
      { label: "Löten", value: "Auf der Rückseite" },
    ],
    control: {
      kind: "choices",
      label: "Seite",
      choices: [
        {
          label: "Bestückung",
          result: "Hier steckst du die Bauteile ein.",
        },
        {
          label: "Lötseite",
          result: "Hier lötest du die Beine auf die Kupferflächen.",
        },
      ],
    },
  },
  {
    id: "resistors",
    kind: "resistors",
    label: "Widerstände (Werte laut Liste)",
    description:
      "Begrenzen den Strom und stellen Spannungen ein. Die Farbringe verraten den Wert.",
    properties: [
      { label: "Polung", value: "Keine, Richtung egal" },
      { label: "Kennzeichnung", value: "Farbringe, Gold steht für ±5 %" },
    ],
    control: {
      kind: "choices",
      label: "Wert",
      choices: [
        { label: "1 kΩ", result: "Braun, Schwarz, Rot, Gold" },
        { label: "10 kΩ", result: "Braun, Schwarz, Orange, Gold" },
        { label: "47 kΩ", result: "Gelb, Violett, Orange, Gold" },
        { label: "100 kΩ", result: "Braun, Schwarz, Gelb, Gold" },
        { label: "1 MΩ", result: "Braun, Schwarz, Grün, Gold" },
      ],
    },
  },
  {
    id: "capacitors",
    kind: "capacitors",
    label: "Kondensatoren",
    description:
      "Lassen das Tonsignal durch und halten Gleichspannung zurück. Im Signalweg lässt ein größerer Wert mehr Bass durch.",
    properties: [
      { label: "Polung", value: "Keine (Folienkondensator)" },
      { label: "Kennzeichnung", value: "Dreistelliger Code" },
    ],
    control: {
      kind: "choices",
      label: "Wert",
      choices: [
        { label: "10 nF", result: "Aufdruck 103" },
        { label: "47 nF", result: "Aufdruck 473" },
        { label: "100 nF", result: "Aufdruck 104" },
      ],
    },
  },
  {
    id: "electrolytic",
    kind: "electrolytic",
    label: "Elko",
    description:
      "Speichert viel Ladung auf kleinem Raum, zum Beispiel um die Versorgung zu glätten.",
    properties: [
      { label: "Polung", value: "Ja, unbedingt beachten" },
      { label: "Minus", value: "Streifen und kürzeres Bein" },
    ],
    control: {
      kind: "choices",
      label: "Einbaurichtung",
      choices: [
        {
          label: "Richtig herum",
          result: "Das lange Bein sitzt im Loch mit dem Plus.",
        },
        {
          label: "Verdreht",
          result: "Minus sitzt auf Plus. So kann der Elko kaputtgehen.",
          isMistake: true,
        },
      ],
    },
  },
  {
    id: "transistor",
    kind: "transistor",
    label: "Transistor",
    description:
      "Verstärkt das Signal. Die Beine heißen Emitter (E), Basis (B) und Kollektor (C).",
    properties: [
      { label: "Polung", value: "Ja, flache Seite zur Markierung" },
      { label: "Löten", value: "Zügig, nicht zu lange heizen" },
    ],
    control: {
      kind: "choices",
      label: "Typ",
      choices: [
        {
          label: "2N3904",
          result: "Flache Seite zu dir, von links: E, B, C",
        },
        {
          label: "BC547",
          result:
            "Flache Seite zu dir, von links: C, B, E. Also umgekehrt zum 2N3904.",
        },
      ],
    },
  },
  {
    id: "potentiometer",
    kind: "potentiometer",
    label: "Poti",
    description:
      "Ein einstellbarer Widerstand mit drei Beinen. Daran drehst du später am Pedal.",
    properties: [
      { label: "Drehbereich", value: "Etwa 270 bis 300 Grad" },
      { label: "Kennzeichnung", value: "B linear, A logarithmisch" },
    ],
    control: {
      kind: "range",
      label: "Drehen",
      initial: 50,
      result: (percent) =>
        `Beispiel B100K: ${percent} kΩ zwischen Bein 1 und 2, ${100 - percent} kΩ zwischen Bein 2 und 3`,
    },
  },
  {
    id: "jacks",
    kind: "jacks",
    label: "2 Klinkenbuchsen 6,3 mm",
    description:
      "Eine für das Kabel von der Gitarre, eine für das Kabel zum Verstärker.",
    properties: [
      { label: "Spitze", value: "Signal" },
      { label: "Schaft", value: "Masse" },
    ],
    control: {
      kind: "choices",
      label: "Kabel",
      choices: [
        { label: "Abgezogen", result: "Die Kontakte liegen frei." },
        {
          label: "Eingesteckt",
          result: "Die Feder drückt auf die Spitze und greift das Signal ab.",
        },
      ],
    },
  },
  {
    id: "power",
    kind: "power",
    label: "DC-Buchse 2,1 mm",
    description: "Hier kommt das 9-V-Netzteil für Effektpedale an.",
    properties: [
      { label: "Spannung", value: "9 V Gleichspannung" },
      { label: "Stift", value: "2,1 mm" },
    ],
    control: {
      kind: "choices",
      label: "Polung des Netzteils",
      choices: [
        {
          label: "Minus innen",
          result: "Üblich bei Effektpedalen. So ist es richtig.",
        },
        {
          label: "Plus innen",
          result: "Falsch gepolt. Das kann die Schaltung beschädigen.",
          isMistake: true,
        },
      ],
    },
  },
  {
    id: "footswitch",
    kind: "footswitch",
    label: "Fußschalter 3PDT",
    description:
      "Drei Umschalter in einem. Ein Tritt schaltet Eingang, Ausgang und LED gleichzeitig um.",
    properties: [
      { label: "Anschlüsse", value: "9 Lötfahnen, 3 × 3" },
      { label: "Funktion", value: "Rastet bei jedem Tritt um" },
    ],
    control: {
      kind: "choices",
      label: "Stellung",
      choices: [
        {
          label: "Bypass",
          result: "Das Signal läuft an der Schaltung vorbei.",
        },
        {
          label: "Effekt an",
          result: "Das Signal läuft durch die Schaltung.",
        },
      ],
    },
  },
  {
    id: "enclosure",
    kind: "enclosure",
    label: "Gehäuse 125B",
    description:
      "Aluminiumgehäuse. Mit Masse verbunden schirmt es die Schaltung gegen Brummen ab.",
    properties: [
      { label: "Maße", value: "Rund 122 × 66 × 39 mm" },
      { label: "Material", value: "Aluminiumguss" },
    ],
    control: {
      kind: "choices",
      label: "Farbe",
      choices: [
        { label: "Schwarz", result: "Pulverbeschichtet, matt" },
        { label: "Alu", result: "Unbehandelt" },
        { label: "Blau", result: "Pulverbeschichtet" },
      ],
    },
  },
];

/** Selected choice index, or the percentage of a range, by part. */
export type PartSettings = Partial<Record<string, number>>;

export function getSetting({ id, control }: Part, settings: PartSettings) {
  return settings[id] ?? (control?.kind === "range" ? control.initial : 0);
}
