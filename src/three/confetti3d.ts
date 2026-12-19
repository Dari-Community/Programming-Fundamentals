// A cheap three.js confetti burst around a 3D character: one InstancedMesh (1 draw call), at most 150 paper quads,
// CPU physics. Fired by a clip's confetti events (faces.ts). Units are metres for a ~1 m character at the origin.
// Two "cannons" at shoulder height either side of the head shoot up and outward, so the pieces rain down around
// the character rather than across the face; they tumble, flutter, fall with drag and fade out.
import {
  Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, Object3D,
  PlaneGeometry, Quaternion, Vector3, type Scene,
} from "three";

/** The app's celebration palette (src/lib/fx.ts). */
export const CONFETTI_COLORS = ["#3b78c2", "#2f9c95", "#ef7d7f", "#ffd34d", "#7a4fb3", "#4f93db", "#ffffff"];

interface Piece { pos: Vector3; vel: Vector3; axis: Vector3; q: Quaternion; spin: number; life: number; max: number; sc: number; col: Color; ph: number; alive: boolean }

export class Confetti3D {
  private n: number; private colors: Color[]; private mesh: InstancedMesh; private alpha: InstancedBufferAttribute;
  private p: Piece[]; private active = 0; private size: number;
  private o = new Object3D(); private tq = new Quaternion(); private tc = new Color(); private tv = new Vector3();

  constructor(scene: Scene, { count = 120, size = 0.034 }: { count?: number; size?: number } = {}) {
    this.n = Math.min(150, Math.max(1, count)); this.size = size;
    this.colors = CONFETTI_COLORS.map((c) => new Color(c));
    const geo = new PlaneGeometry(1, 0.62);
    this.alpha = new InstancedBufferAttribute(new Float32Array(this.n), 1); this.alpha.setUsage(DynamicDrawUsage);
    geo.setAttribute("aAlpha", this.alpha);
    const mat = new MeshBasicMaterial({ side: DoubleSide, transparent: true, depthWrite: false, toneMapped: false });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = "attribute float aAlpha;\nvarying float vAlpha;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlpha = aAlpha;");
      sh.fragmentShader = "varying float vAlpha;\n" + sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a *= vAlpha;");
    };
    this.mesh = new InstancedMesh(geo, mat, this.n);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false;
    for (let i = 0; i < this.n; i++) this.mesh.setColorAt(i, this.colors[0]);
    scene.add(this.mesh);
    this.p = Array.from({ length: this.n }, () => ({ pos: new Vector3(), vel: new Vector3(), axis: new Vector3(1, 0, 0), q: new Quaternion(), spin: 0, life: 0, max: 0, sc: 1, col: new Color(), ph: 0, alive: false }));
  }

  /** True while pieces are in the air (the stage keeps drawing until they land). */
  get busy() { return this.mesh.visible; }

  /** Fire a burst. origin = between the two cannons, spread = cannon half-distance, up = launch speed (m/s). */
  burst({ origin = [0, 0.88, -0.02] as [number, number, number], spread = 0.34, up = 1.8, count = this.n } = {}) {
    const R = Math.random, [ox, oy, oz] = origin, k = Math.min(count, this.n);
    for (let i = 0; i < k; i++) {
      const p = this.p[i], side = i % 2 ? 1 : -1;
      p.pos.set(ox + side * (spread + (R() - 0.3) * 0.12), oy + (R() - 0.5) * 0.12, oz + (R() - 0.5) * 0.16);
      const a = side * (0.15 + R() * 0.75), sp = up * (0.6 + R() * 0.55);
      p.vel.set(Math.sin(a) * sp, Math.cos(a) * sp, (R() - 0.35) * 0.9);
      p.axis.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
      p.q.setFromAxisAngle(p.axis, R() * 6.28); p.spin = 7 + R() * 9;
      p.life = -R() * 0.15; p.max = 1.7 + R() * 0.8; p.sc = this.size * (0.75 + R() * 0.5); p.ph = R() * 6.28;
      p.col.copy(this.colors[(R() * this.colors.length) | 0]); p.alive = true;
    }
    this.active = k; this.mesh.count = k; this.mesh.visible = true;
  }

  update(dt: number) {
    if (!this.mesh.visible) return;
    dt = Math.min(dt, 0.05);
    const o = this.o, c = this.tc, g = 3.2, drag = Math.exp(-1.6 * dt);
    let alive = 0;
    for (let i = 0; i < this.active; i++) {
      const p = this.p[i];
      p.life += dt;
      let a = 0;
      if (p.alive && p.life >= 0) {
        p.vel.y -= g * dt; p.vel.multiplyScalar(drag); p.vel.y = Math.max(p.vel.y, -0.9);
        p.pos.addScaledVector(p.vel, dt);
        p.pos.x += Math.sin(p.life * 5 + p.ph) * 0.12 * dt;
        this.tq.setFromAxisAngle(p.axis, p.spin * dt); p.q.premultiply(this.tq);
        a = Math.min(1, p.life / 0.06) * Math.min(1, (p.max - p.life) / 0.45);
        if (p.life >= p.max || p.pos.y < 0) { p.alive = false; a = 0; }
      }
      if (p.alive) alive++;
      o.position.copy(p.pos); o.quaternion.copy(p.q); o.scale.setScalar(a > 0 ? p.sc : 0); o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
      const facing = Math.abs(this.tv.set(0, 0, 1).applyQuaternion(p.q).z);
      this.mesh.setColorAt(i, c.copy(p.col).multiplyScalar(0.62 + 0.38 * facing));
      this.alpha.array[i] = Math.max(0, a);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.alpha.needsUpdate = true;
    if (!alive) this.mesh.visible = false;
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as MeshBasicMaterial).dispose(); }
}
