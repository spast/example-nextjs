import IconArrowExternal from "@/components/icons/ArrowExternal";
import { type Circuit, getSchematicUrl } from "@/config/circuits";

type Props = {
  circuit: Circuit;
};

export function SchematicLink({ circuit }: Props) {
  return (
    <a
      href={getSchematicUrl(circuit)}
      target="_blank"
      rel="noreferrer"
      className="pedal-source-link"
    >
      LTspice-Schaltplan auf GitHub
      <IconArrowExternal />
    </a>
  );
}
