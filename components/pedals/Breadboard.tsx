import { type MouseEvent, useEffect, useRef } from "react";
import {
  COLUMNS,
  HEIGHT,
  holeAt,
  holePosition,
  isHole,
  parseHole,
  type PlacedPart,
  stripOf,
} from "@/lib/breadboard";
import { formatValue } from "@/config/protoboard";

/** Distance between two holes. */
export const PITCH = 10;
const WIDTH = (COLUMNS + 1) * PITCH;
const ROW_NAMES = [..."jihgfedcba"];
const ALL_ROWS = ["o+", "o-", ...ROW_NAMES, "u+", "u-"];
const HOLE_SIZE = 3;

const holes = ALL_ROWS.flatMap((row) =>
  Array.from({ length: COLUMNS }, (_, index) => index + 1)
    .filter((column) => isHole(row, column))
    .map((column) => ({ row, column })),
);
// A single path, because there are 830 of them.
const HOLES = holes
  .map((hole) => {
    const { x, y } = position(hole);
    const half = HOLE_SIZE / 2;
    return `M${x - half} ${y - half}h${HOLE_SIZE}v${HOLE_SIZE}h${-HOLE_SIZE}z`;
  })
  .join("");

const WIRE_COLORS = ["#e8b93c", "#4ea3e0", "#5fbf6a", "#e07b39", "#b07be0"];
const TERMINAL_COLORS: Record<string, string> = {
  GND: "#8c857d",
  IN: "#5fbf6a",
  OUT: "#4ea3e0",
};

export type Point = { x: number; y: number };

export function position(hole: { row: string; column: number }): Point {
  const { x, y } = holePosition(hole);
  return { x: x * PITCH, y: y * PITCH };
}

type Props = {
  board: number;
  parts: PlacedPart[];
  /** Names by part id. */
  names: Map<number, string>;
  selected: number | null;
  /** Legs of the part that is being placed. */
  pending: string[];
  onHole?: (hole: string) => void;
  /** Without it, taps on parts go to the holes below. */
  onPart?: (id: number) => void;
};

/** One of the two breadboards. Every part is also in the parts list. */
export function Breadboard({
  board,
  parts,
  names,
  selected,
  pending,
  onHole,
  onPart,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const selectedHole = parts
    .find(({ id }) => id === selected)
    ?.legs.map(parseHole)
    .find((hole) => hole?.board === board);
  const selectedColumn = selectedHole?.column;

  useEffect(() => {
    const element = scroller.current;
    if (!element || selectedColumn === undefined) return;
    const x = (selectedColumn / (COLUMNS + 1)) * element.scrollWidth;
    const margin = 80;
    if (
      x < element.scrollLeft + margin ||
      x > element.scrollLeft + element.clientWidth - margin
    ) {
      element.scrollLeft = x - element.clientWidth / 2;
    }
  }, [selectedColumn]);

  const strips = new Set(pending.map(stripOf));

  function tap({ currentTarget, clientX, clientY }: MouseEvent<SVGSVGElement>) {
    const matrix = currentTarget.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(
      matrix.inverse(),
    );
    const hole = holeAt(board, x / PITCH, y / PITCH);
    if (hole) onHole?.(hole);
  }

  function find(leg: string) {
    const hole = parseHole(leg);
    return hole?.board === board ? position(hole) : null;
  }

  return (
    <div ref={scroller} className="board-scroller">
      <svg
        className={onHole ? "breadboard breadboard-active" : "breadboard"}
        viewBox={`0 -14 ${WIDTH} ${HEIGHT * PITCH + 24}`}
        aria-hidden="true"
        onClick={onHole && tap}
      >
        <BoardFace />
        {holes
          .filter(({ row, column }) =>
            strips.has(stripOf(`${board}${row}${column}`)),
          )
          .map((hole) => {
            const { x, y } = position(hole);
            return (
              <circle
                key={hole.row + hole.column}
                className="breadboard-strip"
                cx={x}
                cy={y}
                r="3.2"
              />
            );
          })}
        {parts.map((part) => {
          const ends = part.legs.map(find);
          if (ends.every((end) => end === null)) return null;
          return (
            <g
              key={part.id}
              className={`breadboard-part ${selected === part.id ? "breadboard-part-selected" : ""}`}
              pointerEvents={onPart ? undefined : "none"}
              onClick={(event) => {
                event.stopPropagation();
                onPart?.(part.id);
              }}
            >
              <PartShape
                part={part}
                ends={ends}
                name={names.get(part.id) ?? ""}
              />
            </g>
          );
        })}
        {pending.map((leg) => {
          const end = find(leg);
          return (
            end && (
              <circle
                key={leg}
                className="breadboard-pending"
                cx={end.x}
                cy={end.y}
                r="4.5"
              />
            )
          );
        })}
      </svg>
    </div>
  );
}

/** The empty board with its print. */
export function BoardFace() {
  return (
    <>
      <rect
        className="breadboard-body"
        y="-14"
        width={WIDTH}
        height={HEIGHT * PITCH + 24}
        rx="4"
      />
      <rect className="breadboard-gap" y="82" width={WIDTH} height="6" />
      {["o+", "o-", "u+", "u-"].map((row) => {
        const { y } = position({ row, column: 1 });
        const isPlus = row[1] === "+";
        return (
          <g
            key={row}
            className={isPlus ? "breadboard-plus" : "breadboard-minus"}
          >
            <path d={`M26 ${isPlus ? y - 5 : y + 5}H614`} />
            {[14, WIDTH - 14].map((x) => (
              <text key={x} x={x} y={y + 2.5}>
                {isPlus ? "+" : "−"}
              </text>
            ))}
          </g>
        );
      })}
      <g className="breadboard-print">
        {ROW_NAMES.map((row) =>
          [3, WIDTH - 3].map((x) => (
            <text
              key={`${row}${x}`}
              x={x}
              y={position({ row, column: 1 }).y + 2}
            >
              {row}
            </text>
          )),
        )}
        {Array.from({ length: COLUMNS }, (_, index) => index + 1)
          .filter((column) => column === 1 || column % 5 === 0)
          .flatMap((column) =>
            [23, 150].map((y) => (
              <text key={`${column}${y}`} x={column * PITCH} y={y}>
                {column}
              </text>
            )),
          )}
      </g>
      <path className="breadboard-holes" d={HOLES} />
    </>
  );
}

type PartShapeProps = {
  part: PlacedPart;
  ends: (Point | null)[];
  name: string;
  /** Of a wire. */
  color?: string;
};

export function PartShape({ part, ends, name, color }: PartShapeProps) {
  const { id, type, value, legs } = part;
  const [first, second] = ends;
  if (type === "wire") {
    return <Wire id={id} legs={legs} ends={ends} color={color} />;
  }
  if (!first || !second) {
    // The other leg is on the other board.
    const end = first ?? second;
    return end && <Tag end={end} text={name} color="#d9b98a" />;
  }

  if (type === "opamp") {
    const x = first.x - 5;
    return (
      <g>
        <Legs ends={ends} />
        <rect
          className="breadboard-chip"
          x={x}
          y={first.y - 27}
          width="40"
          height="24"
          rx="2"
        />
        <path
          className="breadboard-notch"
          d={`M${x} ${first.y - 18}a3 3 0 0 1 0 6`}
        />
        <text className="breadboard-chip-text" x={x + 21} y={first.y - 13}>
          {name}
        </text>
        <rect
          className="breadboard-hit"
          x={x}
          y={first.y - 32}
          width="40"
          height="34"
        />
      </g>
    );
  }
  if (type === "switch") {
    return (
      <g>
        <Legs ends={ends} />
        <rect
          className="breadboard-switch"
          x={first.x - 5}
          y={first.y - 5}
          width="30"
          height="10"
          rx="1.5"
        />
        <rect
          className="breadboard-lever"
          x={first.x - 2}
          y={first.y - 2.5}
          width="9"
          height="5"
          rx="1"
        />
        <text className="breadboard-name" x={first.x + 16} y={first.y + 2}>
          {name}
        </text>
      </g>
    );
  }
  if (["npn", "pnp", "njf", "nmos"].includes(type)) {
    const middle = second;
    const third = ends[2];
    // The flat side is at the back if the legs are the other way round.
    const isReversed = third !== null && first.x > third.x;
    return (
      <g>
        <Legs ends={ends} />
        <path
          className="breadboard-chip"
          d={`M${middle.x - 12} ${middle.y + 3}V${middle.y - 4}Q${middle.x} ${middle.y - 14} ${middle.x + 12} ${middle.y - 4}V${middle.y + 3}Z`}
          transform={
            isReversed ? `rotate(180 ${middle.x} ${middle.y - 2})` : undefined
          }
        />
        <text className="breadboard-chip-text" x={middle.x} y={middle.y}>
          {name}
        </text>
        <rect
          className="breadboard-hit"
          x={middle.x - 14}
          y={middle.y - 12}
          width="28"
          height="18"
        />
      </g>
    );
  }

  const angle =
    (Math.atan2(second.y - first.y, second.x - first.x) * 180) / Math.PI;
  const length = Math.hypot(second.x - first.x, second.y - first.y);
  const half = Math.min(9, Math.max(4, length / 2 - 2));
  const isFlipped = Math.abs(angle) > 90;
  return (
    <g>
      <path
        className="breadboard-lead"
        d={`M${first.x} ${first.y}L${second.x} ${second.y}`}
      />
      <g
        transform={`translate(${(first.x + second.x) / 2} ${(first.y + second.y) / 2}) rotate(${angle})`}
      >
        {type === "resistor" && (
          <rect
            x={-half}
            y="-3.5"
            width={half * 2}
            height="7"
            rx="3"
            fill="#d9b98a"
          />
        )}
        {type === "capacitor" && (
          <rect
            x={-half}
            y="-3.5"
            width={half * 2}
            height="7"
            rx="1.5"
            fill="#d06a5f"
          />
        )}
        {type === "electrolytic" && (
          <>
            <rect
              x={-half}
              y="-4.5"
              width={half * 2}
              height="9"
              rx="2"
              fill="#7d9fd0"
            />
            <rect
              x={half - 3}
              y="-4.5"
              width="3"
              height="9"
              rx="1"
              fill="#e8eef7"
            />
          </>
        )}
        {type === "diode" && (
          <>
            <rect
              x={-half}
              y="-3.5"
              width={half * 2}
              height="7"
              rx={value === "led" ? 3.5 : 1}
              fill={value === "led" ? "#ff5a4a" : "#e0955a"}
            />
            <rect x={half - 3} y="-3.5" width="1.8" height="7" fill="#16130f" />
          </>
        )}
        <g transform={isFlipped ? "rotate(180)" : undefined}>
          {length >= 25 && (
            <text className="breadboard-value" y="-5.5">
              {formatValue(type, value)}
            </text>
          )}
          <text className="breadboard-name" y="1.7">
            {name}
          </text>
        </g>
      </g>
      <path
        className="breadboard-hit-line"
        d={`M${first.x} ${first.y}L${second.x} ${second.y}`}
      />
    </g>
  );
}

function Legs({ ends }: { ends: (Point | null)[] }) {
  return ends.map(
    (end, index) =>
      end && (
        <circle
          key={index}
          className="breadboard-leg"
          cx={end.x}
          cy={end.y}
          r="1.8"
        />
      ),
  );
}

/** A slightly bent line. */
export function wirePath(first: Point, second: Point) {
  const isUpright = first.x === second.x;
  const bend = 4 + Math.abs(second.x - first.x) / 12;
  const x = (first.x + second.x) / 2 + (isUpright ? 3 : 0);
  const y = (first.y + second.y) / 2 - (isUpright ? 0 : bend);
  return `M${first.x} ${first.y}Q${x} ${y} ${second.x} ${second.y}`;
}

type WireProps = {
  id: number;
  legs: string[];
  ends: (Point | null)[];
  color?: string;
};

function Wire({ id, legs, ends, color }: WireProps) {
  const [first, second] = ends;
  if (first && second) {
    const path = wirePath(first, second);
    return (
      <g>
        <path
          className="breadboard-wire"
          d={path}
          stroke={color ?? WIRE_COLORS[id % WIRE_COLORS.length]}
        />
        <path className="breadboard-hit-line" d={path} />
      </g>
    );
  }
  const end = first ?? second;
  const other = legs[first ? 1 : 0];
  if (!end) return null;
  return (
    <Tag
      end={end}
      text={parseHole(other) ? `Brett ${other[0]}` : other}
      color={
        TERMINAL_COLORS[other] ??
        (other.startsWith("P") ? "#b07be0" : "#e5533d")
      }
    />
  );
}

/** Stands for a wire that leaves the board. */
function Tag({
  end,
  text,
  color,
}: {
  end: Point;
  text: string;
  color: string;
}) {
  const width = text.length * 3.4 + 5;
  return (
    <g>
      <circle cx={end.x} cy={end.y} r="2.4" fill={color} />
      <path d={`M${end.x} ${end.y}v-4`} stroke={color} strokeWidth="1.6" />
      <rect
        x={end.x - width / 2}
        y={end.y - 11}
        width={width}
        height="7.5"
        rx="2"
        fill={color}
      />
      <text className="breadboard-name" x={end.x} y={end.y - 5.3}>
        {text}
      </text>
      <rect
        className="breadboard-hit"
        x={end.x - width / 2}
        y={end.y - 13}
        width={width}
        height="17"
      />
    </g>
  );
}
