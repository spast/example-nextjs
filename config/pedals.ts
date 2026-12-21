export type PedalType = "Booster" | "Fuzz" | "Overdrive";

export type Pedal = {
  id: string;
  name: string;
  type: PedalType;
  level: string;
  free: boolean;
  short: string;
  blurb: string;
  /** Highlight color, like the LED on the finished pedal. */
  color: string;
};

export const pedals: Pedal[] = [
  {
    id: "booster",
    name: "Booster",
    type: "Booster",
    level: "Einsteiger",
    free: true,
    short: "Mehr Lautstärke, klarer Klang",
    blurb:
      "Macht dein Signal lauter, ohne den Klang zu verbiegen. Wenige Bauteile, ideal als erstes Pedal.",
    color: "#ffb020",
  },
  {
    id: "fuzz",
    name: "Fuzz",
    type: "Fuzz",
    level: "Mittel",
    free: false,
    short: "Kräftig und kratzig",
    blurb:
      "Kräftige, kratzige Verzerrung mit zwei Transistoren. Klingt nach 60er-Rock.",
    color: "#ff6b9a",
  },
  {
    id: "overdrive",
    name: "Overdrive",
    type: "Overdrive",
    level: "Mittel",
    free: false,
    short: "Warm und mittig",
    blurb:
      "Warme, mittige Verzerrung mit Operationsverstärker und Clipping-Dioden.",
    color: "#5eead4",
  },
];

export type Filter = "Alle" | PedalType;

export const filters: Filter[] = ["Alle", "Booster", "Fuzz", "Overdrive"];

export type Step = {
  title: string;
  text: string;
  warning?: string;
};

export const steps: Step[] = [
  {
    title: "Widerstände einlöten",
    text: "Beginne mit den flachsten Bauteilen. Beine durchstecken, leicht umbiegen, löten, Überstand abknipsen.",
  },
  {
    title: "Kondensatoren einlöten",
    text: "Folienkondensatoren haben keine Polung. Vergleiche den aufgedruckten Wert mit dem Bestückungsplan.",
  },
  {
    title: "Elko einlöten",
    text: "Der Elko hat eine Polung. Der Streifen auf dem Gehäuse und das kürzere Bein zeigen auf Minus.",
    warning: "Falsch herum eingelötet kann der Elko kaputtgehen.",
  },
  {
    title: "Transistor einlöten",
    text: "Die flache Seite zeigt zur Markierung auf der Platine. Zügig löten und nicht zu lange heizen.",
  },
  {
    title: "Poti, Buchsen, Schalter",
    text: "Poti auf die Platine setzen, dann Klinkenbuchsen, DC-Buchse und Fußschalter nach dem Verdrahtungsplan anschließen.",
  },
  {
    title: "Testen",
    text: "Netzteil, Gitarre und Verstärker anschließen und den Schalter treten. Kein Ton? Dann hilft die Fehlersuche unter Grundlagen.",
    warning:
      "Nur 9-V-Netzteile für Effektpedale mit Minus in der Mitte verwenden.",
  },
];

export const parts = [
  "Platine",
  "Widerstände (Werte laut Liste)",
  "Kondensatoren",
  "Elko",
  "Transistor",
  "Poti",
  "2 Klinkenbuchsen 6,3 mm",
  "DC-Buchse 2,1 mm",
  "Fußschalter 3PDT",
  "Gehäuse 125B",
];

export const areas = {
  schematic: {
    title: "Schaltplan",
    body: "Hier erscheint der Schaltplan als zoombare Grafik. Bauteile lassen sich antippen und erklären sich selbst.",
    note: "Quelle und Lizenz stehen unter jedem Schaltplan.",
  },
  tuning: {
    title: "Tuning und Mods",
    body: "Hier stehen Mods mit Bauteil, neuem Wert und Vorher/Nachher-Soundclip.",
    note: "Soundclips folgen.",
  },
};

export const basics = [
  {
    title: "Löten lernen",
    text: "Lötkolben, Zinn, saubere Lötstelle in 5 Schritten",
  },
  { title: "Werkzeug", text: "Was du für dein erstes Pedal brauchst" },
  {
    title: "Bauteile erkennen",
    text: "Widerstände, Kondensatoren, Transistoren, Farbcode",
  },
  {
    title: "Fehlersuche",
    text: "Pedal bleibt stumm? Die häufigsten Ursachen",
  },
];
