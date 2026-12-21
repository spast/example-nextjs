import { steps } from "@/config/pedals";

type Props = {
  step: number;
};

// Decorative: always shown next to the "Schritt x von y" text.
export function ProgressBar({ step }: Props) {
  return (
    <span className="pedal-progress" aria-hidden="true">
      <span style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
    </span>
  );
}
