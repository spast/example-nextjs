import IconArrowExternal from "@/components/icons/ArrowExternal";
import { IconChevronRight } from "@/components/icons/ChevronRight";
import { BackButton } from "@/components/pedals/BackButton";
import { highlight } from "@/components/pedals/highlight";
import {
  createDesign,
  DESIGN_COLOR,
  protoboardParts,
  templates,
} from "@/config/protoboard";
import type { Design } from "@/lib/breadboard";

type Props = {
  designs: Design[];
  /** Whether this browser keeps the designs. */
  saved: boolean;
  onOpen: (id: string) => void;
  onCreate: (design: Design) => void;
  onEffects: () => void;
  onBack: () => void;
};

export function DesignsScreen({
  designs,
  saved,
  onOpen,
  onCreate,
  onEffects,
  onBack,
}: Props) {
  return (
    <div
      className="pedal-screen pedal-screen-compact"
      style={highlight({ color: DESIGN_COLOR })}
    >
      <BackButton onClick={onBack}>Alle Pedale</BackButton>
      <div className="pedal-intro">
        <h1 className="pedal-heading pedal-heading-medium">Eigene Pedale</h1>
        <p className="pedal-text">
          Stecke deine Schaltung auf dem ProtoBoard zusammen und höre sie dir
          an, ganz ohne Löten.
        </p>
      </div>
      <button
        type="button"
        className="pedal-card pedal-section"
        onClick={onEffects}
      >
        <span className="pedal-section-body">
          <span className="pedal-label-large">Effekte aufs ProtoBoard</span>
          <span className="pedal-text-small">
            Effekte antippen, Teil für Teil stecken, Signal, Strom und Masse
            prüfen
          </span>
        </span>
        <IconChevronRight />
      </button>
      {designs.length > 0 && (
        <section className="pedal-sections">
          <h2 className="pedal-heading-small">Weiterbauen</h2>
          {designs.map(({ id, name, parts }) => (
            <button
              key={id}
              type="button"
              className="pedal-card pedal-section"
              onClick={() => onOpen(id)}
            >
              <span className="pedal-section-body">
                <span className="pedal-label">{name || "Ohne Namen"}</span>
                <span className="pedal-caption">
                  {parts.filter(({ type }) => type !== "wire").length} Teile
                </span>
              </span>
              <IconChevronRight />
            </button>
          ))}
        </section>
      )}
      <section className="pedal-sections">
        <h2 className="pedal-heading-small">Neu anfangen</h2>
        {templates.map((template) => (
          <button
            key={template.name}
            type="button"
            className="pedal-card pedal-section"
            onClick={() =>
              onCreate(createDesign(template, `design-${Date.now()}`))
            }
          >
            <span className="pedal-section-body">
              <span className="pedal-label">{template.name}</span>
              <span className="pedal-caption">{template.description}</span>
            </span>
            <IconChevronRight />
          </button>
        ))}
      </section>
      <section className="pedal-card pedal-values">
        <div className="pedal-intro">
          <h2 className="pedal-heading-small">Das echte ProtoBoard</h2>
          <p className="pedal-text-small">
            Eine Platine von PedalPCB zum Ausprobieren von Schaltungen. Sie hat
            zwei Steckbretter, sechs Schraubklemmen für Potis, Buchsen,
            Bypass-Schalter und fertige Spannungen: 3,3 V, 4,5 V, 5 V, 9 V, 18 V
            und −9 V. Das ProtoBoard selbst musst du einmal löten.
          </p>
        </div>
        <div className="pedal-values-group">
          <h3 className="pedal-label">Teile für das ProtoBoard</h3>
          <ul>
            {protoboardParts.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <p className="pedal-caption">
          Nach der Teileliste von PedalPCB vom 23.09.2021. Der Aufdruck am Board
          zeigt dir, welcher Stift welcher Anschluss ist. PedalPCB und
          ProtoBoard gehören ihren Inhabern, diese App ist nicht mit ihnen
          verbunden.
        </p>
        <a
          href="https://www.pedalpcb.com"
          target="_blank"
          rel="noreferrer"
          className="pedal-source-link"
        >
          PedalPCB.com
          <IconArrowExternal />
        </a>
      </section>
      <p className="pedal-caption">
        {saved
          ? "Deine Pedale werden nur in diesem Browser gespeichert. Löschst du die Browserdaten, sind sie weg."
          : "Dein Browser erlaubt kein Speichern. Beim Neuladen gehen deine Pedale verloren."}
      </p>
    </div>
  );
}
