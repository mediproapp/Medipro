import { Vehicle, Slab, boxHit, slabHit } from '../js/vehicle.js';
import { CARS } from '../js/cars.js';
import assert from 'node:assert';
const flat = { height: () => 0 }, dt = 1 / 60, run = (v, t, c, f) => { for (let i = 0; i < t * 60; i++) { v.step(dt, typeof c === 'function' ? c(i * dt) : c); if (f && f(i * dt)) return i * dt; } return t; };
const K = { thr: 0, brk: 0, steer: 0 };
for (const [id, spec] of Object.entries(CARS)) {
  const v = new Vehicle(spec.phys, flat); run(v, 1, K); assert(Math.abs(v.p[1] - v.s.cgH) < .06, id + ' altura de reposo ' + (v.p[1] - v.s.cgH)); assert(Math.abs(v.speed) < .05, id + ' se mueve parado');
  const t = run(v, 40, { ...K, thr: 1 }, () => v.speed > 27.78); run(v, 60, { ...K, thr: 1 }); const top = v.speed * 3.6; let y = v.p[2];
  const w = new Vehicle(spec.phys, flat); run(w, 60, { ...K, thr: 1 }, () => w.speed > 27.78 || false); const vi = w.speed, x0 = w.p[0]; run(w, 12, { ...K, brk: 1 }, () => w.speed < .4); const bd = (w.p[0] - x0) * (27.78 / vi) ** 2;
  const c = new Vehicle(spec.phys, flat); let mx = 0, up = 1; run(c, 12, t => ({ thr: c.speed < 16 ? .6 : 0, brk: 0, steer: t > 5 ? 1 : 0 }), t => { if (t > 7) mx = Math.max(mx, Math.abs(c.o[1] * c.speed)); up = Math.min(up, c.up[1]); });
  console.log(id.padEnd(9), '0-100', t.toFixed(1), 's  punta', top.toFixed(0), 'km/h  100-0', bd.toFixed(1), 'm  lateral', (mx / 9.81).toFixed(2), 'g  desvío', y.toFixed(2), 'up', up.toFixed(3));
  assert(t > 2.5 && t < (id === 'guagua' ? 35 : 15) && bd > 30 && bd < 62 && up > .9 && Math.abs(y) < 1);
  // giro a la derecha => +z cuando mira a +x
  const g = new Vehicle(spec.phys, flat); run(g, 3, { ...K, thr: .5 }); run(g, 1.2, { ...K, thr: .3, steer: 1 }); assert(g.p[2] > .2 && g.yaw > 0, 'giro a derechas');
}
{ // muro frontal a 60 km/h: no atraviesa, rebota poco
  const W = { height: () => 0, eachWall: (x, z, r, f) => f(20, 50, 20, -50) }; const v = new Vehicle(CARS.compacto.phys, W); run(v, .5, K); v.v[0] = 16.7; v.w.forEach(w => w.om = 16.7 / v.s.R); let hit = 0; v.onHit = h => hit = Math.max(hit, h.vn); run(v, 2.5, K);
  console.log('muro: x final', v.p[0].toFixed(2), 'impacto', hit.toFixed(1), 'm/s, up', v.up[1].toFixed(2)); assert(v.p[0] < 18.2 && hit > 14 && v.up[1] > .9 && Math.abs(v.v[0]) < 5);
}
{ // conservación del momento lineal coche-coche
  const v = new Vehicle(CARS.compacto.phys, flat); run(v, .5, K); v.v = [15, 0, 0]; const s = new Slab(v.p[0] + 4, .5, 0, 0, 0, 1400, 4.3, 1.8), p0 = v.s.mass * 15; const c = boxHit(v.hull(), s.hull()); assert(c); v.hit(c[0], c[1], c[2], c[3], c[4], s); const p1 = v.s.mass * v.v[0] + s.m * s.vx, pz = v.s.mass * v.v[2] + s.m * s.vz; console.log('momento', p0.toFixed(0), p1.toFixed(0), pz.toFixed(1), 'giro', s.w.toFixed(2)); assert(Math.abs(p0 - p1) < 1 && Math.abs(pz) < 1 && s.vx > 4);
}
{ const a = new Slab(0, 0, 0, 10, 0, 1300, 4, 1.8), b = new Slab(3.8, .4, 0, 0, 0, 1300, 4, 1.8), e0 = 10 * 10; slabHit(a, b); assert(Math.abs(a.vx + b.vx - 10) < 1e-6 && a.vx ** 2 + b.vx ** 2 <= e0); for (let i = 0; i < 300; i++) b.step(dt); assert(b.still > 0, 'se detiene'); }
{ // pendiente del 15 %: el freno de mano aguanta
  const W = { height: x => x * .15 }; const v = new Vehicle(CARS.compacto.phys, W); run(v, 1, { ...K, hb: 1 }); const x = v.p[0]; run(v, 4, { ...K, hb: 1 }); console.log('cuesta 15 %: deriva', (v.p[0] - x).toFixed(3), 'm'); assert(Math.abs(v.p[0] - x) < .3); }
console.log('OK');
