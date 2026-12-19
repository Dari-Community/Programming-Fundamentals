// Swaps a 3D character's face texture to follow the clip playing (timelines in faces.ts) and reports its confetti
// events. Lives in the lazily loaded 3D chunk with three.js. GPU cost: ten 1024px textures (~5.6 MB each with
// mipmaps); `lowMemory` keeps ONE GPU texture and re-uploads its pixels on a swap (a few ms, a few times a clip).
import { SRGBColorSpace, TextureLoader, type AnimationAction, type Material, type Object3D, type Texture, type WebGLRenderer } from "three";
import { eventsBetween, faceAt, faceSetFor, timelinesFor, type ClipEvent, type Timelines } from "./faces";
import { faceUrl } from "./support";
export class FaceController {
  private materials: (Material & { map: Texture | null })[] = [];
  private textures = new Map<string, Texture>();
  private shared: Texture | null = null;
  private action: AnimationAction | null = null;
  private clip: string | null = null;
  private face: string | null = null;
  private prev = -1;
  private firedOnce = new Set<number>();
  private tl: Timelines;
  private normal: Texture | null = null;
  onEvent: ((e: ClipEvent) => void) | null = null;
  readonly ready: Promise<void>;

  /** `lowMemory`: one GPU texture whose pixels are re-uploaded on each swap (cheap phones). */
  constructor(root: Object3D, renderer: WebGLRenderer, who: string, opts: { lowMemory?: boolean; withFaces?: boolean } = {}) {
    const low = !!opts.lowMemory;
    this.tl = timelinesFor(who);
    const set = faceSetFor(who);
    if (opts.withFaces === false || !set) { this.ready = Promise.resolve(); return; }
    root.traverse((o) => {
      const m = o as Object3D & { isMesh?: boolean; material?: Material & { map?: Texture | null } };
      if (!m.isMesh || !m.material || !m.material.map) return;
      m.material = m.material.clone();        // own copy: swapping its map must not change other stages
      this.materials.push(m.material as Material & { map: Texture | null });
    });
    const template = this.materials[0]?.map ?? null;
    const loader = new TextureLoader();
    const like = (tex: Texture, from: Texture | null) => {
      tex.flipY = false;
      if (from) { tex.wrapS = from.wrapS; tex.wrapT = from.wrapT; tex.magFilter = from.magFilter; tex.minFilter = from.minFilter; tex.channel = from.channel; }
    };
    const dir = (name: string) => faceUrl(who, name).replace(/[^/]*$/, "");
    const url = (n: string) => (set.files?.[n] ? dir(n) + set.files[n] : faceUrl(who, n));
    const normal = set.normalMap
      ? loader.loadAsync(dir("") + set.normalMap.replace(/^.*\//, "")).then((tex) => {
          const m0 = this.materials[0] as Material & { normalMap?: Texture | null };
          like(tex, m0.normalMap ?? template);
          for (const m of this.materials as (Material & { normalMap?: Texture | null; needsUpdate: boolean })[]) if (m.normalMap) m.normalMap = tex;
          this.normal = tex;
        }).catch(() => undefined)
      : Promise.resolve();
    this.ready = Promise.all([normal, ...this.tl.faces_list.map((n) => loader.loadAsync(url(n)).then((tex) => {
      like(tex, template); tex.colorSpace = SRGBColorSpace;
      if (!low) renderer.initTexture(tex);
      this.textures.set(n, tex);
    }).catch(() => undefined))]).then(() => {
      if (low) {
        const first = this.textures.get(this.tl.base) ?? [...this.textures.values()][0];
        if (first) { this.shared = first.clone(); this.shared.needsUpdate = true; renderer.initTexture(this.shared); }
      }
      const f = this.face; this.face = null;
      this.set(f ?? this.tl.base);
      if (this.action) this.update();
    });
  }

  set(name: string) {
    let tex = this.textures.get(name);
    if (!tex || name === this.face) { if (!tex) this.face = name; return; }
    if (this.shared) { this.shared.image = tex.image; this.shared.needsUpdate = true; tex = this.shared; }
    for (const m of this.materials) m.map = tex;
    this.face = name;
  }

  /** Drive the face and the events from this action (its clip name picks the timeline). */
  follow(action: AnimationAction) {
    this.action = action; this.clip = action.getClip().name; this.prev = -1; this.firedOnce.clear();
    this.update();
  }

  /** Once per frame after mixer.update(): a short scan and at most one pointer swap. */
  update() {
    const a = this.action, clip = this.clip;
    if (!a || !clip) return;
    const t = a.time;
    const f = faceAt(clip, t, this.tl);
    if (f && this.materials.length) this.set(f);
    for (const e of eventsBetween(clip, this.prev, t, this.firedOnce, this.tl)) this.onEvent?.(e);
    this.prev = t;
  }

  dispose() {
    for (const t of this.textures.values()) t.dispose();
    this.shared?.dispose(); this.normal?.dispose();
    for (const m of this.materials) m.dispose();
  }
}
