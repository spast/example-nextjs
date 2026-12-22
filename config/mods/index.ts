import { type BoardPart, pot } from "@/config/boards";
import type { SimulatedCircuit } from "@/config/simulations";
import digitalBom from "./digital-bom.json";
import doubleOverdriveBom from "./double-overdrive-bom.json";
import fourStageFuzzBom from "./four-stage-fuzz-bom.json";
import mosfetOverdriveBom from "./mosfet-overdrive-bom.json";

export type Mod = {
  /** The new value, as shown on the choice and in the schematic. */
  label: string;
  /** New values for the simulation, by element. */
  values: Record<string, number | string>;
  /** What changes, for example "C1: 220 nF statt 100 nF". */
  summary: string;
  /** For the parts list to order with. The size stays, unless given. */
  order?: { name: string; footprint?: string };
  /** Replaces the part to solder by hand with the same id. */
  part?: BoardPart;
};

export type ModOption = {
  id: string;
  /** Index of the circuit, for pedals with more than one. */
  circuit?: number;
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
  circuit?: number;
  /** Said instead of suggestions, if no mod helps. */
  advice?: string;
  suggestions: { option: string; mod: string; effect: string }[];
};

const LARGE =
  "Vor dem Bestellen nur eine kleine Änderung in der Stückliste. Später gut tauschbar: 3,2 × 1,6 mm groß.";
const SMALL =
  "Am besten vor dem Bestellen ändern. Nur 1,6 × 0,8 mm groß, von Hand ist das fummelig.";
const DIODES =
  "Am besten vor dem Bestellen ändern. Wähle die Bauform SOD-123 und prüfe in der Vorschau die Richtung.";

/** Offers other values for one part, or for several with the same value. */
function values(
  ids: string[],
  original: string,
  choices: Record<string, number>,
): Pick<ModOption, "id" | "original" | "mods"> {
  return {
    id: ids[0],
    original,
    mods: Object.entries(choices).map(([label, value]) => ({
      label,
      values: Object.fromEntries(ids.map((id) => [id, value])),
      summary: `${ids.join(", ")}: ${label} statt ${original}`,
      // Manufacturers expect "2.2nF" and "6.8k".
      order: { name: label.replace(/[ Ω]/g, "").replace(",", ".") },
    })),
  };
}

export const modOptions: Partial<Record<string, ModOption[]>> = {
  "mosfet-overdrive": [
    {
      title: "Kondensator C1",
      effort: LARGE,
      ...values(["C1"], "100 nF", {
        "47 nF": 47e-9,
        "220 nF": 220e-9,
        "470 nF": 470e-9,
      }),
    },
    {
      title: "Kondensator C7",
      effort: SMALL,
      ...values(["C7"], "3,3 nF", {
        "1,5 nF": 1.5e-9,
        "2,2 nF": 2.2e-9,
        "4,7 nF": 4.7e-9,
        "6,8 nF": 6.8e-9,
      }),
    },
    {
      id: "diodes",
      title: "Clipping-Dioden D2, D3, D4",
      original: "BAT41",
      effort: DIODES,
      mods: [
        {
          label: "1N4148",
          values: { D2: "1N4148", D3: "1N4148", D4: "1N4148" },
          summary: "D2, D3, D4: 1N4148W statt BAT41",
          order: { name: "1N4148W", footprint: "SOD-123" },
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
  "four-stage-fuzz": [
    {
      title: "Kondensator C9",
      effort: LARGE,
      ...values(["C9"], "3,9 nF", {
        "6,8 nF": 6.8e-9,
        "10 nF": 10e-9,
        "15 nF": 15e-9,
      }),
    },
    {
      title: "Kondensatoren C6 und C7",
      effort: LARGE,
      ...values(["C6", "C7"], "100 nF", { "47 nF": 47e-9, "22 nF": 22e-9 }),
    },
    {
      title: "Kondensator C13",
      effort: LARGE,
      ...values(["C13"], "100 nF", {
        "47 nF": 47e-9,
        "22 nF": 22e-9,
        "10 nF": 10e-9,
      }),
    },
    {
      title: "Kondensatoren C10, C11, C12",
      effort: SMALL,
      ...values(["C10", "C11", "C12"], "470 pF", {
        "680 pF": 680e-12,
        "1 nF": 1e-9,
      }),
    },
    {
      title: "Widerstand R4",
      effort: SMALL,
      ...values(["R4"], "2,7 kΩ", { "2,2 kΩ": 2200, "1,8 kΩ": 1800 }),
    },
  ],
  "double-overdrive": [
    {
      title: "Kondensator C16",
      effort: SMALL,
      ...values(["C16"], "10 nF", {
        "4,7 nF": 4.7e-9,
        "6,8 nF": 6.8e-9,
        "15 nF": 15e-9,
        "22 nF": 22e-9,
      }),
    },
    {
      title: "Kondensator C5",
      effort: SMALL,
      ...values(["C5"], "39 nF", { "100 nF": 100e-9 }),
    },
    {
      title: "Widerstand R21",
      effort: SMALL,
      ...values(["R21"], "10 kΩ", { "6,8 kΩ": 6800, "4,7 kΩ": 4700 }),
    },
    {
      id: "diodes",
      title: "Clipping-Dioden D1, D2, D3, D5, D6",
      original: "1N4148",
      effort: DIODES,
      mods: [
        {
          label: "BAT41",
          values: {
            D1: "BAT41",
            D2: "BAT41",
            D3: "BAT41",
            D5: "BAT41",
            D6: "BAT41",
          },
          summary: "D1, D2, D3, D5, D6: BAT41 statt 1N4148W",
          order: { name: "BAT41", footprint: "SOD-123" },
        },
      ],
    },
    {
      title: "Kondensator C12",
      circuit: 1,
      effort: LARGE,
      ...values(["C12"], "100 nF", {
        "22 nF": 22e-9,
        "47 nF": 47e-9,
        "220 nF": 220e-9,
        "470 nF": 470e-9,
      }),
    },
    {
      title: "Kondensator C19",
      circuit: 1,
      effort: SMALL,
      ...values(["C19"], "22 nF", { "4,7 nF": 4.7e-9, "10 nF": 10e-9 }),
    },
    {
      title: "Kondensator C15",
      circuit: 1,
      effort: SMALL,
      ...values(["C15"], "47 pF", { "470 pF": 470e-12, "1 nF": 1e-9 }),
    },
    {
      title: "Widerstand R30",
      circuit: 1,
      effort: SMALL,
      ...values(["R30"], "12 kΩ", { "6,8 kΩ": 6800, "4,7 kΩ": 4700 }),
    },
    {
      title: "Widerstand R14",
      circuit: 1,
      effort: SMALL,
      ...values(["R14"], "10 kΩ", {
        "4,7 kΩ": 4700,
        "22 kΩ": 22000,
        "47 kΩ": 47000,
      }),
    },
  ],
  digital: [
    {
      title: "Kondensatoren C8 und C11",
      effort: LARGE,
      ...values(["C8", "C11"], "2,2 µF", {
        "4,7 nF": 4.7e-9,
        "2,2 nF": 2.2e-9,
        "1 nF": 1e-9,
      }),
    },
    {
      title: "Kondensatoren C7 und C10",
      effort: SMALL,
      ...values(["C7", "C10"], "2,2 nF", {
        "10 nF": 10e-9,
        "15 nF": 15e-9,
        "22 nF": 22e-9,
      }),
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
  "four-stage-fuzz": [
    {
      label: "Geht im Bandsound unter",
      suggestions: [
        {
          option: "C9",
          mod: "10 nF",
          effect:
            "Füllt das Mittenloch dieses Fuzz-Typs auf. Mit 15 nF kommen die Mitten noch stärker.",
        },
      ],
    },
    {
      label: "Zu dünn",
      suggestions: [
        {
          option: "C6",
          mod: "47 nF",
          effect:
            "Klingt verkehrt herum, stimmt aber: Mit weniger Kapazität kappen die Dioden den Bass nicht mehr so stark. Er wird kräftiger und sauberer. 22 nF bringt sehr viel Bass.",
        },
      ],
    },
    {
      label: "Zu matschig",
      suggestions: [
        {
          option: "C13",
          mod: "22 nF",
          effect:
            "Lässt weniger Bass in die letzte Clipping-Stufe. Tiefe Saiten klingen straffer. Mit 47 nF ist es dezenter.",
        },
      ],
    },
    {
      label: "Zu kratzig",
      suggestions: [
        {
          option: "C10",
          mod: "1 nF",
          effect:
            "Dämpft die Höhen in drei Stufen. Bei viel Sustain und kräftigem Anschlag bleibt davon wenig übrig. Dreh zuerst Tone zurück.",
        },
      ],
    },
    {
      label: "Zu leise",
      suggestions: [
        {
          option: "R4",
          mod: "1,8 kΩ",
          effect:
            "Die letzte Stufe verstärkt mehr. Der Klang bleibt sonst gleich.",
        },
      ],
    },
  ],
  "double-overdrive": [
    {
      label: "Zu dumpf",
      suggestions: [
        {
          option: "C16",
          mod: "4,7 nF",
          effect:
            "Lässt deutlich mehr Höhen durch. 6,8 nF ist die Hälfte davon.",
        },
      ],
    },
    {
      label: "Zu schrill",
      suggestions: [
        {
          option: "C16",
          mod: "15 nF",
          effect: "Dämpft die Höhen. Mit 22 nF wird es noch dunkler.",
        },
      ],
    },
    {
      label: "Zu dünn",
      suggestions: [
        {
          option: "C5",
          mod: "100 nF",
          effect:
            "Mehr Bass vor der Verzerrung. Das hörst du nur bei wenig Drive, sonst fast gar nicht. Dreh zuerst Bass auf.",
        },
      ],
    },
    {
      label: "Verzerrt zu wenig",
      suggestions: [
        {
          option: "diodes",
          mod: "BAT41",
          effect:
            "Diese Dioden kappen früher. Bei wenig Drive verzerrt es mehr, dafür wird das Pedal leiser.",
        },
      ],
    },
    {
      label: "Zu leise",
      suggestions: [
        {
          option: "R21",
          mod: "4,7 kΩ",
          effect:
            "Die Endstufe verstärkt mehr. Bei kräftigem Anschlag verzerrt sie dann etwas mit.",
        },
      ],
    },
    {
      label: "Zu dünn",
      circuit: 1,
      suggestions: [
        {
          option: "C12",
          mod: "470 nF",
          effect:
            "Lässt mehr Bass in die Verzerrung. Am stärksten hörst du das bei leisem Spiel.",
        },
      ],
    },
    {
      label: "Zu matschig",
      circuit: 1,
      suggestions: [
        {
          option: "C12",
          mod: "47 nF",
          effect:
            "Hält Bass aus der Verzerrung heraus. Mit 22 nF wird es sehr schlank.",
        },
      ],
    },
    {
      label: "Zu dumpf",
      circuit: 1,
      suggestions: [
        {
          option: "C19",
          mod: "10 nF",
          effect:
            "Bringt vor allem mehr obere Mitten. Mit 4,7 nF kommen auch die Höhen stärker.",
        },
      ],
    },
    {
      label: "Zu schrill",
      circuit: 1,
      suggestions: [
        {
          option: "C15",
          mod: "1 nF",
          effect:
            "Rundet die Höhen ab, aber nur bei mittlerem Gain. Bei vollem Gain ändert sich fast nichts.",
        },
      ],
    },
    {
      label: "Verzerrt zu wenig",
      circuit: 1,
      suggestions: [
        {
          option: "R14",
          mod: "4,7 kΩ",
          effect:
            "Etwa doppelt so viel Verstärkung vor den Dioden. Das hilft vor allem bei leisem Spiel.",
        },
      ],
    },
    {
      label: "Verzerrt zu früh",
      circuit: 1,
      suggestions: [
        {
          option: "R14",
          mod: "22 kΩ",
          effect:
            "Halbiert die Verstärkung vor den Dioden etwa. Das Pedal bleibt länger sauber und wird etwas leiser.",
        },
      ],
    },
    {
      label: "Zu leise",
      circuit: 1,
      suggestions: [
        {
          option: "R30",
          mod: "6,8 kΩ",
          effect:
            "Der Transistor am Ausgang verstärkt mehr. Bei kräftigem Anschlag verzerrt er etwas mit.",
        },
      ],
    },
  ],
  digital: [
    {
      label: "Zu matschig",
      suggestions: [
        {
          option: "C8",
          mod: "2,2 nF",
          effect:
            "Nimmt am Ausgang Bass weg, auch vom Effekt. Mit 4,7 nF ist es dezenter, 1 nF klingt schon dünn. Tausche beide, sonst klingen links und rechts verschieden.",
        },
      ],
    },
    {
      label: "Zu schrill",
      suggestions: [
        {
          option: "C7",
          mod: "15 nF",
          effect:
            "Nimmt am Ausgang Höhen weg, auch vom Effekt. 10 nF ist dezenter, 22 nF dunkler. Tausche beide, sonst klingen links und rechts verschieden.",
        },
      ],
    },
    {
      label: "Zu dumpf oder zu dünn",
      advice:
        "Dafür gibt es hier keinen Umbau. Die Schaltung lässt Bass und Höhen schon fast ungeschwächt durch. Dreh am Regler oder ändere das Programm.",
      suggestions: [],
    },
    {
      label: "Effekt gefällt mir nicht",
      advice:
        "Den Effekt macht das Programm auf dem Daisy Seed. Spiele ein anderes auf, dafür musst du nichts löten. Wie das geht, steht in der Lötanleitung unter „Effekt aufspielen“.",
      suggestions: [],
    },
  ],
};

const boms: Partial<Record<string, string[][]>> = {
  "mosfet-overdrive": mosfetOverdriveBom,
  "four-stage-fuzz": fourStageFuzzBom,
  "double-overdrive": doubleOverdriveBom,
  digital: digitalBom,
};

/** All chosen mods, or only those of one circuit. */
export function getMods(
  pedalId: string,
  selection: ModSelection,
  circuit?: number,
): Mod[] {
  const options = (modOptions[pedalId] ?? []).filter(
    (option) => circuit === undefined || (option.circuit ?? 0) === circuit,
  );
  return options.flatMap(({ id, mods }) =>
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
  const rows = boms[pedalId]?.flatMap(([name, designators, footprint]) => {
    let rest = designators.split(",");
    const changed: string[][] = [];
    for (const { values, order } of mods) {
      const ids = rest.filter((id) => id in values);
      if (!order || ids.length === 0) continue;
      changed.push([order.name, ids.join(), order.footprint ?? footprint]);
      rest = rest.filter((id) => !ids.includes(id));
    }
    return rest.length > 0
      ? [[name, rest.join(), footprint], ...changed]
      : changed;
  });
  return rows
    ?.map((row) =>
      row.map((cell) => (/[",]/.test(cell) ? `"${cell}"` : cell)).join(","),
    )
    .join("\r\n");
}
