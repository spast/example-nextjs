/** Descriptions for the switch positions up, middle and down. */
type Positions = [up: string, middle: string, down: string];

export type Control = {
  label: string;
  /** Range or direction, if it helps. */
  hint?: string;
};

type Switch = { label: string; positions: Positions };

export type Effect =
  | "Echo"
  | "Hall"
  | "Chorus und Flanger"
  | "Phaser und Vibe"
  | "Tremolo"
  | "Klangflächen"
  | "Verzerrung"
  | "Tonband und Lo-Fi";

/** Ready-made firmware for the digital pedal. */
export type Program = {
  /** Also the folder name of the source, unless there is a path. */
  id: string;
  name: string;
  author: string;
  /** Path of the source in the repository. */
  path?: string;
  effects: Effect[];
  summary: string;
  /** Knobs 1 to 6. Null if the program does not use it. */
  knobs: (Control | null)[];
  /** Toggle switches 1 to 3. */
  switches: (Switch | null)[];
  footswitches: [left: string, right: string];
  note?: string;
  /** Uses the external memory. The Daisy Seed with 1 MB has too little. */
  needsMemory?: boolean;
};

export const effects: Effect[] = [
  "Echo",
  "Hall",
  "Chorus und Flanger",
  "Phaser und Vibe",
  "Tremolo",
  "Klangflächen",
  "Verzerrung",
  "Tonband und Lo-Fi",
];

export const FLASHER_URL =
  "https://clevelandmusicco.github.io/HothouseFlasher/";

const REPOSITORY = "https://github.com/clevelandmusicco/HothouseExamples";
const CLEVELAND = "Cleveland Music Co.";
const FUNBOX = "GuitarML (Keith Bloemer), angepasst für dieses Pedal";

const UNUSED = "Ohne Funktion";
const BYPASS = "Effekt an/aus";

function knob(label: string, hint?: string): Control {
  return { label, hint };
}

function toggle(label: string, ...positions: Positions): Switch {
  return { label, positions };
}

/**
 * Own descriptions, checked against the source code of
 * clevelandmusicco/HothouseExamples (commit dfe920c). Simple programs come
 * first, because the screen lists them in this order.
 */
export const programs: Program[] = [
  {
    id: "AmnesiaDelay",
    name: "Amnesia Delay",
    author: CLEVELAND,
    effects: ["Echo"],
    summary:
      "Warmes Echo nach Art alter Analogpedale. Die Wiederholungen werden immer dunkler und können leicht schweben.",
    knobs: [
      knob("Mischung", "Mitte: gleich laut"),
      knob("Wiederholungen", "ganz rechts endlos"),
      knob("Zeit", "30–550 ms"),
      knob("Schweben: Stärke"),
      knob("Schweben: Tempo"),
      knob("Rauschen", "links: sauber"),
    ],
    switches: [null, null, null],
    footswitches: [UNUSED, `${BYPASS}, das Echo klingt aus`],
    needsMemory: true,
  },
  {
    id: "EchoKingMkII",
    name: "Echo King MkII",
    author: CLEVELAND,
    effects: ["Echo", "Tonband und Lo-Fi"],
    summary:
      "Bandecho nach drei alten Echoplex-Geräten. Du wählst Gerät und Alter des Bands.",
    knobs: [
      knob("Mischung", "Mitte: gleich laut"),
      knob("Wiederholungen", "ab 3 Uhr endlos"),
      knob("Zeit", "50–800 ms"),
      knob("Aufnahmepegel", "rechts: mehr Sättigung"),
      knob("Klang", "rechts: heller"),
      knob("Leiern"),
    ],
    switches: [
      toggle("Gerät", "EP-3", "EP-2", "EP-1"),
      toggle("Band", "neu", "normal", "abgenutzt"),
      toggle("Betrieb", "Loop, nicht bei EP-1", "Echo", "nur Vorverstärker"),
    ],
    footswitches: [UNUSED, BYPASS],
    needsMemory: true,
  },
  {
    id: "EchoKing",
    name: "Echo King",
    author: CLEVELAND,
    effects: ["Echo", "Tonband und Lo-Fi"],
    summary:
      "Der Vorgänger von Echo King MkII. Statt des Bandalters wählst du den Zeitbereich.",
    knobs: [
      knob("Mischung", "Mitte: gleich laut"),
      knob("Wiederholungen", "ab 3 Uhr endlos"),
      knob("Zeit", "im Bereich von Schalter 2"),
      knob("Aufnahmepegel", "rechts: mehr Sättigung"),
      knob("Klang", "rechts: heller"),
      knob("Leiern"),
    ],
    switches: [
      toggle("Gerät", "EP-3", "EP-2", "EP-1"),
      toggle("Zeitbereich", "50–400 ms", "100–600 ms", "200–800 ms"),
      toggle("Betrieb", "Loop, nicht bei EP-1", "Echo", "nur Vorverstärker"),
    ],
    footswitches: [UNUSED, BYPASS],
    needsMemory: true,
  },
  {
    id: "BasicMultiDelay",
    name: "Basic Multi Delay",
    author: CLEVELAND,
    effects: ["Echo"],
    summary: "Drei Echos gleichzeitig, jedes mit eigener Zeit.",
    knobs: [
      knob("Echo 1: Zeit"),
      knob("Echo 2: Zeit"),
      knob("Echo 3: Zeit"),
      knob("Echo 1: Wiederholungen"),
      knob("Echo 2: Wiederholungen"),
      knob("Echo 3: Wiederholungen"),
    ],
    switches: [
      toggle("Effektanteil", "100 %", "50 %", "33 %"),
      toggle("Lautstärke", "doppelt", "1,5-fach", "normal"),
      null,
    ],
    footswitches: [UNUSED, BYPASS],
    needsMemory: true,
  },
  {
    id: "BasicSpringReverb",
    name: "Basic Spring Reverb",
    author: CLEVELAND,
    effects: ["Hall"],
    summary: "Einfacher Hall mit nur drei Reglern. Gut zum Einstieg.",
    knobs: [
      knob("Halllänge"),
      knob("Klang", "links: dunkler"),
      knob("Hallanteil"),
      null,
      null,
      null,
    ],
    switches: [null, null, null],
    footswitches: [UNUSED, BYPASS],
    needsMemory: true,
  },
  {
    id: "StereoReverbWithTails",
    name: "Stereo Reverb With Tails",
    author: CLEVELAND,
    effects: ["Hall"],
    summary: "Einfacher Hall, der nach dem Ausschalten natürlich ausklingt.",
    knobs: [
      knob("Halllänge"),
      knob("Klang", "links: dunkler"),
      knob("Hallanteil"),
      knob("Verzögerung", "0–500 ms"),
      null,
      null,
    ],
    switches: [
      toggle("Eingang", "mono (Gitarre)", "stereo", "stereo"),
      null,
      null,
    ],
    footswitches: [UNUSED, `${BYPASS}, der Hall klingt aus`],
    needsMemory: true,
  },
  {
    id: "LibreVerb",
    name: "Libre Verb",
    author: "Ricky Sheaves",
    effects: ["Hall"],
    summary:
      "Vielseitiger Hall von der kleinen Platte bis zur Kathedrale, auf Wunsch mit Schweben.",
    knobs: [
      knob("Mischung"),
      knob("Halllänge"),
      knob("Verzögerung", "bis 250 ms"),
      knob("Höhen dämpfen"),
      knob("Bässe dämpfen"),
      knob("Schweben: Stärke"),
    ],
    switches: [
      toggle("Breite", "mono", "stereo", "extrabreit"),
      toggle("Raum", "Platte", "Saal", "Kathedrale"),
      toggle("Schweben: Tempo", "langsam", "mittel", "schnell"),
    ],
    footswitches: [UNUSED, BYPASS],
    needsMemory: true,
  },
  {
    id: "Neptune",
    name: "Neptune",
    author: FUNBOX,
    effects: ["Hall", "Echo", "Klangflächen"],
    summary:
      "Großer Hall mit Echo bis 4 Sekunden. Das Echo läuft auch rückwärts oder eine Oktave höher.",
    knobs: [
      knob("Halllänge"),
      knob("Mischung"),
      knob("Echo: Zeit", "50 ms – 4 s"),
      knob("Schweben: Stärke"),
      knob("Klang", "links: dunkler"),
      knob("Echo: Wiederholungen"),
    ],
    switches: [
      toggle("Hallart", "Chorus Delay", "Medium Space", "Rubi-Ka Fields"),
      toggle(
        "Weg",
        "Echo, auch in den Hall",
        "Echo neben Hall",
        "Echo nur in den Hall",
      ),
      toggle("Echo", "normal", "Oktave höher", "rückwärts"),
    ],
    footswitches: [
      "Halten: zweite Belegung",
      `${BYPASS}, Hall und Echo klingen aus`,
    ],
    note: "Hältst du den linken Fußtaster, stellt Regler 1 die Verzögerung des Halls ein, Regler 2 das Verhältnis von Echo zu Hall und Regler 4 das Tempo des Schwebens.",
    needsMemory: true,
  },
  {
    id: "BasicChorus",
    name: "Basic Chorus",
    author: CLEVELAND,
    effects: ["Chorus und Flanger"],
    summary: "Klassischer Chorus. Macht den Ton breiter und schwebend.",
    knobs: [
      knob("Effektanteil"),
      knob("Tempo"),
      knob("Stärke"),
      knob("Verzögerung"),
      knob("Rückkopplung"),
      knob("Lautstärke"),
    ],
    switches: [null, null, null],
    footswitches: [UNUSED, BYPASS],
  },
  {
    id: "TriChorus",
    name: "Tri Chorus",
    author: CLEVELAND,
    effects: ["Chorus und Flanger"],
    summary:
      "Chorus mit drei Stimmen, von 80er-breit bis kaputt. Stelle zuerst alle Schalter nach unten.",
    knobs: [
      knob("Lautstärke"),
      knob("Tempo", "0,2–10 Hz"),
      knob("Stärke"),
      knob("Verzögerung", "1–30 ms"),
      knob("Rückkopplung"),
      knob("Effektanteil"),
    ],
    switches: [
      toggle("Tempo-Streuung", "5 %", "2 %", "1 %"),
      toggle("Stärke-Streuung", "20 %", "10 %", "5 %"),
      toggle("Zeit-Streuung", "20 %", "10 %", "5 %"),
    ],
    footswitches: [UNUSED, BYPASS],
  },
  {
    id: "BasicFlanger",
    name: "Basic Flanger",
    author: CLEVELAND,
    effects: ["Chorus und Flanger"],
    summary: "Klassischer Flanger mit rauschendem „Düsenjet“-Klang.",
    knobs: [
      knob("Effektanteil"),
      knob("Verzögerung"),
      knob("Rückkopplung"),
      knob("Tempo"),
      knob("Stärke"),
      knob("Lautstärke"),
    ],
    switches: [null, null, null],
    footswitches: [UNUSED, BYPASS],
  },
  {
    id: "TriPhaseTheorem",
    name: "Tri Phase Theorem",
    author: CLEVELAND,
    effects: ["Phaser und Vibe"],
    summary:
      "Drei Phaser der 70er zum Umschalten: Small Stone, Phase 90 und Phase 45. Nur ein Regler.",
    knobs: [knob("Tempo", "0,05–10 Hz"), null, null, null, null, null],
    switches: [
      toggle("Vorbild", "Small Stone", "Phase 90", "Phase 45"),
      toggle("Color, nur Small Stone", "an", "an", "aus"),
      null,
    ],
    footswitches: [UNUSED, BYPASS],
  },
  {
    id: "GlowjobPhotonVibe",
    name: "Glowjob Photon Vibe",
    author: CLEVELAND,
    effects: ["Phaser und Vibe"],
    summary:
      "Nachbau des Uni-Vibe von 1968. Das wabernde Schweben kennst du von Jimi Hendrix.",
    knobs: [
      knob("Tempo", "0,5–10 Hz"),
      knob("Stärke"),
      knob("Trägheit", "rechts: verträumter"),
      knob("Mischung", "nur bei Chorus"),
      knob("Lautstärke"),
      knob("Rückkopplung"),
    ],
    switches: [
      toggle("Betrieb", "Chorus", "Chorus", "Vibrato"),
      toggle("Rückkopplung", "an", "an", "aus"),
      toggle("Schwingung", "gleichmäßiger", "wie das Original", "sehr träge"),
    ],
    footswitches: [UNUSED, BYPASS],
  },
  {
    id: "BasicPhaser",
    name: "Basic Phaser",
    author: CLEVELAND,
    effects: ["Phaser und Vibe"],
    summary: "Einstellbarer Phaser mit 1 bis 8 Stufen.",
    knobs: [
      knob("Effektanteil"),
      knob("Tempo"),
      knob("Stärke"),
      knob("Tonlage"),
      knob("Rückkopplung"),
      knob("Stufen", "1–8"),
    ],
    switches: [null, null, null],
    footswitches: [UNUSED, BYPASS],
  },
  {
    id: "BasicTremolo",
    name: "Basic Tremolo",
    author: CLEVELAND,
    effects: ["Tremolo"],
    summary:
      "Lässt die Lautstärke pulsieren. Nur zwei Regler, gut zum Einstieg.",
    knobs: [knob("Tempo", "bis 20 Hz"), knob("Stärke"), null, null, null, null],
    switches: [
      toggle("Schwingung", "Dreieck", "Sinus (weich)", "Rechteck (hart)"),
      null,
      null,
    ],
    footswitches: [UNUSED, BYPASS],
  },
  {
    id: "TremVerb",
    name: "Trem Verb",
    author: "tele_player",
    effects: ["Tremolo", "Hall"],
    summary: "Tremolo und Hall in einem, getrennt schaltbar.",
    knobs: [
      knob("Tremolo: Tempo", "0,2–20 Hz"),
      knob("Tremolo: Stärke"),
      knob("Hallanteil"),
      null,
      null,
      null,
    ],
    switches: [
      toggle("Schwingung", "Sägezahn", "Sinus (weich)", "Rechteck (hart)"),
      null,
      null,
    ],
    footswitches: ["Tremolo an/aus", "Hall an/aus"],
  },
  {
    id: "HarmonicTremVerb",
    name: "Harmonic Trem Verb",
    author: CLEVELAND,
    effects: ["Tremolo", "Hall"],
    summary:
      "Tremolo alter Verstärker, bei dem Höhen und Bässe im Wechsel pulsieren. Dazu ein Hall.",
    knobs: [
      knob("Hallanteil"),
      knob("Tremolo: Tempo", "0,1–12 Hz"),
      knob("Tremolo: Stärke"),
      knob("Halllänge"),
      knob("Tremolo: Grenze Bässe", "nicht bei „normal“"),
      knob("Tremolo: Grenze Höhen", "nicht bei „normal“"),
    ],
    switches: [
      toggle("Hallklang", "hell", "mittel", "dunkel"),
      toggle("Schwingung", "Dreieck", "Sinus (weich)", "Rechteck, gerundet"),
      toggle("Tremolo", "harmonisch", "normal", "harmonisch, stereo"),
    ],
    footswitches: ["Hall an/aus", "Tremolo an/aus"],
  },
  {
    id: "Flick",
    name: "Flick",
    author: "Boyd Timothy",
    effects: ["Hall", "Tremolo", "Echo"],
    summary:
      "Hall, Tremolo und Echo gleichzeitig. Ein Pedal statt drei auf dem Board.",
    knobs: [
      knob("Hallanteil"),
      knob("Tremolo: Tempo"),
      knob("Tremolo: Stärke"),
      knob("Echo: Zeit"),
      knob("Echo: Wiederholungen"),
      knob("Echo: Anteil"),
    ],
    switches: [
      toggle("Regler 1", "nur Hall", "Mischung", "Hall zum vollen Ton"),
      toggle("Tremolo", "Rechteck (hart)", "Dreieck", "Sinus (weich)"),
      toggle("Lautstärke-Ausgleich", "mehr", "normal", "keiner"),
    ],
    footswitches: [
      "Hall an/aus. Doppelt: Hall einstellen",
      "Echo an/aus. Doppelt: Tremolo an/aus",
    ],
    note: "Beim Einstellen des Halls haben alle Regler eine zweite Belegung. Sie steht in der Beschreibung des Programms.",
    needsMemory: true,
  },
  {
    id: "ShimmerVerb",
    name: "Shimmer Verb",
    author: CLEVELAND,
    effects: ["Klangflächen", "Hall"],
    summary: "Hall, in dem höhere Töne mitschimmern.",
    knobs: [
      knob("Halllänge"),
      knob("Klang", "links: dunkler"),
      knob("Hallanteil"),
      knob("Schweben: Stärke"),
      knob("Schweben: Tempo", "0,1–5 Hz"),
      knob("Schimmer"),
    ],
    switches: [
      toggle("Schimmer-Ton", "Oktave + Quinte", "Oktave", "Quinte"),
      toggle("Filter vor dem Hall", "stark", "mittel", "fast keiner"),
      toggle("Echo nach dem Hall", "300 ms", "150 ms", "aus"),
    ],
    footswitches: ["Nur Hall, ohne Gitarrenton", BYPASS],
    needsMemory: true,
  },
  {
    id: "Earth",
    name: "Earth",
    author: FUNBOX,
    path: "Funbox-to-Hothouse-Port/Earth",
    effects: ["Klangflächen", "Hall"],
    summary:
      "Weiter Hall mit Oktaven. Mit dem Fußtaster frierst du den Klang ein.",
    knobs: [
      knob("Verzögerung"),
      knob("Mischung"),
      knob("Halllänge"),
      knob("Schweben: Stärke"),
      knob("Schweben: Tempo"),
      knob("Höhen dämpfen"),
    ],
    switches: [
      toggle("Raum", "groß", "mittel", "klein"),
      toggle("Oktave", "keine", "höher", "höher und tiefer"),
      toggle("Rechter Taster", "einfrieren", "verzerren", "Oktave"),
    ],
    footswitches: [BYPASS, "Halten: Funktion von Schalter 3"],
    needsMemory: true,
  },
  {
    id: "Venus",
    name: "Venus",
    author: FUNBOX,
    path: "Funbox-to-Hothouse-Port/Venus",
    effects: ["Klangflächen", "Tonband und Lo-Fi"],
    summary:
      "Sphärischer Hall, der den Klang in einzelne Töne zerlegt. Schimmernd, verstimmt oder körnig.",
    knobs: [
      knob("Halllänge"),
      knob("Mischung"),
      knob("Höhen", "rechts: heller"),
      knob("Schimmer"),
      knob("Schimmer: Klang"),
      knob("Verstimmung", "Mitte: keine"),
    ],
    switches: [
      toggle("Schimmer", "höher und tiefer", "Oktave höher", "Oktave tiefer"),
      toggle("Lo-Fi", "stark", "aus", "leicht"),
      toggle("Klang wandert", "schnell", "gar nicht", "langsam"),
    ],
    footswitches: [BYPASS, "Halten: Klang einfrieren"],
  },
  {
    id: "Interplay",
    name: "Interplay",
    author: "Jon Philpott",
    effects: ["Klangflächen", "Echo"],
    summary:
      "Zwei lange Schleifen bis über 30 Sekunden, die sich überlagern. Du nimmst nur auf, solange du den Taster hältst.",
    knobs: [
      knob("Wiederholungen"),
      knob("Länge", "0,8–30 s"),
      knob("Übersprechen", "Schleife zu Schleife"),
      knob("Bandrauschen"),
      knob("Mischung"),
      null,
    ],
    switches: [
      toggle("Ausgang", "stereo", "mono", "mono"),
      toggle("Zu hören", "Schleife 1", "beide", "Schleife 2"),
      null,
    ],
    footswitches: [
      "Halten: aufnehmen",
      "Halten: ausblenden. Doppelt: alles löschen",
    ],
    note: "Die zweite Schleife ist immer 1,6-mal so lang wie die erste.",
    needsMemory: true,
  },
  {
    id: "Frippertronics",
    name: "Frippertronics",
    author: "Jon Philpott",
    effects: ["Klangflächen", "Echo"],
    summary:
      "Der einfachere Vorläufer von Interplay, mit vier festen Längen und drei Reglern.",
    knobs: [
      knob("Übersprechen", "Schleife zu Schleife"),
      knob("Länge", "2,5 / 5 / 17 / 23 s"),
      knob("Wiederholungen"),
      null,
      null,
      null,
    ],
    switches: [null, null, null],
    footswitches: ["Halten: aufnehmen", "Halten: löschen"],
    needsMemory: true,
  },
  {
    id: "Indra",
    name: "Indra",
    author: "Jon Philpott",
    effects: ["Klangflächen"],
    summary:
      "Nimmt dein Spiel von selbst auf und streut es als Schnipsel zurück: schneller, langsamer oder rückwärts.",
    knobs: [
      knob("Tempo", "40–200 BPM"),
      knob("Dichte"),
      knob("Aufnahme: Chance"),
      knob("Mischung"),
      knob("Aufnahme: Schwelle"),
      knob("Klang", "links: dunkler"),
    ],
    switches: [
      toggle("Muster", "wandelnd", "chaotisch", "rhythmisch"),
      toggle("Variante", "A", "B", "C"),
      toggle("Untervariante", "1", "2", "3"),
    ],
    footswitches: [BYPASS, "Jetzt aufnehmen. Doppelt: löschen"],
    needsMemory: true,
  },
  {
    id: "Mars",
    name: "Mars",
    author: FUNBOX,
    path: "Funbox-to-Hothouse-Port/Mars",
    effects: ["Verzerrung", "Echo"],
    summary: "Verstärker, Lautsprecherbox und Echo in einem.",
    knobs: [
      knob("Verzerrung"),
      knob("Mischung"),
      knob("Lautstärke"),
      knob("Klang", "neutral bei etwa 80 %"),
      knob("Echo: Zeit", "50 ms – 1 s"),
      knob("Echo: Wiederholungen"),
    ],
    switches: [
      toggle("Vorbild", "Fender ’57", "Matchless", "Klon"),
      toggle("Box", "hell", "neutral", "dunkel"),
      toggle("Echo", "normal", "punktierte Achtel", "Triolen"),
    ],
    footswitches: [BYPASS, "Echo an/aus"],
    needsMemory: true,
  },
  {
    id: "TapeSimulator",
    name: "Tape Simulator",
    author: "David Hilowitz",
    effects: ["Tonband und Lo-Fi", "Verzerrung"],
    summary:
      "Lässt die Gitarre wie von einem alten Tonband klingen, mit Leiern, Rauschen und Sättigung.",
    knobs: [
      knob("Leiern: langsam"),
      knob("Mischung"),
      knob("Klang", "links dunkler, rechts dünner"),
      knob("Leiern: schnell"),
      knob("Sättigung"),
      knob("Rauschen"),
    ],
    switches: [null, null, null],
    footswitches: [UNUSED, BYPASS],
  },
];

/** Which pedals can run them. */
export function getPrograms(pedalId: string) {
  return pedalId === "digital" ? programs : [];
}

export function getSourceUrl({ id, path = `src/${id}` }: Program) {
  return `${REPOSITORY}/tree/main/${path}`;
}
