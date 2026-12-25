# Effects for the ProtoBoard

- `circuits.ts` has the circuits: every part with its value and nets, in the
  order of its legs in `partOptions` of `config/protoboard.ts`. The notes say
  where a circuit comes from and what is different.
- The JSON files say which hole every leg goes into, counted from the first
  column of the effect. They are created from the circuits:

```bash
node --experimental-transform-types --no-warnings scripts/create-breadboards.ts
npx prettier --write config/effects
```

Add the name of an effect to create only that one. The script reads its result
back and stops if a connection differs from the circuit.

`lib/effect-board.ts` puts several effects side by side, connects them, and
follows power, ground and signal through what is already plugged in.
