import { CircuitSource } from "@/components/pedals/CircuitSource";
import type { Circuit } from "@/config/circuits";

type Props = {
  circuit: Circuit;
};

export function PartValues({ circuit }: Props) {
  return (
    <section className="pedal-card pedal-values">
      <div className="pedal-intro">
        <h2 className="pedal-heading-small">Werte</h2>
        {circuit.model && (
          <p className="pedal-text-small">Nach dem Vorbild {circuit.model}</p>
        )}
      </div>
      {circuit.groups?.map(({ label, items }) => (
        <div key={label} className="pedal-values-group">
          <h3 className="pedal-label">{label}</h3>
          <ul className={items.every(isShort) ? "pedal-values-short" : ""}>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
      <p className="pedal-caption">
        {circuit.note}{" "}
        {!circuit.license &&
          "Aus einem Simulationsmodell übernommen und nicht nachgebaut. "}
        Prüfe die Werte vor dem Löten am Schaltplan.
      </p>
      <CircuitSource circuit={circuit} />
    </section>
  );
}

function isShort(item: string) {
  return item.length <= 12;
}
