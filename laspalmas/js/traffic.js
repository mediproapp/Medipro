// Tráfico: IDM en carriles reales, sentidos únicos, semáforos, cesión en cruces, giros con curvas de Bézier, aparcados y paso a física al chocar.
import * as T from '../vendor/three.module.js';
import { CARS } from './cars.js';
import { carGeometry, carMaterial, wheelGeometry, wheelMaterial, wheelOf, centerOf } from './carmodel.js';
import { shadowTwin } from './core.js';
import { Slab, boxHit, slabHit } from './vehicle.js';
const TYPES = ['compacto', 'utilitario', 'suv', 'taxi', 'furgoneta', 'guagua', 'deportivo'], MIX = [.3, .24, .2, .11, .08, .045, .025];
const COL = [[.86, .86, .84], [.86, .86, .84], [.55, .56, .57], [.2, .21, .22], [.03, .03, .035], [.03, .03, .035], [.35, .02, .02], [.02, .08, .25], [.12, .2, .3], [.42, .36, .27], [.05, .14, .09], [.5, .16, .03]];
const pick = r => { let i = 0; while (i < MIX.length - 1 && (r -= MIX[i]) > 0) i++; return TYPES[i]; };
const KMH = [80, 60, 50, 45, 42, 36, 30, 18, 16];
class Car {
  constructor(id, r) { this.id = id; const p = CARS[id].phys; this.len = p.len; this.wid = p.wid; this.wb = p.wb; this.m = p.mass; const c = id === 'taxi' ? [.9, .9, .87] : id === 'guagua' ? [.92, .55, 0] : id === 'furgoneta' ? [.85, .85, .83] : COL[r * COL.length | 0]; this.col = c; this.rnd = r * 97 % 1; this.v = 0; this.a = 0; this.x = this.z = this.y = this.yaw = 0; this.ph = 0; this.steer = 0; this.dent = [0, 0, 0, 0]; this.L = [0, 0, 0, 0]; this.T = .95 + r * .6; this.acc = 1.4 + r * 1.1; this.slab = null; this.parked = false; this.wait = 0; this.hz = 0; this.pitch = 0; this.roll = 0; this.nx = this.nz = 0; this.near = false; }
  hull() { return this.slab ? this.slab.hull() : { x: this.x, z: this.z, fx: Math.cos(this.yaw), fz: Math.sin(this.yaw), hl: this.len / 2, hw: this.wid / 2 }; }
}
/** Oclusión ambiental analítica bajo cada coche: una caja redondeada que oscurece el asfalto. */
class Under {
  constructor(scene, n = 280) {
    const g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.s = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('iS', this.s);
    this.m = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      vertexShader: 'attribute vec3 iS;varying vec2 p;varying vec3 s;void main(){s=iS;p=position.xz*(iS.xy*2.+.8);gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(p.x,.02,p.y,1.);}',
      fragmentShader: 'varying vec2 p;varying vec3 s;void main(){vec2 q=abs(p)-s.xy+.4;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.4;gl_FragColor=vec4(0.,0.,0.,s.z*smoothstep(.36,-.42,d));}' }), n);
    this.m.frustumCulled = false; this.m.renderOrder = 2; this.max = n; scene.add(this.m);
  }
  add(M, len, wid, k) { const i = this.m.count; if (i >= this.max) return; this.m.setMatrixAt(i, M); this.s.setXYZ(i, len / 2, wid / 2, k); this.m.count++; }
  flush() { this.m.instanceMatrix.needsUpdate = this.s.needsUpdate = true; }
}
export class Traffic {
  constructor(scene, city, q) {
    this.c = city; this.cars = []; this.max = q.cars; this.maxP = q.parked; this.R = 330; this.t = 0; this.lanes = new Map(); this.node = new Map(); this.sig = new Set(city.roads.signals); this.parkDone = new Set(); this.sound = null; this.im = {}; this.wm = {}; this.un = new Under(scene); const wmat = wheelMaterial();
    for (const lod of [0, 1]) for (const id of TYPES) { // dos niveles de detalle: cerca y lejos
      const n = (id === 'guagua' ? 14 : id === 'furgoneta' ? 40 : 90) * (lod ? 2 : 1) >> (lod ? 0 : 1), g = carGeometry(id, false, !!lod), A = (k, s) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a; }, m = new T.InstancedMesh(g, carMaterial(id, true), n); m.a = { iC: A('iC', 3), iL: A('iL', 4), iX: A('iX', 4), iD: A('iD', 4) }; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; if (lod) m.layers.enable(2); shadowTwin(m); scene.add(m); this.im[id + lod] = m;
      const w = wheelOf(id), W = new T.InstancedMesh(wheelGeometry(w.R, w.w, false, !!lod), wmat, n * 4); W.instanceMatrix.setUsage(T.DynamicDrawUsage); W.count = 0; W.frustumCulled = false; shadowTwin(W); scene.add(W); this.wm[id + lod] = W;
    }
    this.ok = e => !(e.fl & 2) && e.cl < 9 && e.L > 1.5; this.o = new T.Object3D(); this.o2 = new T.Matrix4(); this.o3 = new T.Matrix4(); this.e = new T.Euler(0, 0, 0, 'YXZ');
  }
  // ---- carriles: dir 1 (a->b) o -1; índice 0 = junto a la mediana
  nl(e, d) { return e.ow ? (d > 0 ? e.ln : 0) : Math.max(1, e.ln >> 1); }
  laneOff(e, d, i) { const pr = e.pk & 1 ? 2.05 : 0, pl = e.pk & 2 ? 2.05 : 0, a = -e.w / 2 + pl, b = e.w / 2 - pr; if (e.ow) return a + (b - a) * (i + .5) / e.ln; const n = this.nl(e, d), m = (a + b) / 2; if (b - m < 2) return d > 0 ? Math.max(.9, (b - m) / 2) + m : m - Math.max(.9, (m - a) / 2); return d > 0 ? m + (b - m) * (i + .5) / n : m - (m - a) * (i + .5) / n; }
  pos(e, d, i, s) { const q = this.c.at(e, d > 0 ? s : e.L - s), o = this.laneOff(e, d, i); return [q[0] - q[3] * o, q[1] + q[2] * o, q[2] * d, q[3] * d]; }
  key(e, d, i) { return e.id * 16 + (d > 0 ? 8 : 0) + i; }
  exits(e, d) { const n = d > 0 ? e.b : e.a, o = []; for (const x of this.c.inc[n]) { if (!this.ok(x)) continue; for (const k of [1, -1]) { if ((k > 0 ? x.a : x.b) !== n || x === e && this.c.inc[n].length > 1 || !this.nl(x, k)) continue; if (x === e && k === d) continue; o.push([x, k]); } } return o; }
  choose(car) {
    const { e, d } = car, L = e.L, h = this.c.at(e, d > 0 ? L : 0), hx = h[2] * d, hz = h[3] * d, op = this.exits(e, d); if (!op.length) { car.next = null; return; } let b = null, bw = -1;
    for (const [x, k] of op) { const p = this.c.at(x, k > 0 ? 0 : x.L), ax = p[2] * k, az = p[3] * k, dt = hx * ax + hz * az, cr = hx * az - hz * ax; if (dt < -.75 && op.length > 1) continue; const w = Math.random() * (1.3 + dt) * (x.cl <= e.cl ? 1.6 : x.cl >= 8 ? .08 : .8) * (x.nm === e.nm ? 1.5 : 1) * (car.id === 'guagua' && x.w < 6 ? .05 : 1); if (w > bw) { bw = w; b = [x, k, cr, dt]; } }
    if (!b) b = [...op[0], 0, 1]; const [x, k, cr, dt] = b, n = this.nl(x, k); car.next = { e: x, d: k, i: Math.min(n - 1, cr > .4 ? n - 1 : cr < -.4 ? 0 : car.i), turn: dt > .85 ? 0 : Math.sign(cr) };
  }
  add(car, e, d, i, s) { car.e = e; car.d = d; car.i = i; car.s = s; car.bz = null; this.choose(car); const p = this.pos(e, d, i, s); car.x = p[0]; car.z = p[1]; car.yaw = Math.atan2(p[3], p[2]); car.v = this.lim(e) * .6; this.cars.push(car); }
  lim(e) { return (e.kmh && e.cl < 5 ? Math.min(e.kmh, KMH[e.cl] + 15) : KMH[e.cl]) / 3.6; }
  spawn(px, pz, far) {
    const mv = this.cars.reduce((a, c) => a + (c.parked ? 0 : 1), 0); if (mv >= this.max) return;
    for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, r = far ? 150 + Math.random() * 160 : 25 + Math.random() * 280, h = this.c.nearEdge(px + Math.cos(a) * r, pz + Math.sin(a) * r, e => this.ok(e) && e.cl < 8 && e.L > 14); if (!h) continue; const e = h.e; if (Math.random() > [1, 1, 1, .95, .8, .6, .42, .15][e.cl]) continue; const d = e.ow || Math.random() < .5 ? 1 : -1, i = Math.random() * this.nl(e, d) | 0, s = Math.random() * (e.L - 8) + 4, p = this.pos(e, d, i, s); if (!this.c.tileAt(p[0], p[1])) continue; if (far && Math.hypot(p[0] - px, p[1] - pz) < 130 || !far && Math.hypot(p[0] - px, p[1] - pz) < 18) continue; if (this.cars.some(c => Math.hypot(c.x - p[0], c.z - p[1]) < (c.len + 14) / 2 + 3 && !c.parked)) continue; let id = pick(Math.random()); if (id === 'guagua' && (e.w < 7 || e.cl > 4)) id = 'taxi'; this.add(new Car(id, Math.random()), e, d, i, s); return; }
  }
  park(tx, tz) { // coches aparcados en los cordones reales de la tesela
    const key = tx + ',' + tz; if (this.parkDone.has(key)) return; this.parkDone.add(key); const seen = new Set(), S = this.c.TILE, zs = this.cross ||= (() => { const m = new Map(); for (const [e, s] of this.c.roads.crossings) (m.get(e) || m.set(e, []).get(e)).push(s / 10); return m; })();
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (const e of this.c.eGrid.get((tx * 4 + a) + ',' + (tz * 4 + b)) || []) { if (seen.has(e) || !e.pk || e.fl & 3) continue; seen.add(e); for (const sd of [1, 2]) if (e.pk & sd) for (let s = e.ta + 5; s < e.L - e.tb - 4; s += 5.2) { const q = this.c.at(e, s), o = (sd === 1 ? 1 : -1) * (e.w / 2 - 1.0), x = q[0] - q[3] * o, z = q[1] + q[2] * o; if (Math.floor(x / S) !== tx || Math.floor(z / S) !== tz) continue; const r = (Math.sin(e.id * 12.9 + s * 78.2 + sd) * 43758.5453) % 1, u = Math.abs(r); if (u < .3 || (zs.get(e.id) || []).some(k => Math.abs(k - s) < 5) || !this.c.onRoad(x, z)) continue; let id = pick((u * 7.3) % 1); if (id === 'guagua' || id === 'furgoneta' && u > .5) id = 'compacto'; const c = new Car(id, (u * 31.7) % 1); c.parked = true; c.x = x + (u - .65) * .3 * q[3]; c.z = z; c.yaw = Math.atan2(q[3], q[2]) + (sd === 1 || e.ow ? 0 : Math.PI) + (u - .65) * .05; this.seat(c); c.tile = key; this.cars.push(c); } }
  }
  unpark(tx, tz) { const k = tx + ',' + tz; this.parkDone.delete(k); this.cars = this.cars.filter(c => c.tile !== k); }
  seat(c) { const f = [Math.cos(c.yaw), Math.sin(c.yaw)], h = c.wb / 2, a = this.c.height(c.x + f[0] * h, c.z + f[1] * h, c.y || 1e9), b = this.c.height(c.x - f[0] * h, c.z - f[1] * h, c.y || 1e9), w = c.wid * .42, l = this.c.height(c.x + f[1] * w, c.z - f[0] * w, c.y || 1e9), r = this.c.height(c.x - f[1] * w, c.z + f[0] * w, c.y || 1e9); c.y = (a + b) / 2; c.gp = Math.atan2(a - b, c.wb); c.gr = Math.max(-.3, Math.min(.3, Math.atan2(l - r, w * 2))); c.gp = Math.max(-.4, Math.min(.4, c.gp)); }
  phase(n, hx, hz) { const T0 = 34, u = (this.t + n * 7.3) % T0, ax = Math.abs(hx) > Math.abs(hz); return ax ? (u < 14 ? 2 : u < 17 ? 1 : 0) : (u >= 17 && u < 31 ? 2 : u >= 31 ? 1 : 0); }  // 2 verde 1 ámbar 0 rojo
  update(dt, pl) {
    this.t += dt; const px = pl.p[0], pz = pl.p[2], cars = this.cars; this.lanes.clear();
    for (const c of cars) if (!c.parked && !c.slab) { const k = c.bz ? this.key(c.next.e, c.next.d, c.next.i) : this.key(c.e, c.d, c.i); let l = this.lanes.get(k); if (!l) this.lanes.set(k, l = []); l.push(c); c.q = c.bz ? -(1 - c.bz.u) * c.bz.L : c.s; } for (const l of this.lanes.values()) l.sort((a, b) => a.q - b.q);
    const PH = pl.hull(), pv = pl.v; this.node.clear(); for (const c of cars) if (c.bz) this.node.set(c.bz.n, (this.node.get(c.bz.n) || []).concat(c));
    const obs = cars.filter(c => c.slab);
    for (const c of cars) {
      if (c.parked && !c.slab) continue; const dp = Math.hypot(c.x - px, c.z - pz); if (dp > this.R + 60) { c.dead = true; continue; }
      if (c.slab) { this.crash(c, dt, dp); continue; }
      const v0 = this.lim(c.e) * (.88 + c.rnd * .25); let gap = 1e3, dv = 0, vt = v0; const lead = (g, v) => { if (g < gap) { gap = g; dv = c.v - v; } };
      const l = this.lanes.get(c.bz ? this.key(c.next.e, c.next.d, c.next.i) : this.key(c.e, c.d, c.i)), li = l.indexOf(c); if (li < l.length - 1) { const o = l[li + 1]; lead(o.q - c.q - (o.len + c.len) / 2, o.v); }
      if (!c.bz) {
        const rem = c.e.L - c.s, stop = Math.max(.5, (c.d > 0 ? c.e.tb : c.e.ta) * 1 + .6 + c.len / 2);
        if (c.next) { const n2 = this.lanes.get(this.key(c.next.e, c.next.d, c.next.i)); if (n2 && li === l.length - 1) { const o = n2.find(k => k !== c); if (o) lead(rem + o.q - (o.len + c.len) / 2, o.v); }
          const n = c.d > 0 ? c.e.b : c.e.a, deg = this.c.inc[n].length; if (c.next.turn) { const g = Math.max(0, rem - stop); vt = Math.min(vt, Math.sqrt(4.6 ** 2 + 2 * 1.8 * g)); }
          if (deg > 2 && rem > stop - 2.5) { let halt = false; const h = this.c.at(c.e, c.d > 0 ? c.e.L : 0); if (this.sig.has(n)) { const f = this.phase(n, h[2], h[3]); halt = f === 0 || f === 1 && rem - stop > c.v * c.v / 5; }
            else if (rem < stop + 14) { const q = this.node.get(n) || []; if (q.some(o => o !== c && o.bz && o.bz.from !== c.e && !(o.bz.to === c.next.e && o.bz.turn === 0 && c.next.turn === 0))) halt = true; else for (const x of this.c.inc[n]) { if (x === c.e || !this.ok(x)) continue; const k = x.b === n ? 1 : -1; if (!this.nl(x, k)) continue; const pri = x.cl < c.e.cl || x.cl === c.e.cl && x.id < c.e.id && c.next.turn !== 0; if (!pri) continue; for (let i = 0; i < this.nl(x, k); i++) for (const o of this.lanes.get(this.key(x, k, i)) || []) { const g = x.L - o.s; if (!o.bz && g < Math.max(9, o.v * 2.6) && o.v > 1) halt = true; } } if (c.wait > 9) halt = false; }
            if (halt) lead(Math.max(.05, rem - stop), 0); } }
        else lead(Math.max(.1, rem - 3), 0);
        // curvatura por delante
        const a = this.pos(c.e, c.d, c.i, Math.min(c.e.L, c.s + 2)), b = this.pos(c.e, c.d, c.i, Math.min(c.e.L, c.s + 5 + c.v)), k = Math.acos(Math.min(1, Math.max(-1, a[2] * b[2] + a[3] * b[3]))) / (3 + c.v); if (k > .004) vt = Math.min(vt, Math.sqrt(2.4 / k) + 1);
      } else if (c.bz.turn) vt = Math.min(vt, 5.2);
      const fx = Math.cos(c.yaw), fz = Math.sin(c.yaw), look = 6 + c.v * 1.9; // jugador y accidentados delante
      const ob = (H, vx, vz) => { const dx = H.x - c.x, dz = H.z - c.z, u = dx * fx + dz * fz; if (u < 0 || u > look + c.len / 2 + H.hl) return; const w = -dx * fz + dz * fx, hw = H.hl * Math.abs(-H.fx * fz + H.fz * fx) + H.hw * Math.abs(H.fx * fx + H.fz * fz), hu = H.hl * Math.abs(H.fx * fx + H.fz * fz) + H.hw * Math.abs(-H.fx * fz + H.fz * fx); if (Math.abs(w) < hw + c.wid / 2 + .25) lead(Math.max(.02, u - c.len / 2 - hu), vx * fx + vz * fz); };
      if (dp < 60) ob(PH, pv[0], pv[2]); for (const o of obs) if (o !== c && Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 60) ob(o.hull(), o.slab.vx, o.slab.vz);
      const b = 2.4, ss = 2.1 + Math.max(0, c.v * c.T + c.v * dv / (2 * Math.sqrt(c.acc * b))), a = c.acc * (1 - (c.v / Math.max(vt, .1)) ** 4 - (gap < 900 ? (ss / Math.max(gap, .1)) ** 2 : 0)), A = Math.max(-8.5, Math.min(c.acc, a)); c.a += (A - c.a) * Math.min(1, dt * 7); c.v = Math.max(0, c.v + c.a * dt); if (c.v < .3 && gap < 2.6) c.v *= .8; c.wait = c.v < .4 ? c.wait + dt : 0; if (c.wait > 45 && dp > 70) c.dead = true; if (c.wait > 5 && gap < 4 && dp < 14 && Math.random() < dt * .25) this.sound && this.sound('claxon', c.x, c.z);
      this.move(c, c.v * dt); this.seat(c); c.ph += c.v * dt / wheelOf(c.id).R; c.pitch += (c.a * .011 - c.pitch) * Math.min(1, dt * 6); const la = c.v * (c.om || 0); c.roll += (Math.max(-.05, Math.min(.05, la * .009)) - c.roll) * Math.min(1, dt * 5);
      const bl = (this.t * 1.5 + c.rnd) % 1 < .5 ? 1 : 0, near = !c.bz && c.next && c.e.L - c.s < 38; const tn = c.bz ? c.bz.turn : near ? c.next.turn : 0; c.L[0] = c.a < -.6 || c.v < .3 ? 1 : 0; c.L[2] = tn < 0 ? bl : 0; c.L[3] = tn > 0 ? bl : 0;
      if (dp < c.len + 5) { const q = boxHit(PH, c.hull()); if (q) { this.wreck(c); pl.hit(...q, c.slab); this.dent(c, q[3], q[4], pl); } }
    }
    for (const c of cars) if (c.parked && !c.slab && Math.abs(c.x - px) + Math.abs(c.z - pz) < 16) { const q = boxHit(PH, c.hull()); if (q) { this.wreck(c); c.slab.brake = 1; pl.hit(...q, c.slab); this.dent(c, q[3], q[4], pl); } }
    if (cars.some(c => c.dead)) this.cars = cars.filter(c => !c.dead);
  }
  move(c, ds) {
    if (c.bz) { const B = c.bz; B.u += ds / B.L; if (B.u >= 1) { const over = (B.u - 1) * B.L, n = c.next; c.e = n.e; c.d = n.d; c.i = n.i; c.s = B.s1 + over; c.bz = null; this.choose(c); } }
    else { c.s += ds; const tr = c.d > 0 ? c.e.tb : c.e.ta, out = Math.min(c.e.L * .45, Math.max(tr, c.next && c.next.turn ? 3 : .8)); if (c.s >= c.e.L - out) { if (!c.next) { c.dead = true; return; } const n = c.next, t2 = n.d > 0 ? n.e.ta : n.e.tb, s1 = Math.min(n.e.L * .45, Math.max(t2, n.turn ? 3 : .8)), p = this.pos(c.e, c.d, c.i, c.s), q = this.pos(n.e, n.d, n.i, s1), D = Math.hypot(q[0] - p[0], q[1] - p[1]), h = D * .4, P = [[p[0], p[1]], [p[0] + p[2] * h, p[1] + p[3] * h], [q[0] - q[2] * h, q[1] - q[3] * h], [q[0], q[1]]]; c.bz = { P, u: 0, L: Math.max(.6, D * (1 + .12 * Math.abs(n.turn))), n: c.d > 0 ? c.e.b : c.e.a, from: c.e, to: n.e, turn: n.turn, s1 }; } }
    // el morro sigue la trayectoria y el eje trasero la persigue: giro natural
    let X, Z; const look = c.wb * .5; if (c.bz) { const u = Math.min(1, c.bz.u + look / c.bz.L), w = 1 - u, P = c.bz.P; X = w * w * w * P[0][0] + 3 * w * w * u * P[1][0] + 3 * w * u * u * P[2][0] + u * u * u * P[3][0]; Z = w * w * w * P[0][1] + 3 * w * w * u * P[1][1] + 3 * w * u * u * P[2][1] + u * u * u * P[3][1]; const ex = c.bz.u + look / c.bz.L - 1; if (ex > 0) { const q = this.pos(c.next.e, c.next.d, c.next.i, c.bz.s1 + ex * c.bz.L); X = q[0]; Z = q[1]; } } else { const q = this.pos(c.e, c.d, c.i, Math.min(c.e.L, c.s + look)); X = q[0]; Z = q[1]; if (c.s + look > c.e.L) { X += q[2] * (c.s + look - c.e.L); Z += q[3] * (c.s + look - c.e.L); } }
    if (!c.rx) { c.rx = X - Math.cos(c.yaw) * c.wb; c.rz = Z - Math.sin(c.yaw) * c.wb; } const fx0 = c.fx ?? X, fz0 = c.fz ?? Z, k = 1 - Math.exp(-Math.max(ds, .0) * .9 - .002); c.fx = fx0 + (X - fx0) * Math.min(1, k * 1.6); c.fz = fz0 + (Z - fz0) * Math.min(1, k * 1.6); const dx = c.fx - c.rx, dz = c.fz - c.rz, D = Math.hypot(dx, dz) || 1, m = D - c.wb; if (m > 0 || ds === 0) { c.rx += dx / D * m; c.rz += dz / D * m; } const y = Math.atan2(dz, dx); let dy = y - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.om = ds > 1e-4 ? dy / ds * c.v : 0; c.yaw = y; c.x = c.rx + dx / D * c.wb / 2; c.z = c.rz + dz / D * c.wb / 2; const st = ds > 1e-4 ? Math.atan(Math.max(-.7, Math.min(.7, dy / ds * c.wb))) : c.steer; c.steer += (st - c.steer) * .15;
  }
  wreck(c) { if (c.slab) return; c.slab = new Slab(c.x, c.z, c.yaw, Math.cos(c.yaw) * c.v, Math.sin(c.yaw) * c.v, c.m, c.len, c.wid); c.parkedWas = c.parked; c.hz = 1; this.sound && this.sound('alarma', c.x, c.z, c.parked); }
  dent(c, x, z, pl) { const s = c.slab, h = c.hull(), dx = x - s.x, dz = z - s.z, j = Math.min(.42, (pl.lastJ || 0) / c.m * .035); if (j < .015) return; const w = Math.min(.45, c.dent[3] + j); c.dent = [dx * h.fx + dz * h.fz, -dx * h.fz + dz * h.fx, .6, w]; }
  crash(c, dt, dp) {
    const s = c.slab; s.step(dt, this.c.phys); c.x = s.x; c.z = s.z; c.yaw = s.yaw; c.v = Math.hypot(s.vx, s.vz); this.seat(c); c.roll = s.roll; c.pitch = s.pitch; c.ph += (s.vx * Math.cos(s.yaw) + s.vz * Math.sin(s.yaw)) * dt * 2.5; const b = this.t * 1.4 % 1 < .5 ? 1 : 0; c.L = [c.parkedWas ? 0 : 1, c.L[1], b, b];
    for (const o of this.cars) if (o !== c && Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 14 && c.v > .3) { const q = boxHit(c.hull(), o.hull()); if (q) { this.wreck(o); const j = slabHit(s, o.slab); if (j > 800) { o.dent = [(q[3] - o.x) * Math.cos(o.yaw) + (q[4] - o.z) * Math.sin(o.yaw), -(q[3] - o.x) * Math.sin(o.yaw) + (q[4] - o.z) * Math.cos(o.yaw), .6, Math.min(.35, j / o.m * .03)]; this.sound && this.sound('choque', o.x, o.z, j); } } }
    if (s.still > 25 && dp > 45) c.dead = true;
  }
  collidePlayer(pl) { const H = pl.hull(); for (const c of this.cars) if (c.slab && Math.abs(c.x - pl.p[0]) + Math.abs(c.z - pl.p[2]) < c.len + 10) { const q = boxHit(H, c.hull()); if (q) { pl.hit(...q, c.slab); this.dent(c, q[3], q[4], pl); } } }
  draw(night, cam, pl) {
    const un = this.un; un.m.count = 0; if (pl) { const v = pl.v, h = v.w.reduce((a, w) => a + Math.max(0, pl.g.position.y - (w.gy ?? pl.g.position.y)), 0) / 4; un.add(this.o3.makeTranslation(centerOf(pl.id), -h, 0).premultiply(pl.g.matrixWorld), v.s.len, v.s.wid, .82 * Math.max(0, 1 - h * 1.6)); }
    const n = {}; for (const id in this.im) n[id] = 0; const F = new T.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), o = this.o, M = this.o2, W = this.o3, cx = cam.position.x, cz = cam.position.z;
    for (const c of this.cars) {
      const dx = c.x - cx, dz = c.z - cz, d2 = dx * dx + dz * dz; if (d2 > 400 * 400 || d2 > 60 * 60 && dx * F.x + dz * F.z < 0) continue; let key = c.id + (d2 * (cam.fov / 56) ** 2 > 34 * 34 ? 1 : 0); if (n[key] >= this.im[key].instanceMatrix.count) key = c.id + 1; const im = this.im[key], i = n[key]; if (i >= im.instanceMatrix.count) continue; n[key]++; const P = CARS[c.id].phys;
      this.e.set(0, -c.yaw, 0); o.rotation.set((c.gr || 0) + c.roll, -c.yaw, (c.gp || 0) + c.pitch, 'YZX'); o.position.set(c.x, c.y, c.z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); const on = night > .35 && (!c.parked || c.slab) ? 1 : 0, a = im.a; a.iC.array.set(c.col, i * 3); a.iL.array.set([c.L[0], on, c.L[2], c.L[3]], i * 4); a.iX.array.set([c.rnd, (c.rnd * 13) % 1, (c.rnd * 29) % 1, c.parked ? 1 : 0], i * 4); a.iD.array.set(c.dent, i * 4);
      const wo = wheelOf(c.id), wm = this.wm[key]; o.rotation.set((c.gr || 0), -c.yaw, (c.gp || 0), 'YZX'); o.updateMatrix(); M.copy(o.matrix); if (d2 < 9000) un.add(W.makeTranslation(centerOf(c.id), 0, 0).premultiply(M), P.len, P.wid, .82); for (let k = 0; k < 4; k++) { const f = k < 2, r = k & 1; W.makeRotationFromEuler(E1.set(0, f ? -c.steer : 0, 0)); W.multiply(R1.makeRotationZ(-c.ph)); if (!r) W.multiply(FL); W.setPosition((f ? 1 : -1) * P.wb / 2, P.R, (r ? 1 : -1) * (P.wid / 2 - wo.w / 2 - .02)); W.premultiply(M); wm.setMatrixAt(i * 4 + k, W); }
    }
    un.flush(); for (const id in this.im) { const m = this.im[id], w = this.wm[id]; m.count = m.userData.twin.count = n[id]; w.count = w.userData.twin.count = n[id] * 4; m.instanceMatrix.needsUpdate = w.instanceMatrix.needsUpdate = true; for (const k in m.a) m.a[k].needsUpdate = true; }
  }
}
const E1 = new T.Euler(), R1 = new T.Matrix4(), FL = new T.Matrix4().makeRotationY(Math.PI);
