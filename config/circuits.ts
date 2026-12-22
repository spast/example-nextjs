export type Schematic = {
  label: string;
  src: string;
  width: number;
  height: number;
};

export type Circuit = {
  /** The commercial pedal that the circuit is based on. */
  model?: string;
  /** Where the original files are. */
  url: string;
  /** Only set if the source allows using its files. */
  license?: "CC BY-SA 4.0";
  /** See public/pedals/schematics/README.md for the attribution. */
  schematics?: Schematic[];
  /** Left out if the parts list already has all values. */
  groups?: { label: string; items: string[] }[];
  /** Known gaps and corrections. */
  note?: string;
};

// Part values read from the simulation models in this repository, at commit
// 62986c8. It has no license, so its files are linked and not copied. The
// models leave out jacks, footswitches and enclosures.
const LTSPICE =
  "https://github.com/Cushychicken/ltspice-guitar-pedals/blob/master";

// Open source hardware by Cleveland Music Co., at commit d128145.
export const CLEVELAND =
  "https://github.com/clevelandmusicco/open-source-pedals/tree/main";

export const circuits: Partial<Record<string, Circuit>> = {
  overdrive: {
    model: "Ibanez TS808 Tube Screamer",
    url: `${LTSPICE}/ts808-tube-screamer/ts808_tube_screamer.asc`,
  },
  distortion: {
    model: "ProCo RAT",
    url: `${LTSPICE}/proco-rat-distortion/proco-rat-distortion.asc`,
  },
  "fuzz-tone": {
    model: "Lovetone Big Cheese",
    url: `${LTSPICE}/lovetone-big-cheese/lovetone-big-cheese.asc`,
  },
  octave: {
    model: "Dan Armstrong Green Ringer (erweitert)",
    url: `${LTSPICE}/dan-armstrong-green-ringer/dan-armstrong-green-ringer.asc`,
  },
  compressor: {
    model: "MXR Dyna Comp",
    url: `${LTSPICE}/mxr-dyna-comp/mxr-dyna-comp.asc`,
  },
  equalizer: {
    model: "Boss GE-7",
    url: `${LTSPICE}/boss-ge7-equalizer/boss-ge7-equalizer.asc`,
  },
  tremolo: {
    model: "Schaller Tremolo",
    url: `${LTSPICE}/schaller-tremolo/schaller-tremolo.asc`,
  },
  wah: {
    model: "Dunlop Cry Baby",
    url: `${LTSPICE}/dunlop-crybaby-wah/dunlop-crybaby-wah.asc`,
  },
  phaser: {
    model: "Colorsound Phase X",
    url: `${LTSPICE}/colorsound-phase-x/colorsound-phase-x.asc`,
  },
  "mosfet-overdrive": {
    model: "Hermida Zendrive",
    url: `${CLEVELAND}/the-heights`,
    license: "CC BY-SA 4.0",
    schematics: [
      {
        label: "Schaltung",
        src: "/pedals/schematics/mosfet-overdrive.png",
        width: 2020,
        height: 1712,
      },
    ],
    groups: [
      {
        label: "Widerstände",
        items: ["1 × 100 Ω", "3 × 1 kΩ", "3 × 10 kΩ", "1 × 470 kΩ", "1 × 2 MΩ"],
      },
      {
        label: "Kondensatoren",
        items: [
          "1 × 100 pF",
          "1 × 3,3 nF",
          "2 × 100 nF",
          "2 × 470 nF",
          "1 × 47 µF",
          "1 × 100 µF",
        ],
      },
      {
        label: "Potis",
        items: [
          "Drive: 500 kΩ linear",
          "Tone: 50 kΩ linear",
          "Voice: 10 kΩ linear",
          "Volume: 100 kΩ linear",
        ],
      },
      {
        label: "Halbleiter",
        items: [
          "1 × NE5532 (2 Operationsverstärker)",
          "2 × N-Kanal-MOSFET (Clipping)",
          "3 × BAT41 (Clipping)",
          "1 × SM5817 (Verpolschutz)",
        ],
      },
    ],
    note: "R1 ist im Schaltplan mit 2,2 MΩ angegeben, in der Stückliste mit 2 MΩ. Fast alle Bauteile sind SMD, also sehr klein. Du kannst die Platine fertig bestückt bestellen und lötest dann nur die großen Teile.",
  },
  "double-overdrive": {
    model: "Timmy und Blues Breaker",
    url: `${CLEVELAND}/superior`,
    license: "CC BY-SA 4.0",
    schematics: [
      {
        label: "Schaltung",
        src: "/pedals/schematics/double-overdrive.png",
        width: 2450,
        height: 2314,
      },
    ],
    groups: [
      {
        label: "Widerstände",
        items: [
          "1 × 680 Ω",
          "2 × 1 kΩ",
          "1 × 3,3 kΩ",
          "2 × 6,8 kΩ",
          "1 × 8,2 kΩ",
          "1 × 9,1 kΩ",
          "5 × 10 kΩ",
          "2 × 12 kΩ",
          "1 × 18 kΩ",
          "1 × 22 kΩ",
          "1 × 27 kΩ",
          "1 × 33 kΩ",
          "2 × 47 kΩ",
          "1 × 68 kΩ",
          "2 × 100 kΩ",
          "1 × 220 kΩ",
          "1 × 510 kΩ",
          "2 × 1 MΩ",
          "2 × 2 MΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: [
          "2 × 47 pF",
          "2 × 100 pF",
          "1 × 2,2 nF",
          "3 × 10 nF",
          "3 × 22 nF",
          "1 × 39 nF",
          "1 × 47 nF",
          "4 × 100 nF",
          "2 × 1 µF",
          "1 × 2,2 µF",
          "1 × 10 µF",
          "2 × 47 µF",
        ],
      },
      {
        label: "Potis",
        items: [
          "2 × 50 kΩ linear",
          "1 × 100 kΩ linear",
          "1 × 25 kΩ linear",
          "1 × 1 MΩ logarithmisch",
          "1 × 25 kΩ logarithmisch",
          "1 × 50 kΩ logarithmisch",
          "1 × 100 kΩ logarithmisch",
          "Trimmer: 10 kΩ linear",
        ],
      },
      {
        label: "Halbleiter",
        items: [
          "1 × LM1458 (2 Operationsverstärker)",
          "1 × RC4580 (2 Operationsverstärker)",
          "1 × MMBF5457 (JFET)",
          "9 × 1N4148W (Clipping)",
          "2 rote LEDs, 3 mm (Clipping)",
        ],
      },
      {
        label: "Weiteres",
        items: ["1 Kippschalter Ein-Aus-Ein", "1 Kippschalter Ein-Ein"],
      },
    ],
    note: "C11, C13, C14, die LEDs und der Trimmer stehen nicht in der Stückliste der Quelle, weil du sie selbst einlötest. Der Plan zeigt nur die Effektplatine. Die Pläne für Buchsen, Versorgung und Umschaltung fehlen in der Quelle noch, deshalb ist die Verdrahtung hier unsere eigene. Fast alle Bauteile sind SMD, also sehr klein. Du kannst die Platine fertig bestückt bestellen und lötest dann nur die großen Teile.",
  },
  "four-stage-fuzz": {
    model: "Electro-Harmonix Big Muff",
    url: `${CLEVELAND}/the-why`,
    license: "CC BY-SA 4.0",
    schematics: [
      {
        label: "Schaltung",
        src: "/pedals/schematics/four-stage-fuzz.png",
        width: 3140,
        height: 1314,
      },
      {
        label: "Stromversorgung",
        src: "/pedals/schematics/four-stage-fuzz-power.png",
        width: 1136,
        height: 484,
      },
    ],
    groups: [
      {
        label: "Widerstände",
        items: [
          "4 × 100 Ω",
          "1 × 560 Ω",
          "1 × 2,7 kΩ",
          "6 × 10 kΩ",
          "3 × 33 kΩ",
          "4 × 100 kΩ",
          "4 × 470 kΩ",
          "1 × 2 MΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: [
          "3 × 470 pF",
          "1 × 3,9 nF",
          "1 × 12 nF",
          "9 × 100 nF",
          "1 × 100 µF",
        ],
      },
      {
        label: "Potis",
        items: [
          "Sustain: 100 kΩ linear",
          "Tone: 100 kΩ linear",
          "Volume: 100 kΩ linear",
        ],
      },
      {
        label: "Halbleiter",
        items: [
          "4 × MMBT3904 (NPN)",
          "4 × 1N4148W (Clipping)",
          "1 × SM5817 (Verpolschutz)",
        ],
      },
    ],
    note: "Fast alle Bauteile sind SMD, also sehr klein. Du kannst die Platine fertig bestückt bestellen und lötest dann nur die großen Teile.",
  },
  digital: {
    url: `${CLEVELAND}/hothouse`,
    license: "CC BY-SA 4.0",
    schematics: [
      {
        label: "Hauptplatine",
        src: "/pedals/schematics/digital.png",
        width: 3046,
        height: 1539,
      },
      {
        label: "Buchsen und Strom",
        src: "/pedals/schematics/digital-io.png",
        width: 1796,
        height: 1696,
      },
      {
        label: "Fußschalter und LEDs",
        src: "/pedals/schematics/digital-switching.png",
        width: 2265,
        height: 1728,
      },
    ],
    groups: [
      {
        label: "Widerstände",
        items: [
          "2 × 100 Ω",
          "4 × 1 kΩ",
          "2 × 3,3 kΩ",
          "2 × 100 kΩ",
          "4 × 1 MΩ",
          "4 × 2 MΩ",
        ],
      },
      {
        label: "Kondensatoren",
        items: [
          "2 × 100 pF",
          "2 × 1 nF",
          "2 × 2,2 nF",
          "4 × 100 nF",
          "4 × 2,2 µF",
          "2 × 4,7 µF",
          "1 × 10 µF",
          "1 × 100 µF",
        ],
      },
      {
        label: "Potis",
        items: ["6 × 10 kΩ linear"],
      },
      {
        label: "Halbleiter",
        items: [
          "1 × MCP6024 (4 Operationsverstärker)",
          "1 × UA78L05 (5-V-Regler)",
          "1 × SM5817 (Verpolschutz)",
          "2 LEDs, 3 mm",
        ],
      },
      {
        label: "Weiteres",
        items: [
          "1 × Electrosmith Daisy Seed (65 MB)",
          "3 Kippschalter Ein-Aus-Ein",
          "2 Fußtaster",
          "2 Stereo-Klinkenbuchsen",
          "1 DC-Buchse 2,1 mm",
          "1 Gehäuse 125B",
        ],
      },
    ],
    note: "Der Klang kommt aus der Software, die du auf das Daisy-Modul lädst. Auf der Hauptplatine sitzen auch kleine SMD-Bauteile.",
  },
};
