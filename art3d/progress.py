"""Writes art3d/progress.json: per-character 3D progress for the Home panel. Edit STATE and rerun."""
import json, datetime
MOODS = ['idle', 'cheer', 'celebrate', 'wave', 'dance', 'sad', 'think', 'surprised', 'clap', 'encourage']
TARGET = 3
STAGES = ['model', 'rig', 'clips', 'faces', 'confetti', 'in_app']
STATE = {
  'Barfi':  {'model': 100, 'rig': 100, 'faces': 100, 'confetti': 100, 'in_app': 0,
             'clips': {'idle': 1, 'cheer': 1, 'wave': 1, 'dance': 1, 'sad': 1}},
  'Saad':   {'model': 100, 'rig': 100, 'faces': 0, 'confetti': 0, 'in_app': 0, 'clips': {m: 3 for m in MOODS}},
  'Zaid':   {'model': 100, 'rig': 100, 'faces': 0, 'confetti': 0, 'in_app': 0, 'clips': {m: 3 for m in MOODS}},
  'Gulnaz': {'model': 100, 'rig': 100, 'faces': 0, 'confetti': 0, 'in_app': 0, 'clips': {m: 3 for m in MOODS}},
  'Aida':   {'model': 100, 'rig': 100, 'faces': 0, 'confetti': 0, 'in_app': 0, 'clips': {m: 3 for m in MOODS}},
}
out = {'updated': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='minutes'), 'moods': MOODS, 'clips_per_mood': TARGET, 'characters': []}
for name, s in STATE.items():
    moods = {m: min(100, round(100 * s['clips'].get(m, 0) / TARGET)) for m in MOODS}
    clips = round(sum(moods.values()) / len(MOODS))
    st = {k: (clips if k == 'clips' else s[k]) for k in STAGES}
    out['characters'].append({'name': name, 'overall': round(sum(st.values()) / len(STAGES)), 'stages': st, 'moods': moods})
json.dump(out, open('progress.json', 'w'), indent=1)
print(json.dumps([(c['name'], c['overall']) for c in out['characters']]))
