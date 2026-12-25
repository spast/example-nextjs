// A small transient circuit simulator: nodal analysis with Newton iterations
// and second-order backward differentiation (BDF2), as in SPICE.

export type ElementType =
  | "R"
  | "C"
  | "pot"
  | "switch"
  | "diode"
  | "npn"
  | "pnp"
  | "njf"
  | "nmos"
  | "opamp"
  | "connector";

export type CircuitElement = {
  name: string;
  type: ElementType;
  /** Ohms, farads or the name of a model. */
  value: number | string | null;
  /** Node of each pin. Node 0 is ground. */
  nodes: number[];
};

export type Netlist = {
  nodes: string[];
  input: string;
  output: string;
  supply: string;
  /** 9 by default. */
  supplyVolts?: number;
  /** Further supply voltages, by node name. */
  moreSupplies?: { node: string; volts: number }[];
  elements: CircuitElement[];
};

export type Controls = {
  /** Share of the resistance between pins 1 and 2 of each pot, 0 to 1. */
  pots: Record<string, number>;
  /** The outer pin (1 or 3) that each switch connects to, 0 for none. */
  switches: Record<string, number>;
  /** Peak voltage of the input signal. */
  amplitude: number;
  frequency: number;
};

/** One period of the signal, with `steps` samples of every value. */
export type Period = {
  steps: number;
  /** Indexed by step * node count + node. */
  voltages: Float32Array<ArrayBuffer>;
  /** Current out of each pin into its wire: step * pin count + pin. */
  currents: Float32Array<ArrayBuffer>;
};

// Typical values from data sheets and common SPICE models. Real parts vary.
const DIODES: Record<string, { is: number; n: number }> = {
  "1N4148": { is: 2.52e-9, n: 1.752 },
  BAT41: { is: 2.5e-9, n: 1.2 },
  SM5817: { is: 3.17e-5, n: 1.373 },
  led: { is: 9.32e-11, n: 3.73 },
};
/** The headroom is how close the output gets to the supply voltages. */
const OPAMPS: Record<
  string,
  { gbw: number; slew: number; supply: number; headroom: number }
> = {
  NE5532: { gbw: 1e7, slew: 9e6, supply: 8e-3, headroom: 1.5 },
  LM1458: { gbw: 1e6, slew: 5e5, supply: 2.3e-3, headroom: 1.5 },
  TL072: { gbw: 3e6, slew: 1.3e7, supply: 2.8e-3, headroom: 1.5 },
  // Typical values, as in the data sheets.
  RC4558: { gbw: 3e6, slew: 1.7e6, supply: 2.5e-3, headroom: 1.5 },
  RC4580: { gbw: 1.2e7, slew: 5e6, supply: 6e-3, headroom: 1.5 },
  MCP6024: { gbw: 1e7, slew: 7e6, supply: 2e-3, headroom: 0.02 },
};
const NPN = { is: 6.73e-15, betaF: 200, betaR: 0.74 };
// 2N3906, from the data sheet by Fairchild.
const PNP = { is: 1.41e-15, betaF: 180.7, betaR: 4.977 };
const JFET = { threshold: -1.8, beta: 9e-4, is: 1e-14 };
const MOSFET = { threshold: 1.05, k: 5, is: 1e-13 };
// From the typical threshold and transconductance in the data sheet by onsemi.
const SMALL_MOSFET = { threshold: 2, k: 0.256, is: 1e-13 };
const CLAMP = 1e8;
const VT = 0.02585;
const GMIN = 1e-12;
const SUPPLY_VOLTS = 9;
const SUPPLY_CONDUCTANCE = 10;
const SOURCE_CONDUCTANCE = 1e-4;
const LOAD_CONDUCTANCE = 1e-6;

const STEPS_PER_PERIOD = 400;
const PAUSE_STEPS = 10;

type Capacitor = { a: number; b: number; farads: number; element: number };

export class CircuitSimulator {
  readonly pinCount: number;
  /** Largest difference between the last two periods, in volts. */
  change = Number.POSITIVE_INFINITY;
  /** Time steps that did not converge. */
  failedSteps = 0;

  private readonly pinOffsets: number[] = [];
  private readonly size: number;
  /** Rows of the op amp outputs, two per element. */
  private readonly opampRows = new Map<number, number>();
  private readonly capacitors: Capacitor[] = [];
  private readonly nonlinear: number[] = [];
  private readonly inputNode: number;
  private readonly outputNode: number;
  private readonly supplyNode: number;
  private readonly supplyVolts: number;
  private readonly supplies: { node: number; volts: number }[];

  private controls: Controls;
  private x: Float64Array;
  private previous: Float64Array;
  private beforePrevious: Float64Array;
  private readonly base: Float64Array;
  private readonly matrix: Float64Array;
  private readonly rhs: Float64Array;
  /** Junction voltages of the last iteration, for limiting. */
  private junctions: Float64Array;
  private lastVoltages: Float32Array | null = null;

  constructor(
    private readonly netlist: Netlist,
    private nextControls: Controls,
    /** Fewer steps are faster, but less precise. */
    private readonly steps = STEPS_PER_PERIOD,
  ) {
    this.controls = nextControls;
    let pins = 0;
    let rows = netlist.nodes.length - 1;
    netlist.elements.forEach((element, index) => {
      this.pinOffsets.push(pins);
      pins += element.nodes.length;
      if (element.type === "C") {
        const [a, b] = element.nodes;
        this.capacitors.push({
          a,
          b,
          farads: Number(element.value),
          element: index,
        });
      }
      if (
        ["diode", "npn", "pnp", "njf", "nmos", "opamp"].includes(element.type)
      ) {
        this.nonlinear.push(index);
      }
      if (element.type === "opamp") {
        this.opampRows.set(index, rows);
        rows += 2;
      }
    });
    this.pinCount = pins;
    this.size = rows;
    const nodeIndex = (name: string) => netlist.nodes.indexOf(name);
    this.inputNode = nodeIndex(netlist.input);
    this.outputNode = nodeIndex(netlist.output);
    this.supplyNode = nodeIndex(netlist.supply);
    this.supplyVolts = netlist.supplyVolts ?? SUPPLY_VOLTS;
    this.supplies = [
      { node: this.supplyNode, volts: this.supplyVolts },
      ...(netlist.moreSupplies ?? []).map(({ node, volts }) => ({
        node: nodeIndex(node),
        volts,
      })),
    ];
    this.x = new Float64Array(rows);
    this.previous = new Float64Array(rows);
    this.beforePrevious = new Float64Array(rows);
    this.base = new Float64Array(rows * rows);
    this.matrix = new Float64Array(rows * rows);
    this.rhs = new Float64Array(rows);
    this.junctions = new Float64Array(netlist.elements.length * 2);
    this.findOperatingPoint();
  }

  /** Takes effect with the next period. */
  setControls(controls: Controls) {
    this.nextControls = controls;
    this.change = Number.POSITIVE_INFINITY;
  }

  /** Voltages by node and currents out of each pin, without a signal. */
  rest() {
    const currents = new Float32Array(this.pinCount);
    this.readCurrents(1, 0, currents);
    const voltages = this.netlist.nodes.map((_, node) => this.voltage(node));
    return { voltages, currents };
  }

  /** Simulates one more period of the input signal, with pauses. */
  *runPeriod(): Generator<undefined, Period> {
    this.controls = this.nextControls;
    const { steps } = this;
    const nodeCount = this.netlist.nodes.length;
    const h = 1 / (this.controls.frequency * steps);
    const voltages = new Float32Array(steps * nodeCount);
    const currents = new Float32Array(steps * this.pinCount);
    let input = 0;
    this.stampLinear(1.5 / h);
    for (let i = 0; i < steps; i++) {
      if (i % PAUSE_STEPS === 0) yield;
      const lastInput = input;
      input =
        this.controls.amplitude * Math.sin((2 * Math.PI * (i + 1)) / steps);
      this.takeStep(h, lastInput, input);
      for (let node = 1; node < nodeCount; node++) {
        voltages[i * nodeCount + node] = this.x[node - 1];
      }
      this.readCurrents(h, input, currents.subarray(i * this.pinCount));
    }
    let change = Number.POSITIVE_INFINITY;
    if (this.lastVoltages) {
      change = 0;
      for (let i = 0; i < voltages.length; i++) {
        change = Math.max(change, Math.abs(voltages[i] - this.lastVoltages[i]));
      }
    }
    // New controls that arrived in between still have to take effect.
    this.change =
      this.controls === this.nextControls ? change : Number.POSITIVE_INFINITY;
    this.lastVoltages = voltages.slice();
    return { steps, voltages, currents };
  }

  /** Sends any signal through the circuit, starting at rest, with pauses. */
  *runSignal(
    signal: Float32Array,
    sampleRate: number,
  ): Generator<number, Float32Array<ArrayBuffer>> {
    const h = 1 / sampleRate;
    const output = new Float32Array(signal.length);
    this.stampLinear(1.5 / h);
    for (let i = 0; i < signal.length; i++) {
      if (i % PAUSE_STEPS === 0) yield i / signal.length;
      this.takeStep(h, signal[i - 1] ?? 0, signal[i]);
      output[i] = this.voltage(this.outputNode);
    }
    return output;
  }

  private takeStep(h: number, lastInput: number, input: number) {
    const x = this.x.slice();
    const older = this.previous.slice();
    const junctions = this.junctions.slice();
    if (this.advance(h, input, false)) return;
    this.divideStep(h, lastInput, input, x, junctions);
    // The next step needs the states at the regular times.
    this.previous.set(x);
    this.beforePrevious.set(older);
    this.stampLinear(1.5 / h);
  }

  /** Repeats a step that did not converge in ever smaller parts. */
  private divideStep(
    h: number,
    from: number,
    to: number,
    x: Float64Array,
    junctions: Float64Array,
  ) {
    for (const parts of [8, 64, 512]) {
      this.x.set(x);
      this.junctions.set(junctions);
      this.stampLinear(parts / h);
      let part = 0;
      let converged = true;
      while (part < parts && converged) {
        part++;
        const input = from + ((to - from) * part) / parts;
        converged = this.advance(h / parts, input, true);
      }
      if (converged) return;
    }
    this.failedSteps++;
    this.x.set(x);
    this.junctions.set(junctions);
  }

  /** Turns the supply on and waits, with ever larger steps. */
  private findOperatingPoint() {
    let h = 1e-7;
    while (h < 100) {
      const x = this.x.slice();
      const junctions = this.junctions.slice();
      this.stampLinear(1 / h);
      if (this.advance(h, 0, true)) {
        h *= 1.6;
      } else {
        this.x = x;
        this.junctions = junctions;
        this.previous.set(x);
        h /= 4;
        if (h < 1e-12) throw new Error("No operating point found");
      }
    }
    this.previous.set(this.x);
    this.beforePrevious.set(this.x);
  }

  private voltage(node: number, values = this.x) {
    return node === 0 ? 0 : values[node - 1];
  }

  private conductance(a: number, b: number, g: number, matrix = this.matrix) {
    const n = this.size;
    if (a) matrix[(a - 1) * n + a - 1] += g;
    if (b) matrix[(b - 1) * n + b - 1] += g;
    if (a && b) {
      matrix[(a - 1) * n + b - 1] -= g;
      matrix[(b - 1) * n + a - 1] -= g;
    }
  }

  /** A current from one node to another that depends on a voltage. */
  private transconductance(
    from: number,
    to: number,
    plus: number,
    minus: number,
    g: number,
  ) {
    const n = this.size;
    if (from && plus) this.matrix[(from - 1) * n + plus - 1] += g;
    if (from && minus) this.matrix[(from - 1) * n + minus - 1] -= g;
    if (to && plus) this.matrix[(to - 1) * n + plus - 1] -= g;
    if (to && minus) this.matrix[(to - 1) * n + minus - 1] += g;
  }

  private current(from: number, to: number, amps: number) {
    if (from) this.rhs[from - 1] -= amps;
    if (to) this.rhs[to - 1] += amps;
  }

  /** The two halves of a pot, or null for other elements. */
  private potConductances({ name, value }: CircuitElement) {
    const share = this.controls.pots[name] ?? 0.5;
    const ohms = Number(value);
    return [
      1 / Math.max(1, ohms * share),
      1 / Math.max(1, ohms * (1 - share)),
    ] as const;
  }

  private stampLinear(capacitorFactor: number) {
    const { base, size } = this;
    base.fill(0);
    for (let row = 0; row < this.netlist.nodes.length - 1; row++) {
      base[row * size + row] = GMIN;
    }
    for (const element of this.netlist.elements) {
      const { type, nodes, value, name } = element;
      if (type === "R") {
        this.conductance(nodes[0], nodes[1], 1 / Number(value), base);
      } else if (type === "pot") {
        const [first, second] = this.potConductances(element);
        this.conductance(nodes[0], nodes[1], first, base);
        this.conductance(nodes[1], nodes[2], second, base);
      } else if (type === "switch") {
        const pin = this.controls.switches[name];
        if (pin) this.conductance(nodes[1], nodes[pin - 1], 10, base);
      }
    }
    for (const { a, b, farads } of this.capacitors) {
      this.conductance(a, b, farads * capacitorFactor, base);
    }
    for (const { node } of this.supplies) {
      this.conductance(node, 0, SUPPLY_CONDUCTANCE, base);
    }
    this.conductance(this.inputNode, 0, SOURCE_CONDUCTANCE, base);
    this.conductance(this.outputNode, 0, LOAD_CONDUCTANCE, base);
  }

  private capacitorCurrent({ a, b, farads }: Capacitor, h: number) {
    const across = (values: Float64Array) =>
      this.voltage(a, values) - this.voltage(b, values);
    return (
      (farads / h) *
      (1.5 * across(this.x) -
        2 * across(this.previous) +
        0.5 * across(this.beforePrevious))
    );
  }

  /** Solves one time step. Returns false if it does not converge. */
  private advance(h: number, input: number, firstOrder: boolean) {
    const nodeRows = this.netlist.nodes.length - 1;
    this.beforePrevious.set(this.previous);
    this.previous.set(this.x);
    let converged = false;
    for (let iteration = 0; iteration < 60 && !converged; iteration++) {
      this.matrix.set(this.base);
      this.rhs.fill(0);
      for (const { node, volts } of this.supplies) {
        this.current(0, node, volts * SUPPLY_CONDUCTANCE);
      }
      this.current(0, this.inputNode, input * SOURCE_CONDUCTANCE);
      for (const { a, b, farads } of this.capacitors) {
        const last =
          this.voltage(a, this.previous) - this.voltage(b, this.previous);
        const older =
          this.voltage(a, this.beforePrevious) -
          this.voltage(b, this.beforePrevious);
        const history = firstOrder ? last : 2 * last - 0.5 * older;
        this.current(b, a, (farads / h) * history);
      }
      let limited = false;
      for (const index of this.nonlinear) {
        limited = this.stampNonlinear(index, h) || limited;
      }
      if (!solve(this.matrix, this.rhs, this.size)) return false;
      converged = !limited;
      for (let i = 0; i < this.size; i++) {
        const next = this.rhs[i];
        if (!Number.isFinite(next)) return false;
        const tolerance =
          i < nodeRows
            ? 1e-6 + 1e-5 * Math.abs(next)
            : 1e-8 + 1e-4 * Math.abs(next);
        if (Math.abs(next - this.x[i]) > tolerance) converged = false;
        // Settles iterations that jump back and forth.
        this.x[i] = iteration < 25 ? next : (next + this.x[i]) / 2;
      }
    }
    return converged;
  }

  /** Returns whether the junction voltage had to be limited. */
  private junction(
    slot: number,
    anode: number,
    cathode: number,
    is: number,
    n: number,
  ) {
    const actual = this.voltage(anode) - this.voltage(cathode);
    const v = limitJunction(actual, this.junctions[slot], n * VT, is);
    this.junctions[slot] = v;
    const exponential = Math.exp(Math.min(v / (n * VT), 200));
    return {
      v,
      i: is * (exponential - 1),
      g: (is * exponential) / (n * VT) + GMIN,
      limited: Math.abs(v - actual) > 1e-6,
    };
  }

  private stampDiode(
    slot: number,
    anode: number,
    cathode: number,
    is: number,
    n: number,
  ) {
    const { v, i, g, limited } = this.junction(slot, anode, cathode, is, n);
    this.conductance(anode, cathode, g);
    this.current(anode, cathode, i - g * v);
    return limited;
  }

  private stampNonlinear(index: number, h: number): boolean {
    const { type, nodes, value } = this.netlist.elements[index];
    const slot = index * 2;
    if (type === "diode") {
      const { is, n } = DIODES[value as string];
      return this.stampDiode(slot, nodes[0], nodes[1], is, n);
    }
    if (type === "npn") {
      const [collector, base, emitter] = nodes;
      const { is, betaF, betaR } = NPN;
      const forward = this.junction(slot, base, emitter, is, 1);
      const reverse = this.junction(slot + 1, base, collector, is, 1);
      for (const [end, { v, i, g }, beta] of [
        [emitter, forward, betaF],
        [collector, reverse, betaR],
      ] as const) {
        this.conductance(base, end, g / beta);
        this.current(base, end, (i - g * v) / beta);
      }
      this.transconductance(collector, emitter, base, emitter, forward.g);
      this.transconductance(collector, emitter, base, collector, -reverse.g);
      this.current(
        collector,
        emitter,
        forward.i - forward.g * forward.v - (reverse.i - reverse.g * reverse.v),
      );
      return forward.limited || reverse.limited;
    }
    if (type === "pnp") {
      const [collector, base, emitter] = nodes;
      const { is, betaF, betaR } = PNP;
      const forward = this.junction(slot, emitter, base, is, 1);
      const reverse = this.junction(slot + 1, collector, base, is, 1);
      for (const [end, { v, i, g }, beta] of [
        [emitter, forward, betaF],
        [collector, reverse, betaR],
      ] as const) {
        this.conductance(end, base, g / beta);
        this.current(end, base, (i - g * v) / beta);
      }
      this.transconductance(emitter, collector, emitter, base, forward.g);
      this.transconductance(emitter, collector, collector, base, -reverse.g);
      this.current(
        emitter,
        collector,
        forward.i - forward.g * forward.v - (reverse.i - reverse.g * reverse.v),
      );
      return forward.limited || reverse.limited;
    }
    if (type === "njf" || type === "nmos") {
      const [drain, gate, source] = nodes;
      const { id, gm, gds, vgs, vds } = this.channel(nodes, type, value);
      this.transconductance(drain, source, gate, source, gm);
      this.conductance(drain, source, gds);
      this.current(drain, source, id - gm * vgs - gds * vds);
      if (type === "nmos") {
        return this.stampDiode(slot, source, drain, MOSFET.is, 1);
      }
      const a = this.stampDiode(slot, gate, source, JFET.is, 1);
      const b = this.stampDiode(slot + 1, gate, drain, JFET.is, 1);
      return a || b;
    }
    this.stampOpamps(index, h);
    return false;
  }

  private channel(
    [drain, gate, source]: number[],
    type: "njf" | "nmos",
    value: CircuitElement["value"],
  ) {
    const vgs = this.voltage(gate) - this.voltage(source);
    const vds = this.voltage(drain) - this.voltage(source);
    const mosfet = value === "2N7000" ? SMALL_MOSFET : MOSFET;
    const { threshold } = type === "njf" ? JFET : mosfet;
    const beta = type === "njf" ? JFET.beta : mosfet.k / 2;
    // The channel is symmetrical: swap drain and source if reversed.
    const reversed = vds < 0;
    const drive = (reversed ? vgs - vds : vgs) - threshold;
    const across = Math.abs(vds);
    let id = 0;
    let gm = 0;
    let gds = GMIN;
    if (drive > 0) {
      if (across < drive) {
        id = beta * across * (2 * drive - across);
        gm = 2 * beta * across;
        gds += 2 * beta * (drive - across);
      } else {
        id = beta * drive * drive;
        gm = 2 * beta * drive;
      }
    }
    return reversed
      ? { id: -id, gm: -gm, gds: gds + gm, vgs, vds }
      : { id, gm, gds, vgs, vds };
  }

  private stampOpamps(index: number, h: number) {
    const { nodes, value } = this.netlist.elements[index];
    const { gbw, slew, supply, headroom } = OPAMPS[value as string];
    const [negative, positive] = [nodes[3], nodes[7]];
    const n = this.size;
    const firstRow = this.opampRows.get(index) ?? 0;
    const across = this.voltage(positive) - this.voltage(negative);
    const idle = supply * Math.tanh(across);
    const idleG = supply * (1 - Math.tanh(across) ** 2);
    this.conductance(positive, negative, idleG);
    this.current(positive, negative, idle - idleG * across);

    // Below twice the headroom, the output can only be in the middle.
    const starved = across < 2 * headroom;
    const middle = (this.voltage(positive) + this.voltage(negative)) / 2;
    const high = starved ? middle : this.voltage(positive) - headroom;
    const low = starved ? middle : this.voltage(negative) + headroom;
    for (const [half, out, minus, plus] of [
      [0, nodes[0], nodes[1], nodes[2]],
      [1, nodes[6], nodes[5], nodes[4]],
    ]) {
      const row = firstRow + half;
      const difference = this.voltage(plus) - this.voltage(minus);
      // Limits the rate of change without a flat region.
      const drive = (2 * Math.PI * gbw * difference) / slew;
      const root = Math.sqrt(1 + drive * drive);
      const rate = (slew * drive) / root;
      const rateG = (2 * Math.PI * gbw) / root ** 3;
      const v = this.voltage(out);
      const isHigh = v > high;
      const isClamped = isHigh || v < low;
      const excess = isClamped ? v - (isHigh ? high : low) : 0;
      // How much the limit follows the positive supply.
      const share = starved ? 0.5 : isHigh ? 1 : 0;
      // out - previous = h * (rate - CLAMP * excess), divided by h * CLAMP.
      const scale = 1 / (h * CLAMP);
      const add = (node: number, amount: number) => {
        if (node) this.matrix[row * n + node - 1] += amount;
      };
      add(out, scale);
      if (isClamped) {
        add(out, 1);
        add(positive, -share);
        add(negative, share - 1);
      }
      add(plus, -rateG / CLAMP);
      add(minus, rateG / CLAMP);
      const linear = isClamped
        ? v -
          share * this.voltage(positive) -
          (1 - share) * this.voltage(negative)
        : 0;
      const offset = excess - linear;
      this.rhs[row] +=
        scale * this.voltage(out, this.previous) +
        (rate - rateG * difference) / CLAMP -
        offset;
      // The output current comes from one of the supply pins.
      if (out) this.matrix[(out - 1) * n + row] -= 1;
      const from = this.x[row] > 0 ? positive : negative;
      if (from) this.matrix[(from - 1) * n + row] += 1;
    }
  }

  private readCurrents(h: number, input: number, target: Float32Array) {
    this.netlist.elements.forEach((element, index) => {
      const { type, nodes, value, name } = element;
      const first = this.pinOffsets[index];
      const v = nodes.map((node) => this.voltage(node));
      const through = (from: number, to: number, amps: number) => {
        target[first + from] -= amps;
        target[first + to] += amps;
      };
      switch (type) {
        case "R":
          through(0, 1, (v[0] - v[1]) / Number(value));
          break;
        case "C":
          break;
        case "pot": {
          const [a, b] = this.potConductances(element);
          through(0, 1, (v[0] - v[1]) * a);
          through(1, 2, (v[1] - v[2]) * b);
          break;
        }
        case "switch": {
          const pin = this.controls.switches[name];
          if (pin) through(1, pin - 1, (v[1] - v[pin - 1]) * 10);
          break;
        }
        case "diode": {
          const { is, n } = DIODES[value as string];
          through(0, 1, junctionCurrent(v[0] - v[1], is, n));
          break;
        }
        case "npn": {
          const { is, betaF, betaR } = NPN;
          const forward = junctionCurrent(v[1] - v[2], is, 1);
          const reverse = junctionCurrent(v[1] - v[0], is, 1);
          through(0, 2, forward - reverse);
          through(1, 2, forward / betaF);
          through(1, 0, reverse / betaR);
          break;
        }
        case "pnp": {
          const { is, betaF, betaR } = PNP;
          const forward = junctionCurrent(v[2] - v[1], is, 1);
          const reverse = junctionCurrent(v[0] - v[1], is, 1);
          through(2, 0, forward - reverse);
          through(2, 1, forward / betaF);
          through(0, 1, reverse / betaR);
          break;
        }
        case "njf":
        case "nmos":
          through(0, 2, this.channel(nodes, type, value).id);
          if (type === "nmos") {
            through(2, 0, junctionCurrent(v[2] - v[0], MOSFET.is, 1));
          } else {
            through(1, 2, junctionCurrent(v[1] - v[2], JFET.is, 1));
            through(1, 0, junctionCurrent(v[1] - v[0], JFET.is, 1));
          }
          break;
        case "opamp": {
          const row = this.opampRows.get(index) ?? 0;
          const { supply } = OPAMPS[value as string];
          through(7, 3, supply * Math.tanh(v[7] - v[3]));
          for (const [half, pin] of [
            [0, 0],
            [1, 6],
          ]) {
            const amps = this.x[row + half];
            through(amps > 0 ? 7 : 3, pin, amps);
          }
          break;
        }
        case "connector":
          nodes.forEach((node, pin) => {
            let amps = 0;
            if (node === this.supplyNode) {
              amps = (this.supplyVolts - v[pin]) * SUPPLY_CONDUCTANCE;
            } else if (node === this.inputNode) {
              amps = (input - v[pin]) * SOURCE_CONDUCTANCE;
            } else if (node === this.outputNode) {
              amps = -v[pin] * LOAD_CONDUCTANCE;
            }
            target[first + pin] = amps;
          });
          nodes.forEach((node, pin) => {
            if (node === 0) {
              target[first + pin] = -nodes.reduce(
                (sum, _, other) =>
                  other === pin ? sum : sum + target[first + other],
                0,
              );
            }
          });
      }
    });
    for (const capacitor of this.capacitors) {
      const amps = this.capacitorCurrent(capacitor, h);
      const first = this.pinOffsets[capacitor.element];
      target[first] = -amps;
      target[first + 1] = amps;
    }
  }
}

function junctionCurrent(v: number, is: number, n: number) {
  return is * (Math.exp(Math.min(v / (n * VT), 200)) - 1);
}

/** Keeps Newton iterations from overshooting on the exponential curve. */
function limitJunction(next: number, last: number, nvt: number, is: number) {
  const critical = nvt * Math.log(nvt / (Math.SQRT2 * is));
  if (next <= critical || Math.abs(next - last) <= 2 * nvt) return next;
  if (last <= 0) return nvt * Math.log(Math.max(next / nvt, 1.1));
  const argument = 1 + (next - last) / nvt;
  return argument > 0 ? last + nvt * Math.log(argument) : critical;
}

/** Gaussian elimination with row pivoting. The result replaces `rhs`. */
function solve(matrix: Float64Array, rhs: Float64Array, n: number) {
  for (let column = 0; column < n; column++) {
    let pivot = column;
    let largest = Math.abs(matrix[column * n + column]);
    for (let row = column + 1; row < n; row++) {
      const candidate = Math.abs(matrix[row * n + column]);
      if (candidate > largest) {
        largest = candidate;
        pivot = row;
      }
    }
    if (largest < 1e-30) return false;
    if (pivot !== column) {
      for (let k = column; k < n; k++) {
        const held = matrix[column * n + k];
        matrix[column * n + k] = matrix[pivot * n + k];
        matrix[pivot * n + k] = held;
      }
      const held = rhs[column];
      rhs[column] = rhs[pivot];
      rhs[pivot] = held;
    }
    const diagonal = matrix[column * n + column];
    for (let row = column + 1; row < n; row++) {
      const factor = matrix[row * n + column] / diagonal;
      if (factor === 0) continue;
      for (let k = column + 1; k < n; k++) {
        matrix[row * n + k] -= factor * matrix[column * n + k];
      }
      rhs[row] -= factor * rhs[column];
    }
  }
  for (let row = n - 1; row >= 0; row--) {
    let sum = rhs[row];
    for (let k = row + 1; k < n; k++) sum -= matrix[row * n + k] * rhs[k];
    rhs[row] = sum / matrix[row * n + row];
  }
  return true;
}
