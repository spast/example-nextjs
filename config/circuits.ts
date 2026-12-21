export type Circuit = {
  /** The commercial pedal that the circuit was modeled on. */
  model: string;
  /** Path of the LTspice schematic in the source repository. */
  file: string;
  groups: { label: string; items: string[] }[];
  /** Known gaps and corrections. */
  note?: string;
};

const SOURCE = "https://github.com/Cushychicken/ltspice-guitar-pedals";

export function getSchematicUrl({ file }: Circuit) {
  return `${SOURCE}/blob/master/${file}`;
}

// Part values read from the simulation models in the repository above, at
// commit 62986c8. It has no license, so its files are linked and not copied.
// The models leave out jacks, footswitches and enclosures.
export const circuits: Partial<Record<string, Circuit>> = {
  overdrive: {
    model: "Ibanez TS808 Tube Screamer",
    file: "ts808-tube-screamer/ts808_tube_screamer.asc",
    groups: [
      {
        label: "Widerstände",
        items: [
          "1 × 220 Ω",
          "4 × 1 kΩ",
          "1 × 4,7 kΩ",
          "4 × 10 kΩ",
          "1 × 51 kΩ",
          "3 × 510 kΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: [
          "1 × 51 pF",
          "1 × 20 nF",
          "1 × 47 nF",
          "2 × 220 nF",
          "3 × 1 µF",
        ],
      },
      {
        label: "Potis",
        items: [
          "Drive: 500 kΩ logarithmisch",
          "Tone: 20 kΩ linear",
          "Level: 100 kΩ logarithmisch",
        ],
      },
      {
        label: "Halbleiter",
        items: [
          "2 × 2SC4081 (NPN)",
          "2 × 1N4148 (Clipping)",
          "2 Operationsverstärker, im Modell LT1214",
        ],
      },
    ],
    note: "Die Erzeugung der halben Betriebsspannung (4,5 V) fehlt im Modell.",
  },
  distortion: {
    model: "ProCo RAT",
    file: "proco-rat-distortion/proco-rat-distortion.asc",
    groups: [
      {
        label: "Widerstände",
        items: [
          "2 × 47 Ω",
          "1 × 560 Ω",
          "2 × 1 kΩ",
          "1 × 1,5 kΩ",
          "1 × 10 kΩ",
          "2 × 100 kΩ",
          "3 × 1 MΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: [
          "1 × 30 pF",
          "1 × 100 pF",
          "1 × 1 nF",
          "1 × 3,3 nF",
          "2 × 22 nF",
          "1 × 100 nF",
          "2 × 1 µF",
          "1 × 2,2 µF",
          "2 × 4,7 µF",
          "1 × 100 µF",
        ],
      },
      {
        label: "Potis",
        items: [
          "Gain: 100 kΩ logarithmisch",
          "Tone: 100 kΩ logarithmisch",
          "Volume: 100 kΩ logarithmisch",
        ],
      },
      {
        label: "Halbleiter",
        items: [
          "1 × LM308 (Operationsverstärker)",
          "1 × 2N5458 (JFET), im Modell 2N5485",
          "2 × 1N914 (Clipping)",
          "1 × 1N4002 (Verpolschutz), im Modell 1N4148",
        ],
      },
    ],
  },
  "fuzz-tone": {
    model: "Lovetone Big Cheese",
    file: "lovetone-big-cheese/lovetone-big-cheese.asc",
    groups: [
      {
        label: "Widerstände",
        items: [
          "2 × 470 Ω",
          "2 × 1 kΩ",
          "1 × 10 kΩ",
          "1 × 15 kΩ",
          "1 × 33 kΩ",
          "5 × 47 kΩ",
          "2 × 100 kΩ",
          "1 × 470 kΩ",
          "4 × 680 kΩ",
          "1 × 4,7 MΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: [
          "1 × 47 pF",
          "1 × 100 pF",
          "1 × 1,5 nF",
          "1 × 2,2 nF",
          "1 × 6,8 nF",
          "1 × 10 nF",
          "5 × 47 nF",
          "1 × 100 nF",
          "2 × 4,7 µF",
          "2 × 22 µF",
        ],
      },
      {
        label: "Potis",
        items: [
          "Fuzz: 1 kΩ",
          "Tone: 100 kΩ",
          "Volume: 10 kΩ",
          "Trimmer: Wert nicht angegeben, im Modell 500 Ω",
        ],
      },
      {
        label: "Halbleiter",
        items: [
          "3 × 2N3904 (NPN)",
          "1 Operationsverstärker, im Modell AD712",
          "2 × 1N4148",
        ],
      },
      {
        label: "Weiteres",
        items: ["Drehschalter 3 Pole, 4 Stellungen"],
      },
    ],
  },
  octave: {
    model: "Dan Armstrong Green Ringer (erweitert)",
    file: "dan-armstrong-green-ringer/dan-armstrong-green-ringer.asc",
    groups: [
      {
        label: "Widerstände",
        items: [
          "1 × 120 Ω",
          "3 × 10 kΩ",
          "1 × 18 kΩ",
          "2 × 22 kΩ",
          "2 × 68 kΩ",
          "1 × 160 kΩ",
          "1 × 560 kΩ",
          "1 × 1,5 MΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: [
          "1 × 100 pF",
          "3 × 47 nF",
          "1 × 100 nF",
          "1 × 10 µF",
          "1 × 100 µF",
        ],
      },
      {
        label: "Potis",
        items: [
          "Gain: 10 kΩ",
          "Volume: 100 kΩ",
          "Null: Wert nicht angegeben, im Modell 1 kΩ",
        ],
      },
      {
        label: "Halbleiter",
        items: [
          "2 × 2N5089 (NPN)",
          "1 × PNP, Typ nicht angegeben",
          "2 × 1N5818 (Schottky)",
          "2 × 1N4148",
          "1 × 1N4001 (Versorgung), im Modell 1N4148",
        ],
      },
    ],
    note: "Im Modell sind die Werte von R5 und C2 vertauscht. Hier stehen sie richtig: 1,5 MΩ und 100 pF.",
  },
  compressor: {
    model: "MXR Dyna Comp",
    file: "mxr-dyna-comp/mxr-dyna-comp.asc",
    groups: [
      {
        label: "Widerstände",
        items: [
          "5 × 10 kΩ",
          "1 × 15 kΩ",
          "2 × 27 kΩ",
          "1 × 56 kΩ",
          "2 × 150 kΩ",
          "1 × 470 kΩ",
          "5 × 1 MΩ",
          "1 × 4,7 MΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: ["1 × 1 nF", "4 × 10 nF", "1 × 50 nF", "3 × 1 µF", "2 × 10 µF"],
      },
      {
        label: "Potis",
        items: ["Sensitivity: 500 kΩ", "Output: 50 kΩ", "Trimmer: 2 kΩ linear"],
      },
      {
        label: "Halbleiter",
        items: ["5 × 2N3904 (NPN)", "1 × LM13700 (OTA)", "2 × 1N4148"],
      },
    ],
  },
  equalizer: {
    model: "Boss GE-7",
    file: "boss-ge7-equalizer/boss-ge7-equalizer.asc",
    groups: [
      {
        label: "Widerstände",
        items: [
          "1 × 100 Ω",
          "6 × 330 Ω",
          "2 × 470 Ω",
          "1 × 820 Ω",
          "1 × 1 kΩ",
          "1 × 2,2 kΩ",
          "2 × 3,3 kΩ",
          "1 × 3,9 kΩ",
          "2 × 4,7 kΩ",
          "4 × 10 kΩ",
          "2 × 33 kΩ",
          "4 × 56 kΩ",
          "3 × 82 kΩ",
          "6 × 100 kΩ",
          "1 × 470 kΩ",
          "6 × 1 MΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: [
          "2 × 220 pF",
          "2 × 470 pF",
          "1 × 2,2 nF",
          "1 × 3,9 nF",
          "1 × 8,2 nF",
          "1 × 10 nF",
          "3 × 15 nF",
          "1 × 33 nF",
          "1 × 39 nF",
          "5 × 47 nF",
          "1 × 56 nF",
          "1 × 100 nF",
          "1 × 150 nF",
          "1 × 330 nF",
          "1 × 680 nF",
          "3 × 1 µF",
          "1 × 1,5 µF",
          "1 × 10 µF",
          "1 × 47 µF",
          "1 × 100 µF",
        ],
      },
      {
        label: "Potis",
        items: ["7 Bänder: je 10 kΩ linear", "Level: 10 kΩ linear"],
      },
      {
        label: "Halbleiter",
        items: [
          "6 Operationsverstärker, Typ TL022",
          "2 Operationsverstärker, Typ 4558",
          "1 × HA1457W (Operationsverstärker)",
          "2 × 2SK30ATM-Y (JFET)",
          "2 × 2SC945-P (NPN)",
          "1 × 2SC732TM-GR (NPN)",
          "2 Dioden, Typ nicht angegeben",
        ],
      },
    ],
  },
  tremolo: {
    model: "Schaller Tremolo",
    file: "schaller-tremolo/schaller-tremolo.asc",
    groups: [
      {
        label: "Widerstände",
        items: [
          "1 × 220 Ω",
          "6 × 2,2 kΩ",
          "1 × 5,8 kΩ",
          "1 × 6,8 kΩ",
          "1 × 27 kΩ",
          "4 × 47 kΩ",
          "2 × 470 kΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: [
          "1 × 47 nF",
          "1 × 100 nF",
          "4 × 4,7 µF",
          "3 × 10 µF",
          "1 × 22 µF",
          "1 × 220 µF",
        ],
      },
      {
        label: "Potis",
        items: ["Rate: Wert nicht angegeben, im Modell 1 MΩ", "Depth: 50 kΩ"],
      },
      {
        label: "Halbleiter",
        items: [
          "1 × BC109 oder BC173 (NPN)",
          "3 × BC170 (NPN)",
          "1 × 9,1-V-Zenerdiode (Schutz)",
        ],
      },
      {
        label: "Weiteres",
        items: ["Umschalter für den Tempobereich"],
      },
    ],
  },
  wah: {
    model: "Dunlop Cry Baby",
    file: "dunlop-crybaby-wah/dunlop-crybaby-wah.asc",
    groups: [
      {
        label: "Widerstände",
        items: [
          "1 × 390 Ω",
          "2 × 1 kΩ",
          "1 × 1,5 kΩ",
          "2 × 10 kΩ",
          "1 × 22 kΩ",
          "1 × 33 kΩ",
          "1 × 68 kΩ",
          "1 × 82 kΩ",
          "2 × 470 kΩ",
          "1 × 1 MΩ",
          "1 × 2,2 MΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: [
          "1 × 22 pF",
          "3 × 10 nF",
          "1 × 100 nF",
          "2 × 220 nF",
          "1 × 4,7 µF",
          "1 × 220 µF",
        ],
      },
      {
        label: "Potis",
        items: ["Wah: 100 kΩ logarithmisch"],
      },
      {
        label: "Halbleiter",
        items: [
          "1 × MPSA13 (NPN-Darlington)",
          "2 × MPSA18 (NPN)",
          "1 × 9,1-V-Zenerdiode (Schutz)",
        ],
      },
      {
        label: "Weiteres",
        items: ["Spule 500 mH"],
      },
    ],
  },
  phaser: {
    model: "Colorsound Phase X",
    file: "colorsound-phase-x/colorsound-phase-x.asc",
    groups: [
      {
        label: "Widerstände",
        items: [
          "2 × 6,8 kΩ",
          "10 × 10 kΩ",
          "4 × 22 kΩ",
          "3 × 47 kΩ",
          "1 × 100 kΩ",
          "3 × 150 kΩ",
          "2 × 470 kΩ",
          "1 × 1,5 MΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: [
          "1 × 180 pF",
          "2 × 10 nF",
          "6 × 47 nF",
          "1 × 2,2 µF",
          "1 × 10 µF",
          "1 × 33 µF",
        ],
      },
      {
        label: "Potis",
        items: [
          "Rate: 470 kΩ logarithmisch",
          "Depth: 1 MΩ",
          "Resonance: 10 kΩ",
          "Trimmer: 100 kΩ",
        ],
      },
      {
        label: "Halbleiter",
        items: [
          "6 Operationsverstärker, im Modell AD820",
          "4 × 2N3819 (JFET)",
          "1 × 1N4148",
          "1 × 4,7-V-Zenerdiode",
        ],
      },
    ],
  },
};
