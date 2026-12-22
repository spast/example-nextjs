/** Peak voltages of the input signal. */
export const VOLUMES = [
  { label: "Leise", volts: 0.05 },
  { label: "Normal", volts: 0.15 },
  { label: "Kräftig", volts: 0.4 },
];

type KnobProps = {
  label: string;
  /** In percent. */
  value: number;
  onChange: (value: number) => void;
};

export function Knob({ label, value, onChange }: KnobProps) {
  return (
    <label className="simulation-knob">
      <span>{label}</span>
      <input
        type="range"
        className="part-dialog-range"
        min="0"
        max="100"
        value={value}
        onChange={({ target }) => onChange(target.valueAsNumber)}
      />
      <span className="simulation-knob-value">{value} %</span>
    </label>
  );
}

type ChipGroupProps = {
  label: string;
  options: string[];
  selected: number;
  onSelect: (index: number) => void;
};

export function ChipGroup({
  label,
  options,
  selected,
  onSelect,
}: ChipGroupProps) {
  return (
    <div className="simulation-field" role="group" aria-label={label}>
      <span className="pedal-label">{label}</span>
      <div className="pedal-chips">
        {options.map((option, index) => (
          <button
            key={option}
            type="button"
            className="pedal-chip"
            aria-pressed={index === selected}
            onClick={() => onSelect(index)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
