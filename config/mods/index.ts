import { type BoardPart, pot } from "@/config/boards";
import type { SimulatedCircuit } from "@/config/simulations";
import mosfetOverdriveBom from "./mosfet-overdrive-bom.json";

export type Mod = {
  /** The new value, as shown on the choice and in the schematic. */
  label: string;
  /** New values for the simulation, by element. */
  values: Record<string, number | string>;
  /** What changes, for example "C1: 220 nF statt 100 nF". */
  summary: string;
  /** Replaces the row of the same designators in the parts list. */
  bomRow?: string[];
  /** Replaces the part to solder by hand with the same id. */
  part?: BoardPart;
};

export type ModOption = {
  id: string;
  title: string;
  original: string;
  /** What is involved in changing the part. */
  effort: string;
  mods: Mod[];
};

/** The label of the chosen mod by option. Missing ones are original. */
export type ModSelection = Partial<Record<string, string>>;

type Complaint = {
  label: string;
  suggestions: { option: string; mod: string; effect: string }[];
};

function capacitor(
  id: string,
  farads: number,
  label: string,
  original: string,
  footprint: string,
  partNumber = "",
): Mod {
  return {
    label,
    values: { [id]: farads },
    summary: `${id}: ${label} statt ${original}`,
    bomRow: [
      label.replace(" ", "").replace(",", "."),
      id,
      footprint,
      partNumber,
    ],
  };
}

export const modOptions: Partial<Record<string, ModOption[]>> = {
  "mosfet-overdrive": [
    {
      id: "C1",
      title: "Kondensator C1",
      original: "100 nF",
      effort:
        "Vor dem Bestellen nur eine Zeile in der Stückliste. Später gut tauschbar: Er ist 3,2 × 1,6 mm groß.",
      mods: [
        capacitor("C1", 47e-9, "47 nF", "100 nF", "1206"),
        capacitor("C1", 220e-9, "220 nF", "100 nF", "1206"),
        // The same part as C3 and C8.
        capacitor("C1", 470e-9, "470 nF", "100 nF", "1206", "C6049896"),
      ],
    },
    {
      id: "C7",
      title: "Kondensator C7",
      original: "3,3 nF",
      effort:
        "Am besten vor dem Bestellen ändern. Er ist nur 1,6 × 0,8 mm groß, von Hand ist das fummelig.",
      mods: [
        capacitor("C7", 1.5e-9, "1,5 nF", "3,3 nF", "0603"),
        capacitor("C7", 2.2e-9, "2,2 nF", "3,3 nF", "0603"),
        capacitor("C7", 4.7e-9, "4,7 nF", "3,3 nF", "0603"),
        capacitor("C7", 6.8e-9, "6,8 nF", "3,3 nF", "0603"),
      ],
    },
    {
      id: "diodes",
      title: "Clipping-Dioden D2, D3, D4",
      original: "BAT41",
      effort:
        "Am besten vor dem Bestellen ändern. Wähle die Bauform SOD-123 und prüfe in der Vorschau die Richtung.",
      mods: [
        {
          label: "1N4148",
          values: { D2: "1N4148", D3: "1N4148", D4: "1N4148" },
          summary: "D2, D3, D4: 1N4148W statt BAT41",
          bomRow: ["1N4148W", "D2,D3,D4", "SOD-123", ""],
        },
      ],
    },
    {
      id: "DRIVE",
      title: "Drive-Poti",
      original: "500 kΩ",
      effort:
        "Kein Mehraufwand. Das Poti kaufst und lötest du sowieso selbst: B1M statt B500K.",
      mods: [
        {
          label: "1 MΩ",
          values: { DRIVE: 1e6 },
          summary: "Drive-Poti: B1M statt B500K",
          part: pot(
            "drive",
            "Drive",
            "Regelt die Verzerrung.",
            1e6,
            "B",
            [10.79, 35.56],
          ),
        },
      ],
    },
  ],
};

export const complaints: Partial<Record<string, Complaint[]>> = {
  "mosfet-overdrive": [
    {
      label: "Zu dünn",
      suggestions: [
        {
          option: "C1",
          mod: "220 nF",
          effect:
            "Lässt mehr Bass in die Verzerrung. Am stärksten hörst du das bei wenig Drive.",
        },
      ],
    },
    {
      label: "Zu matschig",
      suggestions: [
        {
          option: "C1",
          mod: "47 nF",
          effect:
            "Hält Bass aus der Verzerrung heraus. Tiefe Saiten klingen straffer, aber auch schlanker.",
        },
      ],
    },
    {
      label: "Zu dumpf",
      suggestions: [
        {
          option: "C7",
          mod: "2,2 nF",
          effect: "Lässt mehr Höhen durch. Mit 1,5 nF wird es noch heller.",
        },
      ],
    },
    {
      label: "Zu schrill",
      suggestions: [
        {
          option: "C7",
          mod: "4,7 nF",
          effect: "Dämpft die Höhen. Mit 6,8 nF wird es noch dunkler.",
        },
      ],
    },
    {
      label: "Verzerrt zu wenig",
      suggestions: [
        {
          option: "DRIVE",
          mod: "1 MΩ",
          effect:
            "Bis zu doppelt so viel Verstärkung. Das hilft bei leisem Spiel und schwachen Tonabnehmern. Bei kräftigem Anschlag ändert sich fast nichts.",
        },
        {
          option: "C1",
          mod: "220 nF",
          effect: "Verzerrt vor allem die tiefen Saiten stärker.",
        },
      ],
    },
    {
      label: "Verzerrt zu früh",
      suggestions: [
        {
          option: "diodes",
          mod: "1N4148",
          effect:
            "Diese Dioden greifen erst bei mehr Spannung. Leises Spiel bleibt etwas sauberer, das Pedal wird etwas lauter. Dreh zuerst Drive zurück, das wirkt stärker.",
        },
        {
          option: "C1",
          mod: "47 nF",
          effect: "Tiefe Saiten verzerren später.",
        },
      ],
    },
    {
      label: "Zu leise",
      suggestions: [
        {
          option: "diodes",
          mod: "1N4148",
          effect:
            "Die Dioden begrenzen das Signal später, der Ausgang wird etwas lauter.",
        },
      ],
    },
  ],
};

const boms: Partial<Record<string, string[][]>> = {
  "mosfet-overdrive": mosfetOverdriveBom,
};

export function getMods(pedalId: string, selection: ModSelection): Mod[] {
  return (modOptions[pedalId] ?? []).flatMap(({ id, mods }) =>
    mods.filter(({ label }) => label === selection[id]),
  );
}

/** The circuit with the new values, also in the schematic. */
export function applyMods(
  circuit: SimulatedCircuit,
  mods: Mod[],
): SimulatedCircuit {
  if (mods.length === 0) return circuit;
  const changed = new Map(
    mods.flatMap(({ values, label }) =>
      Object.entries(values).map(([name, value]) => [name, { value, label }]),
    ),
  );
  const names = circuit.elements.map(({ name }) => name);
  return {
    ...circuit,
    elements: circuit.elements.map((element) => ({
      ...element,
      value: changed.get(element.name)?.value ?? element.value,
    })),
    labels: circuit.labels.map((label) => {
      const [x, y, text, size, rotation, anchor, element] = label;
      const change = changed.get(names[element]);
      if (!change || text === names[element]) return label;
      return [x, y, change.label, size, rotation, anchor, element];
    }),
  };
}

/** The parts list to order the board with, as CSV. */
export function createBom(pedalId: string, mods: Mod[]) {
  const rows = boms[pedalId]?.map((row) => {
    const mod = mods.find(({ bomRow }) => bomRow?.[1] === row[1]);
    return mod?.bomRow ?? row;
  });
  return rows
    ?.map((row) =>
      row.map((cell) => (/[",]/.test(cell) ? `"${cell}"` : cell)).join(","),
    )
    .join("\r\n");
}
