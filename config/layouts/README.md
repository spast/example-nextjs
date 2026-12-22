# Circuits and perfboard layouts

Schematics, perfboard layouts and parts of the pedals that have no board of
their own to order.

- `circuits.ts` is written by hand: every part with its value, its place in the
  schematic and its connections. `additions` says in the app what was added to
  or interpreted from the source.
- `<pedal>.json` is generated from it. Do not edit these files.
- `voltages.json` holds idle voltages from an ngspice simulation with ideal
  parts and a 9 V supply. Update it by hand when a circuit changes.

After a change, run (about a minute per pedal):

```sh
node --experimental-transform-types scripts/create-layouts.ts [pedal...]
```

Add `--keep-boards` to only draw the schematics again.

The script reads the connections back from the drawn wires and from the solder
traces and stops if one is missing, extra or if parts overlap.

## Sources

Nine circuits use the values and connections of the simulation models in
[ltspice-guitar-pedals](https://github.com/Cushychicken/ltspice-guitar-pedals).
That repository has no license, so none of its files are included here. The
booster and the fuzz are common textbook circuits. All drawings and board
layouts are our own.

**None of these boards has been built yet.** Connections are checked and the
circuits are simulated, but nothing was measured on real hardware.
