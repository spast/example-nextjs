import { getWiring, listPowerWires, listWires } from "@/config/wiring";

type Props = {
  pedalId: string;
};

const COLUMNS = ["A", "B", "C"];
const INPUT = "#5fbf6a";
const OUTPUT = "#4ea3e0";
const PLUS = "#e0533f";
const LED = "#e8b93c";

/** Jacks, power and footswitch, seen from the side with the lugs. */
export function WiringPlan({ pedalId }: Props) {
  const wiring = getWiring(pedalId);
  if (!wiring) return null;
  const { stages, plus, hasLedPad, isProtected } = wiring;

  return (
    <section className="pedal-card wiring">
      <div className="pedal-intro">
        <h2 className="pedal-heading-small">Buchsen, Strom und Fußschalter</h2>
        <p className="pedal-text-small">
          Übliche Verdrahtung für True Bypass, von der Lötseite gesehen. Alle
          Massezeichen gehören zusammen.
        </p>
      </div>
      {stages.map(({ name, input, output }, index) => (
        <div key={input} className="wiring-stage">
          {name && <h3 className="pedal-label">{name}</h3>}
          <svg viewBox="0 0 320 218" aria-hidden="true">
            <rect
              className="wiring-board"
              x="60"
              y="6"
              width="200"
              height="34"
            />
            <text x="160" y="20">
              Platine
            </text>
            <Pad x={90} label={input} color={INPUT} />
            <Pad x={160} label={output} color={OUTPUT} />
            <Pad
              x={230}
              label={hasLedPad ? "LED +" : `${plus}, 4,7 kΩ`}
              color={LED}
            />

            <rect
              className="wiring-switch"
              x="84"
              y="86"
              width="152"
              height="96"
            />
            {COLUMNS.map((column, i) =>
              [1, 2, 3].map((row) => (
                <g key={column + row}>
                  <rect
                    className="wiring-lug"
                    x={100 + i * 50}
                    y={70 + row * 30 - 4}
                    width="20"
                    height="8"
                    rx="2"
                  />
                  <text
                    className="wiring-lug-name"
                    x={110 + i * 50}
                    y={70 + row * 30 + 14}
                  >
                    {column + row}
                  </text>
                </g>
              )),
            )}

            <path stroke={INPUT} d="M90 40V62H110V96" />
            <path stroke={OUTPUT} d="M160 40V96" />
            <path stroke={LED} d="M230 40V56H285V70" />
            <path stroke={INPUT} d="M46 130H100" />
            <path stroke={OUTPUT} d="M160 126V118H264V186" />
            <path stroke="#c9c4bd" d="M120 160H150" />
            <path stroke={LED} d="M285 92V130H220" />
            <path stroke="#8c857d" d="M220 100H250" />
            <Ground x={250} y={100} />

            <circle className="wiring-led" cx="285" cy="81" r="11" />
            <text x="285" y="85" className="wiring-led-text">
              LED
            </text>
            <End
              x={24}
              y={130}
              lines={
                index === 0 ? ["Eingang", "Spitze"] : ["von", "Schalter 1"]
              }
            />
            <End
              x={278}
              y={200}
              lines={
                index === stages.length - 1
                  ? ["Ausgang", "Spitze"]
                  : ["zu", "Schalter 2"]
              }
            />
          </svg>
          <WireList wires={listWires(wiring, index)} />
        </div>
      ))}
      <div className="wiring-stage">
        <h3 className="pedal-label">Strom und Masse</h3>
        <svg viewBox="0 0 320 112" aria-hidden="true">
          <circle className="wiring-jack" cx="46" cy="42" r="24" />
          <circle className="wiring-pin" cx="46" cy="42" r="6" />
          <text x="46" y="84">
            DC-Buchse
          </text>
          <path stroke={PLUS} d="M46 18V8H200V28" />
          {!isProtected && (
            <g transform="translate(120 8)">
              <rect
                x="-14"
                y="-5"
                width="28"
                height="10"
                rx="2"
                fill="#e0955a"
              />
              <rect x="6" y="-5" width="3" height="10" fill="#16130f" />
            </g>
          )}
          <path stroke="#8c857d" d="M46 42H100" />
          <Ground x={100} y={42} />
          <rect
            className="wiring-board"
            x="170"
            y="28"
            width="130"
            height="30"
          />
          <text x="200" y="47">
            {plus}
          </text>
          <text x="270" y="47">
            GND
          </text>
          <path stroke="#8c857d" d="M270 58V78" />
          <Ground x={270} y={78} isDown />
        </svg>
        <WireList wires={listPowerWires(wiring)} />
      </div>
      <p className="pedal-caption">
        Welche drei Fahnen zusammengehören, unterscheidet sich je nach Schalter.
        Miss es vor dem Löten mit dem Durchgangsprüfer nach: A2 muss je nach
        Stellung mit A1 oder A3 verbunden sein. Eigene Zeichnung, nicht
        nachgebaut.
      </p>
    </section>
  );
}

function Pad({ x, label, color }: { x: number; label: string; color: string }) {
  return (
    <>
      <circle cx={x} cy="40" r="4" fill={color} />
      <text x={x} y="33" className="wiring-pad-name">
        {label}
      </text>
    </>
  );
}

function End({ x, y, lines }: { x: number; y: number; lines: string[] }) {
  return (
    <>
      <rect
        className="wiring-end"
        x={x - 24}
        y={y - 14}
        width="50"
        height="28"
        rx="6"
      />
      {lines.map((line, index) => (
        <text key={line} x={x + 1} y={y - 2 + index * 11}>
          {line}
        </text>
      ))}
    </>
  );
}

function Ground({ x, y, isDown }: { x: number; y: number; isDown?: boolean }) {
  return (
    <path
      className="wiring-ground"
      transform={`translate(${x} ${y}) rotate(${isDown ? 90 : 0})`}
      d="M0 -8V8M4 -5V5M8 -2V2"
    />
  );
}

function WireList({ wires }: { wires: [from: string, to: string][] }) {
  return (
    <ul className="wiring-list">
      {wires.map(([from, to]) => (
        <li key={from + to}>
          <span>{from}</span>
          <span aria-label="an">→</span>
          <span>{to}</span>
        </li>
      ))}
    </ul>
  );
}
