import type { CSSProperties } from "react";
import { formatPartValue, pinNumbers } from "@/config/layouts";
import {
  type Kind,
  type Point,
  type Schematic,
  type SourcePart,
  SYMBOL_PINS,
  turn,
} from "@/lib/layouts";

/** Symbols as in SYMBOL_PINS, before turning. */
const SHAPES: Partial<Record<Kind, { stroke: string; fill?: string }>> = {
  res: { stroke: "M-2 0H-1.2M1.2 0H2M-1.2 -.45H1.2V.45H-1.2Z" },
  cap: { stroke: "M-2 0H-.25M.25 0H2M-.25 -.8V.8M.25 -.8V.8" },
  elko: {
    stroke:
      "M-2 0H-.45M.2 0H2M-.45 -.8H-.1V.8H-.45ZM-1.2 -1.1V-.5M-1.5 -.8H-.9",
    fill: "M.2 -.8H.55V.8H.2Z",
  },
  ind: {
    stroke: "M-2 0H-1.2A.4 .4 0 0 1 -.4 0A.4 .4 0 0 1 .4 0A.4 .4 0 0 1 1.2 0H2",
  },
  diode: { stroke: "M-2 0H2M.5 -.65V.65", fill: "M-.55 -.65V.65L.5 0Z" },
  schottky: {
    stroke: "M-2 0H2M.25 -.4V-.65H.5V.65H.75V.4",
    fill: "M-.55 -.65V.65L.5 0Z",
  },
  zener: {
    stroke: "M-2 0H2M.5 -.65V.65M.5 .65H.15",
    fill: "M-.55 -.65V.65L.5 0Z",
  },
  npn: {
    stroke: "M-2 0H-.2M-.2 -.95V.95M-.2 -.4L1 -1.2V-2M-.2 .4L1 1.2V2",
    fill: "M.95 1.17L.12 1.05L.55 .42Z",
  },
  pnp: {
    stroke: "M-2 0H-.2M-.2 -.95V.95M-.2 -.4L1 -1.2V-2M-.2 .4L1 1.2V2",
    fill: "M-.15 -.43L.68 -.58L.25 -1.18Z",
  },
  njf: {
    stroke: "M-2 0H-.2M-.2 -1.1V1.1M-.2 -.8H1V-2M-.2 .8H1V2",
    fill: "M-.25 0L-1 -.4V.4Z",
  },
  opamp: { stroke: "M-2 -2V2L2 0ZM-3 -1H-2M-3 1H-2M2 0H3" },
  opampc: {
    stroke: "M-2 -2V2L2 0ZM-3 -1H-2M-3 1H-2M2 0H3M-1 -3V-1.5M1 -3V-.5",
  },
  ota: {
    stroke:
      "M-2 -2V2L2 0ZM-3 -1H-2M-3 1H-2M2 0H3M0 3V1M1.3 .45A.5 .5 0 1 0 1.3 -.45M1.9 .55A.5 .5 0 1 0 1.9 -.55",
  },
  pot: { stroke: "M-2 0H-1.2M1.2 0H2M-1.2 -.45H1.2V.45H-1.2ZM0 -2V-.5" },
  trim: {
    stroke: "M-2 0H-1.2M1.2 0H2M-1.2 -.45H1.2V.45H-1.2ZM0 -2V-.5M-.5 -.9H.5",
  },
  spdt: { stroke: "M-2 0H-1L1 -.85M1.2 -1H2M1.2 1H2" },
  sp4t: { stroke: "M-3 0H-1.6L1.5 -2.7M1.8 -3H3M1.8 -1H3M1.8 1H3M1.8 3H3" },
};

type Props = {
  schematic: Schematic;
  rails: Record<string, string>;
  selected: string | null;
  onSelect: (part: string) => void;
  style?: CSSProperties;
};

/** Schematic with symbols as common in Europe. */
export function SchematicDrawing({
  schematic: { box, parts, wires, junctions, flags },
  rails,
  selected,
  onSelect,
  style,
}: Props) {
  return (
    <svg
      className="schematic"
      viewBox={box.join(" ")}
      role="img"
      aria-label="Schaltplan"
      style={style}
    >
      <g className="schematic-wires">
        {wires.map(({ net, points }, index) => (
          <path key={`${net}-${index}`} d={`M${points.join("L")}`} />
        ))}
      </g>
      {junctions.map(([x, y]) => (
        <circle
          key={`${x},${y}`}
          className="schematic-dot"
          cx={x}
          cy={y}
          r="0.28"
        />
      ))}
      {flags.map(({ net, at: [x, y], towards }) => (
        <Flag
          key={`${x},${y}`}
          at={[x, y]}
          towards={towards}
          label={net === "0" ? null : rails[net]}
        />
      ))}
      {parts.map((part) => (
        <g
          key={part.name}
          className={
            part.name === selected
              ? "schematic-part schematic-part-selected"
              : "schematic-part"
          }
          transform={`translate(${part.x} ${part.y})`}
          onClick={() => onSelect(part.name)}
        >
          <Symbol part={part} />
          <Labels part={part} />
        </g>
      ))}
    </svg>
  );
}

function Flag({
  at: [x, y],
  towards: [dx, dy],
  label,
}: {
  at: Point;
  towards: Point;
  label: string | null;
}) {
  if (label === null) {
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    return (
      <path
        className="schematic-ground"
        transform={`translate(${x} ${y}) rotate(${angle})`}
        d="M0 0H.7M.7 -.8V.8M1 -.5V.5M1.3 -.2V.2"
      />
    );
  }
  return (
    <g className="schematic-rail">
      <path d={`M${x} ${y}l${dx * 0.7} ${dy * 0.7}`} />
      <text
        x={x + dx * 0.95}
        y={y + (dy === 0 ? 0.32 : dy > 0 ? 1.55 : -0.95)}
        textAnchor={dx === 0 ? "middle" : dx > 0 ? "start" : "end"}
      >
        {label}
      </text>
    </g>
  );
}

function Symbol({ part }: { part: SourcePart }) {
  const { kind, orientation } = part;
  if (kind === "port") {
    const toLeft = orientation === "hr";
    return (
      <>
        <path className="schematic-port" d={toLeft ? "M0 0h.9" : "M0 0h-.9"} />
        <circle className="schematic-port" cx={toLeft ? 1.3 : -1.3} r="0.4" />
      </>
    );
  }
  const shape = SHAPES[kind];
  if (!shape) return null;
  // Columns of the matrix that turns the symbol like its pins.
  const flips =
    kind === "opamp" || kind === "opampc" || kind === "ota"
      ? null
      : [turn(kind, orientation, [1, 0]), turn(kind, orientation, [0, 1])];
  const isFlipped = orientation.includes("f");
  const pins = SYMBOL_PINS[kind].map((pin) => turn(kind, orientation, pin));
  const numbers = pinNumbers(part);
  const xs = pins.map(([x]) => x);
  const ys = pins.map(([, y]) => y);
  const left = Math.min(...xs, -1);
  const top = Math.min(...ys, -1);
  return (
    <>
      <rect
        className="schematic-hit"
        x={left}
        y={top}
        width={Math.max(...xs, 1) - left}
        height={Math.max(...ys, 1) - top}
      />
      <g
        transform={flips ? `matrix(${flips.flat().join(" ")} 0 0)` : undefined}
      >
        <path d={shape.stroke} />
        {shape.fill && <path className="schematic-fill" d={shape.fill} />}
      </g>
      {!flips && (
        <path
          d={
            isFlipped
              ? "M-1.7 1H-1.1M-1.7 -1H-1.1M-1.4 -1.3V-.7"
              : "M-1.7 -1H-1.1M-1.7 1H-1.1M-1.4 .7V1.3"
          }
        />
      )}
      {numbers.map((number, index) => {
        const [x, y] = pins[index];
        const isVertical = Math.abs(y) === 3;
        return (
          <text
            key={index}
            className="schematic-pin"
            x={isVertical ? x + 0.2 : x + (x < 0 ? 0.35 : -0.35)}
            y={isVertical ? y + (y < 0 ? 0.9 : -0.3) : y - 0.2}
            textAnchor={isVertical ? "start" : "middle"}
          >
            {number}
          </text>
        );
      })}
      {(kind === "pot" || kind === "spdt" || kind === "sp4t") &&
        pins.map(([x, y], index) => {
          const isSwitch = kind !== "pot";
          if (isSwitch && index === 0) return null;
          return (
            <text
              key={index}
              className="schematic-pin"
              x={x === 0 ? 0.2 : x > 0 ? x - 0.4 : x + 0.4}
              y={y === 0 || isSwitch ? y - 0.2 : y > 0 ? y - 0.1 : y + 0.7}
              textAnchor={x === 0 ? "start" : "middle"}
            >
              {isSwitch ? index : index + 1}
            </text>
          );
        })}
    </>
  );
}

function Labels({ part }: { part: SourcePart }) {
  const { name, kind, orientation } = part;
  const value = formatPartValue(part);
  if (kind === "port") {
    const toLeft = orientation === "hr";
    return (
      <text
        className="schematic-name"
        x={toLeft ? 2.1 : -2.1}
        y="0.35"
        textAnchor={toLeft ? "start" : "end"}
      >
        {name === "9V" ? "9 V" : name}
      </text>
    );
  }
  const isVertical = orientation.includes("v");
  const hasThreePins = ["npn", "pnp", "njf"].includes(kind);
  if (isVertical || hasThreePins) {
    const isPot = kind === "pot" || kind === "trim";
    const x = hasThreePins ? 1.4 : isPot ? 1 : 1.1;
    return (
      <>
        <text className="schematic-name" x={x} y={isPot ? -0.7 : -0.1}>
          {name}
        </text>
        <text className="schematic-value" x={x} y={isPot ? 1.5 : 1.05}>
          {value}
        </text>
      </>
    );
  }
  if (kind === "opamp" || kind === "opampc" || kind === "ota") {
    return (
      <>
        <text className="schematic-name" x="-0.9" y="0.35">
          {name}
        </text>
        <text
          className="schematic-value"
          x="0.6"
          y={kind === "ota" ? -1.6 : 2.1}
        >
          {value}
        </text>
      </>
    );
  }
  const isPotWithWiperOnTop =
    (kind === "pot" || kind === "trim") && !orientation.includes("b");
  const nameY = kind === "sp4t" ? -3.9 : kind === "spdt" ? -1.5 : -0.9;
  return (
    <>
      <text
        className="schematic-name"
        x={isPotWithWiperOnTop ? 0.6 : 0}
        y={kind === "cap" || kind === "elko" ? -1.1 : nameY}
        textAnchor={isPotWithWiperOnTop ? "start" : "middle"}
      >
        {name}
      </text>
      {value && (
        <text
          className="schematic-value"
          x={
            (kind === "pot" || kind === "trim") && !isPotWithWiperOnTop
              ? 0.4
              : 0
          }
          y={kind === "cap" || kind === "elko" ? 1.9 : 1.5}
          textAnchor={
            (kind === "pot" || kind === "trim") && !isPotWithWiperOnTop
              ? "start"
              : "middle"
          }
        >
          {value}
        </text>
      )}
    </>
  );
}
