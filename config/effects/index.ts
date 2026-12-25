import booster from "@/config/effects/booster.json";
import buffer from "@/config/effects/buffer.json";
import { effectCircuits } from "@/config/effects/circuits";
import distortion from "@/config/effects/distortion.json";
import fuzz from "@/config/effects/fuzz.json";
import octave from "@/config/effects/octave.json";
import overdrive from "@/config/effects/overdrive.json";
import tone from "@/config/effects/tone.json";
import tremolo from "@/config/effects/tremolo.json";
import type { PartType } from "@/lib/breadboard";

/** Places in the breadboard, counted from the first column of the effect. */
export type EffectBlock = {
  width: number;
  /** Where the effect before and the one after are plugged in. */
  in: string;
  out: string;
  /** Wires have no name. "P1.2" is leg 2 of the first pot of the effect. */
  parts: {
    name: string;
    type: PartType;
    value: number | string;
    legs: string[];
  }[];
};

const blocks: Record<string, unknown> = {
  booster,
  buffer,
  distortion,
  fuzz,
  octave,
  overdrive,
  tone,
  tremolo,
};

export const effects = effectCircuits.map((effect) => ({
  ...effect,
  // JSON files have wider types.
  block: blocks[effect.id] as EffectBlock,
}));
export type Effect = (typeof effects)[number];

export const getEffect = (id: string) => effects.find((item) => item.id === id);
