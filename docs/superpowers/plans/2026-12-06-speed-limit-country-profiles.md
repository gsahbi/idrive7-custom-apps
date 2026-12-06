# Speed Limit country profiles (Kuwait first) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Speed Limit, published from the owner's fork `gsahbi/idrive7-custom-apps`, runs on an offline Kuwait map with Kuwait's defaults, every country-specific value coming from one profile file.

**Architecture:** `kit/regions/<code>.json` profiles feed `pack_sli.py`, which writes the profile into the pack's META; the app reads defaults and correction steps from META; `kit/tools/apply_profile.py` writes the profile's static parts into `app.json`. The app moves to `apps/speed_limit_world` (the Store's app id is the folder name).

**Tech Stack:** Python 3 stdlib (tools), Node 8 JavaScript (app), GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-06-speed-limit-country-profiles-design.md`

## Global Constraints

- Car code runs on Node 8.9.4 / 8.16.2: no `?.`, `??`, optional catch binding, `Array.prototype.flat`, `Object.fromEntries`.
- App id and folder: `speed_limit_world`; `loggingId` `OASW`; title "Speed Limit"; version `1.0.0`.
- Kuwait profile: zones urban 45, rural 80, motorway 120, living_street 20; defaults living 20, urban 45, rural 80, motorway 120, trunk 80, primary 80; fixSteps [20, 30, 45, 60, 80, 100, 120].
- Georgia profile reproduces today: zones/defaults 60 / 90 / 110 / 20, no trunk/primary, fixSteps [20..130 step 10].
- Kuwait extract: `https://download.openstreetmap.fr/extracts/asia/kuwait.osm.pbf` + `.md5` (md5 file names `kuwait.osm.pbf`).
- Untagged roads stay `inferred: true` (grey ring) whatever default they get.
- Store publishes only Speed Limit; Spotify / M-Copilot stay in the tree untouched.
- Commit on local branch `kuwait`; nothing is pushed until the owner says so.

## Review Focus

1. A pack built before profiles (no `META.profile`): the app must still start with code fallbacks (test in Task 3).
2. An untagged trunk **ramp** or primary **link**: must not take the trunk/primary default, only urban/rural (Task 3).
3. The "Correct its limit" row selected on a road whose stored correction is not in the steps (e.g. 50 from an old Georgia correction): the dropdown shows "Use the map", no crash (Task 3).
4. `app.json` labels and the pack's `fixSteps` out of sync after someone edits one by hand (consistency test, Task 4).
5. The monthly job on a day openstreetmap.fr is mid-publish (md5 mismatch): retried, then fails without pushing (Task 6, manual check of the script).

---

### Task 0: Fork and branch

- [ ] `gh repo fork hexlay/idrive7-custom-apps --remote=false` (creates `gsahbi/idrive7-custom-apps`).
- [ ] `git remote add origin https://github.com/gsahbi/idrive7-custom-apps.git && git fetch origin && git checkout -b kuwait`
- [ ] Expected: `git remote -v` lists `origin` (gsahbi) and `upstream` (hexlay); branch `kuwait`.

### Task 1: Profiles and the map builder

**Files:**
- Create: `kit/regions/kw.json`, `kit/regions/ge.json`
- Modify: `kit/tools/pack_sli.py` (`ZONES`, `parse_limit`, `limits`, `main`)
- Test: `kit/tools/test_pack_sli.py`

**Interfaces:**
- Produces: profile JSON `{code, name, extract:{url, md5}, zones:{urban, rural, motorway, living_street}, defaults:{living, urban, rural, motorway[, trunk, primary]}, fixSteps:[...], test:{area:[lat0, lon0, lat1, lon1]}}`.
- Produces: `pack_sli.load_profile(path) -> dict`; `parse_limit(v, zones=ZONES)`, `limits(t, zones=ZONES)`; CLI `--profile PATH` (default `kit/regions/ge.json`); META key `profile: {code, name, defaults, fixSteps}`, `region` = profile name.

- [ ] **Step 1: Failing tests** in `test_pack_sli.py`:
```python
KW = P.load_profile(os.path.join(ROOT, 'kit', 'regions', 'kw.json'))['zones']
check(P.parse_limit('KW:urban', KW), (45, P.SRC_ZONE), 'KW:urban zone')
check(P.parse_limit('KW:rural', KW), (80, P.SRC_ZONE), 'KW:rural zone')
check(P.parse_limit('KW:motorway', KW), (120, P.SRC_ZONE), 'KW:motorway zone')
check(P.limits({'maxspeed:type': 'KW:urban'}, KW), (45, P.SRC_ZONE, 45, P.SRC_ZONE), 'zone from maxspeed:type')
GE = P.load_profile(os.path.join(ROOT, 'kit', 'regions', 'ge.json'))
check(GE['zones'], {'urban': 60, 'rural': 90, 'motorway': 110, 'living_street': 20}, 'ge.json = the old ZONES')
check(GE['fixSteps'], list(range(20, 140, 10)), 'ge.json fix steps = the old list')
```
  Existing `GE:` cases keep passing with the default argument.
- [ ] **Step 2:** `python3 kit/tools/test_pack_sli.py` → FAIL (`load_profile` missing).
- [ ] **Step 3:** Implement. `load_profile` validates: every `defaults` value and every `fixSteps` value an int 5..250, `fixSteps` sorted and unique; `SystemExit` naming the file otherwise. `ZONES` stays as the Georgia default for callers without a profile.
- [ ] **Step 4:** Tests PASS; then build: `python3 kit/tools/pack_sli.py <scratch>/kuwait.osm.pbf -o <scratch>/kw.pack --profile kit/regions/kw.json` → prints 87,079-ish pieces, 71 cameras; META has `profile.code == "kw"`, `data` the PBF date.
- [ ] **Step 5:** Commit `feat(speed_limit): country profiles for the map builder (kw, ge)`.

### Task 2: Move the app to `apps/speed_limit_world` with the Kuwait map

**Files:**
- `git mv apps/speed_limit apps/speed_limit_world`; `git rm apps/speed_limit_world/georgia.pack`; add `apps/speed_limit_world/kw.pack` (from Task 1).
- Modify: `apps/speed_limit_world/main.js:33-34` (`APP_ID = 'speed_limit_world'`, pack = the one `*.pack` in `__dirname`), `app.json` (`id`, `loggingId`, `version` 1.0.0, description "...offline OpenStreetMap map of Kuwait..."), comments naming `georgia.pack` in `fixes.js`/`cameras.js`.
- Modify every `'apps', 'speed_limit'` / `apps/speed_limit` path and `'speed_limit'` app-id literal in: `kit/tools/test_speed_limit.js`, `test_speed_limit_outputs.js`, `test_speed_limit_power.js`, `test_speed_limit_tools.py`, `qrlog_decode.py`, `pack_sli.py` docstring; `test_speed_limit_tools.py` pack path → `kw.pack`, bump call → `speed_limit_world`.
- Modify `mgu-repo.json`: `"path": "apps/speed_limit_world"` (only Speed Limit offered).

**Interfaces:** Produces `findPack(dir) -> string` in `main.js` (exported for tests): the single `*.pack` file; throws `Error('no map')` for none, `Error('several maps: a, b')` for more than one.

- [ ] **Step 1:** `grep -rn "apps/speed_limit\b\|'speed_limit'\|georgia.pack" --exclude-dir=.git . | grep -v docs/superpowers` lists every hit; fix each.
- [ ] **Step 2:** `node kit/tools/test_speed_limit_outputs.js` → PASS (`hello as speed_limit_world`).
- [ ] **Step 3:** `python3 kit/tools/build.py speed_limit_world` → `dist/speed_limit_world@1.0.0.tgz`, package contains `kw.pack`, not `georgia.pack`.
- [ ] **Step 4:** `test_speed_limit.js` is expected to fail here (Tbilisi places); it is rewritten in Task 5.
- [ ] **Step 5:** Commit `feat(speed_limit_world): own app id, Kuwait map; store offers only this app`.

### Task 3: Defaults and correction steps from the map

**Files:**
- Modify: `apps/speed_limit_world/matcher.js:26-54` (`DEFAULTS`, `limitOf`), `main.js:81-84` (`defaults()`), `main.js:293` (`FIXV`) and the `SL_FIX` handler (`main.js:403-430`).
- Test: `kit/tools/test_speed_limit.js` (unit block at the top; no pack needed).

**Interfaces:**
- `limitOf(P, dir, defaults)`: untagged, not a link: `cls 1 → defaults.trunk`, `cls 2 → defaults.primary` when defined, before the urban/rural rule. Links unchanged.
- `Engine.defaults()` → `{living, urban, rural, motorway, trunk, primary}`: setting `def*` > `meta.profile.defaults` > code fallback (Georgia values); `trunk`/`primary` from META only (no setting).
- `Engine.fixSteps()` → `[0].concat(meta.profile.fixSteps || [20,30,...,130])`; replaces the `FIXV` constant.

- [ ] **Step 1: Failing tests** (fake pieces `{cls, flags, limF, limB, src}`):
```js
const KW = { living: 20, urban: 45, rural: 80, motorway: 120, trunk: 80, primary: 80 };
assert(limitOf({ cls: 1, flags: F.URBAN, limF: 0, limB: 0, src: 0 }, 1, KW).limit === 80, 'untagged urban trunk: 80');
assert(limitOf({ cls: 1, flags: F.URBAN, limF: 0, limB: 0, src: 0 }, 1, KW).inferred === true, 'still a default');
assert(limitOf({ cls: 1, flags: F.URBAN | F.LINK, limF: 0, limB: 0, src: 0 }, 1, KW).limit === 45, 'trunk ramp: urban');
assert(limitOf({ cls: 2, flags: 0, limF: 0, limB: 0, src: 0 }, 1, KW).limit === 80, 'untagged primary: 80');
assert(limitOf({ cls: 1, flags: F.URBAN, limF: 0, limB: 0, src: 0 }, 1, { urban: 60, rural: 90, motorway: 110, living: 20 }).limit === 60, 'no trunk default (Georgia): urban');
assert(limitOf({ cls: 3, flags: F.URBAN, limF: 0, limB: 0, src: 0 }, 1, KW).limit === 45, 'secondary: urban');
```
  Plus: an Engine on a pack whose META has no `profile` gives the Georgia fallbacks; `fixSteps()` on a correction of 50 with the Kuwait steps → index 0 ("Use the map").
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(speed_limit_world): defaults and correction steps from the map's profile; trunk/primary defaults`.

### Task 4: `apply_profile.py` writes `app.json`

**Files:**
- Create: `kit/tools/apply_profile.py`
- Modify: `apps/speed_limit_world/app.json` (by running the tool)
- Test: `kit/tools/test_speed_limit_tools.py`

**Interfaces:** `apply(profile_path, app_json_path) -> None`; CLI `python3 kit/tools/apply_profile.py kit/regions/kw.json apps/speed_limit_world/app.json`. Writes: `SL_FIX` options `["Use the map"] + ["<n> km/h" for n in fixSteps]`; `defUrban/defRural/defMotorway/defLiving` `default` = profile defaults and each `steps` contains its default (insert sorted when missing); description's country = profile name. Keeps key order, 2-space indent, trailing newline.

- [ ] **Step 1: Failing tests:** on a temp copy, `apply(kw)` → `SL_FIX` labels `['Use the map','20 km/h','30 km/h','45 km/h','60 km/h','80 km/h','100 km/h','120 km/h']`, `defUrban.default == 45` and `45 in steps`; consistency check: committed `app.json` labels == `kw.pack` META `fixSteps`; running `apply` twice leaves the file byte-identical.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement and run it on the real `app.json`. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(speed_limit_world): app.json from the Kuwait profile`.

### Task 5: Kuwait end-to-end tests

**Files:**
- Modify: `kit/tools/test_speed_limit.js` (default pack `kw.pack`; `AREAS` from `kit/regions/kw.json` `test.area` plus `kuwait` = META bbox; `--area kuwait-city|kuwait`; the PLACES table; the corrections loop; camera drives), `kit/tools/test_speed_limit_tools.py` (QR/OSM fixture coordinates in Kuwait).
- Create: `kit/tools/pick_test_places.py` (prints candidate rows from a pack; kept as the way to refresh them).

**Interfaces:** `pick_test_places.py <pack> [--area lat0,lon0,lat1,lon1]` prints `[name-hint, way, lat, lon, heading, limit|null]` rows: per class motorway/trunk/primary/secondary/tertiary/residential, at least one tagged and one untagged, one two-way road (printed both headings), a 45 street, a 120 motorway; the middle of a node pair on the way.

- [ ] **Step 1:** Run `pick_test_places.py kw.pack --area 29.20,47.85,29.42,48.10`; choose ≥16 rows matching the mix above; name them from openstreetmap.org/way/<id> (road names).
- [ ] **Step 2:** Replace PLACES, the Rustavi correction loop (an untagged real Kuwaiti ramp, its id and a point on it) and the camera drive source (`pack.cameras`, unchanged logic).
- [ ] **Step 3:** `node kit/tools/test_speed_limit.js` → all PASS; update timing budget line only if the PC timing moves (it must stay under the 5 ms car budget estimate printed).
- [ ] **Step 4:** `python3 kit/tools/test_speed_limit_tools.py` and `python3 kit/tools/test_pack_sli.py` → PASS.
- [ ] **Step 5:** Commit `test(speed_limit_world): Kuwait roads, corrections and cameras`.

### Task 6: Monthly map job, CI, docs

**Files:**
- Modify: `.github/workflows/speed_limit_map.yml` (profile `kit/regions/kw.json`: URL and md5 URL read from it with a `python3 -c` one-liner; files `kuwait.osm.pbf`/`kw.pack`; `--profile`; `sli_diff`; `bump_version.py speed_limit_world`; `git add apps/speed_limit_world/kw.pack apps/speed_limit_world/app.json README.md`; comments say openstreetmap.fr / Kuwait; same 6×5-minute retry).
- Modify: `.github/workflows/tests.yml` (comment "Kuwait pack"; nothing else).
- Modify: `.github/ISSUE_TEMPLATE/speed_limit.yml` (placeholder example in Kuwait; label `speed_limit_world`).
- Modify: `README.md`: a fork section at the top (source `gsahbi/idrive7-custom-apps`, Kuwait map, defaults table, credit/link to upstream), the Speed Limit row `| [Speed Limit](#speed-limit) | 1.0.0 |`, Georgia/Tbilisi mentions in the Speed Limit section and build notes replaced, ODbL line naming `kw.pack`; issue link to the fork.

- [ ] **Step 1:** `python3 kit/tools/test_speed_limit_tools.py` → PASS (bump finds `1.0.0` in README and app.json).
- [ ] **Step 2:** Dry-run the workflow's download+build steps locally in a shell with `RUNNER_TEMP=<scratch>` (copy the `run:` blocks) → `kw.pack` built, md5 checked.
- [ ] **Step 3:** `grep -rniI "georgia\|tbilisi\|rustavi" apps/speed_limit_world .github README.md kit/tools/test_speed_limit* kit/tools/pack_sli.py` → only intended mentions (Georgia profile, upstream credit).
- [ ] **Step 4:** Commit `ci,docs(speed_limit_world): monthly Kuwait map; README for the fork`.

### Task 7: Car-Node verification

- [ ] **Step 1:** `docker run --rm --platform linux/amd64 -v "$PWD":/w -w /w node:8.16.2 sh -c 'git ls-files "apps/*.js" "kit/runtime/*.js" | xargs -n1 node --check && node kit/tools/test_speed_limit.js && node kit/tools/test_speed_limit_outputs.js'` → all PASS. Repeat with `node:8.9.4`.
- [ ] **Step 2:** `python3 kit/tools/build.py speed_limit_world` → package built; size well under `maxDiskUsage`.
- [ ] **Step 3:** No commit unless something changed; report results.
