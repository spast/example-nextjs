# Parts lists for mods

The `.json` files in this directory are derived from the parts lists by
[Cleveland Music Co.](https://github.com/clevelandmusicco/open-source-pedals)
(commit d128145) and licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), not under the
Apache-2.0 license of this repository. The same license applies to the changed
versions that the app creates.

- `digital-bom.json`: `hothouse/fabrication/BOM.csv`
- `double-overdrive-bom.json`: `superior/fabrication/BOM.csv`
- `four-stage-fuzz-bom.json`: `the-why/fabrication/BOM_gilmour.csv`
- `mosfet-overdrive-bom.json`: `the-heights/fabrication/BOM.csv`

Changes: converted from CSV to JSON, without the part numbers. The app replaces the rows of modded parts.

In `digital-bom.json`, the names `diode`, `op-amp` and `voltagereg` are replaced
by the types from the schematic.
