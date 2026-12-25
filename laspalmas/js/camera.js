// Cámaras: persecución con inercia, cercana, capó, parachoques y televisión; órbita para el menú.
import * as T from '../vendor/three.module.js';
export const CAMS = ['Persecución', 'Lejana', 'Capó', 'Parachoques', 'Televisión'];
export class Rig {
  constructor(cam, city) { this.cam = cam; this.c = city; this.mode = 0; this.yaw = null; this.oy = 0; this.op = 0; this.idle = 9; this.t = 0; this.h = 0; this.tv = null; this.d = 1; }
  drag(dx, dy) { this.oy += dx * .005; this.op = Math.max(-.35, Math.min(1.1, this.op + dy * .004)); this.idle = 0; }
  cut() { this.yaw = null; this.tv = null; this.d = 1; }
  /** acorta el brazo si una fachada se interpone */
  clip(x0, z0, x1, z1) { let m = 1; const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1; this.c.eachWall((x0 + x1) / 2, (z0 + z1) / 2, L / 2 + 1, (ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) return; const t = ((ax - x0) * ez - (az - z0) * ex) / D, u = ((ax - x0) * dz - (az - z0) * dx) / D; if (t > 0 && t < m && u > -.02 && u < 1.02) m = t; }); return Math.max(.16, m - .35 / L); }
  menu(dt, pl, left) { this.t += dt; const g = pl.g.position, s = pl.v.s, r = (s.len * 1.05 + 2.6) * (this.cam.aspect < 1 ? 1.5 : 1), a = pl.v.yaw + .75 + Math.sin(this.t * .13) * .7, x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r, k = this.clip(g.x, g.z, x, z); this.cam.position.set(g.x + (x - g.x) * k, Math.max(g.y + 1.25 + s.hei * .25, this.c.height(x, z, g.y + 1) + .5), g.z + (z - g.z) * k); this.cam.fov = this.cam.aspect < 1 ? 62 : 42; const f = new T.Vector3(g.x, g.y + s.hei * .42, g.z); this.cam.lookAt(f); if (left) { this.cam.setViewOffset(innerWidth, innerHeight, left[0], left[1], innerWidth, innerHeight); } this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); }
  update(dt, pl, back) {
    const c = this.cam, v = pl.v, s = v.s, g = pl.g.position, sp = v.speed, yaw = v.yaw; if (c.view) c.clearViewOffset(); this.t += dt; this.idle += dt; if (this.idle > 1.6 && Math.abs(sp) > 2) { const k = Math.exp(-dt * 3); this.oy *= k; this.op *= k; }
    const sh = (pl.shake || 0) * .09, n = () => (Math.random() - .5) * sh, vib = Math.min(1, Math.abs(sp) / 60) * .006, m = this.mode; let fov = 58;
    if (m === 2 || m === 3) {
      const b = m === 2, p = new T.Vector3(b ? s.wb / 2 - .62 : s.wb / 2 + (s.len - s.wb) * .5 + .02, b ? s.hei * .86 : .52, 0); if (b && pl.id === 'guagua') p.set(s.wb / 2 + 2.75, 2.2, -.5); if (b && pl.id === 'furgoneta') p.set(s.wb / 2 + .55, 1.95, 0); p.applyMatrix4(pl.g.matrixWorld); c.position.set(p.x + n(), p.y + n() + Math.sin(this.t * 47) * vib, p.z + n());
      const q = pl.g.quaternion.clone(), e = new T.Quaternion().setFromEuler(new T.Euler(0, -Math.PI / 2 - this.oy + (back ? Math.PI : 0) - v.st * .25, 0)); c.quaternion.copy(q).multiply(e); c.rotateX(-this.op * .6 - .035); fov = 68;
    } else if (m === 4) {
      const d = this.tv && Math.hypot(this.tv.x - g.x, this.tv.z - g.z); if (!this.tv || d > 75 || this.t - this.tvt > 9) { const f = v.fwd, k = Math.sign(sp || 1) * (22 + Math.abs(sp) * 1.6), sd = Math.random() < .5 ? -5.4 : 5.4; let x = g.x + f[0] * k - f[2] * sd, z = g.z + f[2] * k + f[0] * sd; const q = this.clip(g.x, g.z, x, z); x = g.x + (x - g.x) * q; z = g.z + (z - g.z) * q; this.tv = new T.Vector3(x, this.c.height(x, z, g.y + 2) + 1.1 + Math.random() * 2.2, z); this.tvt = this.t; this.didCut = true; }
      c.position.copy(this.tv); c.lookAt(g.x, g.y + .7, g.z); fov = Math.max(14, Math.min(62, 720 / Math.max(8, Math.hypot(this.tv.x - g.x, this.tv.z - g.z))));
    } else {
      const far = m === 1, big = s.len > 8; const mv = Math.hypot(v.v[0], v.v[2]), dirv = mv > 4 && sp > 0 ? Math.atan2(v.v[2], v.v[0]) : yaw; let ty = yaw; if (mv > 4 && sp > 0) { const df = Math.atan2(Math.sin(dirv - yaw), Math.cos(dirv - yaw)); ty = yaw + df * .55; }
      if (this.yaw === null) { this.yaw = ty; this.h = g.y; } const df = Math.atan2(Math.sin(ty - this.yaw), Math.cos(ty - this.yaw)); this.yaw += df * (1 - Math.exp(-dt * (3.2 + mv * .12))); this.h += (g.y - this.h) * (1 - Math.exp(-dt * 9));
      const a = this.yaw + this.oy + (back ? Math.PI : 0), D = (big ? 13.5 : s.len * .72 + 2.35) * (far ? 1.7 : 1) + Math.min(1.5, mv * .025) + Math.max(-.4, Math.min(.5, v.acc[0] * .035)), H = (big ? 4.1 : s.hei * .72 + .82) * (far ? 1.65 : 1), cp = Math.cos(this.op), x = g.x - Math.cos(a) * D * cp, z = g.z - Math.sin(a) * D * cp, k = this.clip(g.x, g.z, x, z); this.d += (k - this.d) * (k < this.d ? 1 : 1 - Math.exp(-dt * 3)); const q = this.d;
      const X = g.x + (x - g.x) * q, Z = g.z + (z - g.z) * q; let Y = this.h + H + Math.sin(this.op) * D + (1 - q) * 1.4; Y = Math.max(Y, this.c.height(X, Z, this.h + 1) + .35); c.position.set(X + n(), Y + n(), Z + n()); c.lookAt(g.x + Math.cos(a) * 1.6, this.h + s.hei * .72, g.z + Math.sin(a) * 1.6); c.rotateZ(Math.max(-.02, Math.min(.02, -v.acc[2] * .0018))); fov = 56 + Math.min(18, mv * .3);
    }
    if (c.aspect < 1) fov = Math.min(88, fov * 1.32); c.fov += (fov - c.fov) * (m === 4 ? 1 : Math.min(1, dt * 4)); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
