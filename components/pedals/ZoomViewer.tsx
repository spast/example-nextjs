import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const ZOOM_LEVELS = [1, 1.75, 3, 5];

type Props = {
  label: string;
  /** What is shown, for screen readers. */
  kind: "Schaltplan" | "Platine";
  initialLevel?: number;
  /** Scrolls there when it changes. Relative to the size of the content. */
  focus?: { x: number; y: number } | null;
  children: (style: CSSProperties) => ReactNode;
};

export function ZoomViewer({
  label,
  kind,
  initialLevel = 0,
  focus,
  children,
}: Props) {
  const [level, setLevel] = useState(initialLevel);
  const viewport = useRef<HTMLDivElement>(null);
  // Center of the visible area, relative to the size of the content.
  const center = useRef(initialLevel > 0 ? { x: 0, y: 0 } : { x: 0.5, y: 0.5 });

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

  const [x, y] = [focus?.x, focus?.y];
  useEffect(() => {
    const element = viewport.current;
    if (!element || x === undefined || y === undefined) return;
    center.current = { x, y };
    element.scrollTo({
      left: x * element.scrollWidth - element.clientWidth / 2,
      top: y * element.scrollHeight - element.clientHeight / 2,
      behavior: "smooth",
    });
  }, [x, y]);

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
        {children({ width: `${ZOOM_LEVELS[level] * 100}%` })}
      </div>
    </figure>
  );
}
