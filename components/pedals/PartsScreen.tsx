import { IconCheck } from "@/components/icons/Check";
import { BackButton } from "@/components/pedals/BackButton";
import { type Pedal, parts } from "@/config/pedals";

type Props = {
  pedal: Pedal;
  checked: string[];
  onToggle: (part: string) => void;
  onBack: () => void;
};

export function PartsScreen({ pedal, checked, onToggle, onBack }: Props) {
  return (
    <div className="pedal-screen pedal-screen-compact">
      <BackButton onClick={onBack}>{pedal.name}</BackButton>
      <div className="pedal-intro">
        <h1 className="pedal-heading pedal-heading-medium">
          Platine und Teile
        </h1>
        <p className="pedal-text">
          {checked.length} von {parts.length} Teilen bereit. Tippe ab, was du
          schon hast.
        </p>
      </div>
      <div className="pedal-card pedal-shop">
        <div className="pedal-row">
          <span className="pedal-label">Platine bestellen</span>
          <span className="pedal-ad-label">Anzeige</span>
        </div>
        <span className="pedal-text-small">
          Fertige Platine beim Partner-Shop: [SHOP-NAME]
        </span>
        {/* TODO: Link the partner shop once it is known. */}
        <a href="#" className="pedal-shop-link">
          Zum Shop
        </a>
      </div>
      <div className="pedal-card pedal-parts">
        {parts.map((part) => (
          <button
            key={part}
            type="button"
            className="pedal-part"
            aria-pressed={checked.includes(part)}
            onClick={() => onToggle(part)}
          >
            <span className="pedal-checkbox">
              <IconCheck />
            </span>
            {part}
          </button>
        ))}
      </div>
    </div>
  );
}
