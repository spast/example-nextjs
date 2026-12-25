import type { CSSProperties, ReactNode } from "react";
import {
  BoardFace,
  PartShape,
  PITCH,
  type Point,
  position,
  wirePath,
} from "@/components/pedals/Breadboard";
import { ZoomViewer } from "@/components/pedals/ZoomViewer";
import {
  COLUMNS,
  isHole,
  parseHole,
  type PlacedPart,
  POTS,
  stripOf,
} from "@/lib/breadboard";

// Own drawing of the ProtoBoard by PedalPCB. Positions are measured in its
// build document of 9/23/21, in units of a tenth of the distance of two holes.

const WIDTH = 944;
const HEIGHT = 655;
/** Upper left corners of the breadboards. */
const BOARDS: Record<number, Point> = {
  1: { x: 152, y: 232 },
  2: { x: 152, y: 450 },
};
/** From left to right, as printed beside the pins. */
const HEADER = [
  "IN",
  "GND",
  "3,3 V",
  "4,5 V",
  "5 V",
  "9 V",
  "−9 V",
  "18 V",
  "OUT",
];
const HEADER_LEFT = 48;
/** Two rows of pins at each of these heights, and their print. */
const HEADERS = [
  { rows: [224, 234], print: 251 },
  { rows: [400, 410], print: 424 },
  { rows: [438, 448], print: null },
  { rows: [616, 626], print: 599 },
];
const PIN_ROWS = HEADERS.flatMap(({ rows }) => rows);
/** Leg 2 of each pot. */
const POT_COLUMNS = [198, 297, 397, 546, 645, 745];
const POT_PINS = 178;

export const POWER_COLORS = {
  plus: "#e5533d",
  half: "#f0a030",
  ground: "#9aa3a8",
};
const WIRE_COLORS: Record<string, string> = {
  "9 V": POWER_COLORS.plus,
  "o+": POWER_COLORS.plus,
  "4,5 V": POWER_COLORS.half,
  "u+": POWER_COLORS.half,
  GND: POWER_COLORS.ground,
  "o-": POWER_COLORS.ground,
  "u-": POWER_COLORS.ground,
  IN: "#5fbf6a",
  OUT: "#4ea3e0",
};

const allHoles = Object.keys(BOARDS).flatMap((board) =>
  ["o+", "o-", ..."jihgfedcba", "u+", "u-"].flatMap((row) =>
    Array.from({ length: COLUMNS }, (_, index) => index + 1)
      .filter((column) => isHole(row, column))
      .map((column) => `${board}${row}${column}`),
  ),
);

function holePoint(leg: string): Point | null {
  const hole = parseHole(leg);
  if (!hole) return null;
  const { x, y } = position(hole);
  return { x: BOARDS[hole.board].x + x, y: BOARDS[hole.board].y + y };
}

/** Finds a free pin for every wire that ends at a header. */
function findEnds(parts: PlacedPart[]) {
  const used = new Set<string>();
  return new Map(
    parts.map(({ id, legs }) => {
      const nearby = legs.map(holePoint).find((point) => point !== null);
      const ends = legs.map((leg): Point | null => {
        const hole = holePoint(leg);
        if (hole) return hole;
        const pot = /^P(\d)\.(\d)$/.exec(leg);
        if (pot) {
          return {
            x: POT_COLUMNS[Number(pot[1]) - 1] + (Number(pot[2]) - 2) * PITCH,
            y: POT_PINS,
          };
        }
        const x = HEADER_LEFT + HEADER.indexOf(leg) * PITCH;
        const height = nearby?.y ?? 0;
        const rows = [...PIN_ROWS].sort(
          (a, b) => Math.abs(a - height) - Math.abs(b - height),
        );
        const y = rows.find((row) => !used.has(leg + row)) ?? rows[0];
        used.add(leg + y);
        return { x, y };
      });
      return [id, ends];
    }),
  );
}

export type Zone = {
  name: string;
  color: string;
  board: number;
  column: number;
  width: number;
};

export type Highlight = {
  color: string;
  parts: Set<number>;
  strips: Set<string>;
};

type Props = {
  parts: PlacedPart[];
  names: Map<number, string>;
  /** Ids of the parts that are already in. The others are transparent. */
  placed: Set<number>;
  current?: number | null;
  /** Index of the pot that is next. */
  currentPot?: number | null;
  /** What is screwed to each pot terminal, by index. */
  pots?: Map<number, { label: string; isPlaced: boolean }>;
  zones?: Zone[];
  highlight?: Highlight | null;
  onPart?: (id: number) => void;
};

/** The whole board. Every part is also described in text beside it. */
export function ProtoBoard({
  parts,
  names,
  placed,
  current = null,
  currentPot = null,
  pots,
  zones = [],
  highlight = null,
  onPart,
}: Props) {
  const ends = findEnds(parts);
  const points = (ends.get(current ?? -1) ?? []).filter(
    (end) => end !== null && end.x >= BOARDS[1].x && end.y >= BOARDS[1].y - 14,
  );
  const [target] = points;
  const focus =
    currentPot !== null
      ? { x: POT_COLUMNS[currentPot] / WIDTH, y: 120 / HEIGHT }
      : target
        ? { x: target.x / WIDTH, y: target.y / HEIGHT }
        : null;

  // Wires lie on top of the parts.
  const sorted = [...parts].sort(
    (a, b) =>
      Number(a.id === current) - Number(b.id === current) ||
      Number(a.type === "wire") - Number(b.type === "wire"),
  );

  return (
    <ZoomViewer
      label="ProtoBoard"
      kind="Platine"
      initialLevel={2}
      focus={focus}
    >
      {(style) => (
        <svg
          className="proto-board"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          style={style}
          aria-hidden="true"
        >
          <Circuitry pots={pots} currentPot={currentPot} />
          {Object.values(BOARDS).map(({ x, y }) => (
            <g key={y} transform={`translate(${x} ${y})`}>
              <BoardFace />
            </g>
          ))}
          {zones.map(({ name, color, board, column, width }) => (
            <g
              key={name}
              transform={`translate(${BOARDS[board].x + column * PITCH - 5} ${BOARDS[board].y})`}
              style={{ "--effect-color": color } as CSSProperties}
            >
              <rect
                className="proto-zone"
                y="-5"
                width={width * PITCH}
                height="180"
                rx="3"
              />
              <rect
                y="-13"
                width={Math.max(width * PITCH, name.length * 3.5 + 6)}
                height="8"
                rx="2"
                fill={color}
              />
              <text
                className="proto-zone-label"
                x={Math.max(width * PITCH, name.length * 3.5 + 6) / 2}
                y="-6.8"
              >
                {name}
              </text>
            </g>
          ))}
          {highlight && (
            <g style={{ "--path-color": highlight.color } as CSSProperties}>
              {allHoles
                .filter((leg) => highlight.strips.has(stripOf(leg)))
                .map((leg) => {
                  const point = holePoint(leg);
                  return (
                    point && (
                      <circle
                        key={leg}
                        className="proto-strip"
                        cx={point.x}
                        cy={point.y}
                        r="3.4"
                      />
                    )
                  );
                })}
            </g>
          )}
          {sorted.map((part) => {
            const { id, type, legs } = part;
            const own = ends.get(id) ?? [];
            const isLit = highlight?.parts.has(id);
            const state =
              highlight && !isLit
                ? "proto-dimmed"
                : placed.has(id)
                  ? "proto-placed"
                  : "proto-ghost";
            const [from, to] = own;
            return (
              <g
                key={id}
                className={`proto-part ${id === current && !highlight ? "proto-current" : state}`}
                onClick={onPart && (() => onPart(id))}
              >
                <PartShape
                  part={part}
                  ends={own}
                  name={names.get(id) ?? ""}
                  color={type === "wire" ? wireColor(legs) : undefined}
                />
                {isLit && from && to && (
                  <path
                    className="proto-flow"
                    d={
                      type === "wire"
                        ? wirePath(from, to)
                        : `M${from.x} ${from.y}L${to.x} ${to.y}`
                    }
                  />
                )}
              </g>
            );
          })}
        </svg>
      )}
    </ZoomViewer>
  );
}

function wireColor(legs: string[]) {
  for (const leg of legs) {
    const color = WIRE_COLORS[leg] ?? WIRE_COLORS[leg.slice(1, 3)];
    if (color) return color;
  }
  return legs.some((leg) => leg.startsWith("P")) ? "#b07be0" : undefined;
}

type CircuitryProps = Pick<Props, "pots" | "currentPot">;

/** Everything around the breadboards. */
function Circuitry({ pots, currentPot }: CircuitryProps) {
  return (
    <>
      <rect
        className="proto-pcb"
        x="1"
        y="1"
        width={WIDTH - 2}
        height={HEIGHT - 2}
        rx="8"
      />
      {[24, WIDTH - 24].flatMap((x) =>
        [34, HEIGHT - 35].map((y) => (
          <circle
            key={`${x}${y}`}
            className="proto-print"
            cx={x}
            cy={y}
            r="6"
          />
        )),
      )}
      <Jack x={86} label="OUTPUT" />
      <Jack x={857} label="INPUT" />
      <rect className="proto-body" x="454" y="-1" width="36" height="55" />
      <circle className="proto-metal" cx="472" cy="8" r="4" />
      <text className="proto-text" x="506" y="30">
        9 V DC
      </text>
      <Electrolytics
        points={[
          [51, 124],
          [51, 153],
          [123, 124],
          [123, 153],
          [456, 146],
          [486, 146],
          [31, 298],
          [31, 328],
          [31, 358],
        ]}
      />
      <Chip x={76} y={134} width={22} height={40} text="TC1044" />
      <Chip x={98} y={315} width={14} height={27} text="3,3 V" />
      <Chip x={98} y={509} width={14} height={27} text="5 V" />
      {HEADERS.map(({ rows, print }) => (
        <g key={rows[0]}>
          <rect
            className="proto-body"
            x={HEADER_LEFT - 5}
            y={rows[0] - 5}
            width={HEADER.length * PITCH}
            height="20"
          />
          {HEADER.map((name, index) => {
            const x = HEADER_LEFT + index * PITCH;
            return (
              <g key={name}>
                {rows.map((y) => (
                  <rect
                    key={y}
                    className="proto-pin"
                    x={x - 1.8}
                    y={y - 1.8}
                    width="3.6"
                    height="3.6"
                  />
                ))}
                {print && (
                  <text
                    className="proto-text"
                    transform={`translate(${x + 2} ${print}) rotate(-90)`}
                  >
                    {name}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      ))}
      {Array.from({ length: POTS }, (_, index) => (
        <PotTerminal
          key={index}
          index={index}
          pot={pots?.get(index)}
          isCurrent={currentPot === index}
        />
      ))}
      <Toggle y={317} upper="ON" lower="OFF" />
      <Toggle y={533} upper="EFFECT" lower="BYPASS" />
      <text className="proto-text" x="870" y="428">
        ProtoBoard
      </text>
    </>
  );
}

function Jack({ x, label }: { x: number; label: string }) {
  return (
    <g>
      <rect className="proto-body" x={x - 36} y="13" width="72" height="82" />
      <rect className="proto-metal" x={x - 22} y="-1" width="44" height="14" />
      <text className="proto-text" x={x} y="57">
        {label}
      </text>
    </g>
  );
}

function Electrolytics({ points }: { points: [number, number][] }) {
  return points.map(([x, y]) => (
    <g key={`${x}-${y}`}>
      <circle className="proto-body" cx={x} cy={y} r="9.5" />
      <path className="proto-print" d={`M${x + 5} ${y - 6}V${y + 6}`} />
    </g>
  ));
}

type ChipProps = {
  x: number;
  y: number;
  width: number;
  height: number;
  text: ReactNode;
};

function Chip({ x, y, width, height, text }: ChipProps) {
  return (
    <g>
      <rect className="proto-body" x={x} y={y} width={width} height={height} />
      <text
        className="proto-text"
        transform={`translate(${x + width / 2 + 2} ${y + height / 2}) rotate(-90)`}
      >
        {text}
      </text>
    </g>
  );
}

type PotTerminalProps = {
  index: number;
  pot?: { label: string; isPlaced: boolean };
  isCurrent: boolean;
};

function PotTerminal({ index, pot, isCurrent }: PotTerminalProps) {
  const x = POT_COLUMNS[index];
  const state = isCurrent
    ? "proto-current"
    : pot?.isPlaced
      ? "proto-placed"
      : "proto-ghost";
  return (
    <g>
      {[-1, 0, 1].map((leg) => (
        <path
          key={leg}
          className="proto-print"
          d={`M${x + leg * 20} 78V92L${x + leg * PITCH} 112V${POT_PINS - 6}`}
        />
      ))}
      <rect
        className="proto-body"
        x={x - 15}
        y={POT_PINS - 5}
        width="30"
        height="10"
      />
      {[-1, 0, 1].map((leg) => (
        <g key={leg}>
          <rect
            className="proto-pin"
            x={x + leg * PITCH - 1.8}
            y={POT_PINS - 1.8}
            width="3.6"
            height="3.6"
          />
          <text className="proto-text" x={x + leg * PITCH} y={POT_PINS + 12}>
            {leg + 2}
          </text>
        </g>
      ))}
      <rect
        x={x - 30}
        y="40"
        width="60"
        height="38"
        rx="2"
        fill="#3f7fbf"
        stroke="#285a8c"
      />
      {[-20, 0, 20].map((leg) => (
        <circle key={leg} className="proto-metal" cx={x + leg} cy="59" r="6" />
      ))}
      {pot && (
        <g className={state}>
          <circle cx={x} cy="28" r="21" fill="#a9b2b8" stroke="#5b6675" />
          <circle cx={x} cy="28" r="9" fill="#e1e6e9" stroke="#5b6675" />
          <path d={`M${x} 28V20`} stroke="#16130f" strokeWidth="1.5" />
        </g>
      )}
      <text className="proto-text" x={x} y="88">
        {pot ? pot.label : `Poti ${index + 1}`}
      </text>
    </g>
  );
}

type ToggleProps = { y: number; upper: string; lower: string };

function Toggle({ y, upper, lower }: ToggleProps) {
  return (
    <g>
      <rect className="proto-body" x="851" y={y - 28} width="38" height="56" />
      <circle className="proto-metal" cx="870" cy={y} r="11" />
      <rect
        className="proto-metal"
        x="866"
        y={y - 2}
        width="8"
        height="26"
        rx="4"
      />
      <text className="proto-text" x="870" y={y - 33}>
        {upper}
      </text>
      <text className="proto-text" x="870" y={y + 39}>
        {lower}
      </text>
    </g>
  );
}
