import { useMemo, useState } from "react";
import { BackButton } from "@/components/pedals/BackButton";
import { BomDownload } from "@/components/pedals/BomDownload";
import { highlight } from "@/components/pedals/highlight";
import { ModList } from "@/components/pedals/ModList";
import { ChipGroup } from "@/components/pedals/SimulationControls";
import { ToneComparison } from "@/components/pedals/ToneComparison";
import {
  applyMods,
  complaints as allComplaints,
  getMods,
  type Mod,
  type ModOption,
  type ModSelection,
} from "@/config/mods";
import type { Pedal } from "@/config/pedals";
import { type SimulatedCircuit, simulations } from "@/config/simulations";

const EVERYTHING = "Alles zeigen";

type Props = {
  pedal: Pedal;
  options: ModOption[];
  selection: ModSelection;
  mods: Mod[];
  onSelection: (selection: ModSelection) => void;
  onBack: () => void;
};

export function ModsScreen({
  pedal,
  options: allOptions,
  selection,
  mods,
  onSelection,
  onBack,
}: Props) {
  const [answer, setAnswer] = useState<string | null>(null);
  const [circuit, setCircuit] = useState(0);
  const views = simulations[pedal.id] ?? [];
  const isShown = (item: { circuit?: number }) =>
    (item.circuit ?? 0) === circuit;
  const options = allOptions.filter(isShown);
  // The comparison restarts when they change, so they are kept.
  const circuitMods = useMemo(
    () => getMods(pedal.id, selection, circuit),
    [pedal.id, selection, circuit],
  );
  const change = useMemo(
    () =>
      circuitMods.length > 0
        ? (original: SimulatedCircuit) => applyMods(original, circuitMods)
        : null,
    [circuitMods],
  );
  const complaints = (allComplaints[pedal.id] ?? []).filter(isShown);
  const complaint = complaints.find(({ label }) => label === answer);
  const answers = [...complaints.map(({ label }) => label), EVERYTHING];
  const cards: { option: ModOption; effect?: string; suggested?: string }[] =
    answer === EVERYTHING
      ? options.map((option) => ({ option }))
      : (complaint?.suggestions ?? []).flatMap(({ option: id, mod, effect }) =>
          options
            .filter((option) => option.id === id)
            .map((option) => ({ option, effect, suggested: mod })),
        );

  return (
    <div className="pedal-screen pedal-screen-compact" style={highlight(pedal)}>
      <BackButton onClick={onBack}>{pedal.name}</BackButton>
      <div className="pedal-intro">
        <h1 className="pedal-heading pedal-heading-medium">Tuning und Mods</h1>
        <p className="pedal-text">
          Probiere Umbauten hier aus, bevor du bestellst.
        </p>
      </div>
      {views.length > 1 && (
        <ChipGroup
          label="Welcher Teil?"
          options={views.map(({ label }) => label)}
          selected={circuit}
          onSelect={(index) => {
            setCircuit(index);
            setAnswer(null);
          }}
        />
      )}
      <section className="pedal-card simulation-card">
        <ChipGroup
          label="Was stört dich am Klang?"
          options={answers}
          selected={answer === null ? -1 : answers.indexOf(answer)}
          onSelect={(index) => setAnswer(answers[index])}
        />
      </section>
      {complaint?.advice && (
        <section className="pedal-card simulation-card">
          <p className="pedal-text-small">{complaint.advice}</p>
        </section>
      )}
      {cards.map(({ option, effect, suggested }) => {
        const { id, title, original, effort } = option;
        const labels = [original, ...option.mods.map(({ label }) => label)];
        return (
          <section key={id} className="pedal-card simulation-card">
            <h2 className="pedal-heading-small">{title}</h2>
            {effect && (
              <p className="pedal-text-small">
                <strong>
                  {original} → {suggested}.
                </strong>{" "}
                {effect}
              </p>
            )}
            <ChipGroup
              label="Wert"
              options={labels.map((label) =>
                label === original ? `${label} (Original)` : label,
              )}
              selected={labels.indexOf(selection[id] ?? original)}
              onSelect={(index) =>
                onSelection({
                  ...selection,
                  [id]: index === 0 ? undefined : labels[index],
                })
              }
            />
            <p className="pedal-caption">{effort}</p>
          </section>
        );
      })}
      <ToneComparison
        key={circuit}
        {...views[circuit]}
        title="Vorher und nachher"
        labels={{ before: "Original", after: "Mit Umbau" }}
        reference="dem Original"
        change={change}
      />
      <ModList mods={mods}>
        <BomDownload pedalId={pedal.id} mods={mods} />
        <button
          type="button"
          className="pedal-button-secondary"
          onClick={() => onSelection({})}
        >
          Alles auf Original
        </button>
      </ModList>
      <p className="pedal-caption">
        {views[circuit].note} Berechnet mit typischen Bauteilwerten. Noch
        niemand hat diese Umbauten für diese Anleitung nachgebaut oder angehört.
      </p>
    </div>
  );
}
