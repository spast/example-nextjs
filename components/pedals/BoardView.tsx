import { useEffect, useRef } from "react";
import { BoardPartGraphic } from "@/components/pedals/BoardPartGraphic";
import type { Board, BoardView as View, Spot } from "@/config/boards";
import { getSetting, type PartKind, type PartSettings } from "@/config/parts";

// These parts are drawn in line with their pads, from the first to the last.
const ALIGNED: PartKind[] = ["electrolytic", "led", "mica", "toggle"];
const MARGIN = 2;

type Props = {
  board: Board;
  view: View;
  installed: string[];
  settings: PartSettings;
  /** Scrolled into view when it changes. */
  focusedPart: string | null;
  onOpen: (part: string) => void;
};

/** One side of a board, to scale. Every part is also in the parts list. */
export function BoardView({
  board,
  view,
  installed,
  settings,
  focusedPart,
  onOpen,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const { width, height, mirrored, overhang = 0, image } = view;
  const total = width + 2 * MARGIN;
  const toX = (x: number) => (mirrored ? width - x : x);
  const toY = (y: number) => height - y;
  const viewsOfBoard = board.views.filter(
    (other) => other.board === view.board,
  );

  const focusedX = board.parts
    .find(({ id }) => id === focusedPart)
    ?.spots?.find((spot) => spot.view === view.id)?.center[0];

  useEffect(() => {
    const element = scroller.current;
    if (!element || focusedX === undefined) return;
    const x = (mirrored ? width - focusedX : focusedX) + MARGIN;
    element.scrollTo({
      left: (x / total) * element.scrollWidth - element.clientWidth / 2,
    });
  }, [focusedX, mirrored, width, total]);

  function angle({ pads }: Spot) {
    const [first, last] = [pads[0], pads[pads.length - 1]];
    const radians = Math.atan2(
      toY(last[1]) - toY(first[1]),
      toX(last[0]) - toX(first[0]),
    );
    return (radians * 180) / Math.PI;
  }

  return (
    <div ref={scroller} className="board-scroller">
      <svg
        className="board-view"
        viewBox={`${-MARGIN} ${-MARGIN - overhang} ${total} ${height + overhang + 2 * MARGIN}`}
        style={{ minWidth: `${total * 5.5}px` }}
        aria-hidden="true"
      >
        <g
          className={
            view.board !== "main"
              ? installed.includes("daughterboards")
                ? "board-installed"
                : "board-missing"
              : installed.includes("board")
                ? "board-installed"
                : "board-missing"
          }
          onClick={() =>
            onOpen(view.board === "main" ? "board" : "daughterboards")
          }
        >
          {image ? (
            <image
              href={image}
              width={width}
              height={height}
              preserveAspectRatio="none"
            />
          ) : (
            <rect
              className="board-plain"
              width={width}
              height={height}
              rx="2.5"
            />
          )}
        </g>
        {board.parts.flatMap(({ id, spots = [] }) =>
          spots
            .filter((spot) => viewsOfBoard.some((v) => v.id === spot.view))
            .flatMap(({ pads }) => pads)
            .map(([x, y]) => (
              <circle
                key={`${id}-${x}-${y}`}
                className={installed.includes(id) ? "board-joint" : "board-pad"}
                // The images already show the empty pads.
                display={image && !installed.includes(id) ? "none" : undefined}
                cx={toX(x)}
                cy={toY(y)}
                r="0.95"
              />
            )),
        )}
        {board.parts.flatMap((part) =>
          (part.spots ?? []).map((spot, index) => {
            if (spot.view !== view.id) return null;
            const rotation = ALIGNED.includes(part.kind) ? angle(spot) : 0;
            return (
              <g
                key={`${part.id}-${index}`}
                className={
                  installed.includes(part.id)
                    ? "build-part build-part-installed"
                    : "build-part"
                }
                transform={`translate(${toX(spot.center[0])} ${toY(spot.center[1])}) rotate(${rotation})`}
                onClick={() => onOpen(part.id)}
              >
                <circle className="build-hit-area" r="4" />
                <g className="board-part">
                  <BoardPartGraphic
                    kind={part.kind}
                    setting={getSetting(part, settings)}
                    index={index}
                  />
                </g>
              </g>
            );
          }),
        )}
      </svg>
    </div>
  );
}
