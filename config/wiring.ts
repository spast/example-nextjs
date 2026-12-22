// How jacks, power and footswitch are connected to the boards. This is the
// common wiring for true bypass. It is our own drawing, because neither the
// simulation models nor the boards by Cleveland Music Co. come with one.

export type Wiring = {
  /** One footswitch each, in the order of the signal. */
  stages: { name?: string; input: string; output: string }[];
  plus: string;
  /** Whether the board has a resistor for the LED. */
  hasLedPad: boolean;
  /** Whether the board survives the wrong power supply. */
  isProtected: boolean;
};

const ownBoard: Wiring = {
  stages: [{ input: "IN", output: "OUT" }],
  plus: "+9 V",
  hasLedPad: true,
  isProtected: true,
};

const wirings: Partial<Record<string, Wiring>> = {
  "mosfet-overdrive": { ...ownBoard, plus: "+V", hasLedPad: false },
  "four-stage-fuzz": { ...ownBoard, plus: "9V", hasLedPad: false },
  "double-overdrive": {
    stages: [
      { name: "Erster Overdrive", input: "E_I", output: "E_O" },
      { name: "Zweiter Overdrive", input: "W_I", output: "W_O" },
    ],
    plus: "+V",
    hasLedPad: false,
    isProtected: false,
  },
};

/** The digital pedal has jacks and switches on boards of their own. */
export function getWiring(pedalId: string) {
  return pedalId === "digital" ? undefined : (wirings[pedalId] ?? ownBoard);
}

/** Every wire as text, the same as in the drawing. */
export function listWires(wiring: Wiring, index: number): [string, string][] {
  const { stages, hasLedPad } = wiring;
  const { input, output } = stages[index];
  return [
    [
      index === 0 ? "Eingangsbuchse, Spitze" : `Fußschalter ${index}, Fahne B2`,
      "Fahne A2",
    ],
    ["Fahne A1", `Platine ${input}`],
    [`Platine ${output}`, "Fahne B1"],
    [
      "Fahne B2",
      index === stages.length - 1
        ? "Ausgangsbuchse, Spitze"
        : `Fußschalter ${index + 2}, Fahne A2`,
    ],
    ["Fahne A3", "Fahne B3"],
    [hasLedPad ? "Platine LED +" : "Plus über 4,7 kΩ", "LED, langes Bein"],
    ["LED, kurzes Bein", "Fahne C2"],
    ["Fahne C1", "Masse"],
  ];
}

export function listPowerWires({ plus, isProtected }: Wiring) {
  const wires: [string, string][] = [
    [
      "DC-Buchse, Außenkontakt (Plus)",
      isProtected ? `Platine ${plus}` : `Schottky-Diode, dann Platine ${plus}`,
    ],
    ["DC-Buchse, Mittelstift (Minus)", "Masse"],
    ["Platine GND", "Masse"],
    ["Beide Klinkenbuchsen, Schaft", "Masse"],
  ];
  return wires;
}
