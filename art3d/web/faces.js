// faces.js: swap Barfi's painted face to follow an animation clip. Plain ES module, three >= 0.150.
//
//   import { FaceController } from './faces.js';
//   const faces = new FaceController(model, renderer, timelineJson, { baseUrl: '/three/barfi/' });
//   await faces.ready;                       // textures fetched + uploaded to this renderer
//   faces.onEvent = (e) => { if (e.type === 'confetti') confetti.burst(); };
//   const action = mixer.clipAction(clip); action.play(); faces.follow(action);
//   // every frame, after mixer.update(dt):
//   faces.update();
//
// How it works: each face is a full copy of the body's base-colour texture with only the face texels changed, so a
// swap is just `material.map = texture` (same shader, no recompile, no geometry change). All textures are uploaded
// up front with renderer.initTexture(), so the first swap never stalls a frame.
// The GLB's material is cloned for this model, so other stages that share the parsed GLB keep their own face.
// GPU cost: each face is a 1024px texture (~5.6 MB of GPU memory with mipmaps). Pass `only` to load just the faces
// the clips you play use, or `lowMemory: true` to keep ONE GPU texture and re-upload its pixels on each swap
// (saves GPU memory, costs a few ms per swap; swaps happen a few times per clip at most).
import { SRGBColorSpace, TextureLoader } from 'three';

export class FaceController {
  constructor(root, renderer, timeline, { baseUrl = '', only = null, lowMemory = false } = {}) {
    this.timeline = timeline; this.lowMemory = lowMemory; this.shared = null;
    this.materials = [];
    root.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.map) return;
      o.material = o.material.clone();          // own copy: swapping its map must not change other clones
      this.materials.push(o.material);
    });
    this.template = this.materials[0]?.map ?? null; // carries the GLB's sampler settings (flipY=false, wrap, filters)
    this.textures = {};
    this.action = null; this.clip = null; this.face = null; this.prevTime = 0; this.fired = new Set();
    this.onEvent = null;
    const names = only ?? Object.keys(timeline.files);
    const loader = new TextureLoader();
    const dir = baseUrl + (timeline.path ?? '');
    this.ready = Promise.all(names.map((n) => loader.loadAsync(dir + timeline.files[n]).then((tex) => {
      tex.flipY = false;                        // glTF UV convention
      tex.colorSpace = SRGBColorSpace;
      if (this.template) {
        tex.wrapS = this.template.wrapS; tex.wrapT = this.template.wrapT;
        tex.magFilter = this.template.magFilter; tex.minFilter = this.template.minFilter;
        tex.anisotropy = this.template.anisotropy; tex.channel = this.template.channel;
      }
      if (!lowMemory) renderer.initTexture?.(tex);   // upload now, not on the first frame that shows it
      this.textures[n] = tex;
    }))).then(() => timeline.normalMap ? loader.loadAsync(dir + timeline.normalMap).then((nm) => {
      // kids: the GLB normal map carries the original face relief; this copy has it flattened (set once, never swapped)
      const t0 = this.materials[0]?.normalMap; nm.flipY = false; nm.colorSpace = t0?.colorSpace ?? nm.colorSpace;
      if (t0) { nm.wrapS = t0.wrapS; nm.wrapT = t0.wrapT; nm.channel = t0.channel; }
      for (const m of this.materials) if (m.normalMap) m.normalMap = nm;
      this.normalMap = nm; renderer.initTexture?.(nm);
    }) : null).then(() => {
      if (lowMemory) {                          // one GPU texture of our own; a swap re-uploads its pixels (a few ms)
        const first = this.textures[timeline.base ?? 'neutral'] ?? Object.values(this.textures)[0];
        this.shared = first.clone(); this.shared.image = first.image; this.shared.needsUpdate = true;
        renderer.initTexture?.(this.shared);
      }
      this.set(timeline.base ?? 'neutral');
    });
  }

  /** Show one face now (name from timeline.files). Unknown or not-yet-loaded names are ignored. */
  set(name) {
    let tex = this.textures[name];
    if (!tex || name === this.face) return;
    if (this.lowMemory) { this.shared.image = tex.image; this.shared.needsUpdate = true; tex = this.shared; }
    for (const m of this.materials) m.map = tex;   // same shader; no needsUpdate required
    this.face = name;
  }

  /** Drive the face from this AnimationAction (its clip name picks the timeline). */
  follow(action) {
    this.action = action; this.clip = action ? action.getClip().name : null;
    this.prevTime = -1; this.fired.clear(); this.onceFired = new Set();
    this.update();
  }

  /** Face that the timeline holds at clip time t. */
  faceAt(clip, t) {
    const keys = this.timeline.faces[clip];
    if (!keys || !keys.length) return null;
    let f = keys[0].face;
    for (const k of keys) { if (k.t <= t + 1e-4) f = k.face; else break; }
    return f;
  }

  /** Call once per frame after mixer.update(). Cheap: a short array scan and at most one pointer swap. */
  update() {
    const a = this.action; if (!a) return;
    const t = a.time;
    const f = this.faceAt(this.clip, t); if (f) this.set(f);
    const evs = this.timeline.events?.[this.clip];
    if (evs) {
      if (t < this.prevTime) this.fired.clear();     // the clip looped: events can fire again (unless once)
      for (let i = 0; i < evs.length; i++) {
        const e = evs[i];
        if (this.fired.has(i) || (e.once && this.onceFired.has(i))) continue;
        if (t + 1e-4 >= e.t) { this.fired.add(i); this.onceFired.add(i); this.onEvent?.({ ...e, clip: this.clip }); }
      }
    }
    this.prevTime = t;
  }

  dispose() {
    for (const t of Object.values(this.textures)) t.dispose();
    this.normalMap?.dispose();
    for (const m of this.materials) m.dispose();
  }
}
