import { useEffect, useMemo, useRef } from "react";
import { BackButton } from "@/components/pedals/BackButton";
import { Breadboard } from "@/components/pedals/Breadboard";
import { highlight } from "@/components/pedals/highlight";
import { ProgressBar } from "@/components/pedals/ProgressBar";
import { DESIGN_COLOR } from "@/config/protoboard";
import { type Design, parseHole, partNames } from "@/lib/breadboard";
import { createSteps, explain, listParts } from "@/lib/build-guide";

type Props = {
  design: Design;
  onStep: (step: number) => void;
  onBack: () => void;
};

export function DesignGuideScreen({ design, onStep, onBack }: Props) {
  const { name, parts } = design;
  const items = useMemo(() => listParts(design), [design]);
  const explanation = useMemo(() => explain(design), [design]);
  const steps = useMemo(() => createSteps(design), [design]);
  const step = Math.min(design.step, steps.length);
  const guide = useRef<HTMLElement>(null);
  const wasStarted = useRef(step > 0);

  // Someone who already started wants to continue there.
  useEffect(() => {
    if (wasStarted.current) guide.current?.scrollIntoView();
  }, []);

  return (
    <div
      className="pedal-screen pedal-screen-compact"
      style={highlight({ color: DESIGN_COLOR })}
    >
      <BackButton onClick={onBack}>Entwurf</BackButton>
      <h1 className="pedal-heading pedal-heading-medium">
        {name || "Ohne Namen"} aufbauen
      </h1>

      <section className="pedal-card simulation-card">
        <h2 className="pedal-heading-small">Teileliste</h2>
        <ul className="guide-parts">
          {items.map(({ count, label, names, marking }) => (
            <li key={label}>
              <span>
                {count} × {label}
              </span>
              <span className="pedal-caption">
                {[names.join(", "), marking].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
        <p className="pedal-caption">
          Die Ringe gelten für Widerstände mit vier Ringen, der vierte zeigt die
          Toleranz. Bei fünf Ringen misst du besser nach.
        </p>
      </section>

      <section className="pedal-card simulation-card">
        <h2 className="pedal-heading-small">Kurz erklärt</h2>
        {explanation.path && (
          <p className="pedal-text">
            Der Weg des Tons: {explanation.path.join(" → ")}
          </p>
        )}
        <dl className="guide-explanation">
          {explanation.parts.map((part) => (
            <div key={part.name}>
              <dt>{part.name}</dt>
              <dd>{part.text}</dd>
            </div>
          ))}
        </dl>
        <p className="pedal-caption">
          Automatisch aus den Verbindungen abgeleitet. Bei ungewöhnlichen
          Schaltungen kann ein Teil auch eine andere Aufgabe haben.
        </p>
      </section>

      <section ref={guide} className="pedal-card simulation-card">
        <div className="pedal-row">
          <h2 className="pedal-heading-small">Steckanleitung</h2>
          <span className="pedal-step-count">
            {step < steps.length
              ? `Schritt ${step + 1} von ${steps.length}`
              : "Alles gesteckt"}
          </span>
        </div>
        <ProgressBar step={step} total={steps.length + 1} />
        {step < steps.length ? (
          <CurrentStep steps={steps} step={step} names={partNames(parts)} />
        ) : (
          <>
            <h3 className="pedal-label-large">Vor dem Einschalten</h3>
            <ol className="guide-checks">
              <li>Vergleiche jedes Kabel noch einmal mit dem Entwurf.</li>
              <li>
                Prüfe die Richtung von Chips, Transistoren, Dioden und Elkos.
              </li>
              <li>
                Drehe den Verstärker leise und schließe Gitarre und Kabel an.
              </li>
              <li>
                Prüfe am Board die Polung der Buchse, bei Pedalen ist Minus
                meist innen. Stecke das Netzteil mit 9 V an und schalte auf ON
                und EFFECT.
              </li>
              <li>
                Wird ein Teil heiß oder riecht es, schalte sofort auf OFF und
                suche den Fehler.
              </li>
            </ol>
          </>
        )}
        <div className="design-actions">
          <button
            type="button"
            className="pedal-button-secondary"
            disabled={step === 0}
            onClick={() => onStep(step - 1)}
          >
            Zurück
          </button>
          {step < steps.length ? (
            <button
              type="button"
              className="pedal-button-primary"
              onClick={() => onStep(step + 1)}
            >
              Gesteckt
            </button>
          ) : (
            <button
              type="button"
              className="pedal-button-primary"
              onClick={() => onStep(0)}
            >
              Von vorn
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

type CurrentStepProps = {
  steps: ReturnType<typeof createSteps>;
  step: number;
  names: Map<number, string>;
};

function CurrentStep({ steps, step, names }: CurrentStepProps) {
  const { title, places, hint, part } = steps[step];
  const done = steps
    .slice(0, step + 1)
    .flatMap((other) => (other.part ? [other.part] : []));
  const boards = new Set(
    part?.legs.flatMap((leg) => parseHole(leg)?.board ?? []),
  );
  return (
    <>
      {step === 0 && (
        <p className="pedal-text-small">
          Ziehe zuerst das Netzteil ab und stelle das ProtoBoard auf OFF.
        </p>
      )}
      <div aria-live="polite">
        <h3 className="pedal-label-large">{title}</h3>
        <dl className="part-dialog-properties guide-places">
          {places.map(({ label, place }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{place}</dd>
            </div>
          ))}
        </dl>
        <p className="pedal-text-small">{hint}</p>
      </div>
      {part &&
        [...boards].map((board) => (
          <div key={board}>
            {boards.size > 1 && <p className="pedal-caption">Brett {board}</p>}
            <Breadboard
              board={board}
              parts={done}
              names={names}
              selected={part.id}
              pending={[]}
            />
          </div>
        ))}
    </>
  );
}
