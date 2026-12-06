#!/usr/bin/env python3
"""apply_profile.py - write a country profile's fixed parts into Speed Limit's app.json.

    python3 kit/tools/apply_profile.py kit/regions/kw.json apps/speed_limit_world/app.json

The map (pack_sli.py --profile) carries the profile for the app at run time; app.json's own parts cannot read it:
the "Correct its limit" drop-down labels, the def* settings' defaults (each added to its steps when missing) and the
country in the description. Run it after changing a profile; a second run changes nothing.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pack_sli  # noqa: E402

SETTING = {'defLiving': 'living', 'defUrban': 'urban', 'defRural': 'rural', 'defMotorway': 'motorway'}


def apply(profile_path, app_json_path):
    prof = pack_sli.load_profile(profile_path)
    with open(app_json_path, encoding='utf-8') as f:
        spec = json.load(f)
    for screen in spec.get('screens', []):
        for it in screen.get('items', []):
            if it[0] == 'dropdown' and it[1] == 'SL_FIX':
                it[3] = ['Use the map'] + ['%d km/h' % v for v in prof['fixSteps']]
    for st in spec.get('settings', []):
        k = SETTING.get(st.get('key'))
        if k:
            v = prof['defaults'][k]
            st['default'] = v
            if v not in st.get('steps', []):
                st['steps'] = sorted(st.get('steps', []) + [v])
    spec['description'] = re.sub(r'map of [A-Z][\w ]*?\.', 'map of %s.' % prof['name'], spec['description'], count=1)
    with open(app_json_path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(spec, indent=2, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    apply(sys.argv[1], sys.argv[2])
