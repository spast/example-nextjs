import { boards } from "@/config/boards";
import { type ModSelection, modOptions } from "@/config/mods";
import { type PartSettings, parts as generalParts } from "@/config/parts";
import { pedals } from "@/config/pedals";
import { getPrograms } from "@/config/programs";
import { getSteps } from "@/config/steps";

/** What someone did so far, each by pedal id. */
export type Builds = {
  /** Current step index of each started build. */
  progress: Record<string, number>;
  /** Parts that are ticked off and shown in the pedal. */
  installedParts: Record<string, string[]>;
  partSettings: Record<string, PartSettings>;
  modSelections: Record<string, ModSelection>;
  /** Id of the program that runs on the pedal. */
  programs: Record<string, string>;
};

// Increase the number if the format changes.
export const STORAGE_KEY = "pedal-builds-1";

/** Reads the builds from this browser, or null if there are none. */
export function loadBuilds(): Builds | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === null ? null : cleanBuilds(JSON.parse(saved));
  } catch {
    // Storage is blocked, or its content is damaged.
    return null;
  }
}

/** Returns whether it worked. Storage can be blocked or full. */
export function saveBuilds(builds: Builds) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(builds));
    return true;
  } catch {
    return false;
  }
}

/** Drops everything that no longer exists since it was saved. */
function cleanBuilds(saved: unknown): Builds {
  const builds: Builds = {
    progress: {},
    installedParts: {},
    partSettings: {},
    modSelections: {},
    programs: {},
  };
  const source = toRecord(saved);
  for (const { id } of pedals) {
    const parts = boards[id]?.parts ?? generalParts;

    const step = toRecord(source.progress)[id];
    if (isIndex(step)) {
      builds.progress[id] = Math.min(step, getSteps(id).length - 1);
    }

    const installed = toRecord(source.installedParts)[id];
    if (Array.isArray(installed)) {
      builds.installedParts[id] = parts
        .map((part) => part.id)
        .filter((part) => installed.includes(part));
    }

    const settings = toRecord(toRecord(source.partSettings)[id]);
    builds.partSettings[id] = Object.fromEntries(
      parts.flatMap(({ id: part, control }) => {
        const setting = settings[part];
        const count =
          control?.kind === "choices" ? control.choices.length : 101;
        return isIndex(setting) && setting < count ? [[part, setting]] : [];
      }),
    );

    const selection = toRecord(toRecord(source.modSelections)[id]);
    builds.modSelections[id] = Object.fromEntries(
      (modOptions[id] ?? []).flatMap(({ id: option, mods }) => {
        const mod = mods.find(({ label }) => label === selection[option]);
        return mod ? [[option, mod.label]] : [];
      }),
    );

    const installedProgram = toRecord(source.programs)[id];
    const program = getPrograms(id).find(
      (other) => other.id === installedProgram,
    );
    if (program) builds.programs[id] = program.id;
  }
  return builds;
}

function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function isIndex(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0;
}
