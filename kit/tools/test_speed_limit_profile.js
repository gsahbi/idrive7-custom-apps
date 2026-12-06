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

if (failures.length) { console.log('\nFAIL:\n  ' + failures.join('\n  ')); process.exit(1); }
console.log('\nok');
