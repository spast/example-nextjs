import type { Program } from "@/config/programs";

const POSITIONS = ["oben", "Mitte", "unten"];

type Props = {
  program: Program;
};

/** What each control does, laid out like on the pedal. */
export function ProgramPanel({
  program: { name, knobs, switches, footswitches },
}: Props) {
  return (
    <ul className="program-panel" aria-label={`Belegung von ${name}`}>
      {knobs.map((knob, index) => (
        <li key={index} className={knob ? undefined : "program-unused"}>
          <span
            className="program-knob"
            role="img"
            aria-label={`Regler ${index + 1}`}
          >
            {index + 1}
          </span>
          {knob ? (
            <>
              <span className="program-control-name">{knob.label}</span>
              {knob.hint && <span className="program-hint">{knob.hint}</span>}
            </>
          ) : (
            "frei"
          )}
        </li>
      ))}
      {switches.map((item, index) => (
        <li key={index} className={item ? undefined : "program-unused"}>
          <span className="program-hint">Schalter {index + 1}</span>
          {item ? (
            <>
              <span className="program-control-name">{item.label}</span>
              <dl className="program-positions">
                {item.positions.map((effect, position) => (
                  <div key={position}>
                    <dt>{POSITIONS[position]}</dt>
                    <dd>{effect}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            "frei"
          )}
        </li>
      ))}
      <li className="program-footswitches">
        {footswitches.map((effect, index) => (
          <span key={index}>
            <span className="program-hint">
              Fußtaster {index === 0 ? "links" : "rechts"}
            </span>
            <br />
            {effect}
          </span>
        ))}
      </li>
    </ul>
  );
}
