# Speed Limit: country profiles, Kuwait first

Status: for approval (2026-12-06)

## Intent

Fork upstream `hexlay/idrive7-custom-apps` and publish its Speed Limit app in the owner's personal MGU Store,
working on Kuwait's roads. After it is tested in the car, the same app is to be generalised to other countries.
So Kuwait goes in as the first *country profile*, not as a new hard-coded country.

## Goals

- A Speed Limit build whose offline map is Kuwait (OpenStreetMap) with Kuwait's defaults, installable from the
  owner's store.
- Everything country-specific lives in one profile file per country; adding a country later = a profile + a map
  build, no app code change.
- The monthly map refresh (GitHub Actions) keeps working for Kuwait.
- The test suite passes on the Kuwait map, under the car's Node (8.16.2).

## Non-goals

- Several countries in one install, picking the map by GPS (later, once Kuwait is proven).
- Arabic UI or Arabic-numeral signs (the app shows no road names; signs use Western digits).
- Changes to Spotify, M-Copilot, renderd or the runtime kit beyond what Speed Limit needs.

## Anti-goals

- A wrong *confident* limit: untagged roads must keep showing as defaults (grey ring), never as a mapped limit.
- Breaking the existing Georgia behaviour of the code paths: `ge.json` must reproduce today's values (unit-tested in
  `test_pack_sli.py`; Georgia's 14.6 MB pack and its Tbilisi end-to-end tests leave the fork, *builder's call*).
- Clashing with upstream's app in a car that has both stores.

## Constraints (found in the repo)

- The app is `apps/speed_limit` (GPL-3.0-or-later; MIT notice kept; map data ODbL with attribution in the pack).
- Head unit runs Node 8: no `?.`, `??`, optional catch binding, `Array.prototype.flat`, `Object.fromEntries`.
- `maxDiskUsage` 40 MB. Georgia's pack is 14.6 MB; Kuwait's builds to 4.2 MB.
- Georgia-specific spots today:
  - `kit/tools/pack_sli.py`: `ZONES` (60/90/110/20) for `GE:*` zone tags; `--region` default `Georgia`.
  - `apps/speed_limit/matcher.js` `DEFAULTS`, `main.js` `defaults()` fallbacks and `PACK = 'georgia.pack'`,
    `FIXV` (20..130 in tens), `app.json` `def*` settings + `steps`, `SL_FIX` dropdown labels, description.
  - `.github/workflows/speed_limit_map.yml` (Geofabrik Georgia URL), `tests.yml`, issue template, README.
  - Tests: `test_speed_limit.js` (Tbilisi places/way ids, Rustavi correction loop, area boxes),
    `test_pack_sli.py` (`GE:` zones), `test_speed_limit_tools.py` (pack path).

## Kuwait findings (OSM extract of 2026-12-05, openstreetmap.fr `asia/kuwait.osm.pbf`, 16.5 MB, md5 published)

- Geofabrik has no Kuwait-only extract; openstreetmap.fr does (`kuwait.osm.pbf` + `.md5` + `kuwait.state.txt`).
- Built with upstream's `pack_sli.py` unchanged: 87,079 pieces, 18,930 km, 71 speed cameras, 4.2 MB, 8 s.
- Limit tagged on 19.3 % of road km: motorway 64 %, trunk 66 %, primary 70 %, secondary 39 %, tertiary 21 %,
  residential 1 %.
- Values used are a fixed ladder: **45, 60, 80, 100, 120**. 45 dominates residential/tertiary (581 of 866 tagged
  tertiary ways); motorways mostly 120 (758 of 971); trunks 80/100/120; primaries mostly 80.
- Mappers use `maxspeed:type=KW:urban` (on 45 km/h streets) and `KW:rural`.
- Law: secondary sources give 45 urban / 80 rural / 120 motorway for cars (expat guides disagree on urban 45 vs 60;
  the OSM data and `KW:urban` usage agree with 45). Primary text of Decree-Law 5/2025 not found.

## Approaches considered

- **A. Straight swap** (replace Georgia with Kuwait everywhere). Fastest, closest to upstream; undone again when
  generalising.
- **B. Country profiles** — *picked by the owner.* One profile per country drives the map build, the CI job and the
  app's defaults (written into the pack's META).
- **C. All countries in one app now** (several packs, chosen by position). Premature and limited by the 40 MB budget.

## Design (B)

### Profile files: `kit/regions/<code>.json`

```json
{
  "code": "kw",
  "name": "Kuwait",
  "extract": { "url": "https://download.openstreetmap.fr/extracts/asia/kuwait.osm.pbf", "md5": "<url>.md5" },
  "zones":    { "urban": 45, "rural": 80, "motorway": 120, "living_street": 20 },
  "defaults": { "living": 20, "urban": 45, "rural": 80, "motorway": 120, "trunk": 80, "primary": 80 },
  "fixSteps": [20, 30, 45, 60, 80, 100, 120],
  "test": { "area": [29.20, 47.85, 29.42, 48.10] }
}
```

`kit/regions/ge.json` carries Georgia's current values (Geofabrik URL, 60/90/110/20, 20..130) so the old behaviour is
reproducible and the generic path is tested on two countries.

### Map builder (`pack_sli.py`)

- `--profile kit/regions/kw.json` replaces `--region`; `ZONES` comes from the profile and zone tags are accepted for
  the profile's own country prefix (`KW:urban`). Without `--profile` it behaves as today (Georgia) for compatibility.
- The pack's META JSON gains `profile: { code, name, defaults, fixSteps }`. Old packs simply lack it.

### App (`apps/speed_limit_world`)

- Map file: `<code>.pack` (Kuwait: `kw.pack`, replacing `georgia.pack`); `main.js` opens the single `*.pack` shipped in its folder.
- Defaults precedence: driver's setting (if changed) > pack META `profile.defaults` > code fallback.
  `app.json` `def*` settings get Kuwait's defaults and steps that include them (urban 45 → steps 30/45/60/80).
- "Correct its limit" list comes from `profile.fixSteps` (Kuwait: Use the map, 20, 30, 45, 60, 80, 100, 120). The
  dropdown labels in `app.json` are static, so `kit/tools/apply_profile.py` writes them (and the `def*` settings) from the profile.
- Per-class defaults (owner's decision): the profile may give `defaults.trunk` / `defaults.primary`; `limitOf` uses
  them for untagged non-ramp trunk / primary pieces before the urban / rural rule. Kuwait: trunk 80, primary 80.
  Georgia's profile has none, so its behaviour is unchanged. Still shown as a default (grey ring).

### Identity and store (owner's decisions, 2026-12-06)

- Fork: `gsahbi/idrive7-custom-apps`, created with `gh`; `origin` = fork, `upstream` = hexlay. The owner will keep
  merging upstream's Speed Limit fixes, so the diff stays small. **Correction (plan stage):** the MGU Store takes an
  app's id from its folder name (mgu-store `docs/PUBLISHING.md`), so the id cannot change alone: the folder is moved
  with `git mv` to `apps/speed_limit_world` (git follows the rename when merging upstream), `APP_ID` and `loggingId`
  `OASW` follow, version 1.0.0.
- Store offers **only Speed Limit**: `mgu-repo.json` `path` narrowed to `apps/speed_limit` (*builder's call*: Spotify
  and M-Copilot stay in the tree untouched rather than deleted, so upstream merges don't hit modify/delete conflicts).
- README: a short fork section on top (Kuwait, store source `gsahbi/idrive7-custom-apps`, upstream credit); the
  issue template points at the fork. Scheduled Actions must be enabled by the owner on the fork.

### Monthly map job

- `speed_limit_map.yml` builds the shipped profile only (Kuwait); a matrix over profiles comes with generalisation: download from the profile's URL with the md5
  check and retry, build, `sli_diff`, test, bump, push. Pack date from the PBF header (fallback `state.txt`).

### Tests

- `test_speed_limit.js` takes `--profile`; Kuwait set of real places pulled from the built pack (way id, midpoint,
  heading, tag; tagged and untagged; a two-way road; a motorway at 120; a 45 street), a correction loop on a real
  untagged Kuwaiti way, camera drives on real Kuwaiti cameras.
- `test_pack_sli.py`: `KW:` zone cases plus the Georgia ones under `ge.json`.
- Whole suite run under Node 8.16.2 (Docker `node:8.16.2`), as CI does.

## Decided by the owner

1. Untagged trunk / primary get their own defaults: 80 / 80 in Kuwait.
2. The store offers only Speed Limit.
3. Create the fork; keep pulling upstream (small diff).

## Left to the builder

- Exact profile JSON field names, file layout of the generated dropdown, the Kuwait test places chosen.
- How `main.js` locates the pack (single `*.pack` vs a name in META) as long as one app ships one country.
