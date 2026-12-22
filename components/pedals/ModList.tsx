import type { ReactNode } from "react";
import type { Mod } from "@/config/mods";

type Props = {
  mods: Mod[];
  children?: ReactNode;
};

/** The chosen mods. Shows nothing for an original pedal. */
export function ModList({ mods, children }: Props) {
  if (mods.length === 0) return null;
  return (
    <section className="pedal-card mod-list">
      <h2 className="pedal-label">Deine Umbauten</h2>
      <ul>
        {mods.map(({ summary }) => (
          <li key={summary}>{summary}</li>
        ))}
      </ul>
      {children}
    </section>
  );
}
