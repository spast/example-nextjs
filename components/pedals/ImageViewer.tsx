import { useLayoutEffect, useRef, useState } from "react";
import type { Schematic } from "@/config/circuits";

const ZOOM_LEVELS = [1, 1.75, 3, 5];

type Props = {
  image: Schematic;
  /** What the image shows, for screen readers. */
  kind: "Schaltplan" | "Platine";
};

export function ImageViewer({ image, kind }: Props) {
  const { label, src, width, height } = image;
  const [level, setLevel] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  // Center of the visible area, relative to the size of the image.
  const center = useRef({ x: 0.5, y: 0.5 });

  function zoomTo(nextLevel: number) {
    const element = viewport.current;
    if (element) {
      center.current = {
        x: (element.scrollLeft + element.clientWidth / 2) / element.scrollWidth,
        y:
          (element.scrollTop + element.clientHeight / 2) / element.scrollHeight,
      };
    }
    setLevel(nextLevel);
  }

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    element.scrollTo(
      center.current.x * element.scrollWidth - element.clientWidth / 2,
      center.current.y * element.scrollHeight - element.clientHeight / 2,
    );
  }, [level]);

  return (
    <figure className="image-viewer">
      <div className="pedal-row">
        <figcaption className="pedal-label">{label}</figcaption>
        <div className="image-viewer-zoom">
          <button
            type="button"
            aria-label={`${label} verkleinern`}
            disabled={level === 0}
            onClick={() => zoomTo(level - 1)}
          >
            −
          </button>
          <button
            type="button"
            aria-label={`${label} vergrößern`}
            disabled={level === ZOOM_LEVELS.length - 1}
            onClick={() => zoomTo(level + 1)}
          >
            +
          </button>
        </div>
      </div>
      <div
        ref={viewport}
        className="image-viewer-viewport"
        role="region"
        aria-label={`${kind}: ${label}`}
        tabIndex={0}
      >
        <img
          src={src}
          alt={`${kind}: ${label}`}
          width={width}
          height={height}
          style={{ width: `${ZOOM_LEVELS[level] * 100}%` }}
        />
      </div>
    </figure>
  );
}
