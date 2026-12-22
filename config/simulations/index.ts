import type { CircuitElement, Netlist } from "@/lib/circuit-simulator";
import type { Taper } from "@/config/boards";

type Point = [x: number, y: number];

/** A circuit with its schematic. See README.md for the attribution. */
export type SimulatedCircuit = Omit<Netlist, "elements"> & {
  viewBox: [x: number, y: number, width: number, height: number];
  elements: (CircuitElement & { pins: Point[] })[];
  wires: {
    node: number;
    /** The sum of their currents flows along the points. */
    pins: number[];
    points: Point[];
  }[];
  junctions: [x: number, y: number, node: number][];
  symbols: { element: number; stroke: string; fill: string }[];
  labels: [
    x: number,
    y: number,
    text: string,
    size: number,
    rotation: number,
    anchor: "start" | "middle" | "end",
    element: number,
  ][];
};

type Knob = {
  element: string;
  label: string;
  taper: Taper;
  /** Position at the beginning in percent, 50 by default. */
  start?: number;
};

type Switch = {
  element: string;
  label: string;
  /** The pin of the switch that is connected, 0 for none. */
  choices: { label: string; pin: number }[];
};

export type Simulation = {
  label: string;
  load: () => Promise<SimulatedCircuit>;
  knobs: Knob[];
  switches: Switch[];
  probes: { label: string; element: string; pin: number }[];
  /** What the simulation leaves out. */
  note?: string;
};

const load = (file: Promise<{ default: unknown }>) =>
  file.then((module) => module.default as SimulatedCircuit);

export const simulations: Partial<Record<string, Simulation[]>> = {
  "mosfet-overdrive": [
    {
      label: "Schaltung",
      load: () => load(import("./mosfet-overdrive.json")),
      knobs: [
        { element: "DRIVE", label: "Drive", taper: "B" },
        { element: "VOICE", label: "Voice", taper: "B" },
        { element: "TONE", label: "Tone", taper: "B" },
        { element: "VOLUME", label: "Volume", taper: "B" },
      ],
      switches: [],
      probes: [
        { label: "Ausgang", element: "VOLUME", pin: 1 },
        { label: "Eingang", element: "C3", pin: 1 },
        { label: "Nach der Verzerrung", element: "IC1", pin: 0 },
        { label: "Nach dem Tone-Regler", element: "C7", pin: 0 },
        { label: "Versorgung VA", element: "C4", pin: 0 },
        { label: "Mittelspannung VB", element: "C6", pin: 0 },
      ],
    },
  ],
  "four-stage-fuzz": [
    {
      label: "Schaltung",
      load: () => load(import("./four-stage-fuzz.json")),
      knobs: [
        { element: "R24", label: "Sustain", taper: "B" },
        { element: "R25", label: "Tone", taper: "B" },
        { element: "R26", label: "Volume", taper: "B" },
      ],
      switches: [],
      probes: [
        { label: "Ausgang", element: "R26", pin: 1 },
        { label: "Eingang", element: "RX1", pin: 0 },
        { label: "Nach Stufe 1", element: "Q4", pin: 0 },
        { label: "Nach Stufe 2 (Clipping)", element: "Q3", pin: 0 },
        { label: "Nach Stufe 3 (Clipping)", element: "Q2", pin: 0 },
        { label: "Nach dem Tone-Regler", element: "R25", pin: 1 },
        { label: "Nach Stufe 4", element: "Q1", pin: 0 },
        { label: "Versorgung VA", element: "CX3", pin: 0 },
      ],
    },
  ],
  "double-overdrive": [
    {
      label: "Overdrive 1",
      load: () => load(import("./double-overdrive-1.json")),
      knobs: [
        { element: "POT4", label: "Drive", taper: "A", start: 80 },
        { element: "POT1", label: "Bass", taper: "B" },
        { element: "POT5", label: "Treble", taper: "B" },
        { element: "POT8", label: "Volume", taper: "A" },
        { element: "POT2", label: "Trimmer Lo Fine", taper: "B" },
      ],
      switches: [
        {
          element: "SW1",
          label: "Clipping",
          choices: [
            { label: "Comp", pin: 1 },
            { label: "Sym", pin: 0 },
            { label: "Asym", pin: 3 },
          ],
        },
      ],
      probes: [
        { label: "Ausgang", element: "POT8", pin: 1 },
        { label: "Eingang", element: "R5", pin: 1 },
        { label: "Nach der Verzerrung", element: "IC1", pin: 0 },
        { label: "Nach dem Treble-Regler", element: "IC1", pin: 4 },
        { label: "Nach der Endstufe", element: "IC1", pin: 6 },
        { label: "Mittelspannung VB", element: "C14", pin: 0 },
      ],
    },
    {
      label: "Overdrive 2 mit LEDs",
      load: () => load(import("./double-overdrive-2.json")),
      knobs: [
        { element: "POT3", label: "Gain", taper: "B", start: 100 },
        { element: "POT6", label: "Tone", taper: "B" },
        { element: "POT7", label: "Presence", taper: "A" },
        { element: "POT9", label: "Volume", taper: "A" },
      ],
      switches: [
        {
          element: "SW2",
          label: "Clipping",
          choices: [
            { label: "Open (LEDs)", pin: 3 },
            { label: "Comp (Dioden)", pin: 1 },
          ],
        },
      ],
      probes: [
        { label: "Ausgang", element: "POT9", pin: 1 },
        { label: "Eingang", element: "R1", pin: 1 },
        { label: "Nach dem Vorverstärker", element: "IC2", pin: 0 },
        { label: "Nach der Verzerrung", element: "IC2", pin: 6 },
        { label: "Nach dem Transistor", element: "Q1", pin: 0 },
        { label: "Mittelspannung VC", element: "C11", pin: 0 },
      ],
    },
  ],
  digital: [
    {
      label: "Linker Kanal",
      load: () => load(import("./digital.json")),
      knobs: [],
      switches: [],
      probes: [
        { label: "Ausgang", element: "C9", pin: 1 },
        { label: "Eingang", element: "C2", pin: 0 },
        { label: "Vor dem Daisy Seed", element: "IC1", pin: 0 },
        { label: "Nach dem Daisy Seed", element: "R7", pin: 0 },
        { label: "Nach dem Höhenfilter", element: "C7", pin: 0 },
        { label: "Nach dem Ausgangspuffer", element: "IC1", pin: 6 },
      ],
      note: "Gerechnet ist die analoge Schaltung rund um das Daisy Seed, für den linken Kanal. Der rechte ist gleich aufgebaut. Das Daisy Seed reicht das Signal hier unverändert durch, der Effekt aus deinem Programm fehlt.",
    },
  ],
};
