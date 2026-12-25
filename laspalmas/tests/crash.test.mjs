// Barrido de choques: ninguna combinación razonable debe lanzar el coche por los aires, volcarlo sin motivo ni producir NaN.
import { Vehicle, Slab, boxHit } from '../js/vehicle.js'; import { CARS } from '../js/cars.js';
let bad = 0, n = 0, worst = { up: 1 }, hi = { y: 0 };
for (const id in CARS) for (const kmh of [30, 60, 100, 150]) for (const off of [0, .5, .85]) for (const kind of ['poste', 'muro', 'esquina', 'coche', 'bordillo']) for (const hb of [0, 1]) {
  const W = { height: (x, z) => kind === 'bordillo' && x > 40 && z > -8 && x < 60 ? .15 : 0 }; if (kind === 'poste') W.eachPole = (x, z, r, f) => f(40, off, .2); if (kind === 'muro') W.eachWall = (x, z, r, f) => f(40 + off * 30, 60, 40 - off * 30, -60); if (kind === 'esquina') W.eachWall = (x, z, r, f) => { f(40, 30, 40, off); f(40, off, 70, off); };
  const v = new Vehicle(CARS[id].phys, W); v.reset(0, 0, 0, 0); const s = kmh / 3.6; v.v = [s, 0, 0]; for (const w of v.w) w.om = s / v.s.R; v.gear = 3; const c = kind === 'coche' ? new Slab(40, off * 1.4, off * 2, 0, 0, 1300, 4.3, 1.8) : null; let mu = 1, my = 0;
  for (let i = 0; i < 60 * 5; i++) { v.step(1 / 60, { thr: 0, brk: 0, steer: kind === 'bordillo' ? .4 : 0, hb: hb && i > 20 ? 1 : 0 }); if (c) { c.step(1 / 60, null); const q = boxHit(v.hull(), c.hull()); if (q) v.hit(...q, c); } mu = Math.min(mu, v.up[1]); my = Math.max(my, v.p[1] - v.s.cgH); if (!v.p.every(Number.isFinite)) { mu = -9; break; } }
  n++; if (mu < worst.up) worst = { up: +mu.toFixed(2), id, kmh, off, kind, hb }; if (my > hi.y) hi = { y: +my.toFixed(2), id, kmh, off, kind, hb }; const rest = Math.hypot(...v.v); if (mu < .35 || my > 1.6 || rest > s + 1) { bad++; if (bad < 14) console.log('✗', id, kmh, off, kind, hb, 'up', mu.toFixed(2), 'alto', my.toFixed(2), 'v', rest.toFixed(1)); }
}
console.log(`${n} choques, ${bad} anómalos`, worst, hi); process.exit(bad ? 1 : 0);
