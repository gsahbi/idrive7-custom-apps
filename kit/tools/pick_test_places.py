#!/usr/bin/env python3
"""pick_test_places.py - real roads for test_speed_limit.js, picked from an OpenStreetMap extract (names included).

    python3 kit/tools/pick_test_places.py kuwait.osm.pbf --profile kit/regions/kw.json

Prints PLACES rows ([name, way, lat, lon, heading, maxspeed or null]) inside the profile's test area: per road class
the longest named stretches, tagged with one limit both ways and untagged, both headings of a two-way road; each at
the middle of a node pair at least 60 m long and 150 m from the way's ends (no junction close by). Then a
correction-loop candidate anywhere in the map: an untagged motorway ramp (250 m or more) from a tagged motorway onto
a tagged road. Check them on
openstreetmap.org/way/<id> before copying them into the test.
"""
import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pack_sli as P  # noqa: E402

CLS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential']


def dist(a, b):
    k = math.cos(math.radians((a[0] + b[0]) / 2))
    return math.hypot((b[0] - a[0]) * 111195, (b[1] - a[1]) * 111195 * k)


def bearing(a, b):
    k = math.cos(math.radians((a[0] + b[0]) / 2))
    return int(round(math.degrees(math.atan2((b[1] - a[1]) * k, b[0] - a[0])))) % 360


def spot(pts):
    """(lat, lon, heading) at the middle of a long node pair away from the ends, or None."""
    total = sum(dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
    run, best = 0.0, None
    for i in range(len(pts) - 1):
        d = dist(pts[i], pts[i + 1])
        mid = run + d / 2
        if d >= 60 and mid >= 150 and total - mid >= 150 and (best is None or d > best[0]):
            best = (d, ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2), bearing(pts[i], pts[i + 1]))
        run += d
    return None if best is None else (round(best[1][0], 6), round(best[1][1], 6), best[2])


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('pbf')
    ap.add_argument('--profile', required=True)
    ap.add_argument('--per-class', type=int, default=2)
    a = ap.parse_args(argv)
    prof = P.load_profile(a.profile)
    la0, lo0, la1, lo1 = prof['test']['area']
    roads, rings, places, coords, cameras = P.read(a.pbf, lambda s: print(s, file=sys.stderr))
    def latlon(refs):
        m = coords(refs)
        if len(m) != len(refs):
            return None
        return [(P.unmerc_lat(y), x / P.R_EARTH * 180 / math.pi) for x, y in m]

    rows, names = [], set()
    by_node = {}
    for wid, refs, t, cls in roads:
        for n in (refs[0], refs[-1]):
            by_node.setdefault(n, []).append((wid, t))
    for want_cls in range(len(CLS)):
        for tagged in (True, False):
            cands = []
            for wid, refs, t, cls in roads:
                hw = t.get('highway', '')
                if cls != want_cls or hw.endswith('_link') or not t.get('name:en', t.get('name')):
                    continue
                lf, sf, lb, sb = P.limits(t, prof['zones'])
                if tagged != (sf == P.SRC_NUM) or (tagged and (lf != lb or sb != P.SRC_NUM)) or (not tagged and (sf or sb)):
                    continue
                pts = latlon(refs)
                if pts is None or not all(la0 <= p[0] <= la1 and lo0 <= p[1] <= lo1 for p in pts):
                    continue
                s = spot(pts)
                if s:
                    cands.append((-sum(dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)), wid, t, s))
            cands.sort()
            n = 0
            for _, wid, t, (lat, lon, h) in cands:
                nm = t.get('name:en', t.get('name'))
                if nm in names:
                    continue
                names.add(nm)
                ow, _ = P.oneway_of(t, want_cls)
                lim = P.limits(t, prof['zones'])[0] if tagged else None
                hh = (h + 180) % 360 if ow < 0 else h
                label = '%s (%s%s)' % (nm, CLS[want_cls], '' if tagged else ', no limit tagged')
                rows.append([label, wid, lat, lon, hh, lim])
                if ow == 0 and tagged:
                    rows.append([label[:-1] + ', the other way)', wid, lat, lon, (h + 180) % 360, lim])
                n += 1
                if n >= a.per_class:
                    break
    for r in rows:
        print('    %s,' % json.dumps(r, ensure_ascii=False).replace('"', "'").replace('None', 'null'))
    # a correction loop: an untagged motorway ramp from a tagged motorway onto another tagged road
    tagged_way = lambda t: P.limits(t, prof['zones'])[1] == P.SRC_NUM
    for wid, refs, t, cls in roads:
        if t.get('highway') != 'motorway_link' or P.limits(t, prof['zones'])[1] or len(refs) < 6:
            continue
        pts = latlon(refs)
        if pts is None:
            continue
        before = [w for w, tt in by_node.get(refs[0], []) if w != wid and tt.get('highway') == 'motorway' and tagged_way(tt)]
        after = [w for w, tt in by_node.get(refs[-1], []) if w != wid and tagged_way(tt) and not tt.get('highway', '').endswith('_link')]
        length = sum(dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
        if before and after and length > 250:
            mid = pts[len(pts) // 2]
            print('loop: LOOP %d, before %d, after %d, %.0f m, a point on it %.5f, %.5f' % (wid, before[0], after[0], length, mid[0], mid[1]))
            break


if __name__ == '__main__':
    main()
