// Complete circuits of the pedals without an open source board. The schematics
// and boards in the JSON files here are created from them:
//
//   node --experimental-transform-types scripts/create-layouts.ts
//
// Values and connections follow the simulation models linked in
// config/circuits.ts. The drawings and boards are our own. What the models
// leave out or get wrong is completed here and listed in `additions`.
//
// One part per line: name, kind, value, position in the schematic,
// orientation, and the net at each of its pins. "0" is ground. The order of
// the pins is documented with the symbols in lib/layouts.ts.

export type CircuitSource = {
  /** Nets drawn as a symbol at each pin instead of as wires. */
  rails: Record<string, string>;
  parts: string;
  /** Pots whose outer pins share their wires to the board. */
  shared?: { label: string; pots: string[] };
  /** What differs from the linked simulation model. */
  additions: string[];
};

const NINE = { "V+": "+9 V" };
const WITH_BIAS = { ...NINE, VB: "4,5 V" };

/** Reverse polarity protection, filtering, and the resistor for the LED. */
function supply(x: number, y: number) {
  return `
    9V port - ${x} ${y} h 9V
    DP schottky 1N5817 ${x + 4} ${y} h 9V V+
    CP1 elko 100u ${x + 10} ${y + 2} v V+ 0
    CP2 cap 100n ${x + 16} ${y + 2} v V+ 0
    RL res 4k7 ${x + 23} ${y} h V+ LED
    LED port - ${x + 27} ${y} hr LED`;
}

function bias(x: number, y: number, ohms: string, farads: string) {
  return `
    RB1 res ${ohms} ${x} ${y} v V+ VB
    RB2 res ${ohms} ${x} ${y + 4} v VB 0
    CB elko ${farads} ${x + 7} ${y + 4} v VB 0`;
}

const SUPPLY_ADDED =
  "Verpolschutz, Siebung der 9 V und der Vorwiderstand für die LED sind ergänzt.";

const phaserStage = (index: number) => {
  const x = 26 + (index - 1) * 24;
  const input = index === 1 ? "f0" : `f${index - 1}`;
  const n = index + 1;
  const [ic, half] = [Math.ceil(index / 2) + 1, index % 2 ? "A" : "B"];
  return `
    R${n}1 res 10k ${x + 4} 8 h ${input} m${index}
    R${n}2 res 10k ${x + 12} 8 h m${index} f${index}
    C${n}1 cap 47n ${x + 4} 15 h ${input} p${index}
    IC${ic}${half} opamp TL072 ${x + 12} 14 h p${index} m${index} f${index}
    R${n}3 res 22k ${x + 7} 20 v p${index} VB
    J${index} njf 2N3819 ${x + 16} 20 h p${index} GB VB`;
};

const EQ_BANDS = [
  ["100", "100k", "56n", "1u5"],
  ["200", "82k", "33n", "680n"],
  ["400", "100k", "15n", "330n"],
  ["800", "100k", "8n2", "150n"],
  ["1600", "82k", "3n9", "100n"],
  ["3200", "82k", "2n2", "39n"],
];

const eqBand = ([name, ohms, small, large]: string[], index: number) => {
  const x = 4 + index * 17;
  const n = index + 2;
  const [ic, half] = [Math.floor(index / 2) + 3, index % 2 ? "B" : "A"];
  return `
    B${name} pot B10k ${x + 2} 34 hb ei w${n} ef
    C${n}1 cap ${large} ${x + 2} 39 v w${n} s${n}
    R${n}1 res 330 ${x + 7} 43 h s${n} o${n}
    C${n}2 cap ${small} ${x + 2} 47 v s${n} g${n}
    R${n}2 res ${ohms} ${x + 2} 53 v g${n} VB
    IC${ic}${half} opamp TL072 ${x + 10} 49 h g${n} o${n} o${n}`;
};

export const circuitSources: Record<string, CircuitSource> = {
  booster: {
    rails: NINE,
    parts: `
      IN port - 2 10 h IN
      R5 res 1M 5 14 v IN 0
      C1 cap 100n 9 10 h IN b
      R1 res 470k 13 6 v V+ b
      R2 res 47k 13 14 v b 0
      Q1 npn 2N3904 17 10 h c b e
      R3 res 10k 18 5 v V+ c
      R4 res 390 18 15 v e 0
      C2 cap 100n 23 8 h c l
      VOLUME pot A100k 28 11 v 0 OUT l
      OUT port - 33 11 hr OUT
      ${supply(3, 22)}`,
    additions: [
      "Eigene Schaltung nach Lehrbuch: eine Transistorstufe in Emitterschaltung.",
    ],
  },
  fuzz: {
    rails: NINE,
    parts: `
      IN port - 2 12 h IN
      R5 res 1M 5 16 v IN 0
      C1 elko 2u2 9 12 hr b IN
      Q1 npn 2N3904 16 12 h c1 b 0
      R1 res 33k 17 5 v V+ c1
      Q2 npn 2N3904 24 10 h c2 c1 e
      R2 res 470 25 -2 v V+ j
      R3 res 5k6 25 4 v j c2
      R4 res 100k 18 19 h b e
      FUZZ pot B1k 25 16 v 0 w e
      C2 elko 22u 30 19 v w 0
      C3 cap 10n 30 1 h j l
      VOLUME pot A500k 35 4 v 0 OUT l
      OUT port - 40 4 hr OUT
      ${supply(3, 26)}`,
    additions: [
      "Eigener Plan der klassischen Schaltung mit zwei Transistoren, bekannt aus dem Fuzz Face, hier mit Siliziumtransistoren.",
      "Die Spannung am Kollektor von Q2 hängt stark vom Transistor ab. Ziel sind 4 bis 5 V, notfalls R3 tauschen.",
    ],
  },
  overdrive: {
    rails: WITH_BIAS,
    parts: `
      IN port - 2 12 h IN
      C1 cap 22n 6 12 h IN a
      R1 res 1k 11 12 h a b
      R2 res 510k 15 8 v VB b
      Q1 npn 2N3904 19 12 h V+ b e
      R3 res 10k 20 18 v e 0
      C2 cap 1u 25 14 h e c
      R4 res 10k 28 8 v VB c
      IC1A opamp RC4558 33 13 hf c d clip
      R6 res 4k7 28 18 v d m
      C4 cap 47n 28 22 v m 0
      C3 cap 51p 34 17 h d clip
      D1 diode 1N4148 34 21 h d clip
      D2 diode 1N4148 34 25 hr d clip
      R5 res 51k 33 30 h d x
      DRIVE pot A500k 39 30 hb x clip clip
      R7 res 1k 43 13 h clip t
      R8 res 10k 47 9 v VB t
      C5 cap 220n 47 16 v t 0
      IC1B opamp RC4558 55 14 hf t n o
      TONE pot B20k 53 22 hb t w n
      R10 res 1k 58 19 h n o
      C6 cap 220n 53 27 v w g
      R9 res 220 53 31 v g 0
      C7 cap 1u 62 14 h o l
      R11 res 1k 67 14 h l lv
      LEVEL pot A100k 71 17 v VB v lv
      R12 res 510k 75 21 v v VB
      C8 cap 1u 79 17 h v q
      R13 res 510k 83 13 v VB q
      Q2 npn 2N3904 87 17 h V+ q z
      R14 res 10k 88 23 v z 0
      C9 elko 10u 93 19 h z OUT
      R15 res 100k 96 22 v OUT 0
      OUT port - 99 19 hr OUT
      ${supply(3, 42)}
      ${bias(38, 40, "10k", "47u")}`,
    additions: [
      "Die halbe Betriebsspannung (4,5 V) fehlt im Modell. RB1, RB2 und CB erzeugen sie.",
      "Im Modell liegt am Ausgang eine Gleichspannung. C9 und R15 halten sie vom Verstärker fern.",
      "Q1 und Q2 sind bedrahtete 2N3904 statt der winzigen 2SC4081.",
      SUPPLY_ADDED,
    ],
  },
  distortion: {
    rails: WITH_BIAS,
    parts: `
      IN port - 2 12 h IN
      R1 res 1M 5 16 v IN 0
      C1 cap 22n 9 12 h IN a
      R2 res 1M 13 8 v VB a
      R3 res 1k 17 12 h a p
      C2 cap 1n 21 16 v p 0
      IC1 opampc LM308 28 13 hf p m f k1 k2
      C3 cap 30p 28 6 h k1 k2
      GAIN pot A100k 32 20 hb m f f
      C4 cap 100p 32 25 h m f
      R4 res 47 24 24 v m g1
      C5 elko 2u2 24 28 v g1 0
      R5 res 560 19 24 v m g2
      C6 elko 4u7 19 28 v g2 0
      C7 elko 4u7 37 13 h f h
      R6 res 1k 42 13 h h clip
      D1 diode 1N914 46 17 v clip 0
      D2 diode 1N914 50 17 vr 0 clip
      TONE pot A100k 55 13 h clip u u
      R7 res 1k5 61 13 h u t
      C8 cap 3n3 65 17 v t 0
      C9 cap 22n 69 13 h t g
      R8 res 1M 73 17 v g 0
      J1 njf 2N5458 77 13 h V+ g s
      R9 res 10k 78 19 v s 0
      C10 cap 1u 83 15 h s l
      VOLUME pot A100k 87 18 v 0 OUT l
      OUT port - 91 18 hr OUT
      9V port - 3 36 h 9V
      R10 res 47 7 36 h 9V V+
      D3 diode 1N4002 13 38 vr 0 V+
      C11 elko 100u 19 38 v V+ 0
      C12 cap 100n 24 38 v V+ 0
      RL res 4k7 32 36 h V+ LED
      LED port - 36 36 hr LED
      ${bias(42, 34, "100k", "1u")}`,
    additions: [
      "Der Vorwiderstand für die LED ist ergänzt.",
      "Der LM308 wird nicht mehr hergestellt. Kaufe ihn nur bei Händlern, denen du vertraust.",
    ],
  },
  "fuzz-tone": {
    rails: NINE,
    parts: `
      IN port - 2 12 h IN
      R1 res 4M7 5 16 v IN 0
      C1 cap 47n 9 12 h IN a
      R2 res 1k 14 12 h a b
      R3 res 680k 18 8 v V+ b
      R4 res 680k 18 16 v b 0
      C2 cap 1n5 23 16 v b 0
      IC1A opamp TL072 28 13 hf b c c
      C3 cap 47n 34 13 h c d
      Q1 npn 2N3904 40 13 h k1 d e1
      R5 res 470 41 18 v e1 0
      R6 res 100k 41 4 v V+ k1
      C4 cap 47p 46 7 h k1 k2
      Q2 npn 2N3904 49 11 h k2 k1 e2
      R7 res 10k 50 3 v V+ k2
      C5 cap 47n 55 15 v k2 y
      R8 res 470k 48 20 h e1 y
      R9 res 100k 42 24 h d e2
      FUZZ pot B1k 50 28 v 0 w e2
      C6 elko 4u7 55 31 v w 0
      C7 cap 47n 60 9 h k2 v
      R10 res 47k 65 9 h v s
      Q3 npn 2N3904 69 15 h s 0 s
      D2 diode 1N4148 75 15 v s 0
      R11 res 47k 80 15 v s n
      R12 res 47k 80 19 v n 0
      SWB sp4t - 86 5 h s - - ct ct
      C8 cap 6n8 95 6 h ct hi
      C9 cap 2n2 95 11 h s hi
      R13 res 47k 101 11 v hi 0
      R14 res 47k 90 16 v s lo
      C10 cap 10n 90 21 v lo cb
      SWA sp4t - 85 28 h 0 - - - cb
      TONE pot B100k 97 18 vm lo tw hi
      SWC sp4t - 106 22 hr so n tw tw tw
      C11 cap 47n 113 22 h so p
      R15 res 680k 117 18 v V+ p
      R16 res 680k 117 26 v p 0
      IC1B opamp TL072 124 23 hf p m o
      R17 res 33k 125 28 h m o
      C12 cap 100p 125 32 h m o
      R18 res 15k 118 34 v m q
      C13 cap 100n 118 38 v q 0
      R19 res 470 131 23 h o r
      C14 elko 4u7 136 23 h r l
      VOLUME pot A10k 140 26 v 0 OUT l
      OUT port - 145 26 hr OUT
      9V port - 3 40 h 9V
      D1 diode 1N4001 7 40 h 9V V+
      C15 elko 22u 13 42 v V+ 0
      C16 elko 22u 18 42 v V+ 0
      RL res 4k7 25 40 h V+ LED
      LED port - 29 40 hr LED`,
    additions: [
      "Der Drehschalter ist im Modell nur beschrieben. Stellung 1 umgeht hier den Tonregler, 2 bis 4 nutzen ihn mit mehr Kondensatoren. Diese Zuordnung ist unsere Deutung.",
      "Ein Trimmer, der im Modell ins Leere führt, ist weggelassen. Er hat dort keine Wirkung.",
      "D1 ist eine 1N4001 statt der 1N4148, sie verträgt mehr Strom.",
      "Der Vorwiderstand für die LED ist ergänzt.",
    ],
  },
  octave: {
    rails: WITH_BIAS,
    parts: `
      IN port - 2 12 h IN
      R1 res 1M5 5 16 v IN 0
      C1 cap 100p 10 16 v IN 0
      C2 cap 47n 14 12 h IN b
      R2 res 560k 17 8 v V+ b
      R3 res 160k 17 16 v b 0
      Q1 npn 2N5089 21 12 h k b e
      R4 res 18k 22 6 v V+ k
      GAIN pot B10k 22 18 v 0 w e
      C3 elko 10u 27 21 v w 0
      Q2 pnp 2N3906 30 10 h c k z
      R5 res 10k 31 4 v V+ z
      R6 res 10k 31 17 v c 0
      NULL trim B2k 37 8 h z r r
      C4 cap 47n 43 8 h r p
      C5 cap 47n 43 14 h c q
      R7 res 68k 47 4 v VB p
      R8 res 68k 47 18 v q VB
      D1 schottky 1N5818 51 8 h p y
      D2 schottky 1N5818 51 14 h q y
      Q3 npn 2N5089 57 11 h V+ y s
      R9 res 10k 58 17 v s 0
      C6 cap 100n 63 13 h s l
      D3 diode 1N4148 67 17 v l x
      D4 diode 1N4148 67 21 v x 0
      VOLUME pot A100k 73 16 v 0 OUT l
      OUT port - 78 16 hr OUT
      9V port - 3 30 h 9V
      D5 diode 1N4001 7 30 h 9V n
      C7 elko 100u 12 33 v n 0
      R10 res 120 17 30 h n V+
      RL res 4k7 28 30 h V+ LED
      LED port - 32 30 hr LED
      R11 res 22k 40 28 v V+ VB
      R12 res 22k 40 32 v VB 0`,
    additions: [
      "Im Modell sind R1 (1,5 MΩ) und C1 (100 pF) vertauscht. Hier stehen sie richtig.",
      "Für den Trimmer NULL nennt das Modell nur die Einstellung (1 kΩ). 2 kΩ sind so gewählt, dass sie in der Mitte liegt.",
      "Der Vorwiderstand für die LED ist ergänzt.",
    ],
  },
  compressor: {
    rails: { ...NINE, VB: "2,9 V" },
    parts: `
      IN port - 2 12 h IN
      R1 res 4M7 5 16 v IN 0
      C1 cap 10n 9 12 h IN a
      R2 res 10k 14 12 h a b
      R3 res 1M 18 8 v VB b
      Q1 npn 2N3904 22 12 h V+ b e
      R4 res 10k 23 18 v e 0
      C2 cap 1u 29 14 h e im
      R5 res 1M 32 18 v im 0
      R6 res 470k 43 24 v tw V+
      BALANCE trim B2k 39 20 hb im tw ip
      R7 res 1M 48 24 v ip 0
      R8 res 15k 54 22 h ip y
      C3 cap 10n 54 26 h ip y
      C4 cap 1u 59 26 v y 0
      IC1 ota LM13700 50 13 h ip im oo gs
      R9 res 27k 57 18 h gs cv
      R10 res 150k 56 6 v VB oo
      C5 cap 1n 61 6 v VB oo
      Q2 npn 2N3904 66 13 h k oo co
      R11 res 10k 67 6 v V+ k
      R12 res 10k 67 20 v co 0
      C6 cap 10n 73 11 h k d1
      C7 cap 10n 73 15 h co d2
      D1 diode 1N4148 77 17 vr 0 d1
      D2 diode 1N4148 81 21 vr 0 d2
      R13 res 1M 85 17 v d1 0
      R14 res 1M 89 21 v d2 0
      Q3 npn 2N3904 93 11 h ev d1 0
      Q4 npn 2N3904 99 15 h ev d2 0
      R15 res 150k 100 5 v V+ ev
      C8 elko 10u 105 13 v ev 0
      Q5 npn 2N3904 110 9 h V+ ev f
      SUSTAIN pot C500k 111 15 v cv cv f
      C9 cap 47n 73 29 h co u
      R16 res 10k 78 29 h u l
      LEVEL pot A50k 82 32 v 0 OUT l
      OUT port - 87 32 hr OUT
      ${supply(3, 38)}
      R17 res 56k 38 36 v V+ VB
      R18 res 27k 38 40 v VB 0
      C10 cap 1u 43 40 v VB 0`,
    additions: [
      "C9 hat 47 nF statt 50 nF, weil es diesen Wert zu kaufen gibt.",
      "Vom LM13700 wird nur eine Hälfte benutzt.",
      SUPPLY_ADDED,
    ],
  },
  equalizer: {
    rails: WITH_BIAS,
    shared: {
      label: "Bänder",
      pots: ["100", "200", "400", "800", "1600", "3200", "6400"].map(
        (name) => `B${name}`,
      ),
    },
    parts: `
      IN port - 2 8 h IN
      R1 res 10k 6 8 h IN a
      C1 cap 47n 11 8 h a b
      R2 res 470k 15 12 v b VB
      IC1 opamp TL071 21 9 hf b n v
      R3 res 4k7 22 14 h n v
      R4 res 470 17 18 v n y
      C2 cap 15n 17 22 v y VB
      R5 res 10k 29 9 h v li
      IC2A opamp RC4558 41 10 hf li lm lo
      R6 res 10k 42 15 h lm lo
      LEVEL pot B10k 36 18 hb li lw lm
      R7 res 2k2 36 23 v lw lg
      C3 elko 10u 36 27 v lg 0
      R8 res 3k3 50 10 h lo ei
      IC2B opamp RC4558 60 11 hf ei ef eo
      R9 res 3k3 61 16 h ef eo
      C4 cap 1u 69 11 h eo z
      R10 res 1M 73 15 v z VB
      R11 res 4k7 77 11 h z q
      R12 res 470 81 15 v q x
      C5 cap 15n 81 19 v x VB
      C6 cap 47n 85 11 h q g
      R13 res 1M 89 7 v VB g
      Q1 npn 2N3904 93 11 h V+ g e
      R14 res 1k 94 17 v e s
      R15 res 10k 94 23 v s 0
      C7 cap 1u 99 20 h s OUT
      R16 res 100k 103 23 v OUT 0
      OUT port - 107 20 hr OUT
      ${EQ_BANDS.map(eqBand).join("")}
      B6400 pot B10k 108 34 hb ei w8 ef
      C81 cap 47n 108 39 v w8 s8
      R81 res 820 108 44 v s8 VB
      ${supply(3, 65)}
      ${bias(38, 63, "33k", "47u")}`,
    additions: [
      "Die elektronische Umschaltung mit zwei JFETs ist durch den mechanischen Fußschalter ersetzt. Dadurch fallen rund 25 Bauteile weg.",
      "TL072, TL071 und 2N3904 ersetzen TL022, HA1457W und 2SC732TM.",
      SUPPLY_ADDED,
    ],
  },
  wah: {
    rails: NINE,
    parts: `
      IN port - 2 14 h IN
      R1 res 2M2 12 18 v IN2 0
      C1 cap 10n 9 14 h IN IN2
      C2 cap 22p 17 18 v IN2 0
      R2 res 1M 19 9 h IN2 k
      Q1 npn MPSA13 21 14 h k IN2 e
      R3 res 1k 22 5 v V+ k
      R4 res 10k 22 20 v e 0
      R5 res 68k 27 16 h e a
      C3 cap 10n 32 16 h a b
      Q2 npn MPSA18 40 16 h c b e2
      R6 res 22k 41 5 v V+ c
      R7 res 390 41 22 v e2 0
      R8 res 1k5 36 23 v b d
      L1 ind 500m 36 28 v d f
      R9 res 33k 41 29 v d f
      R10 res 82k 32 36 v f 0
      C4 elko 4u7 41 36 v f 0
      R11 res 470k 46 21 v c f
      C5 cap 220n 51 10 h c OUT
      WAH pot A100k 56 15 v 0 w OUT
      OUT port - 61 10 hr OUT
      C6 cap 220n 63 15 h w g
      R12 res 470k 67 8 v c g
      Q3 npn MPSA18 71 15 h k3 g y
      R13 res 1k 72 8 v V+ k3
      R14 res 10k 72 21 v y 0
      C7 cap 10n 57 25 h d y
      ${supply(3, 44)}`,
    additions: [
      "Dreht man das Poti im Uhrzeigersinn, wird das Wah tiefer. Ob es zur Wippe passt, entscheidet der Einbau. Sonst Bein 1 und 3 tauschen.",
      "Eine Schottky-Diode in der Plusleitung ersetzt die 9,1-V-Zenerdiode. Die Zenerdiode könnte an einem etwas zu starken Netzteil heiß werden.",
      SUPPLY_ADDED,
    ],
  },
  tremolo: {
    rails: NINE,
    parts: `
      IN port - 58 12 h IN
      R1 res 47k 62 12 h IN m
      R2 res 47k 70 16 v m 0
      Q4 npn BC547 65 18 h m dr 0
      C1 elko 4u7 75 12 hr b m
      Q1 npn BC549 83 12 h k b e
      R3 res 470k 79 6 h b k
      R4 res 6k8 84 4 v fk k
      R5 res 2k2 84 -1 v V+ fk
      C2 elko 22u 90 3 v fk 0
      R6 res 2k2 84 18 v e 0
      C3 elko 4u7 89 14 h e OUT
      R7 res 47k 93 18 v OUT 0
      OUT port - 97 14 hr OUT
      RATE pot C1M 6 6 h x x p4
      R8 res 27k 14 6 h x os
      Q2 npn BC547 24 14 h V+ p4 y
      R9 res 5k6 25 20 v y 0
      Q3 npn BC547 31 16 h os y 0
      R10 res 2k2 32 9 v V+ os
      C4 elko 10u 39 23 v os o1
      R11 res 2k2 39 30 v o1 0
      C5 elko 4u7 34 27 h p2 o1
      R12 res 2k2 28 30 v p2 0
      C6 elko 10u 24 27 h p3 p2
      R13 res 2k2 17 30 v p3 0
      C7 elko 4u7 10 24 v p4 p3
      TEMPO spdt - 32 36 h p2 n7 n8
      C8 elko 10u 40 35 h n7 o1
      R14 res 220 38 40 v n8 0
      C9 cap 47n 47 14 h os dr
      R15 res 47k 47 26 h o1 dr
      R16 res 470k 54 10 v V+ dr
      DEPTH pot B50k 54 24 v 0 dr dr
      ${supply(56, 38)}`,
    additions: [
      "BC549 und BC547 ersetzen BC109 und BC170, die kaum noch zu bekommen sind.",
      "R9 hat 5,6 kΩ statt 5,8 kΩ, weil es diesen Wert zu kaufen gibt.",
      "Eine Schottky-Diode in der Plusleitung ersetzt die 9,1-V-Zenerdiode.",
      SUPPLY_ADDED,
    ],
  },
  phaser: {
    rails: { ...NINE, VB: "4,7 V", GB: "Gate" },
    parts: `
      IN port - 2 16 h IN
      R1 res 47k 5 20 v IN 0
      C1 cap 47n 9 16 h IN a
      R2 res 470k 13 20 v a VB
      IC1A opamp TL072 19 15 h a i f0
      R3 res 47k 19 9 h i f0
      ${[1, 2, 3, 4].map(phaserStage).join("")}
      R4 res 10k 127 8 h f4 mx
      R5 res 10k 127 13 h f0 mx
      C2 elko 2u2 133 8 h mx OUT
      R6 res 150k 137 12 v OUT 0
      OUT port - 141 8 hr OUT
      R7 res 100k 126 30 hr f4 t
      RESONANCE pot B10k 119 33 vm VB rw t
      R8 res 47k 112 33 hr rw u
      C3 cap 180p 107 37 v u 0
      C4 cap 47n 102 33 hr u i
      IC1B opamp TL072 24 38 h q s lf
      R9 res 470k 25 43 h q lf
      R10 res 150k 18 45 v q VB
      C5 cap 10n 25 33 h s lf
      R11 res 6k8 33 38 h lf v
      RATE pot C470k 40 38 h v v w
      R12 res 150k 31 29 hr w s
      C6 elko 10u 45 42 v w 0
      DEPTH pot C1M 51 38 h w w dl
      R15 res 220k 57 38 h dl GB
      C7 cap 10n 64 42 v GB 0
      R13 res 1M5 71 38 h GB bw
      BIAS trim B100k 77 38 vm 0 bw VB
      9V port - 3 54 h 9V
      D1 diode 1N4001 7 54 h 9V V+
      CP1 elko 100u 13 56 v V+ 0
      CP2 cap 100n 18 56 v V+ 0
      RL res 4k7 25 54 h V+ LED
      LED port - 29 54 hr LED
      R14 res 6k8 38 52 v V+ VB
      D2 zener 4V7 38 56 vr 0 VB
      C8 elko 33u 45 56 v VB 0`,
    additions: [
      "Im Modell ist ein Eingang der ersten Verstärkerstufe nicht angeschlossen. Hier geht das Gitarrensignal an Plus und die Rückkopplung an Minus. Das ist unsere Deutung.",
      "R15 ist ergänzt. Ohne ihn bleibt der Oszillator im Modell stehen, sobald Depth ganz aufgedreht ist.",
      "TL072 ersetzen die AD820 des Modells.",
      "Siebung der 9 V und der Vorwiderstand für die LED sind ergänzt.",
      "Die vier JFETs müssen ähnlich sein und eine niedrige Abschnürspannung haben, in der Simulation −1,2 bis −1,5 V. Typische 2N3819 liegen oft höher, dann ist der Effekt kaum hörbar. Kaufe mehrere und miss sie aus.",
    ],
  },
};
