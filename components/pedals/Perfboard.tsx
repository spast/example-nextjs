import { useEffect, useRef } from "react";
import { BAND_COLORS } from "@/components/pedals/bandColors";
import { getBands, getCode } from "@/config/layouts/parts";
import { formatPartValue, isTerminal } from "@/config/layouts";
import {
  type Board,
  FOOTPRINTS,
  type Kind,
  parseValue,
  type PlacedPart,
  type Point,
} from "@/lib/layouts";

/** Distance between two holes. */
const PITCH = 10;
const SIDE = 14;

const WIRE_COLORS = ["#4ea3e0", "#5fbf6a", "#e07b39", "#b07be0", "#e8d03c"];
/** Terminals that are not for a pot or a switch. */
const TERMINAL_COLORS: Record<string, string> = {
  GND: "#8c857d",
  "+9 V": "#e0533f",
  IN: "#5fbf6a",
  OUT: "#4ea3e0",
};

export type BoardSide = "parts" | "solder";

type Props = {
  board: Board;
  side: BoardSide;
  /** Names of the parts in place. */
  installed: Set<string>;
  hasBoard: boolean;
  /** Names of the parts that stand out. */
  marked?: Set<string>;
  onOpen?: (part: string) => void;
};

/** One of our own boards. Every part is also in the parts list. */
export function Perfboard({
  board: { columns, rows, parts, traces, wires },
  side,
  installed,
  hasBoard,
  marked,
  onOpen,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const isSolderSide = side === "solder";
  const toX = (column: number) =>
    SIDE + (isSolderSide ? columns - 1 - column : column) * PITCH + PITCH / 2;
  // Room for the names of the terminals and the numbers of the holes.
  const roomAt = (row: number) =>
    Math.max(
      16,
      ...parts
        .filter((part) => isTerminal(part) && part.at[1] === row)
        .flatMap(({ pins }) => pins.map(({ label }) => 14 + label.length * 4)),
    );
  const [above, below] = [roomAt(0), roomAt(rows - 1)];
  const toY = (row: number) => above + row * PITCH + PITCH / 2;
  const width = columns * PITCH + 2 * SIDE;
  const height = rows * PITCH + above + below;

  const markedColumn = parts.find(({ name }) => marked?.has(name))?.pins[0]
    .hole[0];
  useEffect(() => {
    const element = scroller.current;
    if (!element || markedColumn === undefined) return;
    const column = isSolderSide ? columns - 1 - markedColumn : markedColumn;
    element.scrollTo({
      left: (column / columns) * element.scrollWidth - element.clientWidth / 2,
    });
  }, [markedColumn, isSolderSide, columns]);

  const holes = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) => {
      const [x, y] = [toX(column), toY(row)];
      return `M${x - 1.6} ${y}a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0`;
    }).join(""),
  ).join("");

  return (
    <div ref={scroller} className="board-scroller">
      <svg
        className="perfboard"
        viewBox={`0 0 ${width} ${height}`}
        style={{ minWidth: `${width * 1.35}px` }}
        aria-hidden="true"
      >
        <g
          className={hasBoard ? "board-installed" : "board-missing"}
          onClick={() => onOpen?.("board")}
        >
          <rect
            className="perfboard-body"
            x={SIDE}
            y={above}
            width={columns * PITCH}
            height={rows * PITCH}
            rx="2"
          />
          <path
            className={isSolderSide ? "perfboard-copper" : "perfboard-holes"}
            d={holes}
          />
        </g>
        <g className="perfboard-print">
          {Array.from({ length: rows }, (_, row) =>
            [SIDE / 2, width - SIDE / 2].map((x) => (
              <text key={`${row}-${x}`} x={x} y={toY(row) + 2}>
                {String.fromCharCode(65 + row)}
              </text>
            )),
          )}
          {Array.from({ length: columns }, (_, column) => column)
            .filter((column) => column === 0 || (column + 1) % 5 === 0)
            .flatMap((column) =>
              // Above or below, where no terminal is.
              [0, rows - 1]
                .filter(
                  (row) =>
                    !parts.some((part) =>
                      part.pins.some(
                        ({ hole }) => hole[0] === column && hole[1] === row,
                      ),
                    ),
                )
                .slice(0, 1)
                .map((row) => (
                  <text
                    key={column}
                    x={toX(column)}
                    y={row === 0 ? above - 4 : height - below + 9}
                  >
                    {column + 1}
                  </text>
                )),
            )}
        </g>
        {isSolderSide && (
          <>
            <g className="perfboard-traces">
              {traces.map(({ points }, index) => (
                <path
                  key={index}
                  d={`M${points.map(([x, y]) => `${toX(x)} ${toY(y)}`).join("L")}`}
                />
              ))}
            </g>
            {wires.map(({ from, to }, index) => (
              <InsulatedWire
                key={index}
                from={[toX(from[0]), toY(from[1])]}
                to={[toX(to[0]), toY(to[1])]}
                number={index + 1}
                color={WIRE_COLORS[index % WIRE_COLORS.length]}
              />
            ))}
          </>
        )}
        {parts.map((part) => {
          const ends = part.pins.map(
            ({ hole }): Point => [toX(hole[0]), toY(hole[1])],
          );
          if (isTerminal(part)) {
            return (
              <Terminal
                key={part.name}
                part={part}
                ends={ends}
                isTop={part.at[1] === 0}
                isMarked={marked?.has(part.name) ?? false}
                onOpen={onOpen}
              />
            );
          }
          if (isSolderSide) {
            return (
              <g key={part.name} className="perfboard-joints">
                {ends.map(([x, y], index) => (
                  <circle key={index} cx={x} cy={y} r="2.7" />
                ))}
              </g>
            );
          }
          return (
            <g
              key={part.name}
              className={[
                "build-part",
                installed.has(part.name) && "build-part-installed",
                marked?.has(part.name) && "perfboard-marked",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onOpen?.(part.name)}
            >
              <g className="board-part">
                <PartShape part={part} ends={ends} toX={toX} toY={toY} />
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function InsulatedWire({
  from: [x1, y1],
  to: [x2, y2],
  number,
  color,
}: {
  from: Point;
  to: Point;
  number: number;
  color: string;
}) {
  // A slight bend keeps wires apart that share a line.
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  const bend = Math.min(9, length / 5) * (number % 2 ? 1 : -1);
  const [mx, my] = [
    (x1 + x2) / 2 - ((y2 - y1) / length) * bend,
    (y1 + y2) / 2 + ((x2 - x1) / length) * bend,
  ];
  const [tx, ty] = [(x1 + x2 + 2 * mx) / 4, (y1 + y2 + 2 * my) / 4];
  return (
    <g className="perfboard-wire">
      <path d={`M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}`} stroke={color} />
      <circle cx={tx} cy={ty} r="4" fill={color} />
      <text x={tx} y={ty + 2}>
        {number}
      </text>
    </g>
  );
}

function Terminal({
  part: { name, pins },
  ends,
  isTop,
  isMarked,
  onOpen,
}: {
  part: PlacedPart;
  ends: Point[];
  isTop: boolean;
  isMarked: boolean;
  onOpen?: (part: string) => void;
}) {
  return (
    <g
      className={
        isMarked ? "perfboard-terminal perfboard-marked" : "perfboard-terminal"
      }
      onClick={() => onOpen?.(name)}
    >
      {ends.map(([x, y], index) => {
        const { label } = pins[index];
        const color = TERMINAL_COLORS[label] ?? "var(--pedal-highlight)";
        const edge = isTop ? y - PITCH / 2 - 5 : y + PITCH / 2 + 5;
        return (
          <g key={label}>
            <path d={`M${x} ${y}V${edge}`} stroke={color} />
            <circle cx={x} cy={y} r="2.8" fill={color} />
            <text
              transform={`translate(${x + 2.2} ${isTop ? edge - 2 : edge + 2}) rotate(-90)`}
              textAnchor={isTop ? "start" : "end"}
            >
              {label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

const KIND_OF: Partial<Record<PlacedPart["footprint"], Kind>> = {
  res: "res",
  ceramic: "cap",
  film: "cap",
  filmLarge: "cap",
  elko: "elko",
  ind: "ind",
};

function PartShape({
  part,
  ends,
  toX,
  toY,
}: {
  part: PlacedPart;
  ends: Point[];
  toX: (column: number) => number;
  toY: (row: number) => number;
}) {
  const { name, footprint, value, at, quarters } = part;
  const origin = `translate(${toX(at[0])} ${toY(at[1])}) rotate(${quarters * 90})`;
  const legs = ends.map(([x, y], index) => (
    <circle key={index} className="breadboard-leg" cx={x} cy={y} r="1.6" />
  ));

  if (footprint === "dip8" || footprint === "dip16") {
    const { right } = FOOTPRINTS[footprint];
    const width = right * PITCH + 8;
    const isUpsideDown = quarters === 2 || quarters === 3;
    return (
      <>
        {legs}
        <g transform={origin}>
          <rect
            className="perfboard-chip"
            x="-4"
            y="-27"
            width={width}
            height="24"
            rx="2"
          />
          <path className="breadboard-notch" d="M-4 -18a3 3 0 0 1 0 6" />
          <circle className="perfboard-pin-one" cy="-6" r="1.2" />
          <g
            transform={`translate(${width / 2 - 3} -15)${isUpsideDown ? " rotate(180)" : ""}`}
          >
            <text className="breadboard-chip-text" y="-1">
              {name}
            </text>
            <text className="perfboard-chip-type" y="6.5">
              {value}
            </text>
          </g>
        </g>
      </>
    );
  }
  if (footprint === "to92" || footprint === "trim") {
    const text = (
      <text
        className="breadboard-chip-text"
        transform={`translate(10 -5) rotate(${quarters === 2 ? 180 : 0})`}
        y="2"
      >
        {name === "BALANCE" || name === "NULL" || name === "BIAS"
          ? name.slice(0, 4)
          : name}
      </text>
    );
    return (
      <>
        <g transform={origin}>
          {footprint === "to92" ? (
            <path className="perfboard-chip" d="M-2 2.5V-4Q10 -20 22 -4V2.5Z" />
          ) : (
            <rect
              className="perfboard-trimmer"
              x="-5"
              y="-13"
              width="30"
              height="16"
              rx="1.5"
            />
          )}
          {text}
        </g>
        {legs}
      </>
    );
  }

  const [[x1, y1], [x2, y2]] = ends;
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const isFlipped = Math.abs(angle) > 90 || angle === 90;
  const kind = KIND_OF[footprint];
  const half = footprint === "res" ? 12 : footprint.startsWith("diode") ? 8 : 9;
  const bands = footprint === "res" ? getBands(parseValue(value)) : [];
  const text =
    kind === "cap"
      ? getCode(parseValue(value))
      : kind
        ? formatPartValue({ kind, value })
        : value;
  return (
    <>
      <path className="breadboard-lead" d={`M${x1} ${y1}L${x2} ${y2}`} />
      {legs}
      <g
        transform={`translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${angle})`}
      >
        {footprint === "res" && (
          <>
            <rect
              x={-half}
              y="-3.8"
              width={half * 2}
              height="7.6"
              rx="3"
              fill="#d9b98a"
            />
            {[...bands, "Gold"].map((band, index) => (
              <rect
                key={index}
                x={[-9.5, -7, -4.5, 8][index]}
                y="-3.8"
                width="1.6"
                height="7.6"
                fill={BAND_COLORS[band]}
              />
            ))}
          </>
        )}
        {kind === "cap" && (
          <rect
            x="-11"
            y={footprint === "filmLarge" ? -4 : -3.8}
            width="22"
            height={footprint === "filmLarge" ? 14 : 7.6}
            rx={footprint === "ceramic" ? 3.8 : 1.2}
            fill={footprint === "ceramic" ? "#d99a4e" : "#d06a5f"}
          />
        )}
        {kind === "elko" && (
          <>
            <circle r="11" fill="#7d9fd0" />
            <path d="M8 -7.55A11 11 0 0 1 8 7.55Z" fill="#e8eef7" />
            <text className="perfboard-plus" x="-8" y="-5">
              +
            </text>
          </>
        )}
        {kind === "ind" && <circle r="13" fill="#4f7a5c" />}
        {footprint.startsWith("diode") && (
          <>
            <rect
              x={-half}
              y="-3.2"
              width={half * 2}
              height="6.4"
              rx="1.5"
              fill="#e0955a"
            />
            <rect
              x={half - 3.6}
              y="-3.2"
              width="2"
              height="6.4"
              fill="#16130f"
            />
          </>
        )}
        <g transform={isFlipped ? "rotate(180)" : undefined}>
          <text
            className="breadboard-name"
            x={footprint === "res" ? (isFlipped ? -2 : 2) : 0}
            y={kind === "elko" || kind === "ind" ? -0.5 : 2}
          >
            {name}
          </text>
          {(kind === "elko" || kind === "ind") && (
            <text className="perfboard-value" y="5.5">
              {text}
            </text>
          )}
        </g>
      </g>
      <path className="breadboard-hit-line" d={`M${x1} ${y1}L${x2} ${y2}`} />
    </>
  );
}
