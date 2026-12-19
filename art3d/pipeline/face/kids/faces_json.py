"""Writes faces/<who>-faces.json from the shared faces/timelines.json (same clip names for every character),
checked against the clips really in models/<who>-rigged.glb: every clip has a timeline, every key and confetti
event lands inside its clip. usage: python3 pipeline/face/kids/faces_json.py <who>"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, '..', '..', '..')
sys.path.insert(0, HERE); import glbio
who = sys.argv[1]
sh = json.load(open(os.path.join(ART, 'faces', 'timelines.json')))
j, b = glbio.load(os.path.join(ART, 'models', f'{who}-rigged.glb'))
dur = {a['name']: max(j['accessors'][s['input']]['max'][0] for s in a['samplers']) for a in j['animations']}
missing = set(dur) - set(sh['faces']); assert not missing, missing
for c, ks in sh['faces'].items():
    if c not in dur: continue
    assert ks[0]['t'] == 0, c
    for k in ks: assert k['face'] in sh['faces_list'] and k['t'] < dur[c], (c, k)
for c, ev in sh['events'].items():
    for e in ev: assert e['t'] < dur.get(c, 1e9), (c, e)
for f in sh['faces_list']: assert os.path.exists(os.path.join(ART, 'faces', f'{who}-face-{f}.jpg')), f
out = {'version': sh['version'],
       'about': sh['about'] + ' normalMap: a copy of the GLB normal map with the original face relief flattened; set it once as material.normalMap so the old eyes/lip line do not ghost under other expressions.',
       'base': sh['base'], 'path': 'faces/',
       'files': {f: f'{who}-face-{f}.jpg' for f in sh['faces_list']},
       'faces': {c: sh['faces'][c] for c in sorted(dur)},
       'events': {c: e for c, e in sh['events'].items() if c in dur}}
if os.path.exists(os.path.join(ART, 'faces', f'{who}-face-normal.jpg')): out['normalMap'] = f'{who}-face-normal.jpg'
json.dump(out, open(os.path.join(ART, 'faces', f'{who}-faces.json'), 'w'), indent=1)
print('OK', who, len(out['faces']), 'clips,', sum(len(v) for v in out['events'].values()), 'confetti events in', len(out['events']), 'clips')
