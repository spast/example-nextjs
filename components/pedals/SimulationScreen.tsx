import { useState } from "react";
import { BackButton } from "@/components/pedals/BackButton";
import { highlight } from "@/components/pedals/highlight";
import { SimulationView } from "@/components/pedals/SimulationView";
import { ModList } from "@/components/pedals/ModList";
import type { Mod } from "@/config/mods";
import type { Pedal } from "@/config/pedals";
import { simulations } from "@/config/simulations";

type Props = {
  pedal: Pedal;
  mods: Mod[];
  onBack: () => void;
};

export function SimulationScreen({ pedal, mods, onBack }: Props) {
  const views = simulations[pedal.id] ?? [];
  const [index, setIndex] = useState(0);

  return (
    <div className="pedal-screen pedal-screen-compact" style={highlight(pedal)}>
      <BackButton onClick={onBack}>{pedal.name}</BackButton>
      <div className="pedal-intro">
        <h1 className="pedal-heading pedal-heading-medium">Schaltung live</h1>
        <p className="pedal-text">
          Dein Browser rechnet die Schaltung durch. Tippe eine Leitung oder ein
          Bauteil an, um dort zu messen.
        </p>
      </div>
      {views.length > 1 && (
        <div className="pedal-chips" role="group" aria-label="Schaltung">
          {views.map(({ label }, i) => (
            <button
              key={label}
              type="button"
              className="pedal-chip"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <ModList mods={mods} />
      <SimulationView key={index} simulation={views[index]} mods={mods} />
      <p className="pedal-caption pedal-license">
        {views[index].note} Vereinfachte Simulation mit typischen Bauteilwerten,
        kein Ersatz für eine Messung. Gerechnet mit einem Sinuston. Dioden und
        LEDs leuchten hier heller als in echt. Schaltung von Cleveland Music
        Co.,{" "}
        <a
          href="https://creativecommons.org/licenses/by-sa/4.0/deed.de"
          target="_blank"
          rel="noreferrer"
        >
          CC BY-SA 4.0
        </a>
        , für die Simulation umgewandelt.
      </p>
    </div>
  );
}
