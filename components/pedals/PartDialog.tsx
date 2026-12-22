import { useEffect, useRef } from "react";
import { IconCancel } from "@/components/icons/Cancel";
import { IconWarning } from "@/components/icons/Warning";
import { PartGraphic } from "@/components/pedals/PartGraphic";
import type { Part } from "@/config/parts";

type Props = {
  part: Part;
  setting: number;
  installed: boolean;
  onSetting: (setting: number) => void;
  onToggle: () => void;
  onClose: () => void;
};

export function PartDialog({
  part,
  setting,
  installed,
  onSetting,
  onToggle,
  onClose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { control } = part;
  const choice = control?.kind === "choices" ? control.choices[setting] : null;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="part-dialog"
      aria-labelledby="part-dialog-title"
      onClose={onClose}
      onClick={(event) => {
        // The content fills the dialog, so this is a click on the backdrop.
        if (event.target === dialog.current) dialog.current.close();
      }}
    >
      <div className="part-dialog-content">
        <div className="pedal-row">
          <h2 id="part-dialog-title" className="pedal-heading-small">
            {part.label}
          </h2>
          <button
            type="button"
            className="part-dialog-close"
            aria-label="Schließen"
            onClick={() => dialog.current?.close()}
          >
            <IconCancel />
          </button>
        </div>
        <svg
          className="part-dialog-graphic"
          viewBox="-70 -42 140 84"
          aria-hidden="true"
        >
          <PartGraphic
            kind={part.kind}
            setting={setting}
            marking={part.marking}
          />
        </svg>
        <p className="pedal-text pedal-text-strong">{part.description}</p>
        <dl className="part-dialog-properties">
          {part.properties.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {control && (
          <div className="part-dialog-control">
            <span id="part-dialog-control" className="pedal-label">
              {control.label}
            </span>
            {control.kind === "choices" ? (
              <div
                className="pedal-chips"
                role="group"
                aria-labelledby="part-dialog-control"
              >
                {control.choices.map(({ label }, index) => (
                  <button
                    key={label}
                    type="button"
                    className="pedal-chip"
                    aria-pressed={index === setting}
                    onClick={() => onSetting(index)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <input
                type="range"
                className="part-dialog-range"
                min="0"
                max="100"
                value={setting}
                aria-labelledby="part-dialog-control"
                onChange={(event) => onSetting(event.target.valueAsNumber)}
              />
            )}
            <div aria-live="polite">
              {choice?.isMistake ? (
                <div className="pedal-warning">
                  <IconWarning />
                  <span>{choice.result}</span>
                </div>
              ) : (
                <p className="part-dialog-result">
                  {control.kind === "range"
                    ? control.result(setting)
                    : choice?.result}
                </p>
              )}
            </div>
          </div>
        )}
        <button
          type="button"
          className={
            installed ? "pedal-button-secondary" : "pedal-button-primary"
          }
          onClick={() => {
            onToggle();
            dialog.current?.close();
          }}
        >
          {installed ? "Ausbauen" : "Einbauen"}
        </button>
        {control && (
          <p className="pedal-fine-print">
            Zum Ausprobieren. Für deinen Bau gelten die Werte aus der
            Teileliste.
          </p>
        )}
      </div>
    </dialog>
  );
}
