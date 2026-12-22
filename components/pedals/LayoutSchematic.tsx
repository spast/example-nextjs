import { useState } from "react";
import { SchematicDrawing } from "@/components/pedals/SchematicDrawing";
import { ZoomViewer } from "@/components/pedals/ZoomViewer";
import { circuits } from "@/config/circuits";
import {
  formatPartValue,
  getAdditions,
  getLayout,
  getRails,
} from "@/config/layouts";
import {
  controlName,
  describePins,
  getLayoutParts,
} from "@/config/layouts/parts";

type Props = {
  pedalId: string;
};

/** One of our own schematics, with what is known about each part. */
export function LayoutSchematic({ pedalId }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const layout = getLayout(pedalId);
  if (!layout) return null;
  const { schematic, board } = layout;
  const width = schematic.box[2];
  const model = circuits[pedalId]?.model;

  const symbol = schematic.parts.find(({ name }) => name === selected);
  // The halves of an IC are one part on the board.
  const placedName =
    symbol?.kind === "opamp" ? symbol.name.replace(/[AB]$/, "") : selected;
  const part = getLayoutParts(pedalId).find(
    ({ members }) => placedName && members.includes(placedName),
  );
  const placed = board.parts.find(
    ({ name, footprint }) => name === placedName && footprint !== "terminal",
  );
  const chips = board.parts.filter(({ footprint }) =>
    footprint.startsWith("dip"),
  );

  return (
    <>
      <ZoomViewer
        label="Ganze Schaltung"
        kind="Schaltplan"
        initialLevel={width < 60 ? 1 : 2}
      >
        {(style) => (
          <SchematicDrawing
            schematic={schematic}
            rails={getRails(pedalId)}
            selected={selected}
            onSelect={setSelected}
            style={style}
          />
        )}
      </ZoomViewer>
      <div className="pedal-card schematic-details" aria-live="polite">
        {symbol && symbol.kind !== "port" ? (
          <>
            <span className="pedal-label">
              {["pot", "spdt", "sp4t"].includes(symbol.kind)
                ? controlName(symbol.name)
                : symbol.name}
              {formatPartValue(symbol) && `, ${formatPartValue(symbol)}`}
            </span>
            <span className="pedal-text-small">
              {part?.description}
              {placed && ` Auf der Platine: ${describePins(placed)}.`}
            </span>
          </>
        ) : (
          <span className="pedal-text-small">
            Tippe ein Bauteil an, um es erklärt zu bekommen.
          </span>
        )}
      </div>
      {chips.length > 0 && (
        <p className="pedal-text-small">
          Strom für die ICs:{" "}
          {chips
            .map(({ name, pins }) => {
              const pin = (net: string) =>
                pins.find((other) => other.net === net)?.label;
              return `${name} Pin ${pin("V+")} an +9 V, Pin ${pins.length === 16 ? 6 : 4} an Masse`;
            })
            .join("; ")}
          .
        </p>
      )}
      <section className="pedal-card pedal-values">
        <h2 className="pedal-heading-small">Woher der Plan kommt</h2>
        <p className="pedal-text-small">
          {model
            ? `Eigene Zeichnung nach dem Vorbild ${model}. Werte und Verbindungen stammen aus einem Simulationsmodell.`
            : "Eigene Zeichnung einer allgemein bekannten Schaltung."}{" "}
          In der Simulation geprüft, aber noch nicht nachgebaut.
        </p>
        <ul className="schematic-additions">
          {getAdditions(pedalId).map((addition) => (
            <li key={addition}>{addition}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
