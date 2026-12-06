'use strict';
/**
 * profile.js - the country this app's map is for (kit/regions/<code>.json, written into the pack's META by
 * kit/tools/pack_sli.py): which map file the app opens. Node 8.
 *
 *   const file = findPack(__dirname);     // the one *.pack beside the app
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

module.exports = { findPack };
