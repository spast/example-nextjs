# Simulated circuits

The `.json` files in this directory are derived from the schematics by
[Cleveland Music Co.](https://github.com/clevelandmusicco/open-source-pedals)
(commit d128145) and licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), not under the
Apache-2.0 license of this repository. The same license applies to the changed
versions here.

Changes: converted from Eagle to JSON, reduced to what the simulation needs,
with the path of the current worked out for every wire. The levers of the
switches are left out, because the app draws them in their current position.

- `digital.json`: `hothouse/eagle/hothouse-no-branding.sch`, left channel only,
  newly laid out, with the Daisy Seed simplified to a wire that blocks direct
  current
- `double-overdrive-*.json`: `superior/eagle/superior-no-branding.sch`
- `mosfet-overdrive.json`: `the-heights/eagle/heights-no-branding.sch`
- `four-stage-fuzz.json`: `the-why/eagle/the-why.sch`
