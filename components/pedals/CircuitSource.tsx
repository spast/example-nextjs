import IconArrowExternal from "@/components/icons/ArrowExternal";
import type { Circuit } from "@/config/circuits";

type Props = {
  circuit: Circuit;
};

export function CircuitSource({ circuit }: Props) {
  return (
    <div>
      {circuit.license && (
        <p className="pedal-caption pedal-license">
          Schaltung von Cleveland Music Co.,{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/deed.de"
            target="_blank"
            rel="noreferrer"
          >
            {circuit.license}
          </a>
          . Schaltpläne zugeschnitten und umgefärbt.
        </p>
      )}
      <a
        href={circuit.url}
        target="_blank"
        rel="noreferrer"
        className="pedal-source-link"
      >
        {circuit.license
          ? "Originaldateien auf GitHub"
          : "LTspice-Schaltplan auf GitHub"}
        <IconArrowExternal />
      </a>
    </div>
  );
}
