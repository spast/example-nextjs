import type { Design } from "@/lib/breadboard";

// Effects for the ProtoBoard. Their places in the breadboard are created from
// these circuits:
//
//   node --experimental-transform-types scripts/create-breadboards.ts
//
// One part per line: name, type, value and the net at each of its legs, in the
// order of `partOptions`. "0" is ground, "V+" 9 V and "VB" 4.5 V, both from the
// ProtoBoard. Values are those that the ProtoBoard screens offer.

export type EffectCircuit = {
  id: string;
  name: string;
  description: string;
  color: string;
  parts: string;
  /** The nets are those of the three legs. */
  pots: {
    name: string;
    ohms: number;
    taper: Design["pots"][number]["taper"];
    nets: [string, string, string];
  }[];
  /** Swings by itself, so its voltages at rest cannot be measured. */
  isMoving?: boolean;
  note: string;
};

export const effectCircuits: EffectCircuit[] = [
  {
    id: "buffer",
    name: "Puffer",
    description: "Hält den Klang bei langen Kabeln klar",
    color: "#4ea3e0",
    parts: `
      C1 capacitor 1e-7 IN b
      R1 resistor 4.7e5 VB b
      Q1 npn 2N3904 e b V+
      R2 resistor 1e4 e 0
      C2 electrolytic 1e-5 e OUT
      R3 resistor 1e5 OUT 0`,
    pots: [],
    note: "Eigene Schaltung nach Lehrbuch: ein Emitterfolger.",
  },
  {
    id: "booster",
    name: "Booster",
    description: "Macht das Signal lauter",
    color: "#e8b93c",
    parts: `
      R5 resistor 1e6 IN 0
      C1 capacitor 1e-7 IN b
      R1 resistor 4.7e5 V+ b
      R2 resistor 4.7e4 b 0
      Q1 npn 2N3904 e b c
      R3 resistor 1e4 V+ c
      R4 resistor 390 e 0
      C2 capacitor 1e-7 c l`,
    pots: [{ name: "Volume", ohms: 1e5, taper: "A", nets: ["0", "OUT", "l"] }],
    note: "Eigene Schaltung nach Lehrbuch, wie beim Pedal „Booster“.",
  },
  {
    id: "octave",
    name: "Oktav-Fuzz",
    description: "Verzerrt und legt eine Oktave darüber",
    color: "#b07be0",
    parts: `
      R1 resistor 1.5e6 IN 0
      C1 capacitor 1e-10 IN 0
      C2 capacitor 4.7e-8 IN b
      R2 resistor 5.6e5 V+ b
      R3 resistor 1.5e5 b 0
      Q1 npn 2N3904 e b k
      R4 resistor 1.8e4 V+ k
      C3 electrolytic 1e-5 w 0
      Q2 pnp 2N3906 z k c
      R5 resistor 1e4 V+ z
      R6 resistor 1e4 c 0
      R10 resistor 1e3 z r
      C4 capacitor 4.7e-8 r p
      C5 capacitor 4.7e-8 c q
      R7 resistor 6.8e4 VB p
      R8 resistor 6.8e4 q VB
      D1 diode SM5817 p y
      D2 diode SM5817 q y
      Q3 npn 2N3904 s y V+
      R9 resistor 1e4 s 0
      C6 capacitor 1e-7 s l
      D3 diode 1N4148 l x
      D4 diode 1N4148 x 0`,
    pots: [
      { name: "Gain", ohms: 1e4, taper: "B", nets: ["0", "w", "e"] },
      { name: "Volume", ohms: 1e5, taper: "A", nets: ["0", "OUT", "l"] },
    ],
    note: "Wie das Pedal „Oktav-Fuzz“, aber mit 2N3904 statt 2N5089, 1N5817 statt 1N5818, R3 mit 150 statt 160 kΩ und einem festen Widerstand (R10) statt des Trimmers.",
  },
  {
    id: "fuzz",
    name: "Fuzz",
    description: "Zerrt kräftig, im Stil der 60er",
    color: "#e5533d",
    parts: `
      R5 resistor 1e6 IN 0
      C1 electrolytic 2.2e-6 b IN
      Q1 npn 2N3904 0 b c1
      R1 resistor 3.3e4 V+ c1
      Q2 npn 2N3904 e c1 c2
      R2 resistor 470 V+ j
      R3 resistor 5.6e3 j c2
      R4 resistor 1e5 b e
      C2 electrolytic 2.2e-5 w 0
      C3 capacitor 1e-8 j l`,
    pots: [
      { name: "Fuzz", ohms: 1e3, taper: "B", nets: ["0", "w", "e"] },
      { name: "Volume", ohms: 5e5, taper: "A", nets: ["0", "OUT", "l"] },
    ],
    note: "Wie das Pedal „Fuzz“.",
  },
  {
    id: "overdrive",
    name: "Overdrive",
    description: "Warme Verzerrung mit Klangregler",
    color: "#5fbf6a",
    parts: `
      C1 capacitor 2.2e-8 IN a
      R1 resistor 1e3 a b
      R2 resistor 4.7e5 VB b
      Q1 npn 2N3904 e b V+
      R3 resistor 1e4 e 0
      C2 capacitor 1e-6 e c
      R4 resistor 1e4 VB c
      IC1 opamp RC4558 clip d c 0 t n o V+
      R6 resistor 4.7e3 d m
      C4 capacitor 4.7e-8 m 0
      C3 capacitor 4.7e-11 d clip
      D1 diode 1N4148 d clip
      D2 diode 1N4148 clip d
      R5 resistor 4.7e4 d x
      R7 resistor 1e3 clip t
      R8 resistor 1e4 VB t
      C5 capacitor 2.2e-7 t 0
      R10 resistor 1e3 n o
      C6 capacitor 2.2e-7 w g
      R9 resistor 220 g 0
      C7 capacitor 1e-6 o l
      R11 resistor 1e3 l lv
      R12 resistor 4.7e5 v VB
      C8 capacitor 1e-6 v q
      R13 resistor 4.7e5 VB q
      Q2 npn 2N3904 z q V+
      R14 resistor 1e4 z 0
      C9 electrolytic 1e-5 z OUT
      R15 resistor 1e5 OUT 0`,
    pots: [
      { name: "Drive", ohms: 5e5, taper: "A", nets: ["x", "clip", "clip"] },
      { name: "Tone", ohms: 2.5e4, taper: "B", nets: ["t", "w", "n"] },
      { name: "Level", ohms: 1e5, taper: "A", nets: ["VB", "v", "lv"] },
    ],
    note: "Wie das Pedal „Overdrive“, mit den nächsten üblichen Werten: 470 statt 510 kΩ, 47 statt 51 kΩ, 47 statt 51 pF und einem Klangregler mit 25 statt 20 kΩ.",
  },
  {
    id: "distortion",
    name: "Verzerrer",
    description: "Harte Verzerrung mit Op-Amp und zwei Dioden",
    color: "#e07b39",
    parts: `
      C1 capacitor 1e-7 IN p
      R1 resistor 1e6 VB p
      IC1 opamp TL072 o n p 0 VB u u V+
      R2 resistor 4.7e3 n g
      C2 electrolytic 1e-6 g 0
      C3 capacitor 1e-6 o h
      R3 resistor 1e3 h clip
      D1 diode 1N4148 clip 0
      D2 diode 1N4148 0 clip
      C4 capacitor 1e-8 clip 0`,
    pots: [
      { name: "Gain", ohms: 5e5, taper: "B", nets: ["o", "n", "n"] },
      { name: "Volume", ohms: 1e5, taper: "A", nets: ["0", "OUT", "clip"] },
    ],
    note: "Eigene Schaltung nach Lehrbuch, wie die Vorlage „Verzerrer“.",
  },
  {
    id: "tone",
    name: "Klangregler",
    description: "Dreht zwischen dumpf und hell",
    color: "#2dd4bf",
    parts: `
      R1 resistor 2.2e4 IN low
      C1 capacitor 1e-8 low 0
      C2 capacitor 3.3e-9 IN high
      R2 resistor 2.2e4 high 0`,
    pots: [
      { name: "Tone", ohms: 1e5, taper: "B", nets: ["low", "OUT", "high"] },
    ],
    note: "Eigene Schaltung nach Lehrbuch: ein Tiefpass und ein Hochpass ohne Verstärker. Sie macht das Signal leiser.",
  },
  {
    id: "tremolo",
    name: "Tremolo",
    description: "Lässt die Lautstärke im Takt schwanken",
    color: "#e58fb8",
    parts: `
      R1 resistor 4.7e4 IN m
      R2 resistor 4.7e4 m 0
      Q4 npn 2N3904 0 dr m
      C1 electrolytic 4.7e-6 b m
      Q1 npn 2N3904 e b k
      R3 resistor 4.7e5 b k
      R4 resistor 6.8e3 fk k
      R5 resistor 2.2e3 V+ fk
      C2 electrolytic 2.2e-5 fk 0
      R6 resistor 2.2e3 e 0
      C3 electrolytic 4.7e-6 e OUT
      R7 resistor 4.7e4 OUT 0
      R8 resistor 2.7e4 x os
      Q2 npn 2N3904 y p4 V+
      R9 resistor 5.6e3 y 0
      Q3 npn 2N3904 0 y os
      R10 resistor 2.2e3 V+ os
      C4 electrolytic 1e-5 os o1
      R11 resistor 2.2e3 o1 0
      C5 electrolytic 4.7e-6 p2 o1
      R12 resistor 2.2e3 p2 0
      C6 electrolytic 1e-5 p3 p2
      R13 resistor 2.2e3 p3 0
      C7 electrolytic 4.7e-6 p4 p3
      C9 capacitor 4.7e-8 os dr
      R15 resistor 4.7e4 o1 dr
      R16 resistor 4.7e5 V+ dr`,
    pots: [
      { name: "Rate", ohms: 1e6, taper: "B", nets: ["x", "x", "p4"] },
      { name: "Depth", ohms: 5e4, taper: "B", nets: ["0", "dr", "dr"] },
    ],
    isMoving: true,
    note: "Wie das Pedal „Tremolo“, aber mit 2N3904, linearem Rate-Regler und ohne den Tempo-Schalter.",
  },
];
