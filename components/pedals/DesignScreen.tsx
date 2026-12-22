import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { IconChevronRight } from "@/components/icons/ChevronRight";
import { IconWarning } from "@/components/icons/Warning";
import { BackButton } from "@/components/pedals/BackButton";
import { Breadboard } from "@/components/pedals/Breadboard";
import { highlight } from "@/components/pedals/highlight";
import { ChipGroup } from "@/components/pedals/SimulationControls";
import { ToneComparison } from "@/components/pedals/ToneComparison";
import {
  DESIGN_COLOR,
  formatValue,
  loadBypass,
  partOptions,
  POT_VALUES,
} from "@/config/protoboard";
import {
  buildCircuit,
  checkAtRest,
  type Design,
  isTerminal,
  legLabel,
  legsFrom,
  parseHole,
  type PartType,
  type PlacedPart,
  partNames,
  POTS,
  stripOf,
  terminals,
} from "@/lib/breadboard";

const LOOK = "Auswählen und messen";
const tools = [LOOK, ...partOptions.map(({ label }) => label)];
const TAPERS = [
  { taper: "B", label: "Linear (B)" },
  { taper: "A", label: "Logarithmisch (A)" },
] as const;
const SWITCH_CHOICES = [
  { label: "Links", pin: 1 },
  { label: "Rechts", pin: 3 },
];
const MAX_UNDO = 50;

type Props = {
  design: Design;
  onChange: (design: Design) => void;
  onGuide: () => void;
  onDelete: () => void;
  onBack: () => void;
};

export function DesignScreen({
  design,
  onChange,
  onGuide,
  onDelete,
  onBack,
}: Props) {
  const { name, parts, pots } = design;
  const [tool, setTool] = useState(0);
  const [values, setValues] = useState<
    Partial<Record<PartType, number | string>>
  >({});
  const [board, setBoard] = useState(1);
  const [pending, setPending] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [history, setHistory] = useState<Pick<Design, "parts" | "pots">[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);

  const circuit = useMemo(() => buildCircuit({ parts, pots }), [parts, pots]);
  const hasErrors = circuit.problems.some(({ isError }) => isError);
  const rest = useMemo(
    () => (hasErrors ? null : checkAtRest(circuit, parts)),
    [circuit, hasErrors, parts],
  );
  const problems = [...circuit.problems, ...(rest?.problems ?? [])];
  const isPlayable = !problems.some(({ isError }) => isError);
  // Kept, because the comparison restarts when it changes.
  const change = useMemo(
    () => (isPlayable ? () => circuit.netlist : null),
    [circuit, isPlayable],
  );

  const names = partNames(parts);
  const details = useRef<HTMLElement>(null);

  // Parts can also be chosen in the list further down.
  useEffect(() => {
    if (selectedId !== null) {
      details.current?.scrollIntoView({ block: "nearest" });
    }
  }, [selectedId]);

  const taken = new Set(
    parts
      .flatMap(({ legs }) => legs)
      // The headers have several pins for the rest.
      .filter((leg) => !terminals.includes(leg)),
  );
  const option = tool > 0 ? partOptions[tool - 1] : null;
  const value = option && (values[option.type] ?? option.initial);
  const selected = parts.find(({ id }) => id === selectedId);
  const selectedOption = partOptions.find(
    ({ type }) => type === selected?.type,
  );

  function update(next: Partial<Pick<Design, "parts" | "pots">>) {
    setHistory([...history.slice(1 - MAX_UNDO), { parts, pots }]);
    // The guide would continue at the wrong place.
    onChange({ ...design, ...next, step: 0 });
  }

  function replace(part: PlacedPart) {
    update({ parts: parts.map((old) => (old.id === part.id ? part : old)) });
  }

  function choose(id: number) {
    setSelectedId(id);
    setTool(0);
    setPending([]);
    setMessage(null);
    const hole = parts
      .find((part) => part.id === id)
      ?.legs.map(parseHole)
      .find((leg) => leg !== null);
    if (hole) setBoard(hole.board);
  }

  function chooseTool(index: number) {
    setTool(index);
    setPending([]);
    setSelectedId(null);
    setMessage(null);
  }

  function place(leg: string) {
    setMessage(null);
    if (!option || value === null) {
      setSelectedId(null);
      measure(leg);
      return;
    }
    if (pending.includes(leg)) {
      setPending([]);
      return;
    }
    if (taken.has(leg)) {
      setMessage(`Bei ${legLabel(leg)} steckt schon etwas.`);
      return;
    }
    const legs = option.isRigid
      ? legsFrom(option.type, leg)
      : [...pending, leg];
    if (typeof legs === "string") {
      setMessage(legs);
      return;
    }
    if (legs.some((other) => taken.has(other))) {
      setMessage("Hier sind nicht genug Löcher frei.");
      return;
    }
    if (legs.length < option.legs.length) {
      setPending(legs);
      return;
    }
    const id = Math.max(0, ...parts.map((part) => part.id)) + 1;
    const part = { id, type: option.type, value, legs };
    update({ parts: [...parts, part] });
    setPending([]);
    setMessage(`${option.label} gesteckt.`);
  }

  function measure(leg: string) {
    const node = circuit.nodes.get(stripOf(leg));
    const volts = node === undefined ? undefined : rest?.voltages[node];
    setMessage(
      `${legLabel(leg)}: ${
        volts === undefined
          ? node === undefined
            ? "nicht verbunden"
            : "erst messbar, wenn die Schaltung fertig ist"
          : `${volts.toLocaleString("de-DE", { maximumFractionDigits: 2 })} V, ohne Signal, Regler auf der Mitte${circuit.switches.length > 0 ? ", Schalter links" : ""}`
      }.`,
    );
  }

  function enterHole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = String(new FormData(form).get("hole"))
      .toLowerCase()
      .replace(/\s/g, "");
    const leg = `${board}${text}`;
    if (!parseHole(leg)) {
      setMessage("Dieses Loch gibt es nicht. Beispiele: a12, o+5, u-5.");
      return;
    }
    form.reset();
    place(leg);
  }

  const instruction = option
    ? option.isRigid
      ? `Tippe auf das Loch für Bein ${option.legs[0]}, links.`
      : `Tippe auf das Loch für: ${option.legs[pending.length]}.`
    : "Tippe auf ein Teil, um es zu ändern, oder auf ein Loch, um die Spannung zu messen.";

  return (
    <div
      className="pedal-screen pedal-screen-compact"
      style={highlight({ color: DESIGN_COLOR })}
    >
      <BackButton onClick={onBack}>Eigene Pedale</BackButton>
      <h1 className="pedal-heading pedal-heading-medium">
        {name || "Ohne Namen"}
      </h1>
      <label className="simulation-field">
        <span className="pedal-label">Name</span>
        <input
          className="simulation-select"
          value={name}
          maxLength={40}
          onChange={({ target }) => onChange({ ...design, name: target.value })}
        />
      </label>

      <section className="pedal-card simulation-card">
        <ChipGroup
          label="Was willst du tun?"
          options={tools}
          selected={tool}
          onSelect={chooseTool}
        />
        {option && value !== null && (
          <>
            {option.values.length > 1 && (
              <ValueSelect
                label="Wert"
                type={option.type}
                values={option.values}
                value={value}
                onChange={(next) =>
                  setValues({ ...values, [option.type]: next })
                }
              />
            )}
            <p className="pedal-text-small">{option.hint}</p>
          </>
        )}
        <ChipGroup
          label="Steckbrett"
          options={["Brett 1, oben", "Brett 2, unten"]}
          selected={board - 1}
          onSelect={(index) => setBoard(index + 1)}
        />
        <Breadboard
          board={board}
          parts={parts}
          names={names}
          selected={selectedId}
          pending={pending}
          onHole={place}
          onPart={option ? undefined : choose}
        />
        <p className="pedal-text-small" role="status">
          {message && (
            <>
              <strong>{message}</strong>{" "}
            </>
          )}
          {instruction}
        </p>
        {option?.type === "wire" && (
          <Terminals pending={pending} taken={taken} onTerminal={place} />
        )}
        <form className="design-hole-form" onSubmit={enterHole}>
          <input
            className="simulation-select"
            name="hole"
            aria-label="Loch eingeben"
            placeholder="Loch eingeben, z. B. a12"
            autoCapitalize="off"
            autoComplete="off"
          />
          <button type="submit" className="pedal-chip">
            Los
          </button>
          <button
            type="button"
            className="pedal-chip"
            disabled={history.length === 0}
            onClick={() => {
              const last = history[history.length - 1];
              setHistory(history.slice(0, -1));
              onChange({ ...design, ...last, step: 0 });
              setPending([]);
              setMessage(null);
            }}
          >
            Rückgängig
          </button>
        </form>
      </section>

      {selected && selectedOption && (
        <section ref={details} className="pedal-card simulation-card">
          <h2 className="pedal-heading-small">
            {names.get(selected.id)}: {selectedOption.label}
          </h2>
          <dl className="part-dialog-properties">
            {selected.legs.map((leg, index) => (
              <div key={leg}>
                <dt>{selectedOption.legs[index]}</dt>
                <dd>{legLabel(leg)}</dd>
              </div>
            ))}
          </dl>
          {selectedOption.values.length > 1 && (
            <ValueSelect
              label="Wert"
              type={selected.type}
              values={selectedOption.values}
              value={selected.value}
              onChange={(next) => replace({ ...selected, value: next })}
            />
          )}
          <div className="design-actions">
            {["electrolytic", "diode", "npn", "pnp", "njf", "nmos"].includes(
              selected.type,
            ) && (
              <button
                type="button"
                className="pedal-button-secondary"
                onClick={() =>
                  replace({
                    ...selected,
                    legs: [...selected.legs].reverse(),
                  })
                }
              >
                Umdrehen
              </button>
            )}
            <button
              type="button"
              className="pedal-button-secondary"
              onClick={() => {
                update({ parts: parts.filter((part) => part !== selected) });
                setSelectedId(null);
              }}
            >
              Herausziehen
            </button>
          </div>
        </section>
      )}

      <section className="pedal-card simulation-card">
        <h2 className="pedal-heading-small">Prüfung</h2>
        {problems.length === 0 ? (
          <p className="pedal-text-small">
            Keine Fehler gefunden. Prüfe trotzdem jedes Kabel, bevor du Strom
            anschließt.
          </p>
        ) : (
          problems.map(({ isError, text }) =>
            isError ? (
              <div key={text} className="pedal-warning">
                <IconWarning />
                <span>{text}</span>
              </div>
            ) : (
              <p key={text} className="pedal-text-small">
                {text}
              </p>
            ),
          )
        )}
      </section>

      {circuit.pots.length > 0 && (
        <section className="pedal-card simulation-card">
          <h2 className="pedal-heading-small">Potis</h2>
          {circuit.pots.map((index) => {
            const { ohms, taper } = pots[index];
            const set = (next: Partial<Design["pots"][number]>) =>
              update({
                pots: pots.map((pot, other) =>
                  other === index ? { ...pot, ...next } : pot,
                ),
              });
            return (
              <div key={index} className="design-pot">
                <ValueSelect
                  label={`Poti ${index + 1}`}
                  type="pot"
                  values={POT_VALUES}
                  value={ohms}
                  onChange={(next) => set({ ohms: Number(next) })}
                />
                <label className="simulation-field">
                  <span className="pedal-label">Kennlinie</span>
                  <select
                    className="simulation-select"
                    value={taper}
                    onChange={({ target }) =>
                      set({ taper: target.value === "A" ? "A" : "B" })
                    }
                  >
                    {TAPERS.map((item) => (
                      <option key={item.taper} value={item.taper}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            );
          })}
        </section>
      )}

      {change && (
        <ToneComparison
          title="So klingt es"
          labels={{ before: "Ohne Effekt", after: "Dein Pedal" }}
          reference="der Gitarre ohne Effekt"
          load={loadBypass}
          change={change}
          knobs={circuit.pots.map((index) => ({
            element: `P${index + 1}`,
            label: `Poti ${index + 1}`,
            taper: pots[index].taper,
          }))}
          switches={circuit.switches.map((element) => ({
            element,
            label: `Schalter ${element}`,
            choices: SWITCH_CHOICES,
          }))}
        />
      )}

      <button
        type="button"
        className="pedal-card pedal-section"
        disabled={!isPlayable}
        onClick={onGuide}
      >
        <span className="pedal-section-body">
          <span className="pedal-label">Teileliste und Steckanleitung</span>
          <span className="pedal-caption">
            {isPlayable
              ? "Mit kurzer Erklärung, was jedes Teil macht"
              : "Sobald die Prüfung keine Fehler mehr zeigt"}
          </span>
        </span>
        <IconChevronRight />
      </button>

      {parts.length > 0 && (
        <section className="pedal-card simulation-card">
          <h2 className="pedal-heading-small">Was steckt wo?</h2>
          <ul className="design-parts">
            {parts.map(({ id, type, value: own, legs }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={id === selectedId}
                  onClick={() => choose(id)}
                >
                  <span>
                    {names.get(id)}
                    {type !== "wire" && `, ${formatValue(type, own)}`}
                  </span>
                  <span className="pedal-caption">
                    {legs.length === 2
                      ? legs.map(legLabel).join(" – ")
                      : `ab ${legLabel(legs[0])}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="pedal-caption">
        Berechnet mit typischen Bauteilwerten und genauen Spannungen. Das echte
        ProtoBoard weicht etwas ab, besonders bei 18 V und −9 V unter Last.
        Vergleiche die Beine deiner Transistoren mit dem Datenblatt und höre
        beim ersten Test leise.
      </p>
      <button
        type="button"
        className="pedal-button-secondary"
        onClick={() => (isDeleting ? onDelete() : setIsDeleting(true))}
      >
        {isDeleting ? "Wirklich löschen?" : "Pedal löschen"}
      </button>
    </div>
  );
}

type ValueSelectProps = {
  label: string;
  type: PartType | "pot";
  values: (number | string)[];
  value: number | string;
  onChange: (value: number | string) => void;
};

function ValueSelect({
  label,
  type,
  values,
  value,
  onChange,
}: ValueSelectProps) {
  return (
    <label className="simulation-field">
      <span className="pedal-label">{label}</span>
      <select
        className="simulation-select"
        value={values.indexOf(value)}
        onChange={({ target }) => onChange(values[Number(target.value)])}
      >
        {values.map((item, index) => (
          <option key={item} value={index}>
            {formatValue(type, item)}
          </option>
        ))}
      </select>
    </label>
  );
}

type TerminalsProps = {
  pending: string[];
  taken: Set<string>;
  onTerminal: (terminal: string) => void;
};

/** The headers beside the breadboards. */
function Terminals({ pending, taken, onTerminal }: TerminalsProps) {
  const button = (terminal: string, label: string) => (
    <button
      key={terminal}
      type="button"
      className="pedal-chip"
      aria-label={isTerminal(label) ? label : legLabel(terminal)}
      aria-pressed={pending.includes(terminal)}
      disabled={taken.has(terminal)}
      onClick={() => onTerminal(terminal)}
    >
      {label}
    </button>
  );
  return (
    <div className="simulation-field" role="group" aria-label="Anschlüsse">
      <span className="pedal-label">Oder ein Anschluss des ProtoBoards</span>
      <div className="pedal-chips">
        {terminals.map((terminal) => button(terminal, terminal))}
      </div>
      <div className="design-pot-legs">
        {Array.from({ length: POTS }, (_, index) => index + 1).map((pot) => (
          <div key={pot}>
            <span className="pedal-caption">Poti {pot}</span>
            {[1, 2, 3].map((leg) => button(`P${pot}.${leg}`, `${leg}`))}
          </div>
        ))}
      </div>
      <span className="pedal-caption">
        Bein 2 ist der Schleifer in der Mitte. Als Lautstärkeregler: 3 an das
        Signal, 2 an OUT, 1 an GND.
      </span>
    </div>
  );
}
