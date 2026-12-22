import { createBom, type Mod } from "@/config/mods";

type Props = {
  pedalId: string;
  mods: Mod[];
};

/** Offers the changed parts list if the mods affect it. */
export function BomDownload({ pedalId, mods }: Props) {
  if (!mods.some(({ bomRow }) => bomRow)) {
    return (
      <p className="pedal-caption">
        Die Stückliste für die Platine bleibt gleich.
      </p>
    );
  }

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
        Lade beim Bestellen diese Stückliste statt der originalen hoch. Sie
        nennt Bezeichnung, Platz und Größe. Wähle beim Hersteller zu jeder Zeile
        ein lieferbares Teil.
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
        , Werte geändert, ohne Teilenummern.
      </p>
    </>
  );
}
