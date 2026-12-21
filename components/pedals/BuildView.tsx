import { ENCLOSURE_COLORS, PartGraphic } from "@/components/pedals/PartGraphic";
import {
  getSetting,
  type PartId,
  type PartSettings,
  parts,
} from "@/config/parts";

type Placement = { x: number; y: number; scale: number; mirrored?: boolean };

// The board and enclosure are drawn to size, around everything else.
const PLACEMENTS: Partial<Record<PartId, Placement[]>> = {
  potentiometer: [{ x: 150, y: 104, scale: 0.95 }],
  resistors: [
    { x: 103, y: 100, scale: 0.6 },
    { x: 103, y: 118, scale: 0.6 },
    { x: 197, y: 100, scale: 0.6 },
  ],
  capacitors: [
    { x: 104, y: 150, scale: 0.7 },
    { x: 196, y: 146, scale: 0.7 },
  ],
  electrolytic: [{ x: 126, y: 188, scale: 0.8 }],
  transistor: [{ x: 178, y: 188, scale: 0.85 }],
  power: [{ x: 150, y: 45, scale: 0.7 }],
  jacks: [
    { x: 62, y: 262, scale: 0.9 },
    { x: 238, y: 262, scale: 0.9, mirrored: true },
  ],
  footswitch: [{ x: 150, y: 286, scale: 0.95 }],
};

const WIRES: Partial<Record<PartId, string>> = {
  power: "M143 58V76M157 58V76",
  jacks: "M88 255Q100 250 100 222M212 255Q200 250 200 222",
  footswitch: "M136 262V222M150 262V222M164 262V222",
};

type Props = {
  installed: PartId[];
  settings: PartSettings;
  onOpen: (part: PartId) => void;
};

/** View into the pedal. Every part is also reachable from the parts list. */
export function BuildView({ installed, settings, onOpen }: Props) {
  const state = (id: PartId) =>
    installed.includes(id) ? "build-part build-part-installed" : "build-part";
  const enclosure = parts.find(({ id }) => id === "enclosure");

  return (
    <svg className="build-view" viewBox="20 16 260 328" aria-hidden="true">
      <g className={state("enclosure")} onClick={() => onOpen("enclosure")}>
        <rect
          className="build-enclosure"
          x="50"
          y="30"
          width="200"
          height="300"
          rx="16"
          style={
            enclosure && installed.includes("enclosure")
              ? { fill: ENCLOSURE_COLORS[getSetting(enclosure, settings)] }
              : undefined
          }
        />
        <rect
          className="build-inside"
          x="58"
          y="38"
          width="184"
          height="284"
          rx="10"
        />
      </g>
      <g className={state("board")} onClick={() => onOpen("board")}>
        <rect
          className="build-board"
          x="74"
          y="74"
          width="152"
          height="150"
          rx="6"
        />
      </g>
      {parts.map((part) => {
        const wire = WIRES[part.id];
        return PLACEMENTS[part.id]?.map(({ x, y, scale, mirrored }, index) => (
          <g
            key={`${part.id}-${index}`}
            className={state(part.id)}
            onClick={() => onOpen(part.id)}
          >
            {wire && index === 0 && (
              <path className="build-wire" pathLength="1" d={wire} />
            )}
            <g
              transform={`translate(${x} ${y}) scale(${mirrored ? -scale : scale} ${scale})`}
            >
              <rect
                className="build-hit-area"
                x="-32"
                y="-24"
                width="64"
                height="52"
              />
              <g
                className="build-graphic"
                style={{ animationDelay: `${index * 90}ms` }}
              >
                <PartGraphic
                  id={part.id}
                  setting={getSetting(part, settings)}
                />
              </g>
            </g>
          </g>
        ));
      })}
    </svg>
  );
}
