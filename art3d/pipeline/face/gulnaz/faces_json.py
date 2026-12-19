"""Writes faces/gulnaz-faces.json from the shared faces/timelines.json (same face names, timelines and confetti events
as Barfi) and checks every key against the real clip lengths in models/gulnaz-rigged.glb.
Run from art3d/: python3 pipeline/face/gulnaz/faces_json.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb_extract import load
j, _, acc = load('models/gulnaz-rigged.glb')
dur = {a['name']: max(float(j['accessors'][s['input']]['max'][0]) for s in a['samplers']) for a in j['animations']}
sh = json.load(open('faces/timelines.json'))
out = {'version': sh['version'], 'about': sh['about'] + ' normalMap: a copy of the GLB normal map with the original face relief flattened; set it once as material.normalMap so the old eyes/brows/lip line do not ghost under other expressions.', 'who': 'gulnaz', 'base': 'neutral', 'path': 'faces/',
       'files': {f: f'gulnaz-face-{f}.jpg' for f in sh['faces_list']}, 'faces': sh['faces'], 'events': sh['events'], 'normalMap': 'gulnaz-face-normal.jpg',
       'clip_durations': {k: round(v, 3) for k, v in sorted(dur.items())}}
assert os.path.exists('faces/' + out['normalMap'])
assert set(dur) == set(out['faces']), set(dur) ^ set(out['faces'])
for c, ks in out['faces'].items():
    assert ks[0]['t'] == 0, c
    for k in ks: assert k['t'] < dur[c] and os.path.exists('faces/' + out['files'][k['face']]), (c, k, dur[c])
for c, ev in out['events'].items():
    for e in ev: assert e['t'] < dur[c], (c, e)
json.dump(out, open('faces/gulnaz-faces.json', 'w'), indent=1)
print('OK', len(out['faces']), 'clips,', sum(len(v) for v in out['events'].values()), 'confetti events; durations', out['clip_durations'])
