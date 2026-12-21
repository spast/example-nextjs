type Props = {
  step: number;
  total: number;
};

// Decorative: always shown next to the "Schritt x von y" text.
export function ProgressBar({ step, total }: Props) {
  return (
    <span className="pedal-progress" aria-hidden="true">
      <span style={{ width: `${((step + 1) / total) * 100}%` }} />
    </span>
  );
}
