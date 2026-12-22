import { createBom, type Mod } from "@/config/mods";

type Props = {
  pedalId: string;
  mods: Mod[];
};

/** Offers the changed parts list if the mods affect it. */
export function BomDownload({ pedalId, mods }: Props) {
  const rows = mods.flatMap(({ bomRow }) => (bomRow ? [bomRow] : []));
  if (rows.length === 0) {
    return (
      <p className="pedal-caption">
        Die Stückliste für die Platine bleibt gleich.
      </p>
    );
  }
  const missing = rows.filter(([, , , partNumber]) => !partNumber);

  function download() {
    const csv = createBom(pedalId, mods);
    if (!csv) return;
    // The byte order mark tells spreadsheets that this is UTF-8.
    const url = URL.createObjectURL(
      new Blob(["\ufeff", csv], { type: "text/csv" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `BOM-${pedalId}-mod.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <p className="pedal-caption">
        Lade beim Bestellen diese Stückliste statt der originalen hoch.
        {missing.length > 0 &&
          ` Für ${missing.map(([, id]) => id.replaceAll(",", ", ")).join(", ")} fehlt die Teilenummer. Such beim Hersteller nach dem Wert und wähle ein lieferbares Teil.`}
      </p>
      <button
        type="button"
        className="pedal-button-secondary"
        onClick={download}
      >
        Stückliste herunterladen
      </button>
      <p className="pedal-caption pedal-license">
        Stückliste von Cleveland Music Co.,{" "}
        <a
          href="https://creativecommons.org/licenses/by-sa/4.0/deed.de"
          target="_blank"
          rel="noreferrer"
        >
          CC BY-SA 4.0
        </a>
        , Werte geändert.
      </p>
    </>
  );
}
