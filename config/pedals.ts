export type PedalType =
  | "Booster"
  | "Fuzz"
  | "Overdrive"
  | "Distortion"
  | "Kompressor"
  | "Filter"
  | "Modulation"
  | "Digital";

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
    id: "mosfet-overdrive",
    name: "MOSFET-Overdrive",
    type: "Overdrive",
    level: "Mittel",
    free: true,
    short: "Weich und dynamisch",
    blurb:
      "Mittlere Verzerrung mit MOSFETs und Dioden, die stark auf deinen Anschlag reagiert. Voice regelt Bass und Verzerrung zugleich.",
    color: "#a3e635",
  },
  {
    id: "four-stage-fuzz",
    name: "Sustain-Fuzz",
    type: "Fuzz",
    level: "Mittel",
    free: true,
    short: "Dicht und lang ausklingend",
    blurb:
      "Vier Transistorstufen, zwei davon mit Dioden. Klingt dicht und singt lange nach.",
    color: "#f472b6",
  },
  {
    id: "double-overdrive",
    name: "Doppel-Overdrive",
    type: "Overdrive",
    level: "Fortgeschritten",
    free: true,
    short: "Zwei Overdrives in einem",
    blurb:
      "Zwei Overdrives hintereinander, einzeln oder zusammen nutzbar. Mit umschaltbarem Clipping für beide.",
    color: "#38bdf8",
  },
  {
    id: "digital",
    name: "Digitalpedal",
    type: "Digital",
    level: "Fortgeschritten",
    free: true,
    short: "Programmierbar, viele Effekte",
    blurb:
      "Ein Rechenmodul erzeugt den Effekt. Du lädst fertige Programme darauf oder schreibst eigene.",
    color: "#818cf8",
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
  {
    id: "distortion",
    name: "Distortion",
    type: "Distortion",
    level: "Mittel",
    free: false,
    short: "Hart und bissig",
    blurb:
      "Harte Verzerrung mit einem Operationsverstärker und zwei Dioden gegen Masse. Der Tonregler nimmt Höhen weg.",
    color: "#ff5a4a",
  },
  {
    id: "fuzz-tone",
    name: "Fuzz Plus",
    type: "Fuzz",
    level: "Fortgeschritten",
    free: false,
    short: "Dicht, mit vier Klangstellungen",
    blurb:
      "Fuzz mit drei Transistoren. Ein Drehschalter wählt zwischen vier Klangstellungen.",
    color: "#facc15",
  },
  {
    id: "octave",
    name: "Oktav-Fuzz",
    type: "Fuzz",
    level: "Mittel",
    free: false,
    short: "Eine Oktave höher, leicht schräg",
    blurb:
      "Verdoppelt die Frequenz und legt so eine höhere Oktave über den Ton. Klingt mit einzelnen Noten am klarsten.",
    color: "#4ade80",
  },
  {
    id: "compressor",
    name: "Kompressor",
    type: "Kompressor",
    level: "Fortgeschritten",
    free: false,
    short: "Gleichmäßig, langes Sustain",
    blurb:
      "Macht leise Töne lauter und laute leiser. Töne klingen dadurch länger aus.",
    color: "#f87171",
  },
  {
    id: "equalizer",
    name: "Equalizer",
    type: "Filter",
    level: "Fortgeschritten",
    free: false,
    short: "Sieben Bänder",
    blurb:
      "Sieben Regler von 100 Hz bis 6,4 kHz heben Bereiche an oder senken sie ab. Viele Bauteile, eher kein Erstprojekt.",
    color: "#cbd5e1",
  },
  {
    id: "wah",
    name: "Wah",
    type: "Filter",
    level: "Mittel",
    free: false,
    short: "Sprechender Filter fürs Pedal",
    blurb:
      "Ein Filter mit Spule, dessen Frequenz du mit dem Fuß verschiebst. Braucht ein Wippengehäuse statt der 125B.",
    color: "#fb923c",
  },
  {
    id: "tremolo",
    name: "Tremolo",
    type: "Modulation",
    level: "Mittel",
    free: false,
    short: "Pulsierende Lautstärke",
    blurb:
      "Ein langsamer Oszillator macht das Signal im Takt lauter und leiser. Kommt mit vier Transistoren aus.",
    color: "#60a5fa",
  },
  {
    id: "phaser",
    name: "Phaser",
    type: "Modulation",
    level: "Fortgeschritten",
    free: false,
    short: "Schwebend und kreisend",
    blurb:
      "Vier Filterstufen wandern durch das Klangspektrum, gesteuert von einem langsamen Oszillator.",
    color: "#c084fc",
  },
];

export type Filter = "Alle" | PedalType;

export const filters: Filter[] = [
  "Alle",
  "Booster",
  "Fuzz",
  "Overdrive",
  "Distortion",
  "Kompressor",
  "Filter",
  "Modulation",
  "Digital",
];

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

export const areas = {
  schematic: {
    title: "Schaltplan",
    body: "Hier erscheint der Schaltplan als zoombare Grafik. Bauteile lassen sich antippen und erklären sich selbst.",
    note: "Die Quelle steht unter jedem Schaltplan.",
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
