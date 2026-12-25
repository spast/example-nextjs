import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { IconCheck } from "@/components/icons/Check";
import { IconChevronRight } from "@/components/icons/ChevronRight";
import { IconWarning } from "@/components/icons/Warning";
import { BackButton } from "@/components/pedals/BackButton";
import { highlight } from "@/components/pedals/highlight";
import { ProgressBar } from "@/components/pedals/ProgressBar";
import { POWER_COLORS, ProtoBoard } from "@/components/pedals/ProtoBoard";
import { ChipGroup } from "@/components/pedals/SimulationControls";
import { type Effect, effects, getEffect } from "@/config/effects";
import { DESIGN_COLOR, formatValue } from "@/config/protoboard";
import {
  buildCircuit,
  checkAtRest,
  type Design,
  type Problem,
  stripOf,
} from "@/lib/breadboard";
import {
  addEffect,
  checkPaths,
  createPlan,
  EMPTY_BOARD,
  type EffectBoard,
  measureSignal,
  type PathCheck,
  type Plan,
  type PlanStep,
  removeEffect,
  type SignalLevel,
} from "@/lib/effect-board";

const PATHS = [
  {
    id: "power",
    label: "Strom",
    color: POWER_COLORS.plus,
    good: "Alle Punkte bekommen ihre 9 V oder 4,5 V.",
  },
  {
    id: "ground",
    label: "Masse",
    color: POWER_COLORS.ground,
    good: "Alle Massepunkte sind mit GND verbunden.",
  },
  {
    id: "signal",
    label: "Signal",
    color: "#5fbf6a",
    good: "Der Weg von IN bis OUT ist durchgehend.",
  },
] as const;
const views = ["Alle Teile", ...PATHS.map(({ label }) => label)];

/** Leaves some of a frame to the rest of the page. */
const MILLISECONDS_PER_FRAME = 9;

type Props = {
  board: EffectBoard;
  onChange: (board: EffectBoard) => void;
  onCreate: (design: Design) => void;
  onBack: () => void;
};

export function EffectBoardScreen({
  board,
  onChange,
  onCreate,
  onBack,
}: Props) {
  const { effects: chosen, placed } = board;
  const [message, setMessage] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState(0);
  const [isClearing, setIsClearing] = useState(false);

  const plan = useMemo(() => createPlan(chosen), [chosen]);
  const checks = useMemo(() => checkPaths(plan, placed), [plan, placed]);
  const { steps } = plan;
  const done = steps.filter(({ key }) => placed.includes(key));
  const next = steps.find(({ key }) => !placed.includes(key));
  const step = steps.find(({ key }) => key === selected) ?? next;
  const isDone = step !== undefined && placed.includes(step.key);
  const path = PATHS[view - 1];

  function change(updated: EffectBoard) {
    const kept = new Set(updated.placed);
    const loose = done.filter(({ key }) => !kept.has(key));
    setMessage(
      loose.length === 0
        ? null
        : `Zieh auch am echten Board heraus: ${
            loose.length > 3
              ? `${loose.length} Teile, die nicht mehr im Bild sind`
              : loose
                  .map(({ title, places }) =>
                    [title, ...places.map(({ place }) => place)].join(", "),
                  )
                  .join("; ")
          }.`,
    );
    setSelected(null);
    onChange(updated);
  }

  function toggleEffect(id: string) {
    if (chosen.some((effect) => effect.id === id)) {
      change(removeEffect(board, id));
      return;
    }
    const updated = addEffect(board, id);
    if (typeof updated === "string") setMessage(updated);
    else change(updated);
  }

  function togglePlaced({ key }: PlanStep) {
    onChange({
      ...board,
      placed: isDone
        ? placed.filter((other) => other !== key)
        : [...placed, key],
    });
    setSelected(isDone ? key : null);
    setMessage(null);
  }

  function show({ key }: PlanStep) {
    setSelected(key);
    setView(0);
  }

  const pots = new Map(
    chosen.flatMap(({ id, pots: own }) => {
      const effect = getEffect(id);
      return own.map(
        (pot, index) =>
          [
            pot,
            {
              label: `${effect?.pots[index].name} ${formatValue("pot", plan.pots[pot].ohms)}`,
              isPlaced: placed.includes(`${id}:P${index + 1}`),
            },
          ] as const,
      );
    }),
  );
  const potCount = effects.reduce(
    (sum, { id, pots: own }) =>
      sum + (chosen.some((effect) => effect.id === id) ? own.length : 0),
    0,
  );

  return (
    <div
      className="pedal-screen pedal-screen-compact"
      style={highlight({ color: DESIGN_COLOR })}
    >
      <BackButton onClick={onBack}>Eigene Pedale</BackButton>
      <div className="pedal-intro">
        <h1 className="pedal-heading pedal-heading-medium">
          Effekte aufs ProtoBoard
        </h1>
        <p className="pedal-text">
          Tippe einen oder mehrere Effekte an. Der Ton läuft in der Reihenfolge
          hindurch, in der du sie antippst.
        </p>
      </div>

      <div className="effect-choices" role="group" aria-label="Effekte">
        {effects.map(({ id, name, description, color, pots: own }) => {
          const place = chosen.findIndex((effect) => effect.id === id);
          return (
            <button
              key={id}
              type="button"
              className="effect-choice"
              style={{ "--effect-color": color } as CSSProperties}
              aria-pressed={place >= 0}
              onClick={() => toggleEffect(id)}
            >
              <span className="effect-choice-name">
                {place >= 0 && (
                  <span className="effect-number">{place + 1}</span>
                )}
                {name}
              </span>
              <span className="pedal-caption">{description}</span>
              <span className="pedal-caption">
                {own.length === 0
                  ? "Ohne Poti"
                  : own.length === 1
                    ? "1 Poti"
                    : `${own.length} Potis`}
              </span>
            </button>
          );
        })}
      </div>
      <p className="pedal-text-small" role="status">
        {message && <strong>{message} </strong>}
        {potCount} von 6 Potis belegt.
      </p>

      <section className="pedal-card simulation-card">
        {chosen.length > 0 && (
          <ChipGroup
            label="Was willst du sehen?"
            options={views}
            selected={view}
            onSelect={setView}
          />
        )}
        <ProtoBoard
          parts={plan.parts}
          names={plan.names}
          placed={new Set(done.flatMap(({ part }) => part?.id ?? []))}
          current={step?.part?.id}
          currentPot={step?.pot ?? null}
          pots={pots}
          zones={chosen.flatMap(({ id, board: own, column }, index) => {
            const effect = getEffect(id);
            return effect
              ? [
                  {
                    name: `${index + 1} ${effect.name}`,
                    color: effect.color,
                    board: own,
                    column,
                    width: effect.block.width,
                  },
                ]
              : [];
          })}
          highlight={path ? { color: path.color, ...checks[path.id] } : null}
          onPart={(id) => {
            const tapped = steps.find(({ part }) => part?.id === id);
            if (tapped) show(tapped);
          }}
        />
        <p className="pedal-caption">
          {chosen.length === 0
            ? "So sieht das leere ProtoBoard aus. Der Eingang ist rechts, der Ausgang links."
            : path
              ? `Hell ist alles, was zu ${path.label} gehört.`
              : "Durchsichtig heißt: Hier kommt das Teil noch hin. Tippe es an."}
        </p>
        {steps.length > 0 && (
          <>
            <ProgressBar step={done.length} total={steps.length + 1} />
            <p className="pedal-step-count">
              {done.length} von {steps.length} gesteckt
            </p>
          </>
        )}
        {step && (
          <StepDetails
            step={step}
            isFirst={done.length === 0}
            isDone={isDone}
            isNext={step === next}
            onToggle={() => togglePlaced(step)}
            onNext={() => setSelected(null)}
          />
        )}
        {steps.length > 0 && !step && (
          <p className="pedal-text">
            Alles gesteckt. Mach jetzt die Messungen weiter unten.
          </p>
        )}
      </section>

      {chosen.length > 0 && (
        <>
          <section className="pedal-card simulation-card">
            <h2 className="pedal-heading-small">Läuft alles durch?</h2>
            <p className="pedal-text-small">
              Geprüft wird, was du als gesteckt abgehakt hast.
            </p>
            {PATHS.map(({ id, label, color, good }) => (
              <PathRow
                key={id}
                label={label}
                color={color}
                good={good}
                check={checks[id]}
                onShow={show}
              />
            ))}
          </section>
          <PlanCheck key={chosen.map(({ id }) => id).join()} plan={plan} />
          <button
            type="button"
            className="pedal-card pedal-section"
            onClick={() =>
              onCreate({
                id: `design-${Date.now()}`,
                name: chosen
                  .map(({ id }) => getEffect(id)?.name)
                  .join(" + ")
                  .slice(0, 40),
                parts: plan.parts,
                pots: plan.pots,
                step: 0,
              })
            }
          >
            <span className="pedal-section-body">
              <span className="pedal-label">Anhören und umbauen</span>
              <span className="pedal-caption">
                Kopiert den Aufbau in ein eigenes Pedal
              </span>
            </span>
            <IconChevronRight />
          </button>
          <section className="pedal-card simulation-card">
            <h2 className="pedal-heading-small">
              Woher die Schaltungen kommen
            </h2>
            <ul className="guide-parts">
              {chosen.map(({ id }) => (
                <li key={id}>
                  <span>{getEffect(id)?.name}</span>
                  <span className="pedal-caption">{getEffect(id)?.note}</span>
                </li>
              ))}
            </ul>
          </section>
          <button
            type="button"
            className="pedal-button-secondary"
            onClick={() => {
              if (isClearing) change(EMPTY_BOARD);
              setIsClearing(!isClearing);
            }}
          >
            {isClearing ? "Wirklich alles entfernen?" : "Board leeren"}
          </button>
        </>
      )}
      <p className="pedal-caption">
        Eigene Zeichnung nach der Bauanleitung von PedalPCB vom 23.09.2021. Die
        Farbe der Platine kann anders sein. PedalPCB und ProtoBoard gehören
        ihren Inhabern, diese App ist nicht mit ihnen verbunden.
      </p>
    </div>
  );
}

type StepDetailsProps = {
  step: PlanStep;
  isFirst: boolean;
  isDone: boolean;
  isNext: boolean;
  onToggle: () => void;
  onNext: () => void;
};

function StepDetails({
  step,
  isFirst,
  isDone,
  isNext,
  onToggle,
  onNext,
}: StepDetailsProps) {
  const { title, places, hint, effect } = step;
  return (
    <>
      {isFirst && (
        <p className="pedal-text-small">
          Ziehe zuerst das Netzteil ab und stelle das ProtoBoard auf OFF.
        </p>
      )}
      <div aria-live="polite">
        <p className="pedal-caption">
          {isDone ? "Schon gesteckt" : isNext ? "Als Nächstes" : "Ausgewählt"}
          {effect && ` · ${effect.name}`}
        </p>
        <h2 className="pedal-label-large">{title}</h2>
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
      <div className="design-actions">
        {!isNext && (
          <button
            type="button"
            className="pedal-button-secondary"
            onClick={onNext}
          >
            Zum nächsten Teil
          </button>
        )}
        <button
          type="button"
          className={isDone ? "pedal-button-secondary" : "pedal-button-primary"}
          onClick={onToggle}
        >
          {isDone ? "Wieder herausziehen" : "Gesteckt"}
        </button>
      </div>
    </>
  );
}

/** The holes are what tells wires apart. */
const describe = ({ title, part, places }: PlanStep) =>
  part?.type === "wire"
    ? `${title}, ${places.map(({ label, place }) => `${label}: ${place}`).join(", ")}`
    : title;

type PathRowProps = {
  label: string;
  color: string;
  good: string;
  check: PathCheck;
  onShow: (step: PlanStep) => void;
};

function PathRow({ label, color, good, check, onShow }: PathRowProps) {
  const { done, total, gap } = check;
  return (
    <div
      className="path-check"
      style={{ "--path-color": color } as CSSProperties}
    >
      <div className="pedal-row">
        <h3 className="path-name">{label}</h3>
        {gap ? (
          <span className="pedal-step-count">
            {done} von {total}
          </span>
        ) : (
          <IconCheck />
        )}
      </div>
      <progress
        value={total === 0 ? 1 : done}
        max={Math.max(total, 1)}
        aria-label={`${label}: verbundene Punkte`}
      />
      <p className="pedal-text-small">
        {!gap
          ? total === 0
            ? "Diese Schaltung braucht das nicht."
            : good
          : `${gap.after ? `Unterbrochen nach ${gap.after}. ` : ""}Es fehlt: ${describe(gap.step)}.`}
      </p>
      {gap && (
        <button
          type="button"
          className="pedal-chip"
          onClick={() => onShow(gap.step)}
        >
          Auf dem Board zeigen
        </button>
      )}
    </div>
  );
}

type PlanResult = {
  levels: SignalLevel[];
  problems: Problem[];
  points: { label: string; volts: number }[];
};

const formatVolts = (volts: number) =>
  `${volts.toLocaleString("de-DE", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} V`;

/** Calculates the finished board. Keyed by the effects. */
function PlanCheck({ plan }: { plan: Plan }) {
  const [result, setResult] = useState<PlanResult | "busy" | "failed">("busy");

  useEffect(() => {
    const run = calculate(plan);
    let frame = requestAnimationFrame(work);
    function work() {
      const end = performance.now() + MILLISECONDS_PER_FRAME;
      try {
        while (performance.now() < end) {
          const { done, value } = run.next();
          if (done) {
            setResult(value);
            return;
          }
        }
      } catch {
        setResult("failed");
        return;
      }
      frame = requestAnimationFrame(work);
    }
    return () => cancelAnimationFrame(frame);
  }, [plan]);

  if (typeof result === "string") {
    return (
      <section className="pedal-card simulation-card" aria-busy>
        <h2 className="pedal-heading-small">Der fertige Aufbau</h2>
        <p className="pedal-caption" role="status">
          {result === "busy"
            ? "Rechnet …"
            : "Dieser Aufbau konnte nicht berechnet werden."}
        </p>
      </section>
    );
  }
  const { levels, problems, points } = result;
  const isPassing = levels.every(({ isAudible }) => isAudible);
  return (
    <>
      <section className="pedal-card simulation-card">
        <h2 className="pedal-heading-small">Der fertige Aufbau</h2>
        <p className="pedal-text-small" role="status">
          {isPassing
            ? "Berechnet: Ein Testton kommt durch alle Effekte bis zum Ausgang."
            : "Berechnet: Der Testton kommt nicht bis zum Ausgang."}
        </p>
        <dl className="part-dialog-properties">
          <div>
            <dt>Eingang</dt>
            <dd>100 mV</dd>
          </div>
          {levels.map(({ effect, volts }) => (
            <div key={effect.id}>
              <dt>nach {effect.name}</dt>
              <dd>{volts < 1e-3 ? "unter 1" : Math.round(volts * 1000)} mV</dd>
            </div>
          ))}
        </dl>
        <p className="pedal-caption">
          440 Hz, alle Potis auf der Mitte. Vor einem Fuzz ist die Spannung
          immer klein, weil es viel Strom zieht.
        </p>
        {problems.map(({ text }) => (
          <div key={text} className="pedal-warning">
            <IconWarning />
            <span>{text}</span>
          </div>
        ))}
      </section>
      <section className="pedal-card simulation-card">
        <h2 className="pedal-heading-small">Am echten Board nachmessen</h2>
        <p className="pedal-text-small">
          Die App sieht dein Board nicht. Mit einem Multimeter findest du
          Fehler, die sie nicht kennen kann.
        </p>
        <h3 className="pedal-label">Ohne Strom, auf Durchgang</h3>
        <ol className="guide-checks">
          <li>Zwischen 9 V und GND darf es nicht dauerhaft piepen.</li>
          <li>
            Jede benutzte Stromschiene muss ganz links und ganz rechts Durchgang
            haben. Bei manchen Steckbrettern ist sie in der Mitte getrennt, dann
            brauchst du dort eine Brücke.
          </li>
          <li>
            Zwischen GND und jeder benutzten Minus-Schiene muss es piepen.
          </li>
        </ol>
        <h3 className="pedal-label">Mit Strom, gegen GND</h3>
        <dl className="part-dialog-properties">
          {points.map(({ label, volts }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{formatVolts(volts)}</dd>
            </div>
          ))}
        </dl>
        <p className="pedal-caption">
          Berechnet für 9 V ohne Signal, Potis auf der Mitte. Bis etwa 20 %
          Abweichung ist normal, beim Fuzz auch mehr. Ist ein Wert ganz anders,
          schalte aus und prüfe die Teile darum herum.
          {plan.outputs.some(({ effect }) => effect.isMoving) &&
            " Beim Tremolo schwanken die Spannungen im Takt, deshalb steht hier nur sein Verstärker Q1."}
        </p>
      </section>
    </>
  );
}

/** Legs of the oscillator would have no fixed voltage. */
function isSteady(effect: Effect | undefined, name: string) {
  return !effect?.isMoving || name === "Q1";
}

function* calculate(plan: Plan): Generator<undefined, PlanResult> {
  const { parts, names, fullNames, effectOf } = plan;
  const circuit = buildCircuit(plan, fullNames);
  yield;
  if (circuit.problems.some(({ isError }) => isError)) {
    return { levels: [], problems: circuit.problems, points: [] };
  }
  const rest = checkAtRest(circuit, parts, fullNames);
  yield;
  const at = (leg: string) =>
    rest.voltages[circuit.nodes.get(stripOf(leg)) ?? 0] ?? 0;
  const points = [
    { label: "Stift 9 V", volts: at("9 V") },
    ...(parts.some(({ legs }) => legs.includes("4,5 V"))
      ? [{ label: "Stift 4,5 V", volts: at("4,5 V") }]
      : []),
    ...parts.flatMap(({ id, type, legs }) => {
      const name = fullNames.get(id) ?? "";
      const isTransistor = type === "npn" || type === "pnp";
      if (!isSteady(effectOf.get(id), names.get(id) ?? "")) return [];
      const pins = isTransistor
        ? [
            { pin: "C", leg: legs[2] },
            { pin: "E", leg: legs[0] },
          ]
        : type === "opamp"
          ? [
              { pin: "8", leg: legs[7] },
              { pin: "1", leg: legs[0] },
              { pin: "7", leg: legs[6] },
            ]
          : [];
      return pins.map(({ pin, leg }) => ({
        label: `${name}, Bein ${pin}`,
        volts: at(leg),
      }));
    }),
  ];
  const levels = yield* measureSignal(circuit.netlist, circuit.nodes, plan);
  return { levels, problems: [...circuit.problems, ...rest.problems], points };
}
