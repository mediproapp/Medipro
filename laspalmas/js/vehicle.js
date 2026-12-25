// Dinámica de vehículo en 6 GDL: suspensión por rueda, neumático con deslizamiento combinado, transmisión, aerodinámica y choques por impulsos.
// Ejes del coche: +x delante, +y arriba, +z derecha. Sin dependencias, para poder probarla en Node.
const G = 9.81, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const C = 1.55, Bt = Math.tan(Math.PI / (2 * C));
export const tyre = r => Math.sin(C * Math.atan(Bt * r));         // curva de agarre normalizada, máximo en r=1
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rot = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
const inv = q => [-q[0], -q[1], -q[2], q[3]];

export class Vehicle {
  constructor(spec, world) { this.world = world; this.setSpec(spec); this.reset(0, 0, 0); this.assist = true; this.auto = true; this.onHit = null; }
  setSpec(s) {
    this.s = s = { mass: 1300, wb: 2.6, tw: 1.54, R: .32, cgF: .46, cgH: .52, len: 4.2, wid: 1.8, hei: 1.45, drive: 'fwd', torque: 250, red: 6600, gears: [3.6, 2.1, 1.42, 1.05, .84, .69], fd: 3.9, mu: 1.02, cda: .66, down: .1, brake: 1.05, lock: 36, susF: 1.45, susT: .14, ...s };
    const L = s.wb, a = L * (1 - s.cgF * 1) , b = L - a;            // a: del CG al eje delantero
    this.a = L * (1 - s.cgF); this.b = L * s.cgF; const m = s.mass; this.I = [m * (s.wid ** 2 + s.hei ** 2) / 13, m * (s.len ** 2 + s.wid ** 2) / 12.5, m * (s.len ** 2 + s.hei ** 2) / 13];
    const k = m / 4 * (2 * Math.PI * s.susF) ** 2, z = 2 * Math.sqrt(k * m / 4);
    this.w = [[this.a, -1], [this.a, 1], [-this.b, -1], [-this.b, 1]].map(([x, d], i) => ({ x, z: d * s.tw / 2, front: i < 2, k: k * (i < 2 ? s.cgF : 1 - s.cgF) * 2, cb: z * .34, cr: z * .52, om: 0, ang: 0, comp: 0, load: m * G / 4, steer: 0, slip: 0, lat: 0, ground: false, y: 0 }));
  }
  reset(x, z, yaw, y) { const h = y ?? this.world.height(x, z); this.p = [x, h + this.s.cgH + .05, z]; this.q = [0, Math.sin(-yaw / 2), 0, Math.cos(-yaw / 2)]; this.v = [0, 0, 0]; this.o = [0, 0, 0]; for (const w of this.w) { w.om = 0; w.comp = 0; } this.gear = 1; this.rpm = 850; this.shift = 0; this.st = 0; this.thr = 0; this.brk = 0; this.hb = 0; this.cool = 0; this.acc = [0, 0, 0]; }
  get fwd() { return rot(this.q, [1, 0, 0]); } get up() { return rot(this.q, [0, 1, 0]); } get right() { return rot(this.q, [0, 0, 1]); }
  get speed() { return dot(this.v, this.fwd); } get yaw() { const f = this.fwd; return Math.atan2(f[2], f[0]); }
  /** c: {thr,brk,steer,hb,up,down} entradas -1..1 */
  step(dt, c) {
    const s = this.s, sp = this.speed, n = Math.max(1, Math.round(dt * 240)), h = dt / n, av = Math.abs(sp); let thr = clamp(c.thr, 0, 1), brk = clamp(c.brk, 0, 1);
    if (this.auto) { // el freno mete marcha atrás en parado
      if (this.gear >= 0 && brk > .1 && sp < .6 && thr < .1) { this.gear = -1; } else if (this.gear < 0 && thr > .1 && sp > -.6) this.gear = 1;
      if (this.gear < 0) [thr, brk] = [brk, thr];
    }
    this.thr += clamp(thr - this.thr, -8 * dt, 5 * dt); this.brk += clamp(brk - this.brk, -9 * dt, 6 * dt); this.hb = c.hb ? 1 : 0;
    const vmax = Math.min(s.lock * Math.PI / 180, Math.atan(s.wb * 10.5 / Math.max(av * av, 1)) + .045), tgt = c.steer * (c.analog ? Math.max(vmax, .12) : vmax), rate = (Math.abs(tgt) < Math.abs(this.st) || tgt * this.st < 0 ? 3.4 : 1.9) * (1 - .35 * clamp(av / 45, 0, 1));
    let aim = tgt; if (this.assist && av > 6) { const r = this.right, sl = Math.atan2(dot(this.v, r), av); if (Math.abs(sl) > .06) aim = clamp(tgt + sl * .75, -.62, .62); }   // contravolante asistido
    this.st += clamp(aim - this.st, -rate * dt, rate * dt); const v0 = this.v.slice();
    for (let i = 0; i < n; i++) this.sub(h);
    this.collide(); this.gearbox(dt, c);
    const f = this.fwd, r = this.right, a = [(this.v[0] - v0[0]) / dt, 0, (this.v[2] - v0[2]) / dt]; this.acc[0] += (dot(a, f) - this.acc[0]) * Math.min(1, dt * 12); this.acc[2] += (dot(a, r) - this.acc[2]) * Math.min(1, dt * 12);
    if (av < .25 && (this.brk > .2 || this.hb || (this.thr < .02 && av < .12)) && this.w.filter(w => w.ground).length > 2) { this.v[0] *= .8; this.v[2] *= .8; this.o[1] *= .8; }
  }
  torqueAt(r) { const s = this.s, x = r / s.red; if (s.ev) return s.torque * Math.min(1, .42 / Math.max(x, .01)); return s.torque * clamp(.52 + 1.45 * x - 1.02 * x * x * 1.02 + (s.turbo ? .16 * clamp((x - .22) * 6, 0, 1) - .14 * x : 0), 0, 1.02) * (r > s.red ? 0 : 1); }
  ratio() { const s = this.s; return this.gear < 0 ? -s.gears[0] * .95 * s.fd : this.gear === 0 ? 0 : s.gears[this.gear - 1] * s.fd; }
  gearbox(dt, c) {
    const s = this.s, dr = this.w.filter(w => s.drive === 'awd' || (s.drive === 'fwd') === w.front), om = dr.reduce((a, w) => a + w.om, 0) / dr.length, wr = Math.abs(om * this.ratio()) * 9.549, tr = Math.max(850, wr, this.shift > 0 ? 0 : 850 + this.thr * (this.gear === 1 || this.gear < 0 ? 1900 : 300));
    this.rpm += (Math.min(tr, s.red * 1.03) - this.rpm) * Math.min(1, dt * 14); this.shift = Math.max(0, this.shift - dt); this.cool = Math.max(0, this.cool - dt);
    const N = s.gears.length; if (this.auto) { if (this.gear > 0 && !this.shift && !this.cool) { const load = this.thr, upR = s.red * (.36 + .56 * load), dn = s.red * (.17 + .33 * load), g = this.gear, v = Math.abs(this.speed) / s.R * s.fd * 9.549; if (v * s.gears[g - 1] > upR && g < N) { this.gear++; this.shift = s.ev ? 0 : .16; this.cool = .5; } else if (g > 1 && v * s.gears[g - 1] < dn && v * s.gears[g - 2] < s.red * .86) { this.gear--; this.shift = .12; this.cool = .35; } } }
    else { if (c.up && this.gear < N) { this.gear = this.gear < 0 ? 0 : this.gear + 1; this.shift = .16; } if (c.down && this.gear > -1) { this.gear = this.gear === 0 ? -1 : this.gear - 1; this.shift = .12; } }
  }
  sub(h) {
    const s = this.s, m = s.mass, F = [0, -m * G, 0], M = [0, 0, 0], up = this.up, fw = this.fwd, rt = this.right, V = this.v, O = this.o, W = this.world, ratio = this.ratio();
    const add = (f, r) => { F[0] += f[0]; F[1] += f[1]; F[2] += f[2]; const t = cross(r, f); M[0] += t[0]; M[1] += t[1]; M[2] += t[2]; };
    // motor
    const dr = this.w.filter(w => s.drive === 'awd' || (s.drive === 'fwd') === w.front), avg = dr.reduce((a, w) => a + w.om, 0) / dr.length; let thr = this.shift > 0 || this.gear === 0 ? 0 : this.thr;
    if (this.assist) { const sl = Math.max(...dr.map(w => w.ground ? Math.abs(w.sx || 0) : 0)); this.tcs = sl > .13 ? clamp((this.tcs ?? 1) - h * 9, .12, 1) : Math.min(1, (this.tcs ?? 1) + h * 4); thr *= this.tcs; }
    const er = Math.max(1000, Math.abs(avg * ratio) * 9.549), dir = 1, eng = this.torqueAt(Math.max(er, this.gear === 1 || this.gear < 0 ? 1000 + 1500 * thr : 0)) * thr - (this.thr < .05 && Math.abs(avg) > 3 ? (s.ev ? 40 : 28 + er * .006) * Math.sign(avg * ratio) : 0), Tax = eng * ratio * .9 * dir;
    const lens = this.w.map(w => { // geometría de contacto
      const o = rot(this.q, [w.x, s.R + s.susT * .5 - s.cgH, w.z]), P = [this.p[0] + o[0], this.p[1] + o[1], this.p[2] + o[2]], ex = fw[0] * .2, ez = fw[2] * .2, gy = this.p[1];
      const g = (W.height(P[0] + ex, P[2] + ez, gy) + W.height(P[0] - ex, P[2] - ez, gy) + 2 * W.height(P[0], P[2], gy)) / 4; w.gy = g; const t = (P[1] - g) / Math.max(up[1], .25); return { o, P, comp: up[1] > .25 ? s.susT + s.R - t + .0 : -1 }; });
    const om0 = this.w.map(w => w.om); this.w.forEach((w, i) => {
      const { o, comp } = lens[i], x = clamp(comp, 0, s.susT * 2.4), dv = (comp - w.comp) / h; w.comp = comp; w.ground = comp > 0; w.steer = w.front ? this.st * (1 + (this.st * w.z > 0 ? 1 : -1) * Math.abs(this.st) * .12) : 0;
      let Fz = 0; const rest = s.mass * G * (w.front ? this.b : this.a) / s.wb / 2, x0 = s.susT * .5;
      if (w.ground) { const o2 = lens[i ^ 1].comp; Fz = rest * (x / x0) * .0 + rest + w.k * (x - x0) + clamp(dv, -4, 4) * (dv > 0 ? w.cb : w.cr) + w.k * (w.front ? .55 : .4) * (x - clamp(o2, 0, s.susT * 2)); const bs = x - s.susT * 1.05; if (bs > 0) Fz += bs * w.k * 9; if (x < x0) Fz *= clamp(x / x0 * 2, 0, 1); Fz = clamp(Fz, 0, m * G * 3); }
      w.load = Fz; const drv = dr.includes(w); let T = drv ? Tax / dr.length : 0; if (drv) { T += clamp((om0[i ^ 1] - om0[i]) * (s.lsd || 12), -400, 400); }
      let Bk = this.brk * s.brake * m * G * s.R * (w.front ? .32 : .18); if (this.hb && !w.front) Bk = Math.max(Bk, m * G * s.R * .6);
      if (this.assist && this.brk > 0 && !this.hb && w.ground && Math.abs(this.speed) > 2.5 && (w.sx || 0) * Math.sign(this.speed) < -.12) Bk *= .12;
      if (Fz <= 0) { w.om += T / 1.6 * h; w.om -= clamp(w.om, -Bk / 1.6 * h, Bk / 1.6 * h); w.om *= 1 - .3 * h; w.sx = w.sy = 0; w.slip = 0; w.ang += w.om * h; return; }
      const nr = W.gnormal ? W.gnormal(lens[i].P[0], lens[i].P[2]) : [0, 1, 0], cs = Math.cos(w.steer), sn = Math.sin(w.steer), d0 = [fw[0] * cs + rt[0] * sn, fw[1] * cs + rt[1] * sn, fw[2] * cs + rt[2] * sn], pn = dot(d0, nr); let f = [d0[0] - nr[0] * pn, d0[1] - nr[1] * pn, d0[2] - nr[2] * pn]; const l = Math.hypot(...f) || 1; f = f.map(q => q / l); const sd = cross(f, nr);
      const r = [o[0] - up[0] * (s.susT + s.R - x), o[1] - up[1] * (s.susT + s.R - x), o[2] - up[2] * (s.susT + s.R - x)], ov = cross(O, r), vc = [V[0] + ov[0], V[1] + ov[1], V[2] + ov[2]], vx = dot(vc, f), vy = dot(vc, sd);
      const surf = W.grip ? W.grip(lens[i].P[0], lens[i].P[2]) : 1, mu = s.mu * surf * clamp(1.1 - .1 * Fz / rest, .72, 1.08), vr = Math.max(Math.abs(vx), Math.abs(w.om * s.R) * .7, 2.6), sxp = .1, syp = .125, K = mu * Fz * C * Bt / (sxp * vr) * s.R, Iw = 1.3 + (drv ? .02 * ratio * ratio : 0);
      const fx = q => { const a = (q * s.R - vx) / vr / sxp, b = vy / vr / syp, ro = Math.hypot(a, b) + 1e-6, t = mu * Fz * tyre(ro) / ro; return [t * a, -t * b, ro, a * sxp]; };
      let e = fx(w.om); const near = 1 / (1 + Math.max(0, e[2] - 1) * 1.5), den = Iw + h * K * s.R * near; w.om += h * (T - e[0] * s.R) / den; const bl = Bk * h / den; w.om = Math.abs(w.om) <= bl ? 0 : w.om - Math.sign(w.om) * bl; e = fx(w.om);
      w.sx = e[3]; w.sy = vy / vr; w.slip = Math.max(0, e[2] - 1) * clamp(Math.hypot(w.om * s.R - vx, vy) / 3, 0, 1); w.lat = vy; w.ang += w.om * h; const rr = -Math.sign(vx) * Math.min(Math.abs(vx), 1) * Fz * (surf < .8 ? .05 : .013);
      add([nr[0] * Fz + f[0] * (e[0] + rr) + sd[0] * e[1], nr[1] * Fz + f[1] * (e[0] + rr) + sd[1] * e[1], nr[2] * Fz + f[2] * (e[0] + rr) + sd[2] * e[1]], [r[0], r[1] * .82, r[2]]);
    });
    const sp = Math.hypot(...V), dg = .5 * 1.2 * s.cda * sp; add([-V[0] * dg, -V[1] * dg - s.down * sp * sp, -V[2] * dg], [0, 0, 0]);
    // carrocería contra el suelo (vuelcos, bajos)
    for (const [x, y, z] of BOX) { const r = rot(this.q, [x * s.len * .47 + (this.b - this.a) / 2 * 0, y > 0 ? s.hei - s.cgH - .05 : -s.cgH + .17, z * s.wid * (y > 0 ? .36 : .46)]), P = [this.p[0] + r[0], this.p[1] + r[1], this.p[2] + r[2]], pen = W.height(P[0], P[2], this.p[1]) - P[1]; if (pen > 0 && pen < 2.5) { const ov = cross(O, r), v = [V[0] + ov[0], V[1] + ov[1], V[2] + ov[2]], N = clamp(pen * m * 90 - v[1] * m * 5, 0, m * 60), t = Math.hypot(v[0], v[2]) + .3; add([-v[0] / t * N * .45, N, -v[2] / t * N * .45], r); if (N > m * 14 && this.onHit && t > 2) this.onHit({ local: [x * s.len / 2, y > 0 ? s.hei : .2, z * s.wid / 2], n: [0, 1, 0], j: N * .02, kind: 'suelo', p: P }); } }
    for (let i = 0; i < 3; i++) V[i] += F[i] / m * h;
    const L = rot(inv(this.q), M), w = rot(inv(this.q), O), I = this.I; w[0] += (L[0] - (I[2] - I[1]) * w[1] * w[2]) / I[0] * h; w[1] += (L[1] - (I[0] - I[2]) * w[2] * w[0]) / I[1] * h; w[2] += (L[2] - (I[1] - I[0]) * w[0] * w[1]) / I[2] * h;
    if (this.assist && this.w.every(q => q.ground) && sp > 5 && !this.hb) { const want = Math.tan(this.st) * this.speed / s.wb / (1 + sp * sp / 700); w[1] -= clamp(w[1] + want, -1, 1) * h * 1.6; }   // control de estabilidad
    const wo = rot(this.q, w); for (let i = 0; i < 3; i++) O[i] = wo[i] * (1 - .06 * h);
    for (let i = 0; i < 3; i++) this.p[i] += V[i] * h;
    const q = this.q, [a, b, c] = O.map(v => v * h / 2); this.q = [q[0] + a * q[3] + b * q[2] - c * q[1], q[1] + b * q[3] + c * q[0] - a * q[2], q[2] + c * q[3] + a * q[1] - b * q[0], q[3] - a * q[0] - b * q[1] - c * q[2]]; const l = Math.hypot(...this.q); this.q = this.q.map(v => v / l);
  }
  // ---------- choques en el plano del suelo ----------
  hull() { const f = this.fwd, l = Math.hypot(f[0], f[2]) || 1, off = (this.b - this.a) / 2 * -1; const fx = f[0] / l, fz = f[2] / l; return { x: this.p[0] - fx * off * 0 + fx * (this.a - this.s.wb / 2), z: this.p[2] + fz * (this.a - this.s.wb / 2), fx, fz, hl: this.s.len / 2, hw: this.s.wid / 2 }; }
  velAt(x, z) { const rx = x - this.p[0], rz = z - this.p[2]; return [this.v[0] + this.o[1] * rz, this.v[2] - this.o[1] * rx]; }
  impulse(jx, jz, x, z, hy = .5) { const rx = x - this.p[0], rz = z - this.p[2], m = this.s.mass; this.v[0] += jx / m; this.v[2] += jz / m; this.o[1] += (rz * jx - rx * jz) / this.I[1]; const ry = (hy - this.s.cgH) * .8, k = .55 / this.I[2]; this.o[0] += ry * jz * k; this.o[2] -= ry * jx * k; }
  hit(nx, nz, dep, x, z, o) { // n: desde el obstáculo hacia el coche
    const [vx, vz] = this.velAt(x, z), ov = o ? o.velAt(x, z) : [0, 0], rx = vx - ov[0], rz = vz - ov[1], vn = rx * nx + rz * nz, m = this.s.mass, ra = (z - this.p[2]) * nx - (x - this.p[0]) * nz; let k = 1 / m + ra * ra / this.I[1], sh = 1;
    if (o) { const rb = (z - o.z) * nx - (x - o.x) * nz; k += 1 / o.m + rb * rb / o.I; sh = o.m / (o.m + m); }
    this.lastJ = 0; this.p[0] += nx * dep * sh; this.p[2] += nz * dep * sh; if (o) { o.x -= nx * dep * (1 - sh); o.z -= nz * dep * (1 - sh); }
    if (vn >= 0) return 0; const e = clamp(.34 - Math.abs(vn) * .02, .06, .3), j = -(1 + e) * vn / k, tx = -nz, tz = nx, vt = rx * tx + rz * tz, rt = (z - this.p[2]) * tx - (x - this.p[0]) * tz; let kt = 1 / m + rt * rt / this.I[1]; if (o) { const rb = (z - o.z) * tx - (x - o.x) * tz; kt += 1 / o.m + rb * rb / o.I; }
    const jt = clamp(-vt / kt, -j * .42, j * .42), jx = nx * j + tx * jt, jz = nz * j + tz * jt; this.lastJ = j; this.impulse(jx, jz, x, z); if (o) o.impulse(-jx, -jz, x, z);
    if (this.onHit) { const l = rot(inv(this.q), [x - this.p[0], 0, z - this.p[2]]); this.onHit({ local: [l[0], .55, l[2]], n: [nx, 0, nz], j, vn: -vn, vt: Math.abs(vt), kind: o ? 'coche' : 'muro', p: [x, this.p[1], z], o }); } return j;
  }
  collide() {
    const W = this.world; for (let it = 0; it < 2; it++) {
      let H = this.hull(), best = null; const R = Math.hypot(H.hl, H.hw) + .5, take = c => { if (c && (!best || c[2] > best[2])) best = c; };
      if (W.eachWall) W.eachWall(H.x, H.z, R, (ax, az, bx, bz) => take(wallHit(H, ax, az, bx, bz)));
      if (W.eachPole) W.eachPole(H.x, H.z, R, (x, z, r) => take(poleHit(H, x, z, r)));
      if (!best) break; this.hit(best[0], best[1], Math.min(best[2], .6), best[3], best[4]);
    }
  }
}
const BOX = [[1, -1, 1], [1, -1, -1], [-1, -1, 1], [-1, -1, -1], [.4, 1, 1], [.4, 1, -1], [-.6, 1, 1], [-.6, 1, -1]];
/** segmento de fachada (exterior a la derecha de a->b visto con z hacia abajo) contra caja orientada */
export function wallHit(H, ax, az, bx, bz) {
  const L = Math.hypot(bx - ax, bz - az); if (L < .05) return null; const tx = (bx - ax) / L, tz = (bz - az) / L, nx = tz, nz = -tx, cd = (H.x - ax) * nx + (H.z - az) * nz; if (cd < -.6 || cd > H.hl + H.hw) return null;
  const rx = -H.fz, rz = H.fx; let b = null, sum = 0, sx = 0, sz = 0;
  for (const i of [-1, 1]) for (const j of [-1, 0, 1]) { const x = H.x + H.fx * H.hl * i + rx * H.hw * j * (j ? .9 : 1), z = H.z + H.fz * H.hl * i + rz * H.hw * j * (j ? .9 : 1), d = (x - ax) * nx + (z - az) * nz, t = (x - ax) * tx + (z - az) * tz; if (d < 0 && d > -1.7 && t > 0 && t < L) { sum -= d; sx -= x * d; sz -= z * d; if (!b || -d > b[2]) b = [nx, nz, -d]; } }
  if (b) return [b[0], b[1], b[2], sx / sum, sz / sum];
  return poleHit(H, ax, az, .02);                                  // esquina de edificio
}
export function poleHit(H, x, z, r) {
  const dx = x - H.x, dz = z - H.z, u = dx * H.fx + dz * H.fz, v = -dx * H.fz + dz * H.fx, cu = clamp(u, -H.hl, H.hl), cv = clamp(v, -H.hw, H.hw); let nu = cu - u, nv = cv - v, d = Math.hypot(nu, nv);
  if (d >= r) return null; let dep; if (d < 1e-5) { const a = H.hl - Math.abs(u), b = H.hw - Math.abs(v); if (a < b) { nu = -Math.sign(u); nv = 0; dep = a + r; } else { nu = 0; nv = -Math.sign(v); dep = b + r; } } else { nu /= d; nv /= d; dep = r - d; }
  return [nu * H.fx - nv * H.fz, nu * H.fz + nv * H.fx, dep, x, z];
}
/** SAT entre dos cajas orientadas -> [nx,nz (de b hacia a), profundidad, x, z] */
export function boxHit(a, b) {
  let best = null; const dx = a.x - b.x, dz = a.z - b.z; if (dx * dx + dz * dz > (a.hl + a.hw + b.hl + b.hw) ** 2) return null;
  for (const [ux, uz] of [[a.fx, a.fz], [-a.fz, a.fx], [b.fx, b.fz], [-b.fz, b.fx]]) { const r = q => q.hl * Math.abs(q.fx * ux + q.fz * uz) + q.hw * Math.abs(-q.fz * ux + q.fx * uz), d = dx * ux + dz * uz, o = r(a) + r(b) - Math.abs(d); if (o <= 0) return null; if (!best || o < best[2]) best = [d < 0 ? -ux : ux, d < 0 ? -uz : uz, o]; }
  const pts = []; const cs = q => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => [q.x + q.fx * q.hl * i - q.fz * q.hw * j, q.z + q.fz * q.hl * i + q.fx * q.hw * j]), ins = (p, q) => { const x = p[0] - q.x, z = p[1] - q.z; return Math.abs(x * q.fx + z * q.fz) <= q.hl + .02 && Math.abs(-x * q.fz + z * q.fx) <= q.hw + .02; };
  for (const p of cs(a)) if (ins(p, b)) pts.push(p); for (const p of cs(b)) if (ins(p, a)) pts.push(p); if (!pts.length) pts.push([(a.x + b.x) / 2, (a.z + b.z) / 2]); const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]); return [...best, ...c];
}
/** Cuerpo de 3 GDL para tráfico y coches aparcados una vez golpeados */
export class Slab {
  constructor(x, z, yaw, vx, vz, m, len, wid) { Object.assign(this, { x, z, yaw, vx, vz, w: 0, m, hl: len / 2, hw: wid / 2, I: m * (len * len + wid * wid) / 12.5, roll: 0, pitch: 0, rv: 0, pv: 0, still: 0, brake: 1 }); }
  hull() { return { x: this.x, z: this.z, fx: Math.cos(this.yaw), fz: Math.sin(this.yaw), hl: this.hl, hw: this.hw }; }
  velAt(x, z) { return [this.vx - this.w * (z - this.z), this.vz + this.w * (x - this.x)]; }          // w: giro de yaw (+ hacia +z)
  impulse(jx, jz, x, z) { this.vx += jx / this.m; this.vz += jz / this.m; this.w += ((x - this.x) * jz - (z - this.z) * jx) / this.I; const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.rv += (-jx * s + jz * c) / this.m * .14; this.pv += (jx * c + jz * s) / this.m * .05; this.still = 0; }
  step(dt, W, mu = .85) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), n = 3, h = dt / n; for (let i = 0; i < n; i++) for (const e of [1, -1]) { const X = this.x + c * this.hl * .62 * e, Z = this.z + s * this.hl * .62 * e, [vx, vz] = this.velAt(X, Z), lo = vx * c + vz * s, la = -vx * s + vz * c, mx = mu * G * this.m / 2 * h, jl = clamp(-la * this.m * .42, -mx, mx), jf = clamp(-lo * this.m * .42, -mx * .55 * this.brake - mx * .02, mx * .55 * this.brake + mx * .02); const jx = c * jf - s * jl, jz = s * jf + c * jl; this.vx += jx / this.m; this.vz += jz / this.m; this.w += ((X - this.x) * jz - (Z - this.z) * jx) / this.I; }
    this.x += this.vx * dt; this.z += this.vz * dt; this.yaw += this.w * dt; this.rv += (-this.roll * 120 - this.rv * 9) * dt; this.pv += (-this.pitch * 130 - this.pv * 10) * dt; this.roll = clamp(this.roll + this.rv * dt, -.22, .22); this.pitch = clamp(this.pitch + this.pv * dt, -.12, .12);
    if (W) for (let it = 0; it < 2; it++) { const H = this.hull(); let b = null; const take = q => { if (q && (!b || q[2] > b[2])) b = q; }; if (W.eachWall) W.eachWall(H.x, H.z, this.hl + 1, (...a) => take(wallHit(H, ...a))); if (W.eachPole) W.eachPole(H.x, H.z, this.hl + 1, (x, z, r) => take(poleHit(H, x, z, r))); if (!b) break; this.x += b[0] * b[2]; this.z += b[1] * b[2]; const v = this.velAt(b[3], b[4]), vn = v[0] * b[0] + v[1] * b[1]; if (vn < 0) { const ra = (b[3] - this.x) * b[1] - (b[4] - this.z) * b[0], j = -1.15 * vn / (1 / this.m + ra * ra / this.I); this.impulse(j * b[0], j * b[1], b[3], b[4]); } }
    if (Math.hypot(this.vx, this.vz) + Math.abs(this.w) < .08) this.still += dt; else this.still = 0;
  }
}
/** choque entre dos Slab */
export function slabHit(a, b) {
  const c = boxHit(a.hull(), b.hull()); if (!c) return 0; const [nx, nz, d, x, z] = c, t = b.m / (a.m + b.m); a.x += nx * d * t; a.z += nz * d * t; b.x -= nx * d * (1 - t); b.z -= nz * d * (1 - t); const va = a.velAt(x, z), vb = b.velAt(x, z), vn = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * nz; if (vn >= 0) return 0;
  const ra = (x - a.x) * nz - (z - a.z) * nx, rb = (x - b.x) * nz - (z - b.z) * nx, j = -1.18 * vn / (1 / a.m + 1 / b.m + ra * ra / a.I + rb * rb / b.I); a.impulse(j * nx, j * nz, x, z); b.impulse(-j * nx, -j * nz, x, z); return j;
}
