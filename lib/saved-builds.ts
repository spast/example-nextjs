import { getParts } from "@/config/boards";
import { type ModSelection, modOptions } from "@/config/mods";
import type { PartSettings } from "@/config/parts";
import { pedals } from "@/config/pedals";
import { partOptions, POT_VALUES } from "@/config/protoboard";
import { getPrograms } from "@/config/programs";
import { getSteps } from "@/config/steps";
import {
  type Design,
  isTerminal,
  legsFrom,
  parseHole,
  type PlacedPart,
  POTS,
} from "@/lib/breadboard";
import {
  clean,
  EMPTY_BOARD,
  type EffectBoard,
  isPossible,
} from "@/lib/effect-board";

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
  /** Pedals designed on the ProtoBoard. */
  designs: Design[];
  /** Effects on the ProtoBoard. */
  board: EffectBoard;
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
    designs: [],
    board: cleanBoard(toRecord(saved).board),
  };
  const source = toRecord(saved);
  if (Array.isArray(source.designs)) {
    builds.designs = source.designs.flatMap(cleanDesign);
  }
  for (const { id } of pedals) {
    const parts = getParts(id);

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

function cleanBoard(saved: unknown): EffectBoard {
  const { effects, placed } = toRecord(saved);
  const chosen = (Array.isArray(effects) ? effects : []).flatMap((effect) => {
    const { id, board, column, pots } = toRecord(effect);
    return typeof id === "string" &&
      isIndex(board) &&
      isIndex(column) &&
      Array.isArray(pots) &&
      pots.every(isIndex)
      ? [{ id, board, column, pots }]
      : [];
  });
  if (!isPossible(chosen)) return EMPTY_BOARD;
  return clean({
    effects: chosen,
    placed: (Array.isArray(placed) ? placed : []).filter(
      (key) => typeof key === "string",
    ),
  });
}

/** Returns an empty list if it is not a design. */
function cleanDesign(saved: unknown): Design[] {
  const { id, name, parts, pots, step } = toRecord(saved);
  if (typeof id !== "string" || typeof name !== "string") return [];
  const taken = new Set<string>();
  const ids = new Set<number>();
  return [
    {
      id,
      name,
      step: isIndex(step) ? step : 0,
      parts: (Array.isArray(parts) ? parts : []).filter(
        (part): part is PlacedPart => {
          const { id: partId, type, value, legs } = toRecord(part);
          const option = partOptions.find((other) => other.type === type);
          if (!option || !isIndex(partId) || ids.has(partId)) return false;
          if (!option.values.some((other) => other === value)) return false;
          if (!Array.isArray(legs) || legs.length !== option.legs.length) {
            return false;
          }
          const isValid = legs.every(
            (leg) =>
              typeof leg === "string" &&
              !taken.has(leg) &&
              (parseHole(leg) || (type === "wire" && isTerminal(leg))),
          );
          if (!isValid || new Set(legs).size !== legs.length) return false;
          if (option.isRigid) {
            const fits = [legs, [...legs].reverse()].some(
              (order) => String(legsFrom(option.type, order[0])) === `${order}`,
            );
            if (!fits) return false;
          }
          ids.add(partId);
          for (const leg of legs) if (parseHole(leg)) taken.add(leg);
          return true;
        },
      ),
      pots: Array.from({ length: POTS }, (_, index) => {
        const { ohms, taper } = toRecord(
          Array.isArray(pots) ? pots[index] : null,
        );
        return {
          ohms: POT_VALUES.find((other) => other === ohms) ?? 1e5,
          taper: taper === "A" ? "A" : "B",
        };
      }),
    },
  ];
}

function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function isIndex(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0;
}
