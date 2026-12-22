import { IconChevronRight } from "@/components/icons/ChevronRight";
import { IconLock } from "@/components/icons/Lock";
import { BackButton } from "@/components/pedals/BackButton";
import { highlight } from "@/components/pedals/highlight";
import type { Section } from "@/components/pedals/PedalApp";
import { SoundCheck } from "@/components/pedals/SoundCheck";
import type { Pedal } from "@/config/pedals";
import { getPrograms } from "@/config/programs";
import { simulations } from "@/config/simulations";
import { getSteps } from "@/config/steps";

const sections: {
  id: Section;
  label: string;
  description: string | ((pedal: Pedal) => string);
}[] = [
  {
    id: "schematic",
    label: "Schaltplan",
    description: "Zoombar, Bauteile antippen",
  },
  {
    id: "simulation",
    label: "Schaltung live",
    description: "Strom, Spannung und Signal in Zeitlupe",
  },
  {
    id: "parts",
    label: "Platine und Teile",
    description: "Teileliste abhaken, Platine bestellen",
  },
  {
    id: "steps",
    label: "Lötanleitung",
    description: ({ id }) =>
      `${getSteps(id).length} Schritte, ein Schritt pro Seite`,
  },
  {
    id: "programs",
    label: "Programme",
    description: "Effekt aussuchen, Regler nachschlagen",
  },
  {
    id: "tuning",
    label: "Tuning und Mods",
    description: "Klang anpassen mit Vorher/Nachher",
  },
];

type Props = {
  pedal: Pedal;
  locked: boolean;
  onBack: () => void;
  onOpen: (section: Section) => void;
};

export function PedalScreen({ pedal, locked, onBack, onOpen }: Props) {
  // Build time and part costs are not known yet.
  const facts = [
    { label: "Schwierigkeit", value: pedal.level },
    { label: "Bauzeit", value: "[offen]" },
    { label: "Teilekosten", value: "[offen]" },
  ];

  const visibleSections = sections.filter(
    ({ id }) =>
      (id !== "simulation" || simulations[pedal.id]) &&
      (id !== "programs" || getPrograms(pedal.id).length > 0),
  );

  return (
    <div className="pedal-screen" style={highlight(pedal)}>
      <BackButton onClick={onBack}>Alle Pedale</BackButton>
      <div className="pedal-photo">Foto des fertigen Pedals</div>
      <div className="pedal-intro pedal-intro-loose">
        <h1 className="pedal-heading">{pedal.name}</h1>
        <p className="pedal-text pedal-text-strong">{pedal.blurb}</p>
      </div>
      <dl className="pedal-facts">
        {facts.map(({ label, value }) => (
          <div key={label} className="pedal-card pedal-fact">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <SoundCheck />
      <div className="pedal-sections">
        <h2 className="pedal-heading-small">Bauen</h2>
        {visibleSections.map(({ id, label, description }) => (
          <button
            key={id}
            type="button"
            className="pedal-card pedal-section"
            onClick={() => onOpen(id)}
          >
            <span className="pedal-section-body">
              <span className="pedal-label">{label}</span>
              <span className="pedal-caption">
                {typeof description === "string"
                  ? description
                  : description(pedal)}
              </span>
            </span>
            {locked && (
              <span className="pedal-badge pedal-badge-tall">
                <IconLock />
                Abo
              </span>
            )}
            <IconChevronRight />
          </button>
        ))}
      </div>
    </div>
  );
}
