'use strict';
/**
 * profile.js - the country this app's map is for (kit/regions/<code>.json, written into the pack's META by
 * kit/tools/pack_sli.py): which map file the app opens. Node 8.
 *
 *   const file = findPack(__dirname);     // the one *.pack beside the app
 *   defaults(meta, (k) => settings.get(k))   // { living, urban, rural, motorway[, trunk, primary] } km/h
 *   fixSteps(meta)                           // [0 (Use the map), km/h ...] for "Correct its limit"
 */
const fs = require('fs');
const path = require('path');

/** The single *.pack file in dir: one app ships one country's map. */
function findPack(dir) {
    const packs = fs.readdirSync(dir).filter((f) => /\.pack$/.test(f)).sort();
    if (!packs.length) throw new Error('no map (*.pack) in ' + dir);
    if (packs.length > 1) throw new Error('several maps: ' + packs.join(', '));
    return path.join(dir, packs[0]);
}

// a map built before profiles (Georgia's, upstream): its values
const OLD_DEFAULTS = { living: 20, urban: 60, rural: 90, motorway: 110 };
const OLD_STEPS = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130];
const SETTING = { living: 'defLiving', urban: 'defUrban', rural: 'defRural', motorway: 'defMotorway' };

function profileOf(meta) { return (meta && meta.profile) || {}; }

/** The defaults for untagged roads: the driver's def* setting, then the map's profile, then the old values.
 *  trunk / primary come from the profile only (no setting). */
function defaults(meta, get) {
    const pd = profileOf(meta).defaults || {}, out = {};
    Object.keys(SETTING).forEach((k) => {
        const v = Number(get(SETTING[k]));
        out[k] = v > 0 ? v : (pd[k] || OLD_DEFAULTS[k]);
    });
    if (pd.trunk) out.trunk = pd.trunk;
    if (pd.primary) out.primary = pd.primary;
    return out;
}

/** "Correct its limit" choices: 0 (Use the map), then the profile's km/h steps. */
function fixSteps(meta) { return [0].concat(profileOf(meta).fixSteps || OLD_STEPS); }

module.exports = { findPack, defaults, fixSteps, OLD_DEFAULTS };
