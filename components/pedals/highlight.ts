import type { CSSProperties } from "react";
import type { Pedal } from "@/config/pedals";

/** Colors the highlights inside an element to match the pedal. */
export function highlight({ color }: Pedal) {
  return { "--pedal-highlight": color } as CSSProperties;
}
