import type { PartKind } from "@/config/parts";

type Props = {
  kind: PartKind;
  setting: number;
  /** Position among the spots of the same part. */
  index?: number;
};

/** Top view of a part, in mm. Parts with a plus side have it on the left. */
export function BoardPartGraphic({ kind, setting, index = 0 }: Props) {
  switch (kind) {
    case "electrolytic":
      return (
        <g className="part-animated" style={turned(setting === 1)}>
          <circle r="2.9" fill="#26436e" />
          <path d="M1.6 -2.42A2.9 2.9 0 0 1 1.6 2.42Z" fill="#b9c6d8" />
          <circle r="2.1" fill="none" stroke="#5d83b3" strokeWidth="0.2" />
        </g>
      );
    case "potentiometer":
      return (
        <g>
          <path
            d="M-5.08 7V15.88M0 7V15.88M5.08 7V15.88"
            stroke="#c9c4bd"
            strokeWidth="1.2"
          />
          <rect x="-7.6" y="0" width="15.2" height="10.5" fill="#4a3426" />
          <circle r="8.4" fill="#77736e" stroke="#a8a19a" strokeWidth="0.4" />
          <g style={{ transform: `rotate(${(setting - 50) * 2.7}deg)` }}>
            <circle r="3.1" fill="#d9d5cf" />
            <path className="board-pointer" d="M0 -0.6V-7" />
          </g>
        </g>
      );
    case "led":
      return (
        <g
          className="part-animated"
          style={turned(setting === 1 && index === 1)}
        >
          <path
            d="M1.6 -1.2A2 2 0 1 0 1.6 1.2Z"
            fill="#d13b2e"
            stroke="#ff8f80"
            strokeWidth="0.25"
          />
          <circle cx="-0.3" cy="-0.4" r="0.5" fill="#ffc9c2" />
        </g>
      );
    case "mica":
      return (
        <rect
          x="-3.8"
          y="-1.8"
          width="7.6"
          height="3.6"
          rx="1.4"
          fill="#8f4a26"
          stroke="#c97b4f"
          strokeWidth="0.25"
        />
      );
    case "trimmer":
      return (
        <g>
          <rect
            x="-3.4"
            y="-3.4"
            width="6.8"
            height="6.8"
            rx="0.6"
            fill="#2d5fa8"
            stroke="#7ba4dd"
            strokeWidth="0.25"
          />
          <g style={{ transform: `rotate(${(setting - 50) * 2.7}deg)` }}>
            <circle r="2.2" fill="#e8e4de" />
            <path className="board-pointer" d="M0 1.6V-1.6" />
          </g>
        </g>
      );
    case "toggle":
      return (
        <g>
          <rect
            x="-6.8"
            y="-3.4"
            width="13.6"
            height="6.8"
            rx="0.6"
            fill="#2b5a8c"
            stroke="#7ba4dd"
            strokeWidth="0.25"
          />
          <circle r="3" fill="#a8a19a" />
          <circle r="2.1" fill="#4a4642" />
          <g
            className="part-animated"
            style={{ transform: `translateX(${LEVER[setting] ?? 0}px)` }}
          >
            <circle r="1.3" fill="#f1eee9" />
          </g>
        </g>
      );
    case "header":
      return (
        <g>
          {[-7.62, 7.62].map((y) => (
            <g key={y}>
              <rect
                x="-25.4"
                y={y - 1.25}
                width="50.8"
                height="2.5"
                fill="#1b1917"
                stroke="#6f6861"
                strokeWidth="0.2"
              />
              <path
                d={`M-24.6 ${y}H24.8`}
                stroke="#c9a23a"
                strokeWidth="0.9"
                strokeDasharray="0.9 1.64"
              />
            </g>
          ))}
        </g>
      );
    case "daisy":
      return (
        <g className="part-animated" style={turned(setting === 1)}>
          <rect
            x="-25.6"
            y="-9"
            width="51.2"
            height="18"
            rx="1"
            fill="#1d1b1a"
            stroke="#c9a23a"
            strokeWidth="0.3"
          />
          <rect x="-5" y="-5" width="10" height="10" fill="#38342f" />
          <rect x="9" y="-3.5" width="7" height="7" fill="#38342f" />
          <circle cx="-24.1" cy="7.5" r="0.9" fill="#ffffff" />
        </g>
      );
    case "jacks":
      return (
        <g>
          <rect
            x="-7.9"
            y="-9"
            width="15.8"
            height="24"
            rx="1"
            fill="#35312e"
            stroke="#6f6861"
            strokeWidth="0.3"
          />
          <rect x="-4.5" y="-15" width="9" height="6" fill="#a8a19a" />
        </g>
      );
    case "power":
      return (
        <g>
          <rect
            x="-4.5"
            y="-6.7"
            width="9"
            height="13.4"
            rx="0.6"
            fill="#35312e"
            stroke="#6f6861"
            strokeWidth="0.3"
          />
          <path d="M-4.5 -3.6H4.5" stroke="#6f6861" strokeWidth="0.3" />
        </g>
      );
    case "momentary":
      return (
        <g>
          <circle r="6.2" fill="#35312e" stroke="#a8a19a" strokeWidth="0.4" />
          <circle r="4.6" fill="#c9c4bd" />
          <circle r="3.2" fill="#e8e4de" />
        </g>
      );
    case "diode":
      return (
        <g>
          <path d="M-7 0H7" stroke="#c9c4bd" strokeWidth="0.6" />
          <rect
            x="-2.6"
            y="-1.4"
            width="5.2"
            height="2.8"
            rx="0.4"
            fill="#35312e"
          />
          <rect x="1.2" y="-1.4" width="0.8" height="2.8" fill="#d9d5cf" />
        </g>
      );
    case "ribbon":
      return (
        <g>
          {RIBBON_COLORS.map((color, wire) => (
            <path
              key={color}
              d={`M-10 ${(wire - 2.5) * 1.6}H10`}
              stroke={color}
              strokeWidth="1.4"
            />
          ))}
          <path
            d="M-11.5 -4H-10M-11.5 4H-10M-11.5 -2.4H-10M-11.5 -0.8H-10M-11.5 0.8H-10M-11.5 2.4H-10M11.5 -4H10M11.5 4H10M11.5 -2.4H10M11.5 -0.8H10M11.5 0.8H10M11.5 2.4H10"
            stroke="#c9c4bd"
            strokeWidth="0.6"
          />
        </g>
      );
    default:
      return null;
  }
}

const LEVER = [-1.4, 0, 1.4];
const RIBBON_COLORS = [
  "#8a5a34",
  "#d13b2e",
  "#f08a24",
  "#f2cf3a",
  "#3f9e54",
  "#3a76c4",
];

function turned(isTurned: boolean) {
  return { transform: `rotate(${isTurned ? 180 : 0}deg)` };
}
