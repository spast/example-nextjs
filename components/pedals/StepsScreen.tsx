import { useEffect, useRef } from "react";
import IconArrowExternal from "@/components/icons/ArrowExternal";
import { IconWarning } from "@/components/icons/Warning";
import { BackButton } from "@/components/pedals/BackButton";
import { ImageViewer } from "@/components/pedals/ImageViewer";
import { ProgressBar } from "@/components/pedals/ProgressBar";
import type { Step } from "@/config/steps";

type Props = {
  steps: Step[];
  step: number;
  onPause: () => void;
  onPrevious: () => void;
  onNext: () => void;
};

export function StepsScreen({
  steps,
  step,
  onPause,
  onPrevious,
  onNext,
}: Props) {
  const { title, text, warning, image, link } = steps[step];
  const root = useRef<HTMLDivElement>(null);

  // Every step starts scrolled to the top.
  useEffect(() => {
    root.current?.parentElement?.scrollTo(0, 0);
  }, [step]);

  return (
    <div
      ref={root}
      className="pedal-screen pedal-screen-compact pedal-screen-steps"
    >
      <div className="pedal-row">
        <BackButton icon="close" onClick={onPause}>
          Pause
        </BackButton>
        <span className="pedal-step-count">
          Schritt {step + 1} von {steps.length}
        </span>
      </div>
      <ProgressBar step={step} total={steps.length} />
      {image ? (
        <div>
          <ImageViewer key={step} image={image} kind="Platine" />
          <p className="pedal-caption pedal-license">
            Bild von Cleveland Music Co.,{" "}
            <a
              href="https://creativecommons.org/licenses/by-sa/4.0/deed.de"
              target="_blank"
              rel="noreferrer"
            >
              CC BY-SA 4.0
            </a>
            , verkleinert.
          </p>
        </div>
      ) : (
        <div className="pedal-photo pedal-photo-tall">
          Foto: Bauteil auf der Platine
        </div>
      )}
      <div className="pedal-step">
        <h1 className="pedal-heading pedal-heading-medium pedal-step-title">
          {title}
        </h1>
        <p className="pedal-step-text">{text}</p>
        {link && (
          <a
            href={link.href}
            target="_blank"
            rel="noreferrer"
            className="pedal-source-link"
          >
            {link.label}
            <IconArrowExternal />
          </a>
        )}
      </div>
      {warning && (
        <div role="note" className="pedal-warning">
          <IconWarning />
          <span>{warning}</span>
        </div>
      )}
      <div className="pedal-step-actions">
        <button
          type="button"
          className="pedal-button-secondary"
          disabled={step === 0}
          onClick={onPrevious}
        >
          Zurück
        </button>
        <button type="button" className="pedal-button-primary" onClick={onNext}>
          {step === steps.length - 1 ? "Fertig" : "Weiter"}
        </button>
      </div>
    </div>
  );
}
