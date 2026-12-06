'use strict';
/**
 * test_speed_limit_profile.js - Speed Limit's country profile in the app: which map it opens, its defaults (the
 * driver's setting, then the map's profile, then the code's) and the "Correct its limit" steps. No pack, no SDK.
 *
 *   node kit/tools/test_speed_limit_profile.js
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const APP = path.join(ROOT, 'apps', 'speed_limit_world');
const Pr = require(path.join(APP, 'profile'));

const failures = [];
function check(ok, what) { console.log('  ' + (ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failures.push(what); }
function throws(fn, re) { try { fn(); return false; } catch (e) { return re.test(String(e.message)); } }

console.log('the map file:');
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sl_profile_'));
check(throws(() => Pr.findPack(d), /no map/), 'no *.pack: "no map"');
fs.writeFileSync(path.join(d, 'kw.pack'), '');
fs.writeFileSync(path.join(d, 'main.js'), '');
check(Pr.findPack(d) === path.join(d, 'kw.pack'), 'the one *.pack');
fs.writeFileSync(path.join(d, 'ge.pack'), '');
check(throws(() => Pr.findPack(d), /several maps: ge\.pack, kw\.pack/), 'two: "several maps"');
fs.readdirSync(d).forEach((f) => fs.unlinkSync(path.join(d, f))); fs.rmdirSync(d);
check(/^kw\.pack$/.test(path.basename(Pr.findPack(APP))), 'the app ships kw.pack');

console.log('defaults by road class:');
const { limitOf } = require(path.join(APP, 'matcher'));
const { F } = require(path.join(APP, 'limitpack'));
const KW = { living: 20, urban: 45, rural: 80, motorway: 120, trunk: 80, primary: 80 };
const GE = { living: 20, urban: 60, rural: 90, motorway: 110 };
const pc = (cls, flags) => ({ cls, flags, limF: 0, limB: 0, src: 0 });
check(limitOf(pc(1, F.URBAN), 1, KW).limit === 80, 'untagged trunk in a settlement: 80');
check(limitOf(pc(1, F.URBAN), 1, KW).inferred === true, 'still a default (grey ring)');
check(limitOf(pc(1, F.URBAN | F.LINK), 1, KW).limit === 45, 'a trunk ramp: the settlement default');
check(limitOf(pc(2, 0), 1, KW).limit === 80, 'untagged primary outside: 80');
check(limitOf(pc(2, F.URBAN | F.LINK), 1, KW).limit === 45, 'a primary link: the settlement default');
check(limitOf(pc(1, F.URBAN), 1, GE).limit === 60, 'no trunk default (Georgia): the settlement one');
check(limitOf(pc(3, F.URBAN), 1, KW).limit === 45, 'secondary: the settlement default');
check(limitOf(pc(0, F.URBAN), 1, KW).limit === 120, 'motorway: 120');
check(limitOf({ cls: 1, flags: F.URBAN, limF: 100, limB: 100, src: 1 | 4 }, 1, KW).limit === 100, 'a tagged trunk keeps its limit');

console.log('defaults: the driver, then the map, then the code:');
const META_KW = { profile: { code: 'kw', defaults: KW, fixSteps: [20, 30, 45, 60, 80, 100, 120] } };
const none = () => undefined;
const d1 = Pr.defaults(META_KW, none);
check(d1.urban === 45 && d1.rural === 80 && d1.motorway === 120 && d1.living === 20 && d1.trunk === 80 && d1.primary === 80, 'from the map: Kuwait');
const d2 = Pr.defaults(META_KW, (k) => (k === 'defUrban' ? 60 : undefined));
check(d2.urban === 60 && d2.rural === 80, 'a driver setting wins');
const d3 = Pr.defaults({}, none);
check(d3.urban === 60 && d3.rural === 90 && d3.motorway === 110 && d3.living === 20 && d3.trunk === undefined, 'a map without a profile: the old (Georgia) values');
const d4 = Pr.defaults(null, (k) => (k === 'defRural' ? '0' : undefined));
check(d4.rural === 90, 'a setting of 0 or junk: ignored');

console.log('defaults as in the car (every def* setting seeded from app.json):');
const SCHEMA = { defLiving: 20, defUrban: 45, defRural: 80, defMotorway: 120 };
const carGet = (over) => (k) => (k in over ? over[k] : SCHEMA[k]);
const schemaDefault = (k) => SCHEMA[k];
const META_60 = { profile: { code: 'kw', defaults: Object.assign({}, KW, { urban: 60 }), fixSteps: [20, 30, 45, 60, 80, 100, 120] } };
check(Pr.defaults(META_60, carGet({}), schemaDefault).urban === 60, 'an unchanged setting: the map\'s profile (urban 60 from a rebuilt map)');
check(Pr.defaults(META_60, carGet({ defUrban: 30 }), schemaDefault).urban === 30, 'a changed setting: the driver\'s');
check(Pr.defaults({}, carGet({}), schemaDefault).urban === 45, 'no profile, unchanged setting: app.json\'s');

console.log('the "Correct its limit" steps:');
check(JSON.stringify(Pr.fixSteps(META_KW)) === '[0,20,30,45,60,80,100,120]', 'Kuwait: Use the map, then the profile steps');
check(JSON.stringify(Pr.fixSteps({})) === '[0]', 'no profile: no corrections (the labels in app.json are another list\'s)');
check(Pr.fixSteps(META_KW).indexOf(50) === -1 && Math.max(0, Pr.fixSteps(META_KW).indexOf(50)) === 0, 'an old 50 correction shows as "Use the map" (row 0)');

if (failures.length) { console.log('\nFAIL:\n  ' + failures.join('\n  ')); process.exit(1); }
console.log('\nok');
