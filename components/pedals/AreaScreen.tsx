import { BackButton } from "@/components/pedals/BackButton";
import { CircuitSource } from "@/components/pedals/CircuitSource";
import { highlight } from "@/components/pedals/highlight";
import { ImageViewer } from "@/components/pedals/ImageViewer";
import { LayoutSchematic } from "@/components/pedals/LayoutSchematic";
import { WiringPlan } from "@/components/pedals/WiringPlan";
import { circuits } from "@/config/circuits";
import { getLayout } from "@/config/layouts";
import { areas, type Pedal } from "@/config/pedals";

type Props = {
  pedal: Pedal;
  area: keyof typeof areas;
  onBack: () => void;
};

export function AreaScreen({ pedal, area, onBack }: Props) {
  const { title, body, note } = areas[area];
  const circuit = area === "schematic" ? circuits[pedal.id] : undefined;

  const hasLayout = area === "schematic" && getLayout(pedal.id) !== undefined;

  return (
    <div className="pedal-screen pedal-screen-compact" style={highlight(pedal)}>
      <BackButton onClick={onBack}>{pedal.name}</BackButton>
      <h1 className="pedal-heading pedal-heading-medium">{title}</h1>
      {hasLayout ? (
        <LayoutSchematic pedalId={pedal.id} />
      ) : circuit?.schematics ? (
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
      {area === "schematic" && <WiringPlan pedalId={pedal.id} />}
      {circuit ? (
        <CircuitSource circuit={circuit} />
      ) : (
        !hasLayout && <p className="pedal-text-small">{note}</p>
      )}
    </div>
  );
}
