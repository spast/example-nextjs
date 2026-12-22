import { useState } from "react";
import IconArrowExternal from "@/components/icons/ArrowExternal";
import { IconChevronRight } from "@/components/icons/ChevronRight";
import { BackButton } from "@/components/pedals/BackButton";
import { highlight } from "@/components/pedals/highlight";
import { ProgramPanel } from "@/components/pedals/ProgramPanel";
import { ChipGroup } from "@/components/pedals/SimulationControls";
import type { Pedal } from "@/config/pedals";
import {
  effects,
  FLASHER_URL,
  getSourceUrl,
  type Program,
} from "@/config/programs";

const answers = [...effects, "Alles zeigen"];

type Props = {
  pedal: Pedal;
  programs: Program[];
  /** Id of the program that runs on the pedal. */
  installed?: string;
  onInstalled: (program: string | undefined) => void;
  onBack: () => void;
};

export function ProgramsScreen({
  pedal,
  programs,
  installed,
  onInstalled,
  onBack,
}: Props) {
  const [answer, setAnswer] = useState(-1);
  // The installed one is open at first, to look up its controls.
  const [open, setOpen] = useState(installed);
  const shown = programs.filter(({ id, effects: own }) =>
    answer === -1
      ? id === installed
      : answer === effects.length || own.includes(effects[answer]),
  );

  return (
    <div className="pedal-screen pedal-screen-compact" style={highlight(pedal)}>
      <BackButton onClick={onBack}>{pedal.name}</BackButton>
      <div className="pedal-intro">
        <h1 className="pedal-heading pedal-heading-medium">Programme</h1>
        <p className="pedal-text">
          Das Programm bestimmt, welcher Effekt aus dem Pedal kommt. Du kannst
          es jederzeit wechseln.
        </p>
      </div>
      <section className="pedal-card simulation-card">
        <ChipGroup
          label="Welchen Effekt suchst du?"
          options={answers}
          selected={answer}
          onSelect={(index) => {
            setAnswer(index);
            setOpen(undefined);
          }}
        />
      </section>
      {shown.map((program) => {
        const { id, name, author, summary, note, needsMemory } = program;
        const isOpen = open === id;
        const isInstalled = installed === id;
        return (
          <section
            key={id}
            className={`pedal-card simulation-card ${isInstalled ? "program-installed" : ""}`}
          >
            <button
              type="button"
              className="program-header"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? undefined : id)}
            >
              <span className="program-title">
                <span className="pedal-label-large">{name}</span>
                {isInstalled && (
                  <span className="pedal-caption">Auf deinem Pedal</span>
                )}
                <span className="pedal-text-small">{summary}</span>
              </span>
              <IconChevronRight />
            </button>
            {isOpen && (
              <>
                <ProgramPanel program={program} />
                {note && <p className="pedal-text-small">{note}</p>}
                {needsMemory && (
                  <p className="pedal-text-small">
                    Braucht das Daisy Seed mit 65 MB Speicher.
                  </p>
                )}
                <button
                  type="button"
                  className="pedal-button-secondary"
                  onClick={() => onInstalled(isInstalled ? undefined : id)}
                >
                  {isInstalled
                    ? "Nicht mehr auf meinem Pedal"
                    : "Ist auf meinem Pedal"}
                </button>
                <a
                  href={getSourceUrl(program)}
                  target="_blank"
                  rel="noreferrer"
                  className="pedal-source-link"
                >
                  Beschreibung auf GitHub (englisch)
                  <IconArrowExternal />
                </a>
                <p className="pedal-caption">Programm: {author}</p>
              </>
            )}
          </section>
        );
      })}
      <section className="pedal-card simulation-card">
        <h2 className="pedal-heading-small">So kommt es aufs Pedal</h2>
        <ol className="program-steps">
          <li>
            Öffne den Hothouse Flasher am Computer mit Chrome oder Edge. Am
            Handy geht es nicht.
          </li>
          <li>
            Verbinde das Daisy Seed per USB. Halte darauf BOOT gedrückt, tippe
            RESET an und lass BOOT los.
          </li>
          <li>Klicke auf „Connect Hothouse“ und wähle dein Programm.</li>
        </ol>
        <p className="pedal-text-small">
          Später musst du das Pedal zum Wechseln meist nicht öffnen: Halte beide
          Fußtaster 2 Sekunden, bis die LEDs abwechselnd blinken. Nur nach Mars,
          Earth und Venus brauchst du wieder die Tasten auf dem Daisy Seed.
        </p>
        <p className="pedal-text-small">
          Findet Windows das Pedal nicht, hilft die Treiber-Anleitung im
          Flasher.
        </p>
        <a
          href={FLASHER_URL}
          target="_blank"
          rel="noreferrer"
          className="pedal-source-link"
        >
          Hothouse Flasher öffnen
          <IconArrowExternal />
        </a>
      </section>
      <p className="pedal-caption">
        Die Programme sind Open Source und stammen aus der Sammlung von
        Cleveland Music Co. Die Belegungen sind mit dem Quelltext abgeglichen,
        aber noch nicht an einem Pedal ausprobiert. Im Flasher kann die Auswahl
        etwas anders sein.
      </p>
    </div>
  );
}
