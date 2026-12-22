import { useEffect, useRef } from "react";
import IconArrowExternal from "@/components/icons/ArrowExternal";
import { IconWarning } from "@/components/icons/Warning";
import { BackButton } from "@/components/pedals/BackButton";
import { BoardCredit } from "@/components/pedals/BoardCredit";
import { ImageViewer } from "@/components/pedals/ImageViewer";
import { BomDownload } from "@/components/pedals/BomDownload";
import { ModList } from "@/components/pedals/ModList";
import { Perfboard } from "@/components/pedals/Perfboard";
import { ProgressBar } from "@/components/pedals/ProgressBar";
import { WiringPlan } from "@/components/pedals/WiringPlan";
import { getLayout } from "@/config/layouts";
import type { Mod } from "@/config/mods";
import type { Step } from "@/config/steps";

type Props = {
  steps: Step[];
  step: number;
  pedalId: string;
  mods: Mod[];
  onPause: () => void;
  onPrevious: () => void;
  onNext: () => void;
};

export function StepsScreen({
  steps,
  step,
  pedalId,
  mods,
  onPause,
  onPrevious,
  onNext,
}: Props) {
  const { title, text, warning, image, link, board, items, hasWiring } =
    steps[step];
  const layout = getLayout(pedalId);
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
          <BoardCredit change="verkleinert" />
        </div>
      ) : board && layout ? (
        <Perfboard
          key={step}
          board={layout.board}
          side={board.side}
          installed={new Set([...board.earlier, ...board.parts])}
          marked={new Set(board.parts)}
          hasBoard
        />
      ) : hasWiring ? null : (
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
      {items && items.length > 0 && (
        <ul className="pedal-card step-items">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {hasWiring && <WiringPlan pedalId={pedalId} />}
      {step === 0 && mods.length > 0 && (
        <ModList mods={mods}>
          <BomDownload pedalId={pedalId} mods={mods} />
        </ModList>
      )}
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
