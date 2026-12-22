import { ZoomViewer } from "@/components/pedals/ZoomViewer";
import type { Schematic } from "@/config/circuits";

type Props = {
  image: Schematic;
  /** What the image shows, for screen readers. */
  kind: "Schaltplan" | "Platine";
};

export function ImageViewer({ image, kind }: Props) {
  const { label, src, width, height } = image;
  return (
    <ZoomViewer label={label} kind={kind}>
      {(style) => (
        <img
          src={src}
          alt={`${kind}: ${label}`}
          width={width}
          height={height}
          style={style}
        />
      )}
    </ZoomViewer>
  );
}
