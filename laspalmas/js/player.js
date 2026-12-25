// Coche del jugador: malla, suspensión visible, abolladuras, faros, marcas de goma y emisión de partículas.
import * as T from '../vendor/three.module.js';
import { CARS } from './cars.js';
import { carGeometry, carMaterial, wheelGeometry, wheelMaterial, wheelOf } from './carmodel.js';
import { shadowTwin, U } from './core.js';
import { Vehicle } from './vehicle.js';
const MAXD = .34;

/** Marcas de neumático: cinta circular de cuadriláteros pegada al asfalto. */
class Skids {
  constructor(scene, n = 1400) {
    this.n = n; this.i = 0; const g = new T.BufferGeometry(); this.p = new T.BufferAttribute(new Float32Array(n * 12), 3); this.c = new T.BufferAttribute(new Float32Array(n * 16), 4);
    const ix = []; for (let k = 0; k < n; k++) ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    g.setAttribute('position', this.p); g.setAttribute('color', this.c); g.setIndex(ix);
    this.m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: T.DoubleSide }));
    this.m.frustumCulled = false; this.m.renderOrder = 3; scene.add(this.m); this.last = [null, null, null, null];
  }
  add(w, x, y, z, rx, rz, wid, a) {
    const L = this.last[w], cur = [x - rx * wid, y, z - rz * wid, x + rx * wid, y, z + rz * wid, a]; if (a < .03) { this.last[w] = null; return; }
    if (!L) { this.last[w] = cur; return; } if (Math.hypot(L[0] - cur[0], L[2] - cur[2]) < .22) return;
    const k = this.i++ % this.n; this.p.array.set([L[0], L[1], L[2], L[3], L[4], L[5], cur[3], cur[4], cur[5], cur[0], cur[1], cur[2]], k * 12);
    for (let j = 0; j < 4; j++) this.c.array.set([.004, .004, .005, j < 2 ? L[6] : a], k * 16 + j * 4);
    this.p.addUpdateRange(k * 12, 12); this.c.addUpdateRange(k * 16, 16); this.p.needsUpdate = this.c.needsUpdate = true; this.last[w] = cur;
  }
  cut() { this.last = [null, null, null, null]; }
}

export class Player {
  constructor(scene, world, fx, sound) {
    this.scene = scene; this.world = world; this.fx = fx; this.sound = sound; this.g = new T.Group(); scene.add(this.g); this.wheels = []; this.skids = new Skids(scene); this.lights = 'auto'; this.ind = 0; this.dirty = false; this.acum = [0, 0, 0, 0]; this.hitT = 0;
  }
  set(id, color) {
    const old = this.v; this.id = id; const spec = CARS[id];
    if (this.body) { this.g.clear(); this.body.geometry.dispose(); this.body.material.dispose(); this.wg.dispose(); this.wm.dispose(); }
    const g = carGeometry(id, true); g.setAttribute('aH', new T.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); this.orig = g.attributes.position.array.slice();
    this.body = new T.Mesh(g, carMaterial(id, false)); this.body.frustumCulled = false; shadowTwin(this.body); this.g.add(this.body); this.u = this.body.material.userData.u; this.u.iX.value.set(.4, .5, .5, 0); this.color(color ?? spec.color);
    const wo = this.wo = wheelOf(id); this.wg = wheelGeometry(wo.R, wo.w, true); this.wm = wheelMaterial(); this.wheels = [0, 1, 2, 3].map(() => { const s = new T.Group(), m = new T.Mesh(this.wg, this.wm); m.rotation.order = 'YZX'; shadowTwin(m); s.add(m); this.g.add(s); s.m = m; return s; });
    const v = this.v = new Vehicle(spec.phys, this.world); v.onHit = h => this.onHit(h); if (old) { v.assist = old.assist; v.auto = old.auto; const y = old.yaw; v.reset(old.p[0], old.p[2], y); }
    this.damage = 0; return v;
  }
  color(c) { this.col = c; this.u.iC.value.set(c); }
  repair() { const g = this.body.geometry; g.attributes.position.array.set(this.orig); g.attributes.position.needsUpdate = true; g.attributes.aH.array.fill(0); g.attributes.aH.needsUpdate = true; g.computeVertexNormals(); this.damage = 0; }
  get off() { return this.v.a - this.v.s.wb / 2; }
  onHit(h) {
    const v = this.v, m = v.s.mass, dv = h.j / m, P = h.p, vt = h.vt || 0;
    if (h.kind === 'suelo') { if (Math.random() < .3) this.fx.emit(1, P[0], P[1] + .05, P[2], v.v[0] * .5 + Math.random() * 2, 1.5, v.v[2] * .5, .5, .03, P[1]); return; }
    if (this.sound && dv > .35 && this.hitT <= 0) { this.sound.hit(Math.min(1, dv / 9)); this.hitT = .12; }
    const y = v.p[1] - v.s.cgH; if (vt > 2.5 || dv > 2) { const n = Math.min(26, 3 + dv * 3 | 0); for (let i = 0; i < n; i++) this.fx.emit(1, P[0], y + .3 + Math.random() * .5, P[2], v.v[0] * .55 + h.n[0] * 3 * Math.random() + (Math.random() - .5) * 5, Math.random() * 4, v.v[2] * .55 + h.n[2] * 3 * Math.random() + (Math.random() - .5) * 5, .35 + Math.random() * .7, .022, y); }
    if (dv > 3.5) for (let i = 0; i < 34; i++) this.fx.emit(4, P[0], y + .7 + Math.random() * .4, P[2], v.v[0] * .4 + (Math.random() - .5) * 6, 1 + Math.random() * 3, v.v[2] * .4 + (Math.random() - .5) * 6, 1.6 + Math.random(), .018, y + .01);
    if (dv > 2.5) for (let i = 0; i < 5; i++) this.fx.emit(2, P[0], y + .4, P[2], h.n[0] * 2 + (Math.random() - .5) * 2, .6, h.n[2] * 2 + (Math.random() - .5) * 2, 1.2, .35);
    if (dv > .9) this.dent(h.local[0] - this.off, h.local[2], h.n, Math.min(MAXD, (dv - .6) * .034));
    this.shake = Math.min(1, (this.shake || 0) + dv * .09); this.damage = Math.min(100, this.damage + Math.max(0, dv - 1) * 2.2);
  }
  dent(lx, lz, n, d) {
    const yaw = this.v.yaw, c = Math.cos(yaw), s = Math.sin(yaw), nx = n[0] * c + n[2] * s, nz = -n[0] * s + n[2] * c, g = this.body.geometry, p = g.attributes.position, h = g.attributes.aH, O = this.orig, R = .55 + d * 1.6, sd = Math.random() * 50;
    for (let i = 0; i < p.count; i++) {
      const x = O[i * 3], y = O[i * 3 + 1], z = O[i * 3 + 2], dx = x - lx, dz = z - lz, along = dx * nx + dz * nz, side = -dx * nz + dz * nx, k = Math.exp(-(side * side) / (R * R) * 1.6 - Math.max(0, along) ** 2 * 2.2 - (y - .6) ** 2 * 1.5); if (k < .03) continue;
      const w = .62 + .5 * Math.sin(x * 9.1 + sd) * Math.sin(y * 13.7 + sd) + .4 * Math.sin(z * 11.3 + x * 5 + sd), t = d * k * Math.max(.1, w), ax = p.array[i * 3] - x, az = p.array[i * 3 + 2] - z, l = Math.hypot(ax, az); if (l > MAXD) continue;
      p.array[i * 3] += nx * t; p.array[i * 3 + 2] += nz * t; p.array[i * 3 + 1] -= t * .18 * Math.sin(z * 17 + sd); h.array[i] = Math.min(1, h.array[i] + k * d * 3);
    }
    p.needsUpdate = h.needsUpdate = true; g.computeVertexNormals();
  }
  /** Coloca las mallas según el estado físico y emite humo, agua, polvo y goma. */
  sync(dt, night, wet) {
    const v = this.v, s = v.s, G = this.g, q = v.q; this.hitT -= dt; this.shake = (this.shake || 0) * Math.exp(-dt * 5);
    G.quaternion.set(q[0], q[1], q[2], q[3]); const o = new T.Vector3(this.off, -s.cgH, 0).applyQuaternion(G.quaternion); G.position.set(v.p[0] + o.x, v.p[1] + o.y, v.p[2] + o.z); G.updateMatrixWorld();
    const hp = s.R + s.susT * .5 - s.cgH, R = s.R;
    v.w.forEach((w, i) => {
      const c = Math.min(s.susT * 1.35, Math.max(0, w.comp)), W = this.wheels[i], sd = Math.sign(w.z); W.position.set(w.x - this.off, hp - (s.susT + R - c) + R + s.cgH, sd * (s.wid / 2 - this.wo.w / 2 - .02)); W.rotation.y = -w.steer + (sd < 0 ? Math.PI : 0); W.m.rotation.z = (sd < 0 ? 1 : -1) * w.ang;
      const pt = new T.Vector3(w.x - this.off, 0, w.z).applyMatrix4(G.matrixWorld), sp = Math.abs(v.speed), y = w.gy ?? pt.y, road = this.world.onRoad(pt.x, pt.z), r = v.right, sl = w.ground ? Math.min(1, w.slip) : 0;
      this.skids.add(i, pt.x, y + .018, pt.z, r[0], r[2], this.wo.w * .46, road && sl > .12 ? Math.min(.55, sl * .7) * (1 - wet * .75) : 0);
      if (!w.ground || dt > .2) return; this.acum[i] += dt * (sl > .2 ? 26 * sl : wet > .3 && sp > 6 ? 22 * Math.min(1, sp / 25) : !road && sp > 4 ? 9 : 0); let k = 0;
      while (this.acum[i] >= 1 && k++ < 4) { this.acum[i]--; const j = () => Math.random() - .5, bx = -v.v[0] * .12 + j(), bz = -v.v[2] * .12 + j();
        if (wet > .3) this.fx.emit(3, pt.x + j() * .2, y + .08, pt.z + j() * .2, v.v[0] * .5 + j() * 2.5, 1.2 + sp * .07 + Math.random(), v.v[2] * .5 + j() * 2.5, .5 + Math.random() * .3, .05 + Math.random() * .06, y);
        else if (road) this.fx.emit(0, pt.x, y + .12, pt.z, v.v[0] * .25 + bx, .5 + Math.random() * .5, v.v[2] * .25 + bz, 1.3 + Math.random() * 1.2, .16 + sl * .16);
        else this.fx.emit(2, pt.x, y + .1, pt.z, v.v[0] * .2 + bx, .4, v.v[2] * .2 + bz, 1 + Math.random() * .8, .14); }
    });
    this.acum = this.acum.map(a => Math.min(a, 6));
    // luces
    const on = this.lights === 'auto' ? night > .3 || U.uRain.value > .3 : this.lights === 'on', bl = performance.now() / 380 % 1 < .5 ? 1 : 0, L = this.u.iL.value; const st = v.st; this.on = on;
    L.set(v.gear > 0 && v.brk > .05 || v.gear < 0 && v.thr < .02 && v.brk > .05 ? 1 : 0, on ? 1 : 0, this.ind < 0 ? bl : 0, this.ind > 0 ? bl : 0); void st;
    const xF = s.wb / 2 + (s.len - s.wb) * .43, f = v.fwd, hy = Math.min(.9, s.hei * .46); for (const [i, z] of [[0, -.36], [1, .36]]) U.uHLp.value[i].set(xF, hy, z * s.wid * .95).applyMatrix4(G.matrixWorld); U.uHLd.value.set(f[0], f[1] - .035, f[2]).normalize(); U.uHLi.value += ((on ? 2.6 * Math.max(.12, night) : 0) - U.uHLi.value) * Math.min(1, dt * 9); U.uCarP.value.copy(G.position);
  }
}
