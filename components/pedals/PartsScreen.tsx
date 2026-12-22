import { useRef, useState } from "react";
import { IconCheck } from "@/components/icons/Check";
import { IconChevronRight } from "@/components/icons/ChevronRight";
import { BackButton } from "@/components/pedals/BackButton";
import { BoardCredit } from "@/components/pedals/BoardCredit";
import { BoardView } from "@/components/pedals/BoardView";
import { BuildView } from "@/components/pedals/BuildView";
import { highlight } from "@/components/pedals/highlight";
import { ModList } from "@/components/pedals/ModList";
import { PartDialog } from "@/components/pedals/PartDialog";
import { PartValues } from "@/components/pedals/PartValues";
import { boards } from "@/config/boards";
import { circuits } from "@/config/circuits";
import {
  getSetting,
  type PartSettings,
  parts as generalParts,
} from "@/config/parts";
import type { Mod } from "@/config/mods";
import type { Pedal } from "@/config/pedals";

type Props = {
  pedal: Pedal;
  installed: string[];
  mods: Mod[];
  settings: PartSettings;
  onToggle: (part: string) => void;
  onSetting: (part: string, setting: number) => void;
  onBack: () => void;
};

export function PartsScreen({
  pedal,
  installed,
  mods,
  settings,
  onToggle,
  onSetting,
  onBack,
}: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const changedInDialog = useRef(false);
  const buildView = useRef<HTMLDivElement>(null);
  const board = boards[pedal.id];
  const parts = (board?.parts ?? generalParts).map(
    (part) => mods.find((mod) => mod.part?.id === part.id)?.part ?? part,
  );
  const [viewId, setViewId] = useState(board?.views[0].id);
  const [focusedPart, setFocusedPart] = useState<string | null>(null);
  const view = board?.views.find(({ id }) => id === viewId);
  const circuit = circuits[pedal.id];
  const openPart = parts.find(({ id }) => id === openId);

  function toggle(id: string) {
    onToggle(id);
    // Turn the board to the side that shows the part.
    const spots = board?.parts.find((part) => part.id === id)?.spots;
    if (spots) {
      setViewId(spots[0].view);
      setFocusedPart(id);
    }
  }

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
        {board && view ? (
          <>
            <div className="pedal-chips" role="group" aria-label="Ansicht">
              {board.views.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  className="pedal-chip"
                  aria-pressed={id === viewId}
                  onClick={() => setViewId(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <BoardView
              key={view.id}
              board={board}
              view={view}
              installed={installed}
              settings={settings}
              focusedPart={focusedPart}
              onOpen={setOpenId}
            />
            <BoardCredit
              change={view.image ? "verkleinert, Teile ergänzt" : "vereinfacht"}
            />
          </>
        ) : (
          <BuildView
            installed={installed}
            settings={settings}
            onOpen={setOpenId}
          />
        )}
      </div>
      <div className="pedal-card pedal-parts">
        {parts.map(({ id, label }) => (
          <div key={id} className="pedal-part">
            <button
              type="button"
              className="pedal-part-check"
              aria-label={`${label} bereit`}
              aria-pressed={installed.includes(id)}
              onClick={() => toggle(id)}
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
      <ModList mods={mods} />
      {circuit && <PartValues circuit={circuit} />}
      {/* The partner shop does not sell the boards of others. */}
      {!board && (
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
      )}
      {openPart && (
        <PartDialog
          key={openPart.id}
          part={openPart}
          setting={getSetting(openPart, settings)}
          installed={installed.includes(openPart.id)}
          onSetting={(setting) => onSetting(openPart.id, setting)}
          onToggle={() => {
            changedInDialog.current = true;
            toggle(openPart.id);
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
