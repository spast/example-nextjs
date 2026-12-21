import { BackButton } from "@/components/pedals/BackButton";
import { areas, type Pedal } from "@/config/pedals";

type Props = {
  pedal: Pedal;
  area: keyof typeof areas;
  onBack: () => void;
};

export function AreaScreen({ pedal, area, onBack }: Props) {
  const { title, body, note } = areas[area];

  return (
    <div className="pedal-screen pedal-screen-compact">
      <BackButton onClick={onBack}>{pedal.name}</BackButton>
      <h1 className="pedal-heading pedal-heading-medium">{title}</h1>
      <div className="pedal-placeholder pedal-placeholder-square">{body}</div>
      <p className="pedal-text-small">{note}</p>
    </div>
  );
}
