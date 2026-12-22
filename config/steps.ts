import type { BoardSide } from "@/components/pedals/Perfboard";
import { CLEVELAND, type Schematic } from "@/config/circuits";
import { getLayout, holeName, isTerminal, voltages } from "@/config/layouts";
import {
  boardSize,
  describePins,
  getLayoutParts,
  terminalName,
} from "@/config/layouts/parts";
import type { PartKind } from "@/config/parts";
import { FLASHER_URL } from "@/config/programs";

export type Step = {
  title: string;
  text: string;
  warning?: string;
  /** Board image by Cleveland Music Co. See public/pedals/boards/README.md. */
  image?: Schematic;
  link?: { label: string; href: string };
  /** One of our own boards, with the parts of this step. */
  board?: { side: BoardSide; parts: string[]; earlier: string[] };
  /** What to solder where. */
  items?: string[];
  /** Shows the wiring of jacks, power and footswitch. */
  hasWiring?: boolean;
};

const POWER_WARNING =
  "Nur 9-V-Netzteile für Effektpedale mit Minus in der Mitte verwenden.";

function board(
  name: string,
  side: "front" | "back",
  width: number,
  height: number,
): Schematic {
  return {
    label: side === "front" ? "Bestückungsseite" : "Rückseite",
    src: `/pedals/boards/${name}-${side}.png`,
    width,
    height,
  };
}

function orderStep(directory: string, gerber: string, bom: string): Step {
  return {
    title: "Platine bestellen",
    text: `Lade beim Platinenhersteller drei Dateien hoch: ${gerber} für die Platine, ${bom} als Stückliste und CPL.csv für die Positionen. Prüfe in der Vorschau, ob Dioden, ICs und Transistoren richtig herum liegen. Die großen Teile bestellst du extra. Laut Quelle sind die Dateien nur mit JLCPCB getestet.`,
    link: {
      label: "Dateien auf GitHub",
      href: `${CLEVELAND}/${directory}/fabrication`,
    },
  };
}

const testStep: Step = {
  title: "Vor dem Einbau testen",
  text: "Miss zuerst ohne Strom den Widerstand zwischen Plus und GND. Bleibt er bei 0 Ω, suche den Kurzschluss. Schließe sonst Netzteil, Gitarre und Verstärker an und drehe alle Regler einmal durch. Erst dann kommt alles ins Gehäuse.",
  warning: POWER_WARNING,
};

// The source has no wiring diagram for the jacks and the footswitch.
function wiringStep(plus: string): Step {
  return {
    hasWiring: true,
    title: "Buchsen und Fußschalter verdrahten",
    text: `Die Platine hat vier Anschlüsse. IN und OUT gehen an den Fußschalter, ${plus} an Plus der DC-Buchse und GND an die Masse aller Buchsen. Die Quelle enthält dafür keinen Verdrahtungsplan. Der hier ist unser eigener.`,
    warning:
      "Bei Effektpedalen liegt Plus außen am Stecker und Minus in der Mitte. Prüfe die Kontakte der DC-Buchse mit dem Multimeter.",
  };
}

const POTS_TEXT =
  "Die Potis kommen auf die Rückseite, gelötet wird auf der Bestückungsseite. Vergleiche jeden Wert mit dem Aufdruck. Isoliere die Rückseiten der Potis mit Staubkappen oder Isolierband.";
const POTS_WARNING =
  "Ohne Isolierung können die Metallgehäuse der Potis Kontakte auf der Platine kurzschließen.";

/** Guides for pedals whose boards come with the small parts in place. */
const stepsByPedal: Partial<Record<string, Step[]>> = {
  "mosfet-overdrive": [
    orderStep("the-heights", "heights-no-branding.zip", "BOM.csv"),
    {
      title: "Lieferung prüfen",
      text: "Vergleiche die Platine mit dem Bild. Fehlt ein kleines Bauteil oder sitzt eins schief? Leer bleiben nur C4, C6, die vier Potis und die Anschlüsse unten.",
      image: board("mosfet-overdrive", "front", 1600, 1153),
    },
    {
      title: "Elkos einlöten",
      text: "C4 (100 µF) und C6 (47 µF) kommen auf die Bestückungsseite, beide mit mindestens 25 V. Das längere Bein ist Plus und gehört in das eckige Lötauge beim +. Kürze die Beine danach.",
      warning: "Falsch herum eingelötet kann ein Elko kaputtgehen.",
      image: board("mosfet-overdrive", "front", 1600, 1153),
    },
    {
      title: "Potis einlöten",
      text: POTS_TEXT,
      warning: POTS_WARNING,
      image: board("mosfet-overdrive", "back", 1600, 1153),
    },
    wiringStep("+V"),
    testStep,
  ],
  "four-stage-fuzz": [
    orderStep("the-why", "the-why.zip", "BOM_gilmour.csv"),
    {
      title: "Lieferung prüfen",
      text: "Vergleiche die Platine mit dem Bild. Fehlt ein kleines Bauteil oder sitzt eins schief? Leer bleiben nur der Elko (100 µF), die drei Potis und die Anschlüsse unten.",
      image: board("four-stage-fuzz", "front", 918, 731),
    },
    {
      title: "Elko einlöten",
      text: "Der Elko mit 100 µF und 25 V kommt auf die Bestückungsseite. Das längere Bein ist Plus und gehört in das eckige Lötauge beim +. Kürze die Beine danach.",
      warning: "Falsch herum eingelötet kann der Elko kaputtgehen.",
      image: board("four-stage-fuzz", "front", 918, 731),
    },
    {
      title: "Potis einlöten",
      text: `${POTS_TEXT} Für Sustain und Volume gehen auch logarithmische Potis (A100K).`,
      warning: POTS_WARNING,
    },
    wiringStep("9V"),
    testStep,
  ],
  "double-overdrive": [
    orderStep("superior", "superior-no-branding_gerbers.zip", "BOM.csv"),
    {
      title: "Lieferung prüfen",
      text: "Vergleiche die Platine mit dem Bild. Fehlt ein kleines Bauteil oder sitzt eins schief? Leer bleiben nur C11, C13, C14, D10, D11, der Trimmer, die acht Potis, die zwei Kippschalter und die Anschlüsse unten.",
      image: board("double-overdrive", "front", 1600, 567),
    },
    {
      title: "Trimmer, Kondensatoren und LEDs",
      text: "Diese Teile kommen vor den Potis auf die Bestückungsseite, weil einige Lötstellen später unter den Potis liegen: der Trimmer (10 kΩ), C13 (100 pF, ohne Polung), die Elkos C11 und C14 (47 µF) und die roten LEDs D10 und D11. Bei Elkos und LEDs gehört das längere Bein zum +.",
      warning:
        "Die beiden LEDs sitzen entgegengesetzt. Achte bei jeder einzeln auf das +.",
      image: board("double-overdrive", "front", 1600, 567),
    },
    {
      title: "Potis und Kippschalter einlöten",
      text: `${POTS_TEXT} Die Kippschalter zeigen in dieselbe Richtung wie die Potis. Links auf der Bestückungsseite sitzt der mit Mittelstellung, rechts der mit zwei Stellungen.`,
      warning: POTS_WARNING,
      image: board("double-overdrive", "back", 1600, 567),
    },
    {
      title: "Buchsen und Fußschalter verdrahten",
      hasWiring: true,
      text: "Die Quelle hat dafür noch keinen Plan, dieser hier ist unser eigener und nicht nachgebaut. E_I und E_O sind Ein- und Ausgang des ersten Overdrives, W_I und W_O die des zweiten. Jeder bekommt einen eigenen Fußschalter.",
      warning:
        "Diese Platine hat keinen Verpolschutz. Setze eine Schottky-Diode wie die SM5817 in die Plusleitung, bevor du ein Netzteil anschließt.",
    },
    testStep,
  ],
  digital: [
    {
      title: "Platinen bestellen",
      text: "Du brauchst drei Platinen, jede hat eine eigene Gerber-Datei (.zip). BOM.csv und CPL.csv gehören nur zur Hauptplatine hothouse-no-branding.zip. Die beiden anderen bestellst du unbestückt. Die großen Teile und das Daisy-Modul kaufst du extra. Laut Quelle sind die Dateien nur mit JLCPCB getestet.",
      link: {
        label: "Dateien auf GitHub",
        href: `${CLEVELAND}/hothouse/fabrication`,
      },
    },
    {
      title: "Lieferung prüfen",
      text: "Fehlt auf der Hauptplatine ein kleines Bauteil oder sitzt eins schief? Leer bleiben dort nur C17, der Platz für das Daisy-Modul, die sechs Potis, die drei Kippschalter und die zwei Anschlussreihen.",
    },
    {
      title: "Hauptplatine löten",
      text: "Löte zuerst C17 (100 µF) ein, das längere Bein gehört zum +. Dann folgen die zwei Buchsenleisten mit je 20 Kontakten für das Daisy-Modul. Potis und Kippschalter kommen zuletzt auf die Rückseite. Isoliere die Rückseiten der Potis.",
      warning: "Falsch herum eingelötet kann der Elko kaputtgehen.",
    },
    {
      title: "Zusatzplatinen löten",
      text: "Auf eine Platine kommen die Klinkenbuchsen und die DC-Buchse, auf die andere Fußtaster und LEDs. Stecke die Teile auf der Seite mit dem Aufdruck PLACE PARTS THIS SIDE ein und löte auf der Seite SOLDER THIS SIDE.",
    },
    {
      title: "Platinen verbinden",
      text: "Verbinde beide Zusatzplatinen über je ein 6-poliges Flachbandkabel mit der Hauptplatine. Vergleiche an jeder Ader die Beschriftung auf beiden Seiten.",
      link: {
        label: "Bauanleitung des Herstellers",
        href: "https://github.com/clevelandmusicco/HothouseExamples/wiki/Cleveland-Music-Co.-Hothouse-DIY-Digital-Signal-Processing-Pedal-Kit-Build-Guide-(Stereo-Version)",
      },
    },
    {
      title: "Effekt aufspielen",
      text: "Verbinde das Daisy-Modul per USB mit dem Computer, bevor du es einsteckst. Such dir im Menü des Pedals unter „Programme“ einen Effekt aus und spiele ihn mit dem Hothouse Flasher auf. Das geht nur mit Chrome oder Edge am Computer. Ohne Programm bleibt das Pedal stumm.",
      link: {
        label: "Hothouse Flasher öffnen",
        href: FLASHER_URL,
      },
    },
    {
      ...testStep,
      text: "Miss ohne Strom und ohne Daisy-Modul den Widerstand zwischen +9V und GND. Bleibt er bei 0 Ω, suche den Kurzschluss. Stecke sonst das Modul ein, Pin 1 an die Markierung 1. Schließe Netzteil, Gitarre und Verstärker an und probiere alle Regler und Schalter.",
      warning: `Falsch herum eingesteckt kann das Daisy-Modul kaputtgehen. ${POWER_WARNING}`,
    },
  ],
};

const PART_STEPS: {
  title: string;
  kinds: PartKind[];
  text: string;
  warning?: string;
}[] = [
  {
    title: "Widerstände einlöten",
    kinds: ["resistors"],
    text: "Beine durchstecken, leicht umbiegen, löten, Überstand abknipsen. Miss jeden Wert vorher mit dem Multimeter.",
  },
  {
    title: "Dioden einlöten",
    kinds: ["diode"],
    text: "Dioden haben eine Polung. Der Ring gehört in das Loch, das hier mit Ring angegeben ist.",
    warning: "Eine verdrehte Diode sperrt in der falschen Richtung.",
  },
  {
    title: "IC-Sockel einlöten",
    kinds: ["chip"],
    text: "Löte nur die Sockel ein, mit der Kerbe wie im Bild. Die ICs steckst du erst nach dem ersten Test hinein.",
  },
  {
    title: "Kondensatoren einlöten",
    kinds: ["capacitors"],
    text: "Diese Kondensatoren haben keine Polung. Vergleiche den Aufdruck mit der Teileliste.",
  },
  {
    title: "Transistoren einlöten",
    kinds: ["transistor"],
    text: "Die flache Seite zeigt wie im Bild. Vergleiche die Reihenfolge der Beine mit dem Datenblatt, sie kann je nach Hersteller abweichen. Zügig löten.",
  },
  {
    title: "Elkos und große Teile einlöten",
    kinds: ["trimmer", "electrolytic", "inductor"],
    text: "Elkos haben eine Polung. Das längere Bein ist Plus, der Streifen auf dem Gehäuse zeigt Minus.",
    warning: "Falsch herum eingelötet kann ein Elko kaputtgehen.",
  },
];

/** Guide for one of our own boards. */
function createLayoutSteps(pedalId: string): Step[] {
  const layout = getLayout(pedalId);
  if (!layout) return [];
  const { board } = layout;
  const { columns, rows, wires } = board;
  const list = getLayoutParts(pedalId);
  const lastRow = String.fromCharCode(64 + rows);
  const earlier: string[] = [];
  const steps: Step[] = [
    {
      title: "Platine vorbereiten",
      text: `Schneide eine Lochrasterplatine mit einzelnen Lötpunkten auf ${columns} × ${rows} Löcher zu (${boardSize(pedalId).toLowerCase()}). Beschrifte die Reihen mit A bis ${lastRow} und die Spalten mit 1 bis ${columns}. C5 heißt dann: Reihe C, Spalte 5.`,
      warning:
        "Diese Platine ist unser eigener Entwurf. Die Verbindungen sind geprüft und die Schaltung ist simuliert, aber noch niemand hat sie nachgebaut.",
      board: { side: "parts", parts: [], earlier: [] },
    },
  ];
  for (const { title, kinds, text, warning } of PART_STEPS) {
    const lines = list.filter(({ kind }) => kinds.includes(kind));
    if (lines.length === 0) continue;
    const names = lines.flatMap(({ members }) => members);
    steps.push({
      title,
      text,
      warning,
      board: { side: "parts", parts: names, earlier: [...earlier] },
      items: lines.flatMap(({ label, members }) =>
        members.flatMap((name) => {
          const part = board.parts.find((other) => other.name === name);
          const value = label.replace(/^\d+ × /, "").replace(/^\S+ /, "");
          return part ? [`${name}, ${value}: ${describePins(part)}`] : [];
        }),
      ),
    });
    earlier.push(...names);
  }
  steps.push({
    title: "Verbindungen löten",
    text: `Drehe die Platine um. Folge den grauen Bahnen mit blankem Draht oder abgeknipsten Beinen und verlöte sie an jedem Punkt.${wires.length > 0 ? " Danach kommen die isolierten Drähte, im Bild farbig und nummeriert." : ""}`,
    warning:
      "Das Bild ist gespiegelt, so wie du die Platine von hinten siehst. Bahnen, die sich nicht treffen, dürfen sich nicht berühren.",
    board: { side: "solder", parts: [], earlier: [] },
    items: wires.map(
      ({ from, to }, index) =>
        `Draht ${index + 1}: ${holeName(from)} → ${holeName(to)}`,
    ),
  });
  const controls = board.parts.filter(
    (part) => isTerminal(part) && part.at[1] === 0,
  );
  const hasRotary = list.some(({ kind }) => kind === "rotary");
  steps.push(
    {
      title: "Regler anschließen",
      text: `Verbinde jeden Regler mit isoliertem Draht. Bein 1 ist links, wenn du von vorn auf die Achse schaust und die Beine nach unten zeigen.${hasRotary ? " Beim Drehschalter gehören Mitte und Kontakte 1 bis 4 je zu einer Ebene." : ""}`,
      board: {
        side: "parts",
        parts: controls.map(({ name }) => name),
        earlier: [...earlier],
      },
      items: controls.flatMap(({ pins }) =>
        pins.map(
          ({ hole, label }) => `${terminalName(label)}: ${holeName(hole)}`,
        ),
      ),
    },
    {
      title: "Buchsen und Fußschalter verdrahten",
      text: "Die Anschlüsse am unteren Rand der Platine gehen an Buchsen, Fußschalter und LED.",
      warning:
        "Bei Effektpedalen liegt Plus außen am Stecker und Minus in der Mitte. Prüfe die Kontakte der DC-Buchse mit dem Multimeter.",
      hasWiring: true,
    },
  );
  const hasChips = list.some(({ kind }) => kind === "chip");
  const measured = Object.entries(voltages[pedalId] ?? {});
  steps.push({
    ...testStep,
    text: `Miss zuerst ohne Strom den Widerstand zwischen +9 V und GND. Bleibt er bei 0 Ω, suche den Kurzschluss. ${hasChips ? "Schließe dann das Netzteil an und prüfe die Versorgung an den leeren Sockeln. Trenne es wieder und stecke die ICs mit der Kerbe wie im Bild ein. " : ""}Miss danach diese Spannungen gegen GND, ohne Gitarre. Sie stammen aus der Simulation, 10 bis 20 % Abweichung sind normal. An hochohmigen Punkten zeigt das Multimeter weniger an.`,
    items: measured.map(
      ([name, pins]) =>
        `${name}: ${Object.entries(pins ?? {})
          .map(([pin, value]) => `${pin} ${value.toLocaleString("de-DE")} V`)
          .join(", ")}`,
    ),
    board: { side: "parts", parts: [], earlier: [...earlier] },
  });
  return steps;
}

const cache = new Map<string, Step[]>();

export function getSteps(pedalId: string) {
  const steps =
    stepsByPedal[pedalId] ?? cache.get(pedalId) ?? createLayoutSteps(pedalId);
  cache.set(pedalId, steps);
  return steps;
}
