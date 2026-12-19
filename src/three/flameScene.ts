// The live streak flame: a raymarched volume of layered noise (real 3D, the camera sways a little so it has depth),
// a white-hot core through yellow and orange to deep red, a soft glow behind it and embers that rise and drift.
// Everything moves on the GPU from one time uniform; the CPU only ticks the clock. Loaded lazily (its own chunk).
import {
  BufferAttribute, BufferGeometry, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera,
  PlaneGeometry, Points, Scene, ShaderMaterial, WebGLRenderer,
} from "three";
import type { FlameLook } from "./levels";

export interface FlameOptions { look: FlameLook; calm: boolean; dpr: number; lowEnd: boolean }
export interface FlameHandle { setLook(look: FlameLook): void; setRunning(on: boolean): void; dispose(): void }

const NOISE = /* glsl */ `
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec3(1.7, -2.3, 0.9); a *= 0.5; }
  return s;
}`;

const FLAME_VERT = /* glsl */ `
varying vec3 vWorld;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

// Emission only (fire glows, it does not block light): march through the volume and add up heat.
const FLAME_FRAG = /* glsl */ `
precision highp float;
uniform float uTime, uIntensity, uIgnite;
uniform int uSteps;
varying vec3 vWorld;
${NOISE}
vec3 ramp(float t) {
  // deep red -> orange -> golden yellow -> white-hot
  vec3 c = mix(vec3(0.95, 0.12, 0.03), vec3(1.0, 0.38, 0.04), smoothstep(0.05, 0.4, t));
  c = mix(c, vec3(1.0, 0.66, 0.1), smoothstep(0.38, 0.72, t));
  return mix(c, vec3(1.0, 0.93, 0.62), smoothstep(0.8, 1.0, t));
}
float density(vec3 p, out float heat) {
  float tall = 1.0 + 0.5 * uIntensity;
  float h = (p.y + 0.95) / (2.1 * tall);                  // 0 at the base, 1 at the tip
  if (h < -0.02 || h > 1.08) { heat = 0.0; return 0.0; }
  float t = uTime;
  // tongues lick sideways more the higher they go
  vec3 q = p;
  float sway = 0.3 + 1.25 * h * h;
  q.x += (fbm(vec3(p.x * 1.3, p.y * 1.2 - t * 1.7, p.z * 1.3 + 3.1)) - 0.5) * sway;
  q.z += (fbm(vec3(p.x * 1.3 + 5.2, p.y * 1.2 - t * 1.7, p.z * 1.3)) - 0.5) * sway;
  // a teardrop: round, wide bottom, tapering to a point
  float hb = clamp(h / 0.26, 0.0, 1.0);
  float round = sqrt(max(0.0, 1.0 - (1.0 - hb) * (1.0 - hb)));
  float radius = 0.86 * round * pow(max(0.0, 1.0 - h), 1.15) + 0.015;
  float d = length(q.xz) / radius;
  float n = fbm(vec3(q.x * 2.4, q.y * 1.7 - t * (2.4 + uIntensity * 1.2), q.z * 2.4));
  // tall, fast streaks split the upper half into separate licking tongues
  float n2 = fbm(vec3(q.x * 5.5 + 7.0, q.y * 0.8 - t * (3.2 + uIntensity), q.z * 5.5));
  float body = 1.0 - d + (n - 0.5) * (0.6 + 1.2 * h) + (n2 - 0.5) * 2.6 * smoothstep(0.15, 0.8, h);
  float dens = smoothstep(0.0, 0.6, body) * smoothstep(1.02, 0.7, h);
  heat = clamp(body * (1.35 - h * 0.95) + (uIntensity - 0.5) * 0.18, 0.0, 1.0);
  return dens;
}
void main() {
  vec3 ro = cameraPosition, rd = normalize(vWorld - cameraPosition);
  // march the slab -0.9 < z < 0.9 in front of and behind the quad
  float t0 = (0.9 - ro.z) / rd.z, t1 = (-0.9 - ro.z) / rd.z;
  float dt = (t1 - t0) / float(uSteps);
  float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  vec3 col = vec3(0.0); float acc = 0.0;
  for (int i = 0; i < 48; i++) {
    if (i >= uSteps) break;
    vec3 p = ro + rd * (t0 + (float(i) + jitter) * dt);
    p.y = -0.95 + (p.y + 0.95) / max(0.05, uIgnite);
    float heat; float dn = density(p, heat);
    if (dn > 0.001) {
      float w = dn * dt * 3.2;
      col += ramp(heat) * w * (0.35 + 1.4 * heat);
      acc += w * smoothstep(0.02, 0.35, heat);
    }
  }
  col *= 0.95 + 0.35 * uIntensity;
  col = col / (1.0 + col * 0.45);                           // soft tone map keeps the core bright, not clipped
  // alpha follows the light given off, so the cool tips fade out instead of turning into brown smoke
  float a = clamp(max(col.r, max(col.g, col.b)) * 1.05, 0.0, 1.0);
  col = min(col, vec3(a));
  gl_FragColor = vec4(col * uIgnite, a * uIgnite);
}`;

const GLOW_FRAG = /* glsl */ `
precision highp float;
uniform float uTime, uGlow, uIgnite;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - vec2(0.5, 0.5)) * vec2(1.0, 0.85);
  float r = length(p);
  float edge = smoothstep(0.36, 0.12, r);
  float flick = 0.88 + 0.12 * sin(uTime * 7.3) * sin(uTime * 3.1 + 1.0);
  float g = (exp(-r * r * 14.0) * 0.5 + exp(-r * r * 45.0) * 0.5) * edge;
  vec3 c = mix(vec3(1.0, 0.25, 0.05), vec3(1.0, 0.6, 0.15), exp(-r * r * 30.0));
  float a = g * uGlow * flick * uIgnite;
  gl_FragColor = vec4(c * a, a * 0.75);
}`;

const UV_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// Embers: each point is born at the base on its own clock, rises, drifts and cools from yellow to red.
const EMBER_VERT = /* glsl */ `
uniform float uTime, uPx, uIgnite, uCount;
attribute float aSeed;
varying float vLife; varying float vHeat;
void main() {
  float idx = aSeed * 997.0;
  float speed = 0.28 + fract(idx * 0.137) * 0.35;
  float life = fract(uTime * speed + fract(idx * 0.618));
  float ang = fract(idx * 0.371) * 6.2831;
  float rad = 0.12 + fract(idx * 0.913) * 0.38;
  vec3 p = vec3(cos(ang) * rad, -0.55 + life * 2.9, sin(ang) * rad * 0.6);
  p.x += sin(uTime * 2.1 + idx) * 0.18 * life + sin(uTime * 5.3 + idx * 2.0) * 0.04;
  p.x *= 1.0 + life * 0.8;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float on = step(aSeed, uCount);
  vLife = life; vHeat = fract(idx * 0.29);
  gl_PointSize = on * uIgnite * uPx * (1.4 + 2.4 * fract(idx * 0.77)) * (1.0 - life * 0.6) / -mv.z;
}`;
const EMBER_FRAG = /* glsl */ `
precision highp float;
varying float vLife; varying float vHeat;
void main() {
  vec2 c = gl_PointCoord - 0.5; float r = length(c);
  float a = smoothstep(0.5, 0.1, r) * smoothstep(0.0, 0.12, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
  vec3 col = mix(vec3(1.0, 0.9, 0.5), vec3(1.0, 0.3, 0.05), clamp(vLife * 1.3 + vHeat * 0.3, 0.0, 1.0));
  col = mix(col, vec3(1.0, 0.85, 0.35), smoothstep(0.25, 0.0, r) * 0.7);
  gl_FragColor = vec4(col * a, a);
}`;

const MAX_EMBERS = 120;

export function createFlame(host: HTMLElement, opts: FlameOptions): FlameHandle {
  const renderer = new WebGLRenderer({ alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(opts.dpr);
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "lf-canvas";
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(46, 1, 0.1, 20);
  camera.position.set(0, 0.6, 3.9);
  camera.lookAt(0, 0.6, 0);

  const look = { ...opts.look };
  const shared = { uTime: { value: 0 }, uIgnite: { value: 0 } };
  const premult = { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, transparent: true, depthWrite: false, depthTest: false } as const;

  const glowMat = new ShaderMaterial({ vertexShader: UV_VERT, fragmentShader: GLOW_FRAG, uniforms: { ...shared, uGlow: { value: look.glow } }, ...premult });
  const glow = new Mesh(new PlaneGeometry(4.2, 4.6), glowMat);
  glow.position.set(0, 0.45, -1);
  scene.add(glow);

  const flameMat = new ShaderMaterial({
    vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, ...premult,
    uniforms: { ...shared, uIntensity: { value: look.intensity }, uSteps: { value: opts.lowEnd ? 22 : 34 } },
  });
  const flame = new Mesh(new PlaneGeometry(2.8, 4.2), flameMat);
  flame.position.set(0, 0.75, 0.9);
  scene.add(flame);

  const seeds = new Float32Array(MAX_EMBERS);
  for (let i = 0; i < MAX_EMBERS; i++) seeds[i] = (i + 0.5) / MAX_EMBERS;
  const emberGeo = new BufferGeometry();
  emberGeo.setAttribute("position", new BufferAttribute(new Float32Array(MAX_EMBERS * 3), 3));
  emberGeo.setAttribute("aSeed", new BufferAttribute(seeds, 1));
  const emberMat = new ShaderMaterial({
    vertexShader: EMBER_VERT, fragmentShader: EMBER_FRAG, ...premult,
    uniforms: { ...shared, uPx: { value: 100 }, uCount: { value: look.embers / MAX_EMBERS } },
  });
  const embers = new Points(emberGeo, emberMat);
  embers.frustumCulled = false;
  scene.add(embers);

  let w = 0, h = 0;
  const size = () => {
    const nw = Math.max(1, host.clientWidth), nh = Math.max(1, host.clientHeight);
    if (nw === w && nh === h) return;
    w = nw; h = nh;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the whole flame in view in tall and wide boxes
    camera.position.z = w / h < 0.8 ? 3.9 / Math.max(0.55, (w / h) / 0.8) : 3.9;
    camera.updateProjectionMatrix();
    emberMat.uniforms.uPx.value = h * opts.dpr * 0.09;
  };
  size();
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(size) : null;
  ro?.observe(host);

  const apply = () => {
    flameMat.uniforms.uIntensity.value = look.intensity;
    glowMat.uniforms.uGlow.value = look.glow;
    emberMat.uniforms.uCount.value = Math.min(MAX_EMBERS, look.embers * (opts.lowEnd ? 0.6 : 1)) / MAX_EMBERS;
    const s = look.scale;
    scene.scale.setScalar(s);
    scene.position.y = -(1 - s) * 1.4;
  };
  apply();

  // Calm (reduced motion): the clock runs at a sixth of the speed and draws ~12 times a second; no ignite pop.
  const speed = opts.calm ? 0.16 : 1;
  const minFrame = opts.calm ? 80 : opts.lowEnd ? 30 : 0;
  let raf = 0, running = false, last = 0, clock = 0, lastDraw = 0, ignite = opts.calm ? 1 : 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    clock += dt * speed;
    ignite = Math.min(1, ignite + dt * 1.8);
    if (now - lastDraw < minFrame) return;
    lastDraw = now;
    const e = 1 - Math.pow(1 - ignite, 3);
    shared.uTime.value = clock;
    shared.uIgnite.value = ignite >= 1 ? 1 : e + Math.sin(ignite * Math.PI) * 0.18;
    if (!opts.calm) {
      camera.position.x = Math.sin(clock * 0.45) * 0.35;
      camera.lookAt(0, 0.6, 0);
    }
    renderer.render(scene, camera);
  };
  const setRunning = (on: boolean) => {
    if (on === running) return;
    running = on;
    if (on) { last = 0; raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf);
  };

  return {
    setLook(next) { Object.assign(look, next); apply(); },
    setRunning,
    dispose() {
      setRunning(false);
      ro?.disconnect();
      scene.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); (m.material as ShaderMaterial | undefined)?.dispose(); });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
