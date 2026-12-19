// confetti.js: a cheap three.js confetti burst. One InstancedMesh (1 draw call), <= 150 quads, CPU physics.
//
//   import { Confetti } from './confetti.js';
//   const confetti = new Confetti(scene, { count: 120 });
//   confetti.burst({ origin: [0, 0.9, 0] });   // fire (e.g. from FaceController.onEvent)
//   confetti.update(dt);                        // every frame; it does nothing (and draws nothing) when idle
//   confetti.dispose();
//
// Units are metres for a ~1 m tall character standing at the origin, facing +Z.
// Default burst = two "cannons" at shoulder height, either side of the head, shooting up and outward, so the
// pieces rain down around the character rather than across the face. Pieces tumble (random spin axis), flutter
// sideways, fall under light gravity with air drag, and fade out at the end of their life.
import {
  Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, Object3D,
  PlaneGeometry, Quaternion, Vector3,
} from 'three';

// The app's celebration palette (src/lib/fx.ts COLORS)
export const PALETTE = ['#3b78c2', '#2f9c95', '#ef7d7f', '#ffd34d', '#7a4fb3', '#4f93db', '#ffffff'];

export class Confetti {
  constructor(scene, { count = 120, colors = PALETTE, size = 0.034, seed = 0 } = {}) {
    this.n = Math.min(150, count);
    this.size = size;
    this.colors = colors.map((c) => new Color(c));
    let s = seed || (Math.random() * 1e9) | 0;
    this.rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);   // small seeded LCG (repeatable previews)
    const geo = new PlaneGeometry(1, 0.62);     // a little paper rectangle
    this.alpha = new InstancedBufferAttribute(new Float32Array(this.n), 1); this.alpha.setUsage(DynamicDrawUsage);
    geo.setAttribute('aAlpha', this.alpha);
    const mat = new MeshBasicMaterial({ side: DoubleSide, transparent: true, depthWrite: false, toneMapped: false });
    mat.onBeforeCompile = (sh) => {               // per-piece fade without a custom shader
      sh.vertexShader = 'attribute float aAlpha;\nvarying float vAlpha;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlpha = aAlpha;');
      sh.fragmentShader = 'varying float vAlpha;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vAlpha;');
    };
    this.mesh = new InstancedMesh(geo, mat, this.n);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false;
    for (let i = 0; i < this.n; i++) this.mesh.setColorAt(i, this.colors[0]);
    scene.add(this.mesh);
    this.p = Array.from({ length: this.n }, () => ({
      pos: new Vector3(), vel: new Vector3(), axis: new Vector3(1, 0, 0), q: new Quaternion(), spin: 0, ang: 0,
      life: 0, max: 0, sc: 1, col: new Color(), ph: 0, alive: false,
    }));
    this.active = 0;
    this._o = new Object3D(); this._q = new Quaternion(); this._c = new Color(); this._v = new Vector3();
  }

  /** Fire a burst. origin = point between the two cannons; spread = cannon half-distance; up = launch speed. */
  burst({ origin = [0, 0.88, -0.02], spread = 0.34, up = 1.8, count = this.n } = {}) {
    const R = this.rand, [ox, oy, oz] = origin;
    for (let i = 0; i < Math.min(count, this.n); i++) {
      const p = this.p[i], side = i % 2 ? 1 : -1;
      p.pos.set(ox + side * (spread + (R() - 0.3) * 0.12), oy + (R() - 0.5) * 0.12, oz + (R() - 0.5) * 0.16);
      // up and outward, a little toward the camera: a cone tilted ~25 degrees away from the face
      const a = side * (0.15 + R() * 0.75), sp = up * (0.6 + R() * 0.55);
      p.vel.set(Math.sin(a) * sp, Math.cos(a) * sp, (R() - 0.35) * 0.9);
      p.axis.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
      p.q.setFromAxisAngle(p.axis, R() * 6.28); p.spin = 7 + R() * 9; p.ang = 0;
      p.life = -R() * 0.15;                       // staggered pops over ~0.1 s
      p.max = 1.7 + R() * 0.8; p.sc = this.size * (0.75 + R() * 0.5); p.ph = R() * 6.28;
      p.col.copy(this.colors[(R() * this.colors.length) | 0]); p.alive = true;
    }
    this.active = Math.min(count, this.n); this.mesh.count = this.active; this.mesh.visible = true;
  }

  update(dt) {
    if (!this.mesh.visible) return;
    dt = Math.min(dt, 0.05);
    const o = this._o, c = this._c, g = 3.2, drag = Math.exp(-1.6 * dt);
    let alive = 0;
    for (let i = 0; i < this.active; i++) {
      const p = this.p[i];
      p.life += dt;
      let a = 0;
      if (p.alive && p.life >= 0) {
        p.vel.y -= g * dt; p.vel.multiplyScalar(drag);
        p.vel.y = Math.max(p.vel.y, -0.9);        // paper reaches terminal velocity quickly
        p.pos.addScaledVector(p.vel, dt);
        p.pos.x += Math.sin(p.life * 5 + p.ph) * 0.12 * dt;   // flutter
        this._q.setFromAxisAngle(p.axis, p.spin * dt); p.q.premultiply(this._q);
        a = Math.min(1, p.life / 0.06) * Math.min(1, (p.max - p.life) / 0.45);
        if (p.life >= p.max || p.pos.y < 0.0) { p.alive = false; a = 0; }
      }
      if (p.alive) alive++;
      o.position.copy(p.pos); o.quaternion.copy(p.q); o.scale.setScalar(a > 0 ? p.sc : 0); o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
      // fake shading: darken pieces seen edge-on as they tumble (a cheap glint)
      const facing = Math.abs(this._v.set(0, 0, 1).applyQuaternion(p.q).z);
      this.mesh.setColorAt(i, c.copy(p.col).multiplyScalar(0.62 + 0.38 * facing));
      this.alpha.array[i] = Math.max(0, a);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; this.alpha.needsUpdate = true;
    if (!alive) this.mesh.visible = false;
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
