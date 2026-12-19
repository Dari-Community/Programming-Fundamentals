// Draws one rigged character from its GLB and plays its animation clips (crossfading between them), with its face
// following each clip (open-mouth grins, laughs, blinks: faces.ts) and confetti on the clip's celebration beats.
// Loaded lazily, with three.js, only once a GLB exists for the character. GLBs are meshopt-compressed.
import {
  AnimationMixer, Box3, DirectionalLight, HemisphereLight, LoopOnce, LoopRepeat, PerspectiveCamera, Scene, SRGBColorSpace,
  Vector3, WebGLRenderer, type AnimationAction, type AnimationClip, type Object3D,
} from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneRig } from "three/examples/jsm/utils/SkeletonUtils.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { FaceController } from "./faceController";
import { Confetti3D } from "./confetti3d";

export interface CharacterOptions {
  dpr: number;
  /** Reduced motion: slower clips, no confetti. */
  calm: boolean;
  /** Cheap phone: one shared face texture, fewer confetti pieces. */
  lowEnd?: boolean;
  /** "body" (default) frames the whole character standing; "bust" frames the head and shoulders. */
  frame?: "body" | "bust";
  /** Confetti on the clip's celebration beats (default true). */
  confetti?: boolean;
}

export interface CharacterHandle {
  /** Names of the clips in the GLB (cheer_1, cheer_2, ...). */
  clips: string[];
  /** Plays a clip by name (crossfades from the one playing). Unknown names are ignored. */
  play(name: string, opts?: { loop?: boolean; speed?: number }): void;
  setRunning(on: boolean): void;
  /** Fires a confetti burst now (no-op when confetti is off). */
  burst(): void;
  dispose(): void;
}

// Each character's GLB is parsed once per page load; every stage gets its own rigged copy that shares the meshes,
// materials and textures, so a stage that mounts for a 2-second moment costs no parsing.
const parsed = new Map<string, Promise<GLTF>>();
export function parseCharacter(who: string, glb: ArrayBuffer): Promise<GLTF> {
  let p = parsed.get(who);
  if (!p) {
    p = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb, "");
    parsed.set(who, p);
    p.catch(() => parsed.delete(who));
  }
  return p;
}

export async function createCharacter(host: HTMLElement, who: string, glb: ArrayBuffer, opts: CharacterOptions): Promise<CharacterHandle> {
  const gltf = await parseCharacter(who, glb);
  const renderer = new WebGLRenderer({ alpha: true, antialias: !opts.calm, powerPreference: "low-power" });
  renderer.setPixelRatio(opts.dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = "cst-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0xb8c4d8, 2.2));
  const sun = new DirectionalLight(0xffffff, 2.0);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const model: Object3D = cloneRig(gltf.scene);
  scene.add(model);

  // Frame the model: its feet at the bottom, the whole body in view.
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3()), center = box.getCenter(new Vector3());
  const camera = new PerspectiveCamera(30, 1, 0.01, 100);
  const bust = opts.frame === "bust";
  const fit = () => {
    const tall = bust ? size.y * 0.42 : size.y;
    const aim = bust ? new Vector3(center.x, box.max.y - tall * 0.5, center.z) : center;
    const dist = (Math.max(tall, (bust ? size.x * 0.6 : size.x) / Math.max(0.5, camera.aspect)) * 0.6) / Math.tan((camera.fov * Math.PI) / 360);
    camera.position.set(aim.x, aim.y + tall * 0.04, aim.z + dist);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
  };

  let w = 0, h = 0;
  const resize = () => {
    const nw = Math.max(1, host.clientWidth), nh = Math.max(1, host.clientHeight);
    if (nw === w && nh === h) return;
    w = nw; h = nh;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fit();
  };
  resize();
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  ro?.observe(host);

  const faces = new FaceController(model, renderer, who, { lowMemory: !!opts.lowEnd });
  const confetti = opts.calm || opts.confetti === false ? null : new Confetti3D(scene, { count: opts.lowEnd ? 70 : 130, size: 0.034 * size.y });
  const fire = () => confetti?.burst({ origin: [center.x, box.min.y + size.y * 0.88, center.z - 0.02 * size.y], spread: 0.34 * size.y, up: 1.8 * Math.sqrt(size.y) });
  faces.onEvent = (e) => { if (e.type === "confetti") fire(); };
  void faces.ready.then(() => { if (!running) renderer.render(scene, camera); });

  const mixer = new AnimationMixer(model);
  const byName = new Map<string, AnimationClip>(gltf.animations.map((c) => [c.name, c]));
  let current: AnimationAction | null = null;

  let raf = 0, running = false, last = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    mixer.update(dt);
    faces.update();
    confetti?.update(dt);
    last = now;
    renderer.render(scene, camera);
  };

  return {
    clips: gltf.animations.map((c) => c.name),
    play(name, { loop = true, speed = 1 } = {}) {
      const clip = byName.get(name);
      if (!clip) return;
      const next = mixer.clipAction(clip);
      next.reset();
      next.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
      next.clampWhenFinished = !loop;
      next.timeScale = opts.calm ? Math.min(speed, 0.8) : speed;
      next.play();
      if (current && current !== next) current.crossFadeTo(next, 0.25, false);
      current = next;
      faces.follow(next);
      if (!running) renderer.render(scene, camera);
    },
    setRunning(on) {
      if (on === running) return;
      running = on;
      if (on) { last = 0; raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf);
    },
    burst: fire,
    dispose() {
      cancelAnimationFrame(raf); running = false;
      faces.dispose(); confetti?.dispose();
      ro?.disconnect();
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      // the meshes, materials and textures stay with the parsed copy for the next stage
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
