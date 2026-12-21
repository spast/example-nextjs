import { BackButton } from "@/components/pedals/BackButton";
import { CircuitSource } from "@/components/pedals/CircuitSource";
import { ImageViewer } from "@/components/pedals/ImageViewer";
import { circuits } from "@/config/circuits";
import { areas, type Pedal } from "@/config/pedals";

type Props = {
  pedal: Pedal;
  area: keyof typeof areas;
  onBack: () => void;
};

export function AreaScreen({ pedal, area, onBack }: Props) {
  const { title, body, note } = areas[area];
  const circuit = area === "schematic" ? circuits[pedal.id] : undefined;

  return (
    <div className="pedal-screen pedal-screen-compact">
      <BackButton onClick={onBack}>{pedal.name}</BackButton>
      <h1 className="pedal-heading pedal-heading-medium">{title}</h1>
      {circuit?.schematics ? (
        circuit.schematics.map((schematic) => (
          <ImageViewer
            key={schematic.src}
            image={schematic}
            kind="Schaltplan"
          />
        ))
      ) : (
        <div className="pedal-placeholder pedal-placeholder-square">{body}</div>
      )}
      {circuit ? (
        <CircuitSource circuit={circuit} />
      ) : (
        <p className="pedal-text-small">{note}</p>
      )}
    </div>
  );
}
