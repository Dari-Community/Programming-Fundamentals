"""Writes faces/zaid-faces.json: Zaid's 10 face files + the shared face timelines and confetti events
(faces/timelines.json, written by ../timelines.py), checked against the clip lengths in models/zaid-rigged.glb.
Run: python3 pipeline/face/zaid/faces_json.py"""
import json, os, struct
HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(HERE, '..', '..', '..')
sh = json.load(open(os.path.join(A, 'faces', 'timelines.json')))
b = open(os.path.join(A, 'models', 'zaid-rigged.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n])
dur = {a['name']: max(j['accessors'][s['input']]['max'][0] for s in a['samplers']) for a in j['animations']}
assert set(dur) == set(sh['faces']), set(dur) ^ set(sh['faces'])
faces = sh['faces_list']
for f in faces: assert os.path.exists(os.path.join(A, 'faces', f'zaid-face-{f}.jpg')), f
for c, ks in sh['faces'].items():
    assert ks[0]['t'] == 0, c
    for k in ks: assert k['face'] in faces and k['t'] < dur[c], (c, k, dur[c])
for c, ev in sh['events'].items():
    for e in ev: assert e['t'] < dur[c], (c, e, dur[c])
out = {'version': sh['version'], 'about': sh['about'], 'base': sh['base'], 'path': 'faces/',
       'files': {f: f'zaid-face-{f}.jpg' for f in faces}, 'faces': sh['faces'], 'events': sh['events'],
       'clip_seconds': {c: round(dur[c], 3) for c in sorted(dur)}}
json.dump(out, open(os.path.join(A, 'faces', 'zaid-faces.json'), 'w'), indent=1)
moods = sorted({c.rsplit('_', 1)[0] for c in dur})
print('OK zaid-faces.json:', len(out['faces']), 'clips in', len(moods), 'moods,', sum(len(v) for v in out['events'].values()), 'confetti events')
