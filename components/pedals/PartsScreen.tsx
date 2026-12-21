import { useRef, useState } from "react";
import { IconCheck } from "@/components/icons/Check";
import { IconChevronRight } from "@/components/icons/ChevronRight";
import { BackButton } from "@/components/pedals/BackButton";
import { BuildView } from "@/components/pedals/BuildView";
import { highlight } from "@/components/pedals/highlight";
import { PartDialog } from "@/components/pedals/PartDialog";
import { PartValues } from "@/components/pedals/PartValues";
import { circuits } from "@/config/circuits";
import {
  getSetting,
  type PartId,
  type PartSettings,
  parts,
} from "@/config/parts";
import type { Pedal } from "@/config/pedals";

type Props = {
  pedal: Pedal;
  installed: PartId[];
  settings: PartSettings;
  onToggle: (part: PartId) => void;
  onSetting: (part: PartId, setting: number) => void;
  onBack: () => void;
};

export function PartsScreen({
  pedal,
  installed,
  settings,
  onToggle,
  onSetting,
  onBack,
}: Props) {
  const [openId, setOpenId] = useState<PartId | null>(null);
  const changedInDialog = useRef(false);
  const buildView = useRef<HTMLDivElement>(null);
  const circuit = circuits[pedal.id];
  const openPart = parts.find(({ id }) => id === openId);

  return (
    <div className="pedal-screen pedal-screen-compact" style={highlight(pedal)}>
      <BackButton onClick={onBack}>{pedal.name}</BackButton>
      <div className="pedal-intro">
        <h1 className="pedal-heading pedal-heading-medium">
          Platine und Teile
        </h1>
        <p className="pedal-text">
          {installed.length} von {parts.length} Teilen bereit. Hake ab, was du
          hast, oder tippe ein Teil an.
        </p>
      </div>
      <div ref={buildView} className="build-view-container">
        <BuildView
          installed={installed}
          settings={settings}
          onOpen={setOpenId}
        />
      </div>
      <div className="pedal-card pedal-parts">
        {parts.map(({ id, label }) => (
          <div key={id} className="pedal-part">
            <button
              type="button"
              className="pedal-part-check"
              aria-label={`${label} bereit`}
              aria-pressed={installed.includes(id)}
              onClick={() => onToggle(id)}
            >
              <span className="pedal-checkbox">
                <IconCheck />
              </span>
            </button>
            <button
              type="button"
              className="pedal-part-details"
              aria-haspopup="dialog"
              onClick={() => setOpenId(id)}
            >
              {label}
              <IconChevronRight />
            </button>
          </div>
        ))}
      </div>
      {circuit && <PartValues circuit={circuit} />}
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
      {openPart && (
        <PartDialog
          key={openPart.id}
          part={openPart}
          setting={getSetting(openPart, settings)}
          installed={installed.includes(openPart.id)}
          onSetting={(setting) => onSetting(openPart.id, setting)}
          onToggle={() => {
            changedInDialog.current = true;
            onToggle(openPart.id);
          }}
          onClose={() => {
            setOpenId(null);
            // Show the part dropping into place, or the gap it leaves.
            if (changedInDialog.current) {
              changedInDialog.current = false;
              buildView.current?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
      )}
    </div>
  );
}
