"""Writes art3d/progress.json: per-character 3D progress for the Home panel.
Clip counts are read from each models/<who>-rigged.glb; edit STATE for the other stages and rerun."""
import json, datetime, struct, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
MOODS = ['idle', 'cheer', 'celebrate', 'wave', 'dance', 'sad', 'think', 'surprised', 'clap', 'encourage']
TARGET = 3
STAGES = ['model', 'rig', 'clips', 'faces', 'confetti', 'in_app']
STATE = {
  'Barfi':  {'model': 100, 'rig': 100, 'faces': 100, 'confetti': 100, 'in_app': 0},
  'Saad':   {'model': 100, 'rig': 100, 'faces': 0, 'confetti': 0, 'in_app': 0},
  'Zaid':   {'model': 100, 'rig': 100, 'faces': 0, 'confetti': 0, 'in_app': 0},
  'Gulnaz': {'model': 100, 'rig': 100, 'faces': 0, 'confetti': 0, 'in_app': 0},
  'Aida':   {'model': 100, 'rig': 100, 'faces': 0, 'confetti': 0, 'in_app': 0},
}
if os.path.exists(os.path.join(HERE, 'progress_state.json')):
    for k, v in json.load(open(os.path.join(HERE, 'progress_state.json'))).items(): STATE[k].update(v)
def clip_names(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n])
    return [a['name'] for a in j.get('animations', [])]
kabul = datetime.timezone(datetime.timedelta(hours=4, minutes=30))
now = datetime.datetime.now(kabul)
out = {'updated': now.strftime('%a %Y-%m-%d %I:%M %p (UTC+04:30)'), 'moods': MOODS, 'clips_per_mood': TARGET, 'characters': []}
for name, s in STATE.items():
    names = clip_names(os.path.join(HERE, 'models', f'{name.lower()}-rigged.glb'))
    cnt = {m: sum(1 for c in names if re.fullmatch(m + r'_\d+', c)) for m in MOODS}
    moods = {m: min(100, round(100 * cnt[m] / TARGET)) for m in MOODS}
    clips = round(sum(moods.values()) / len(MOODS))
    st = {k: (clips if k == 'clips' else s[k]) for k in STAGES}
    out['characters'].append({'name': name, 'overall': round(sum(st.values()) / len(STAGES)), 'stages': st, 'moods': moods})
json.dump(out, open(os.path.join(HERE, 'progress.json'), 'w'), indent=1)
print(json.dumps([(c['name'], c['overall']) for c in out['characters']]))
