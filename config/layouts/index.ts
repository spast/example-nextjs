import { circuitSources } from "@/config/layouts/circuits";
import booster from "@/config/layouts/booster.json";
import compressor from "@/config/layouts/compressor.json";
import distortion from "@/config/layouts/distortion.json";
import equalizer from "@/config/layouts/equalizer.json";
import fuzz from "@/config/layouts/fuzz.json";
import fuzzTone from "@/config/layouts/fuzz-tone.json";
import octave from "@/config/layouts/octave.json";
import overdrive from "@/config/layouts/overdrive.json";
import phaser from "@/config/layouts/phaser.json";
import tremolo from "@/config/layouts/tremolo.json";
import voltageData from "@/config/layouts/voltages.json";
import wah from "@/config/layouts/wah.json";
import {
  type Layout,
  parseValue,
  type PlacedPart,
  type Point,
  type SourcePart,
} from "@/lib/layouts";

/** Our own schematics and boards, created by scripts/create-layouts.ts. */
const layouts = {
  booster,
  fuzz,
  overdrive,
  distortion,
  "fuzz-tone": fuzzTone,
  octave,
  compressor,
  equalizer,
  wah,
  tremolo,
  phaser,
  // JSON has no tuples.
} as unknown as Partial<Record<string, Layout>>;

export const getLayout = (pedalId: string) => layouts[pedalId];

/** Simulated voltages without a signal, by part and pin. */
export const voltages: Partial<
  Record<string, Partial<Record<string, Record<string, number>>>>
> = voltageData;

export const getRails = (pedalId: string) => circuitSources[pedalId].rails;
export const getAdditions = (pedalId: string) =>
  circuitSources[pedalId].additions;

const UNITS: [size: number, unit: string][] = [
  [1e6, "M"],
  [1e3, "k"],
  [1, ""],
  [1e-3, "m"],
  [1e-6, "µ"],
  [1e-9, "n"],
  [1e-12, "p"],
];

function withUnit(value: string, unit: string) {
  const number = parseValue(value);
  const [size, prefix] =
    UNITS.find(([factor]) => number >= factor * 0.999) ?? UNITS[6];
  const digits = Number((number / size).toPrecision(3)).toLocaleString("de-DE");
  return `${digits} ${prefix}${unit}`;
}

export function formatPartValue({
  kind,
  value,
}: Pick<SourcePart, "kind" | "value">) {
  switch (kind) {
    case "res":
      return withUnit(value, "Ω");
    case "cap":
    case "elko":
      return withUnit(value, "F");
    case "ind":
      return withUnit(value, "H");
    case "pot":
    case "trim":
      return `${withUnit(value.slice(1), "Ω")} ${value[0]}`;
    case "zener":
      return value.replace("V", ",") + " V";
    case "port":
    case "spdt":
    case "sp4t":
      return "";
    default:
      return value;
  }
}

/** Numbers of the pins of an IC, in the order of the symbol. */
export function pinNumbers({ name, kind, value }: SourcePart) {
  if (kind === "ota") return [3, 4, 5, 1];
  if (kind === "opampc") return [3, 2, 6, 1, 8];
  if (kind !== "opamp") return [];
  if (value === "TL071") return [3, 2, 6];
  return name.endsWith("B") ? [5, 6, 7] : [3, 2, 1];
}

/** Like C5: the letter of the row, then the number of the column. */
export const holeName = ([x, y]: Point) =>
  `${String.fromCharCode(65 + y)}${x + 1}`;

export const isTerminal = ({ footprint }: PlacedPart) =>
  footprint === "terminal";
