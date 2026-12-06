'use strict';
/**
 * profile.js - the country this app's map is for (kit/regions/<code>.json, written into the pack's META by
 * kit/tools/pack_sli.py): which map file the app opens. Node 8.
 *
 *   const file = findPack(__dirname);     // the one *.pack beside the app
 *   defaults(meta, (k) => settings.get(k), (k) => app.json default of k)   // { living, urban, rural, motorway[, trunk, primary] }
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
const SETTING = { living: 'defLiving', urban: 'defUrban', rural: 'defRural', motorway: 'defMotorway' };

function profileOf(meta) { return (meta && meta.profile) || {}; }

/** The defaults for untagged roads: the driver's def* setting when changed, then the map's profile, then the
 *  setting's own value (app.json's default), then the old values. The car seeds every setting from app.json, so a
 *  value equal to app.json's default (schemaDefault(key)) counts as not changed. trunk / primary come from the
 *  profile only (no setting). */
function defaults(meta, get, schemaDefault) {
    const pd = profileOf(meta).defaults || {}, out = {};
    Object.keys(SETTING).forEach((k) => {
        const v = Number(get(SETTING[k])), sd = schemaDefault ? Number(schemaDefault(SETTING[k])) : NaN;
        const changed = v > 0 && v !== sd;
        out[k] = changed ? v : (pd[k] || (v > 0 ? v : OLD_DEFAULTS[k]));
    });
    if (pd.trunk) out.trunk = pd.trunk;
    if (pd.primary) out.primary = pd.primary;
    return out;
}

/** "Correct its limit" choices: 0 (Use the map), then the profile's km/h steps. A map without a profile gets [0]
 *  only: app.json's labels were written from a profile (apply_profile.py), so a guessed list could store a limit
 *  other than the one the driver picked. */
function fixSteps(meta) { const st = profileOf(meta).fixSteps; return st ? [0].concat(st) : [0]; }

module.exports = { findPack, defaults, fixSteps, OLD_DEFAULTS };
