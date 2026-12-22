import { IconChevronRight } from "@/components/icons/ChevronRight";
import { IconPedal } from "@/components/icons/Pedal";
import { highlight } from "@/components/pedals/highlight";
import { type Filter, filters, pedals } from "@/config/pedals";
import { DESIGN_COLOR } from "@/config/protoboard";

type Props = {
  filter: Filter;
  subscribed: boolean;
  onFilter: (filter: Filter) => void;
  onOpen: (pedalId: string) => void;
  onDesigns: () => void;
};

export function ListScreen({
  filter,
  subscribed,
  onFilter,
  onOpen,
  onDesigns,
}: Props) {
  const visible = pedals.filter(
    ({ type }) => filter === "Alle" || type === filter,
  );

  return (
    <div className="pedal-screen pedal-screen-tab">
      <div className="pedal-intro">
        <h1 className="pedal-heading pedal-heading-tight">Pedale bauen</h1>
        <p className="pedal-text">
          Anhören, Teile besorgen, Schritt für Schritt löten.
        </p>
      </div>
      <button
        type="button"
        className="pedal-card pedal-section"
        style={highlight({ color: DESIGN_COLOR })}
        onClick={onDesigns}
      >
        <span className="pedal-section-body">
          <span className="pedal-label-large">Eigenes Pedal entwerfen</span>
          <span className="pedal-text-small">
            Auf dem ProtoBoard stecken, prüfen und anhören
          </span>
        </span>
        <IconChevronRight />
      </button>
      <div className="pedal-chips">
        {filters.map((option) => (
          <button
            key={option}
            type="button"
            className="pedal-chip"
            aria-pressed={option === filter}
            onClick={() => onFilter(option)}
          >
            {option}
          </button>
        ))}
      </div>
      <div className="pedal-list">
        {visible.map((pedal) => (
          <button
            key={pedal.id}
            type="button"
            className="pedal-card pedal-list-item"
            style={highlight(pedal)}
            onClick={() => onOpen(pedal.id)}
          >
            <span className="pedal-thumbnail">
              <IconPedal />
            </span>
            <span className="pedal-list-item-body">
              <span className="pedal-list-item-title">
                <span className="pedal-label-large">{pedal.name}</span>
                {pedal.free ? (
                  <span className="pedal-badge pedal-badge-free">Gratis</span>
                ) : subscribed ? (
                  <span className="pedal-badge pedal-badge-accent">Im Abo</span>
                ) : (
                  <span className="pedal-badge">Abo</span>
                )}
              </span>
              <span className="pedal-text-small">{pedal.short}</span>
              <span className="pedal-caption">
                Schwierigkeit: {pedal.level}
              </span>
            </span>
            <IconChevronRight />
          </button>
        ))}
      </div>
    </div>
  );
}
