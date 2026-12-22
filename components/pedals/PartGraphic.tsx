import { BoardPartGraphic } from "@/components/pedals/BoardPartGraphic";
import { BAND_COLORS } from "@/components/pedals/bandColors";
import type { PartKind } from "@/config/parts";

const RESISTOR_BANDS = [
  ["#7a4a24", "#16130f", "#d13b2e"],
  ["#7a4a24", "#16130f", "#f08a24"],
  ["#f2cf3a", "#8a4fc0", "#f08a24"],
  ["#7a4a24", "#16130f", "#f2cf3a"],
  ["#7a4a24", "#16130f", "#3f9e54"],
];
const CAPACITOR_CODES = ["103", "473", "104"];
const TRANSISTOR_PINS = ["EBC", "CBE"];
export const ENCLOSURE_COLORS = ["#24211f", "#8d8f92", "#274b78"];

// From mm to the size of the other drawings.
const SCALES: Partial<Record<PartKind, number>> = {
  led: 12,
  mica: 9,
  trimmer: 9,
  header: 2,
  daisy: 2,
  momentary: 5,
  ribbon: 4,
};

type Props = {
  kind: PartKind;
  setting: number;
  /** Color bands, or what is printed on the part. */
  marking?: string[];
};

/** Drawing of a part, centered on the origin and roughly 80 units wide. */
export function PartGraphic({ kind, setting, marking }: Props) {
  switch (kind) {
    case "board":
      return (
        <g>
          <rect
            className="part-board"
            x="-38"
            y="-28"
            width="76"
            height="56"
            rx="4"
          />
          {setting === 1 && (
            <path
              className="part-traces"
              d="M-26 -16H-6V4H14M-26 16H-14V0M26 -16H8V-4M26 16H0"
            />
          )}
          {[-26, 0, 26].flatMap((x) =>
            [-16, 16].map((y) => (
              <circle
                key={`${x},${y}`}
                className={setting === 1 ? "part-pad-large" : "part-pad"}
                cx={x}
                cy={y}
                r={setting === 1 ? 5 : 3}
              />
            )),
          )}
        </g>
      );
    case "resistors":
      return (
        <g>
          <path className="part-lead" d="M-36 0H36" />
          <rect x="-21" y="-8" width="42" height="16" rx="6" fill="#d9b98a" />
          {[
            ...(marking?.map((band) => BAND_COLORS[band]) ??
              RESISTOR_BANDS[setting]),
            "#c9a23a",
          ].map((color, index) => (
            <rect
              key={index}
              className="part-animated"
              x={[-15, -7, 1, 12][index]}
              y="-8"
              width="4"
              height="16"
              style={{ fill: color }}
            />
          ))}
        </g>
      );
    case "capacitors":
      return (
        <g>
          <path className="part-lead" d="M-13 8V26M13 8V26" />
          <rect x="-22" y="-16" width="44" height="26" rx="4" fill="#b8372f" />
          <text className="part-print" y="2">
            {marking?.[0] ?? CAPACITOR_CODES[setting]}
          </text>
        </g>
      );
    case "electrolytic":
      return (
        <g>
          <text className="part-mark" x="-24" y="26">
            +
          </text>
          <g
            className="part-animated"
            style={{ transform: `scaleX(${setting === 1 ? -1 : 1})` }}
          >
            <path className="part-lead" d="M-7 12V30M7 12V24" />
            <rect
              x="-15"
              y="-26"
              width="30"
              height="40"
              rx="4"
              fill="#26436e"
            />
            <rect x="6" y="-26" width="9" height="40" rx="3" fill="#b9c6d8" />
            <path
              d="M8.5 -14H12.5M8.5 -6H12.5M8.5 2H12.5"
              stroke="#26436e"
              strokeWidth="2"
            />
          </g>
        </g>
      );
    case "transistor":
      return (
        <g>
          <path className="part-lead" d="M-10 4V20M0 4V20M10 4V20" />
          <path
            d="M-17 6V-12Q-17 -20 -9 -20H9Q17 -20 17 -12V6Z"
            fill="#35312e"
            stroke="#6f6861"
          />
          <text className="part-print part-print-small" y="-4">
            {marking?.[0] ?? (setting === 1 ? "BC547" : "2N3904")}
          </text>
          {[...(marking?.[1] ?? TRANSISTOR_PINS[setting])].map((pin, index) => (
            <text
              key={pin}
              className="part-mark part-mark-small part-animated"
              style={{ transform: `translate(${(index - 1) * 10}px, 30px)` }}
            >
              {pin}
            </text>
          ))}
        </g>
      );
    case "potentiometer":
      return (
        <g>
          <path className="part-lead" d="M-10 16V30M0 16V30M10 16V30" />
          <circle r="22" fill="#77736e" stroke="#a8a19a" strokeWidth="1.5" />
          <g style={{ transform: `rotate(${(setting - 50) * 2.7}deg)` }}>
            <circle r="14" fill="#1b1917" />
            <path className="part-pointer" d="M0 -4V-13" />
          </g>
        </g>
      );
    case "jacks":
      return (
        <g>
          <path className="part-lead" d="M16 -8H28M16 8H28" />
          <rect x="-12" y="-15" width="28" height="30" rx="3" fill="#35312e" />
          <rect x="-20" y="-9" width="8" height="18" rx="2" fill="#a8a19a" />
          <g
            className="part-animated"
            style={{
              transform: `translateX(${setting === 1 ? 0 : -14}px)`,
              opacity: setting === 1 ? 1 : 0,
            }}
          >
            <path d="M-26 0H8" stroke="#e8e4de" strokeWidth="6" />
            <circle cx="9" r="3.5" fill="#e8e4de" />
            <rect
              x="-42"
              y="-7"
              width="18"
              height="14"
              rx="3"
              className="part-plug"
            />
          </g>
        </g>
      );
    case "power":
      return (
        <g>
          <rect
            x="-20"
            y="-18"
            width="40"
            height="36"
            rx="4"
            fill="#35312e"
            stroke="#6f6861"
          />
          <circle r="12" fill="#0f0e0d" stroke="#a8a19a" strokeWidth="2" />
          <circle r="4" fill="#e8e4de" />
          <path d="M-3 0H3" stroke="#16130f" strokeWidth="1.5" />
          {setting === 1 && (
            <path d="M0 -3V3" stroke="#16130f" strokeWidth="1.5" />
          )}
          <text className="part-mark" x="28" y="4">
            {setting === 1 ? "−" : "+"}
          </text>
        </g>
      );
    case "footswitch":
      return (
        <g>
          <rect
            x="-26"
            y="-26"
            width="52"
            height="52"
            rx="5"
            fill="#274b78"
            stroke="#5d83b3"
          />
          {/* The middle lugs are connected to either the top or bottom row. */}
          <g
            className="part-animated"
            style={{ transform: `translateY(${setting === 1 ? -16 : 0}px)` }}
          >
            <path className="part-contacts" d="M-16 0V16M0 0V16M16 0V16" />
          </g>
          {[-16, 0, 16].flatMap((x) =>
            [-16, 0, 16].map((y) => (
              <rect
                key={`${x},${y}`}
                x={x - 4}
                y={y - 2}
                width="8"
                height="4"
                rx="1"
                fill="#e8e4de"
              />
            )),
          )}
        </g>
      );
    case "chip":
      return (
        <g>
          <path
            className="part-lead"
            d="M-24 -20V20M-8 -20V20M8 -20V20M24 -20V20"
          />
          <rect
            x="-34"
            y="-14"
            width="68"
            height="28"
            rx="3"
            fill="#35312e"
            stroke="#6f6861"
          />
          <path d="M-34 -5a5 5 0 0 1 0 10" fill="#6f6861" />
          <circle cx="-25" cy="9" r="2" fill="#d6d0c9" />
          <text className="part-print part-print-small" x="4" y="2">
            {marking?.[0]}
          </text>
        </g>
      );
    case "inductor":
      return (
        <g>
          <path className="part-lead" d="M-12 10V28M12 10V28" />
          <rect x="-22" y="-22" width="44" height="34" rx="8" fill="#4f7a5c" />
          <path
            d="M-14 -16V6M-7 -16V6M0 -16V6M7 -16V6M14 -16V6"
            stroke="#c98a4b"
            strokeWidth="3"
          />
        </g>
      );
    case "rotary":
      return (
        <g>
          {Array.from({ length: 12 }, (_, index) => (
            <rect
              key={index}
              x="-2"
              y="-32"
              width="4"
              height="9"
              fill="#d9d5cf"
              transform={`rotate(${index * 30})`}
            />
          ))}
          <circle r="25" fill="#35312e" stroke="#6f6861" />
          <circle r="7" fill="#c9c4bd" />
          <path className="part-pointer" d="M0 -8V-20" />
        </g>
      );
    case "enclosure":
      return (
        <g>
          <rect
            className="part-animated"
            x="-21"
            y="-36"
            width="42"
            height="72"
            rx="5"
            stroke="#a8a19a"
            style={{ fill: ENCLOSURE_COLORS[setting] }}
          />
          <circle cy="-16" r="8" fill="#0f0e0d" stroke="#a8a19a" />
          <path className="part-pointer" d="M0 -17V-22" />
          <circle className="part-led" cy="4" r="2.5" />
          <circle cy="21" r="6" fill="#c9c4bd" stroke="#6f6861" />
        </g>
      );
    default:
      return (
        <g transform={`scale(${SCALES[kind] ?? 6})`}>
          <BoardPartGraphic kind={kind} setting={setting} index={1} />
        </g>
      );
  }
}
