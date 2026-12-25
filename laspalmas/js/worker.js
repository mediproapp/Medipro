// Genera la geometría de la ciudad fuera del hilo principal.
import earcut from '../vendor/earcut.js';
let G, B, R, TR, H, TILE, CELL, X0, Z0, NX, NZ, eIdx = new Map(), cross = new Map();
const k = (x, z) => x + ',' + z;
const uh = (a, b, c) => { let x = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2246822519 | 0)) >>> 0; x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0; return (x ^ (x >>> 16)) >>> 0; };
export const rh = (a, b, c) => (uh((a | 0) + 4096, (b | 0) + 4096, (c | 0) + 4096) & 65535) / 65535;

function height(x, z) {
  const u = Math.min(NX - 1.001, Math.max(0, (x - X0) / CELL)), v = Math.min(NZ - 1.001, Math.max(0, (z - Z0) / CELL)), i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * NX + i;
  return f + g <= 1 ? H[o] + (H[o + 1] - H[o]) * f + (H[o + NX] - H[o]) * g : H[o + NX + 1] + (H[o + NX] - H[o + NX + 1]) * (1 - f) + (H[o + 1] - H[o + NX + 1]) * (1 - g);
}
function gnorm(x, z) {
  const e = 7, dx = height(x + e, z) - height(x - e, z), dz = height(x, z + e) - height(x, z - e), l = Math.hypot(dx, 2 * e, dz); return [-dx / l, 2 * e / l, -dz / l];
}
// ---------- acumulador de vértices ----------
class Buf {
  constructor() { this.p = []; this.n = []; this.a = []; this.u = []; this.c = []; }
  v(x, y, z, n, a, u, w, c) { this.p.push(x, y, z); this.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); this.a.push(a[0], a[1], a[2], a[3]); if (u !== undefined) this.u.push(u, w); if (c) this.c.push(c[0], c[1], c[2], c[3] ?? 255); }
  out(tr) { const o = { p: new Float32Array(this.p), n: new Int8Array(this.n), a: new Uint8Array(this.a) }; if (this.u.length) o.u = new Float32Array(this.u); if (this.c.length) o.c = new Uint8Array(this.c); for (const q in o) tr.push(o[q].buffer); return o; }
}
// ---------- drapeado exacto sobre la malla del terreno ----------
function clip(poly, a, b, c) {      // conserva a*x+b*z<=c
  const o = []; let P = poly[poly.length - 1], dp = a * P[0] + b * P[1] - c;
  for (const Q of poly) { const dq = a * Q[0] + b * Q[1] - c; if ((dp < 0) !== (dq < 0) && dp !== dq) { const t = dp / (dp - dq); o.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); } if (dq <= 0) o.push(Q); P = Q; dp = dq; }
  return o;
}
function drape(poly, cb) {          // poly convexo en coordenadas de mundo
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const i0 = Math.floor((x0 - X0) / CELL + 1e-6), i1 = Math.ceil((x1 - X0) / CELL - 1e-6), j0 = Math.floor((z0 - Z0) / CELL + 1e-6), j1 = Math.ceil((z1 - Z0) / CELL - 1e-6);
  for (let i = i0; i < Math.max(i1, i0 + 1); i++) {
    const cx = X0 + i * CELL; let col = poly; if (x0 < cx) col = clip(col, -1, 0, -cx); if (x1 > cx + CELL && col.length) col = clip(col, 1, 0, cx + CELL); if (col.length < 3) continue;
    for (let j = j0; j < Math.max(j1, j0 + 1); j++) {
      const cz = Z0 + j * CELL; let q = col; if (z0 < cz) q = clip(q, 0, -1, -cz); if (z1 > cz + CELL && q.length) q = clip(q, 0, 1, cz + CELL); if (q.length < 3) continue;
      const s = cx + cz + CELL, a = clip(q, 1, 1, s), b = clip(q, -1, -1, -s); if (a.length > 2) cb(a); if (b.length > 2) cb(b);
    }
  }
}
function decode(ring, ox, oz) { const o = new Array(ring.length / 2); let x = 0, z = 0; for (let i = 0; i < ring.length; i += 2) { x += ring[i]; z += ring[i + 1]; o[i / 2] = [ox + x / 10, oz + z / 10]; } return o; }
const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
function tris(rings) {
  const f = [], h = []; rings.forEach((r, i) => { if (i) h.push(f.length / 2); for (const p of r) f.push(p[0], p[1]); });
  const t = earcut(f, h, 2), o = []; for (let i = 0; i < t.length; i += 3) o.push([[f[t[i] * 2], f[t[i] * 2 + 1]], [f[t[i + 1] * 2], f[t[i + 1] * 2 + 1]], [f[t[i + 2] * 2], f[t[i + 2] * 2 + 1]]]); return o;
}
function splitSeg(a, b) {           // corta por las aristas del terreno
  const t = [0, 1], d = [b[0] - a[0], b[1] - a[1]];
  const f = (p, dp, o) => { if (Math.abs(dp) < 1e-6) return; const lo = Math.min(p, p + dp), hi = Math.max(p, p + dp); for (let n = Math.ceil((lo - o) / CELL); n * CELL + o < hi; n++) { const q = (n * CELL + o - p) / dp; if (q > .002 && q < .998) t.push(q); } };
  f(a[0], d[0], X0); f(a[1], d[1], Z0); f(a[0] + a[1], d[0] + d[1], X0 + Z0); t.sort((x, y) => x - y); return t.map(q => [a[0] + d[0] * q, a[1] + d[1] * q]);
}
const MAT = { r: [2, 0], s: [3, 1], q: [8, 1], z: [4, 1], p: [10, 2], w: [0, 3], g: [6, 1], a: [5, 1], l: [8, 1], e: [7, 1] };

function tile(tx, tz) {
  const g = G[k(tx, tz)], ox = tx * TILE, oz = tz * TILE, gr = new Buf(), mk = new Buf(), tr = [], M = 480, mask = new Uint8Array(M * M);
  if (g) {
    for (const m in MAT) for (const rr of g[m] || []) {
      const [lay, ty] = MAT[m], rings = rr.map(r => decode(r, ox, oz)), up = m === 'r' ? 0 : m === 'w' ? .06 : .15, at = [lay, ty, m === 'z' && rh(tx, tz, 3) < .35 ? 1 : 0, m === 'p' ? Math.floor(Math.abs(Math.sin(Math.round(rings[0].reduce((a, q) => a + q[0] + q[1] * 3, 0) / rings[0].length / 25) * 12.9) * 4375.85) % 1 * 255) : 0];
      for (const t of tris(rings)) drape(t, q => {
        const pr = q.map(p => [p[0] - ox, height(p[0], p[1]) + up, p[1] - oz, gnorm(p[0], p[1])]);
        for (let i = 1; i < pr.length - 1; i++) { // orientación hacia arriba
          const [a, b, c] = [pr[0], pr[i], pr[i + 1]], s = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]); if (Math.abs(s) < 1e-4) continue;
          for (const v of s < 0 ? [a, b, c] : [a, c, b]) gr.v(v[0], v[1], v[2], v[3], at);
        }
      });
      // máscara a 0,5 m para la física: 1 calzada, 2 tierra, 0 mar
      for (let j = 0; j < M; j++) { const z = oz + (j + .5) * .5, xs = []; for (const r of rings) for (let i = 0, n = r.length - 1; i < r.length; n = i++) { const A = r[n], C = r[i]; if ((A[1] > z) !== (C[1] > z)) xs.push(A[0] + (z - A[1]) / (C[1] - A[1]) * (C[0] - A[0])); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.max(0, Math.ceil((xs[i] - ox) * 2 - .5)), b = Math.min(M - 1, Math.floor((xs[i + 1] - ox) * 2 - .5)); for (let q = a; q <= b; q++) mask[j * M + q] = m === 'r' ? 1 : 2; } }
      if (m === 'r') {
        rings.forEach((r, ri) => {
          const s = (area(r) > 0 ? 1 : -1) * (ri ? -1 : 1);
          for (let i = 0; i < r.length; i++) {
            const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue;
            const e = .06, on = (p, q, o) => Math.abs(p - o) < e && Math.abs(q - o) < e; if (on(a[0], b[0], ox) || on(a[0], b[0], ox + TILE) || on(a[1], b[1], oz) || on(a[1], b[1], oz + TILE)) continue;
            const nx = (b[1] - a[1]) / L * s, nz = -(b[0] - a[0]) / L * s, pt = splitSeg(a, b), at = [8, 4, 0, 0];
            for (let q = 0; q < pt.length - 1; q++) {
              const P = pt[q], Q = pt[q + 1], y0 = height(...P), y1 = height(...Q), W = .17, f = (x, y, z, n) => gr.v(x - ox, y, z - oz, n, at), n = [-nx, 0, -nz], u = [0, 1, 0];
              const A = [P[0], y0 - .02, P[1]], Bq = [Q[0], y1 - .02, Q[1]], C = [Q[0], y1 + .165, Q[1]], D = [P[0], y0 + .165, P[1]], E = [Q[0] + nx * W, height(Q[0] + nx * W, Q[1] + nz * W) + .16, Q[1] + nz * W], F = [P[0] + nx * W, height(P[0] + nx * W, P[1] + nz * W) + .16, P[1] + nz * W];
              const quad = (a, b, c, d, n) => { for (const v of s > 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) f(...v, n); };
              quad(A, Bq, C, D, n); quad(D, C, E, F, u);
            }
          }
        });
      }
    }
    for (const c of g.c || []) { // muro y escollera de costa
      const l = decode(c, ox, oz);
      for (let i = 0; i < l.length - 1; i++) { const pt = splitSeg(l[i], l[i + 1]); for (let q = 0; q < pt.length - 1; q++) { const P = pt[q], Q = pt[q + 1], L = Math.hypot(Q[0] - P[0], Q[1] - P[1]) + 1e-6, n = [(Q[1] - P[1]) / L, 0, -(Q[0] - P[0]) / L], y0 = height(...P) + .15, y1 = height(...Q) + .15, f = (p, y) => gr.v(p[0] - ox, y, p[1] - oz, n, [y0 > 2 ? 1 : 5, 5, 0, 0]); f(P, y0); f(Q, y1); f(Q, -5); f(P, y0); f(Q, -5); f(P, -5); } }
    }
  }
  if (g) for (const c of g.y || []) { // carril bici rojo con sus dos líneas blancas
    const l = decode(c, ox, oz), at_ = (p) => mask[Math.min(479, Math.max(0, Math.floor((p[1] - oz) * 2))) * 480 + Math.min(479, Math.max(0, Math.floor((p[0] - ox) * 2)))] === 1 ? .008 : .158;
    for (let i = 0; i < l.length - 1; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue; const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, n = Math.max(1, Math.round(L / 3)); for (let q = 0; q < n; q++) { const P = [a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n], Q = [a[0] + (b[0] - a[0]) * (q + 1) / n, a[1] + (b[1] - a[1]) * (q + 1) / n], up = at_([(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2]); for (const [o0, o1, col, dy] of [[-1.05, 1.05, 2, 0], [-1.05, -.95, 0, .004], [.95, 1.05, 0, .004]]) { const c4 = [[P[0] + nx * o0, P[1] + nz * o0], [Q[0] + nx * o0, Q[1] + nz * o0], [Q[0] + nx * o1, Q[1] + nz * o1], [P[0] + nx * o1, P[1] + nz * o1]], s = (c4[1][0] - c4[0][0]) * (c4[2][1] - c4[0][1]) - (c4[1][1] - c4[0][1]) * (c4[2][0] - c4[0][0]); drape(s < 0 ? c4 : c4.reverse(), t => { for (let j = 1; j < t.length - 1; j++) for (const p of [t[0], t[j], t[j + 1]]) mk.v(p[0] - ox, height(p[0], p[1]) + up + dy, p[1] - oz, [0, 1, 0], [col, 0, 0, 0]); }); } } } }
  marks(tx, tz, ox, oz, mk);
  const segs = []; for (let x = tx - 1; x <= tx + 1; x++) for (let z = tz - 1; z <= tz + 1; z++) for (const b of B[k(x, z)] || []) { const r = decode(b[3], x * TILE, z * TILE); for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; if (Math.min(p[0], q[0]) < ox + TILE && Math.max(p[0], q[0]) >= ox && Math.min(p[1], q[1]) < oz + TILE && Math.max(p[1], q[1]) >= oz && b[2][i] !== '2') segs.push(p[0], p[1], q[0], q[1]); } }
  const det = new Buf(); parapets(tx, tz, ox, oz, det, mask, segs); if (g) barriers(g.v || [], ox, oz, det, segs); for (const b of B[k(tx, tz)] || []) details(b, ox, oz, det);
  const S = new Float32Array(segs); tr.push(S.buffer, mask.buffer);
  postMessage({ t: 'tile', tx, tz, ground: gr.out(tr), marks: mk.out(tr), det: det.out(tr), segs: S, mask }, tr);
}
// ---------- muros, vallas y setos reales (OSM) ----------
const WC = [[236, 230, 214], [226, 214, 188], [214, 196, 160], [240, 238, 232], [206, 198, 184], [222, 190, 150]];
function barriers(V, ox, oz, o, segs) {
  for (const [ty, h10, c] of V) { const l = decode(c, ox, oz), H = h10 / 10, w = ty === 2 ? .35 : ty === 0 || ty === 3 ? .13 : .02, j = uh(c[0] + ox, c[1] + oz, 7), W = ty === 2 ? [38, 62, 24, 255] : ty === 3 ? [118, 110, 100, 255] : ty === 0 ? [...WC[j % 6], 255] : [52, 58, 56, 255], id = ty === 3 ? 7 : ty === 2 ? 8 : ty === 1 ? 1 : ty === 4 ? 9 : 0;
    for (let i = 0; i < l.length - 1; i++) { const pt = splitSeg(l[i], l[i + 1]); segs.push(...l[i], ...l[i + 1]); let u0 = 0; for (let q = 0; q < pt.length - 1; q++) { const p = pt[q], r = pt[q + 1], L = Math.hypot(r[0] - p[0], r[1] - p[1]); if (L < .02) continue; const n = [-(r[1] - p[1]) / L, (r[0] - p[0]) / L], y0 = height(...p) + .1, y1 = height(...r) + .1, P = (a, y, z) => [a[0] + n[0] * z - ox, y, a[1] + n[1] * z - oz], Q = (a, b, c, d, nn, v0 = 0, v1 = H) => { const v = [a, b, c, d], uv = [[u0, v0], [u0 + L, v0], [u0 + L, v1], [u0, v1]]; for (const k of [0, 1, 2, 0, 2, 3]) o.v(...v[k], nn, [id, 0, 0, 0], ...uv[k], W); };
      if (w < .05) { const b = ty === 1 ? .3 : 0; Q(P(p, y0 + b, 0), P(r, y1 + b, 0), P(r, y1 + H, 0), P(p, y0 + H, 0), [n[0], 0, n[1]], 0, 1); if (b) { const wd = [214, 206, 190, 255], z = .11, B2 = (a, b, c, d, nn) => { const v = [a, b, c, d]; for (const k of [0, 1, 2, 0, 2, 3]) o.v(...v[k], nn, [0, 0, 0, 0], 0, 0, wd); }; for (const s of [1, -1]) B2(P(p, y0 - .3, z * s), P(r, y1 - .3, z * s), P(r, y1 + .32, z * s), P(p, y0 + .32, z * s), [n[0] * s, 0, n[1] * s]); B2(P(p, y0 + .32, -z), P(r, y1 + .32, -z), P(r, y1 + .32, z), P(p, y0 + .32, z), [0, 1, 0]); } }
      else { for (const s of [1, -1]) Q(P(p, y0 - .3, w * s), P(r, y1 - .3, w * s), P(r, y1 + H, w * s), P(p, y0 + H, w * s), [n[0] * s, 0, n[1] * s]); Q(P(p, y0 + H, -w), P(r, y1 + H, -w), P(r, y1 + H, w), P(p, y0 + H, w), [0, 1, 0]); for (const [a, y, s] of [[p, y0, -1], [r, y1, 1]]) Q(P(a, y - .3, -w), P(a, y - .3, w), P(a, y + H, w), P(a, y + H, -w), [(r[0] - p[0]) / L * s, 0, (r[1] - p[1]) / L * s]); }
      u0 += L; } } }
}
// ---------- petos blancos de la Avenida Marítima y las autovías ----------
function parapets(tx, tz, ox, oz, o, mask, segs) {
  const L = [...(eIdx.get(k(tx, tz)) || [])].map(i => R.edges[i]), slow = L.filter(e => e.cl > 1 && !(e.fl & 3)), W = [240, 238, 230, 255], kind = (x, z) => { const i = Math.floor((x - ox) * 2), j = Math.floor((z - oz) * 2); return i < 0 || j < 0 || i > 479 || j > 479 ? -1 : mask[j * 480 + i]; };
  const wall = []; for (let i = 0; i < segs.length; i += 4) wall.push([(segs[i] + segs[i + 2]) / 2, (segs[i + 1] + segs[i + 3]) / 2]);
  const dE = (e, x, z) => { let m = 1e9; for (let i = 0; i < e.p.length - 1; i++) { const a = e.p[i], b = e.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };
  for (const e of L) { if (e.cl > 1 || e.fl & 3 || !e.ow) continue; for (const s of [-1, 1]) for (let t = 0; t < e.L - .5; t += 4) { const a = at(e, t), b = at(e, Math.min(e.L, t + 4)), f = s * (e.w / 2 + .42), p = off2(a, f), q = off2(b, f), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; if (Math.floor(mx / TILE) !== tx || Math.floor(mz / TILE) !== tz) continue; if (kind(...p) === 1 || kind(...q) === 1 || kind(mx, mz) === 1 || slow.some(x => dE(x, mx, mz) < x.w / 2 + (s > 0 ? 13 : 5)) || s > 0 && wall.some(w => Math.hypot(w[0] - mx, w[1] - mz) < 17)) continue;
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < .3) continue; const u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], n = [-u[1], u[0]], P = (x, h, z) => { const X = p[0] + u[0] * x + n[0] * z, Z = p[1] + u[1] * x + n[1] * z; return [X - ox, height(X, Z) + h, Z - oz]; }, H = .62, w = .16; const Q = (a, b, c, d, nn) => { const uv = [[0, 0], [l, 0], [l, 1], [0, 1]], v = [a, b, c, d]; for (const i of [0, 1, 2, 0, 2, 3]) o.v(...v[i], nn, [0, 0, 0, 0], ...uv[i], W); };
    Q(P(0, -.1, w), P(l, -.1, w), P(l, H, w), P(0, H, w), [n[0], 0, n[1]]); Q(P(0, -.1, -w), P(l, -.1, -w), P(l, H, -w), P(0, H, -w), [-n[0], 0, -n[1]]); Q(P(0, H, -w), P(l, H, -w), P(l, H, w), P(0, H, w), [0, 1, 0]); segs.push(...p, ...q); } }
}
// ---------- marcas viales ----------
function marks(tx, tz, ox, oz, mk) {
  const quad = (c, col) => { let mx = 0, mz = 0; for (const p of c) { mx += p[0] / 4; mz += p[1] / 4; } if (Math.floor(mx / TILE) !== tx || Math.floor(mz / TILE) !== tz) return;
    const s = (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[2][0] - c[0][0]), P = s < 0 ? c : [c[3], c[2], c[1], c[0]];
    drape(P, q => { for (let i = 1; i < q.length - 1; i++) for (const p of [q[0], q[i], q[i + 1]]) mk.v(p[0] - ox, height(p[0], p[1]) + .012, p[1] - oz, [0, 1, 0], [col, 0, 0, 0]); }); };
  for (const id of eIdx.get(k(tx, tz)) || []) {
    const e = R.edges[id]; if (e.fl & 3) continue; const L = e.L, a = e.ta, b = L - e.tb, zs = cross.get(id) || [];
    const strip = (s0, s1, off, w, col) => { let s = Math.max(s0, 0); const end = Math.min(s1, L); while (s < end - .02) { const [i, t] = loc(e, s), nx = Math.min(end, e.s[i + 1] > s + .01 ? e.s[i + 1] : s + .5), p = at(e, s), q = at(e, nx); const j = (P, o) => [P[0] + P[3] * o, P[1] - P[2] * o * -1]; quad([off2(p, off - w / 2), off2(q, off - w / 2), off2(q, off + w / 2), off2(p, off + w / 2)], col); s = nx; } };
    const dash = (off, on, gap, w, col) => { for (let s = a + 1; s < b - .5; s += on + gap) { if (zs.some(z => Math.abs(z - s) < 4)) continue; strip(s, Math.min(s + on, b), off, w, col); } };
    const free = (off, w, col) => { let s = a; for (const z of zs) { if (z - 2.6 > s) strip(s, z - 2.6, off, w, col); s = Math.max(s, z + 2.6); } if (s < b) strip(s, b, off, w, col); };
    const hw = e.w / 2, pr = e.pk & 1 ? 2.05 : 0, pl = e.pk & 2 ? 2.05 : 0, dr0 = -hw + pl, dr1 = hw - pr, ln = e.ln, lw = (dr1 - dr0) / ln, blue = rh(e.nm, 5, 1) < .4 && e.cl < 7;
    if (e.cl < 8) {
      if (e.ow) for (let i = 1; i < ln; i++) dash(dr0 + lw * i, e.cl < 2 ? 5 : 2, e.cl < 2 ? 9 : 4, .12, 0);
      else if (e.w > 5.4) { const m = dr0 + lw * ln / 2; if (e.cl < 4 && ln > 2) { free(m - .1, .1, 0); free(m + .1, .1, 0); } else dash(m, 2.2, 3.5, .11, 0); for (let i = 1; i < ln; i++) if (i !== ln / 2) dash(dr0 + lw * i, 2, 4, .11, 0); }
      if (e.cl < 2) { strip(0, L, -hw + .3, .15, 0); strip(0, L, hw - .3, .15, 0); }
      if (pr) { free(dr1, .1, blue ? 1 : 0); for (let s = a + 2; s < b - 1; s += 5.2) if (!zs.some(z => Math.abs(z - s) < 4.5)) strip(s, s + .1, dr1 + 1, 2, blue ? 1 : 0); }
      if (pl) { free(dr0, .1, blue ? 1 : 0); for (let s = a + 2; s < b - 1; s += 5.2) if (!zs.some(z => Math.abs(z - s) < 4.5)) strip(s, s + .1, dr0 - 1, 2, blue ? 1 : 0); }
    }
    for (const z of zs) { const n = Math.floor((e.w - .5) / 1); for (let i = 0; i < n; i++) strip(z - 1.9, z + 1.9, -n / 2 + i + .5, .5, 0); if (e.w > 5) { strip(z - 3.1, z - 2.7, e.ow ? (dr0 + dr1) / 2 : (dr1 + dr0) / 2 + (dr1 - dr0) / 4, e.ow ? dr1 - dr0 - .3 : (dr1 - dr0) / 2 - .3, 0); if (!e.ow) strip(z + 2.7, z + 3.1, (dr1 + dr0) / 2 - (dr1 - dr0) / 4, (dr1 - dr0) / 2 - .3, 0); } }
    if (b - a > 26 && e.cl < 7) { // flechas
      const ar = (s, off, d) => { const p = at(e, s), F = (u, w) => [p[0] + p[2] * u * d + p[3] * -1 * (w * d + off) * 1, p[1] + p[3] * u * d + p[2] * (w * d + off)]; quad([F(-1.6, -.08), F(.5, -.08), F(.5, .08), F(-1.6, .08)], 0); quad([F(.5, -.38), F(1.7, -.01), F(1.7, .01), F(.5, .38)], 0); };
      const n2 = e.ow ? ln : ln / 2; for (let i = 0; i < n2; i++) ar(b - 11, dr1 - lw * (i + .5), 1); if (!e.ow) for (let i = 0; i < n2; i++) ar(a + 11, dr0 + lw * (i + .5), -1);
    }
  }
}
const off2 = (p, o) => [p[0] - p[3] * o, p[1] + p[2] * o];      // o>0: derecha del sentido de marcha
function loc(e, s) { let i = 0; while (i < e.s.length - 2 && e.s[i + 1] <= s) i++; return [i, (s - e.s[i]) / (e.s[i + 1] - e.s[i] || 1)]; }
function at(e, s) { const [i, t] = loc(e, s), a = e.p[i], b = e.p[i + 1], l = e.s[i + 1] - e.s[i] || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, dx, dz]; }

// ---------- edificios ----------
const PAL = {
  h: [[238, 232, 218], [240, 236, 226], [236, 222, 190], [226, 200, 150], [214, 178, 122], [206, 150, 122], [178, 104, 84], [232, 214, 176], [200, 206, 200], [226, 196, 176], [240, 228, 196], [244, 240, 230], [206, 186, 150], [190, 204, 206]],
  c: [[244, 242, 236], [240, 236, 222], [236, 228, 208], [230, 214, 178], [226, 198, 150], [212, 168, 122], [204, 214, 216], [176, 194, 202], [206, 216, 196], [226, 204, 190], [198, 132, 108], [246, 242, 230], [230, 224, 214], [216, 206, 194], [242, 240, 236], [220, 212, 198], [238, 220, 170], [212, 188, 168]],
  a: [[236, 232, 222], [226, 216, 196], [214, 200, 176], [198, 192, 184], [240, 238, 232], [222, 198, 164], [196, 164, 134], [208, 214, 214], [186, 178, 168], [232, 222, 206], [178, 128, 100], [224, 214, 190]],
  m: [[226, 228, 228], [206, 208, 208], [236, 236, 232], [186, 192, 196], [214, 204, 190]], i: [[206, 206, 202], [184, 190, 194], [214, 206, 190], [150, 168, 184], [196, 186, 172]], s: [[214, 206, 188], [198, 186, 162]], t: [[212, 206, 190], [226, 214, 188], [206, 176, 146], [222, 222, 216]]
};
const PS = ['h', 'h', 'a', 'm', 'c', 'i', 'm', 't', 's', 'c', 'm'];
const seedOf = b => uh(b[0], b[3][0] + 9999, b[3][1] + 9999);
export const BAY = [2.7, 2.5, 3.2, 3.0, 3.0, 6, 1.8, 3.0, 4.5, 3.3, 1.5], GHT = [4.2, 4.4, 3.9, 4.6, 3.4, 5, 4.4, 3.4, 8, 3.4, 4.6];
const floorsOf = (h, st) => { const g = Math.min(GHT[st], h - .9); return 1 + Math.max(0, Math.round((h - .9 - g) / (st === 0 || st === 1 ? 4 : 3.15))); };
function info(b, ox, oz) {
  const r = decode(b[3], ox, oz), s = seedOf(b), h = b[0] / 10, st = b[1], fl = floorsOf(h, st), p = PAL[PS[st]] || PAL.h, c = b[5] || p[(s >>> 8) % p.length], j = b[5] ? 0 : ((s >>> 16) % 21 - 10) * .7; let base = 1e9, lo = 1e9;
  for (let i = 0; i < r.length; i++) { const q = height(...r[i]); lo = Math.min(lo, q); if (b[2][i] === '1' || b[2][(i + r.length - 1) % r.length] === '1') base = Math.min(base, q); } if (base > 1e8) base = lo;
  return { r, h, st, fl, base: base + .12, lo, sd: s & 255, s2: (s >>> 20) & 255, c: [c[0] + j, c[1] + j, c[2] + j].map(v => Math.max(0, Math.min(255, v))) };
}
function buildChunk(cx, cz) {       // 2x2 teselas -> un único mesh
  const o = new Buf(), W = [], idx = [], ox = cx * TILE * 2, oz = cz * TILE * 2; let n = 0, top = 0;
  for (let x = cx * 2; x < cx * 2 + 2; x++) for (let z = cz * 2; z < cz * 2 + 2; z++) for (const b of B[k(x, z)] || []) {
    if (b[1] === 11) continue; const I = info(b, x * TILE, z * TILE), { r, h, st, fl, base } = I, y1 = base + h, y0 = Math.min(I.lo, base) - 1.2, C = [...I.c, I.s2]; top = Math.max(top, y1);
    for (let i = 0; i < r.length; i++) {
      const a = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < .05) continue; const nn = [(q[1] - a[1]) / L, 0, -(q[0] - a[0]) / L], at = [st, I.sd, +b[2][i], fl];
      for (const [p, y, u] of [[a, y0, 0], [q, y0, L], [q, y1, L], [a, y1, 0]]) { o.v(p[0] - ox, y, p[1] - oz, nn, at, u, y - base, C); W.push(L, h); }
      idx.push(n, n + 2, n + 1, n, n + 3, n + 2); n += 4;
    }
    const f = r.flat(), t = earcut(f), ry = y1 - (st === 5 ? .4 : st === 8 ? .5 : .9), at = [st, I.sd, 3, fl];
    for (const p of r) { o.v(p[0] - ox, ry, p[1] - oz, [0, 1, 0], at, p[0] - ox, p[1] - oz, C); W.push(10, h); }
    const [ax, az, bx, bz, qx, qz] = [t[0], t[1], t[2]].flatMap(i => r[i] || [0, 0]), up = (bx - ax) * (qz - az) - (bz - az) * (qx - ax) < 0;
    for (let i = 0; i < t.length; i += 3) up ? idx.push(n + t[i], n + t[i + 1], n + t[i + 2]) : idx.push(n + t[i], n + t[i + 2], n + t[i + 1]); n += r.length;
  }
  if (!n) return; const tr = [], g = o.out(tr); g.w = new Float32Array(W); g.i = new Uint32Array(idx); tr.push(g.w.buffer, g.i.buffer); postMessage({ t: 'chunk', cx, cz, g, top }, tr);
}
// ---------- detalles cercanos: balcones, toldos, azoteas ----------
function box(o, M, x0, x1, y0, y1, z0, z1, id, c, faces = 63) {   // M: origen, u, n  (local: x a lo largo, y arriba, z hacia fuera)
  const P = (x, y, z) => [M.o[0] + M.u[0] * x + M.n[0] * z, M.y + y, M.o[1] + M.u[1] * x + M.n[1] * z], U_ = [M.u[0], 0, M.u[1]], N_ = [M.n[0], 0, M.n[1]], neg = v => v.map(a => -a);
  const q = (a, b, c1, d, n, w, h) => { const uv = [[0, 0], [w, 0], [w, h], [0, h]], v = [a, b, c1, d]; const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c1[0] - a[0], c1[1] - a[1], c1[2] - a[2]], cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], ok = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0; for (const i of ok ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) o.v(v[i][0], v[i][1], v[i][2], n, [id, 0, 0, 0], uv[i][0], uv[i][1], c); };
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  if (faces & 1) q(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), N_, w, h);
  if (faces & 2) q(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), neg(U_), d, h);
  if (faces & 4) q(P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0), U_, d, h);
  if (faces & 8) q(P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1), [0, 1, 0], w, d);
  if (faces & 16) q(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), [0, -1, 0], w, d);
}
export const PB = [.24, .6, .62, 1, .3, 0, 0, .42, 0, .35, 0];
const AW = [[196, 40, 36], [34, 92, 60], [28, 66, 128], [222, 214, 196], [214, 140, 30], [110, 30, 40]];
function details(b, ox, oz, o) {
  if (b[1] === 11) return; const I = info(b, ox, oz), { r, h, st, fl, base, sd, s2, c } = I, C = [...c, s2];
  const gh = Math.min(GHT[st], h - .9), fh = fl > 1 ? (h - .9 - gh) / (fl - 1) : 3;
  for (let i = 0; i < r.length; i++) {
    if (b[2][i] !== '1') continue; const a = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 2.4) continue;
    const u = [(q[0] - a[0]) / L, (q[1] - a[1]) / L], M = { o: [a[0] - ox, a[1] - oz], u, n: [u[1], -u[0]], y: base }, nb = Math.max(1, Math.floor(L / BAY[st] + .35)), bw = L / nb, mode = s2 & 3;
    // cornisa y remate
    if (st < 3 || st === 9) box(o, M, 0, L, h - .95, h - .75, 0, st === 1 ? .3 : .16, 0, st < 2 ? [150, 148, 142, 255] : C, 25);
    if (st < 2) { // casco histórico: imposta entre plantas, guardapolvos y repisas de cantería
      const K = st ? [176, 172, 164, 255] : [128, 124, 116, 255], hw = .55, hh = st ? 1.35 : 1.25; if (fl > 1) box(o, M, 0, L, gh - .1, gh + .12, 0, .12, 0, K, 25);
      for (let x = 0; x < nb; x++) for (let f = 1; f < fl; f++) { const bl = rh(sd, x, 7) < PB[st], yc = gh + (f - 1) * fh + (bl ? 1.32 : 1.75), xc = (x + .5) * bw; box(o, M, xc - hw - .36, xc + hw + .36, yc + hh + .22, yc + hh + .38, 0, .26, 0, K, 31); if (!bl) box(o, M, xc - hw - .3, xc + hw + .3, yc - hh - .2, yc - hh - .05, 0, .2, 0, K, 31); }
    }
    if (fl > 1 && PB[st]) for (let x = 0; x < nb; x++) {
      if (rh(sd, x, 7) >= PB[st]) continue; const x0 = x * bw + bw * .1, x1 = (x + 1) * bw - bw * .1;
      for (let f = 1; f < fl; f++) {
        const y = gh + (f - 1) * fh; if (st < 2 && f > 1 && st === 0 && rh(sd, x, f) < .4) continue;
        if (st === 0) { // balcón canario de tea
          const w = [96, 56, 32, 255]; box(o, M, x0 - .15, x1 + .15, y - .22, y, 0, 1, 2, w); box(o, M, x0 - .15, x1 + .15, y, y + 1.05, .94, 1, 2, w); box(o, M, x0 - .15, x0 - .09, y, y + 1.05, 0, 1, 2, w); box(o, M, x1 + .09, x1 + .15, y, y + 1.05, 0, 1, 2, w);
          for (const px of [x0 - .12, (x0 + x1) / 2 - .05, x1 + .02]) box(o, M, px, px + .1, y + 1.05, y + 2.7, .88, .98, 2, w, 7); box(o, M, x0 - .3, x1 + .3, y + 2.7, y + 2.85, 0, 1.2, 3, [150, 78, 52, 255]);
        } else if (st === 1) { box(o, M, x0, x1, y - .16, y, 0, .8, 0, [168, 166, 160, 255]); box(o, M, x0, x1, y, y + 1, .77, .78, 1, [26, 28, 30, 255], 1); box(o, M, x0, x0 + .01, y, y + 1, 0, .78, 1, [26, 28, 30, 255], 2); box(o, M, x1 - .01, x1, y, y + 1, 0, .78, 1, [26, 28, 30, 255], 4); }
        else if (st === 3) { box(o, M, x * bw, (x + 1) * bw, y - .2, y, 0, 1.4, 0, C, 25); box(o, M, x * bw, (x + 1) * bw, y, y + 1.05, 1.34, 1.36, 4, [150, 176, 180, 255], 1); }
        else if (mode === 2 && st === 2) { // terraza cerrada de aluminio
          box(o, M, x0, x1, y - .12, y + .95, 0, 1.05, 0, C); box(o, M, x0, x1, y + .95, y + fh - .35, 0, 1.0, 4, [70, 84, 90, 255], 7); box(o, M, x0, x1, y + fh - .35, y + fh - .25, 0, 1.05, 0, C);
        } else { const bars = mode === 1 || st === 9 && mode & 1, d = 1.05; box(o, M, x0, x1, y - .16, y, 0, d, 0, C); const col = bars ? [44, 46, 48, 255] : C, id = bars ? 1 : 0, t = bars ? .01 : .1; box(o, M, x0, x1, y, y + 1, d - t, d, id, col, bars ? 1 : 63); box(o, M, x0, x0 + t, y, y + 1, 0, d, id, col, bars ? 2 : 14); box(o, M, x1 - t, x1, y, y + 1, 0, d, id, col, bars ? 4 : 14); }
      }
    }
    if (st === 2 || st === 7 || st === 4) for (let x = 0; x < nb; x++) for (let f = 1; f < fl; f++) if (rh(sd + x, f, 21) < .07) { const y = gh + (f - 1) * fh + .15, xx = (x + .5) * bw + bw * .33; box(o, M, xx - .4, xx + .4, y, y + .55, .05, .38, 5, [222, 222, 218, 255]); }
    // toldos en los bajos comerciales
    if ((st === 2 || st === 1) && L > 4) for (let x = 0; x < Math.max(1, Math.floor(L / 4.2)); x++) if (rh(sd, x, 33) < .28) { const w = L / Math.max(1, Math.floor(L / 4.2)), cc = AW[(sd + x) % 6], x0 = x * w + .3, x1 = (x + 1) * w - .3, y = 2.95, P = (X, Y, Z) => [M.o[0] + u[0] * X + M.n[0] * Z, base + Y, M.o[1] + u[1] * X + M.n[1] * Z], v = [P(x0, y, .02), P(x1, y, .02), P(x1, y - .55, 1.3), P(x0, y - .55, 1.3)], n = [M.n[0] * .4, .9, M.n[1] * .4], uv = [[0, 0], [x1 - x0, 0], [x1 - x0, 1], [0, 1]]; for (const t of [0, 1, 2, 0, 2, 3]) o.v(...v[t], n, [6, 0, 0, 0], ...uv[t], [...cc, 255]); box(o, M, x0, x1, y - .77, y - .55, 1.29, 1.31, 6, [...cc, 255], 1); }
  }
  // azotea: casetón, depósitos de agua, antenas, tendederos
  if (st !== 5 && st !== 8 && Math.abs(area(r)) > 45) {
    let x = 0, z = 0; for (const p of r) { x += p[0] / r.length; z += p[1] / r.length; } const e = [r[1][0] - r[0][0], r[1][1] - r[0][1]], l = Math.hypot(...e) || 1, u = [e[0] / l, e[1] / l], M = { o: [x - ox, z - oz], u, n: [u[1], -u[0]], y: base + h - .9 };
    let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) ins = !ins; if (!ins) return;
    box(o, M, -1.6, 1.4, 0, 2.6, -1.3, 1.5, 0, C, 47); if (sd % 3) { const t = sd % 2 ? [38, 60, 96, 255] : [210, 208, 202, 255]; box(o, M, 1.7, 2.8, .2, 1.5, -.6, .5, 5, t); if (fl > 3) box(o, M, 1.7, 2.8, .2, 1.5, .8, 1.9, 5, t); }
    if (sd % 4 === 1) { box(o, M, -.03, .03, 2.6, 5.2, 0, .06, 5, [120, 120, 120, 255], 7); box(o, M, -.7, .7, 4.7, 4.74, 0, .04, 5, [130, 130, 130, 255], 9); box(o, M, -.5, .5, 5, 5.04, 0, .04, 5, [130, 130, 130, 255], 9); }
  }
}
// ---------- viaductos ----------
function decks() {
  const o = new Buf(), D = [];
  R.edges.forEach((e, id) => { if (!(e.fl & 1)) return; const h0 = height(...e.p[0]), h1 = height(...e.p[e.p.length - 1]), n = Math.ceil(e.L / 4), hw = e.w / 2 + .5; D.push(id);
    for (let i = 0; i < n; i++) { const a = at(e, e.L * i / n), b = at(e, e.L * (i + 1) / n), ya = h0 + (h1 - h0) * i / n + .01, yb = h0 + (h1 - h0) * (i + 1) / n + .01, A = off2(a, -hw), B_ = off2(b, -hw), C = off2(b, hw), E = off2(a, hw), q = (v, n_, m) => { for (const t of [0, 1, 2, 0, 2, 3]) o.v(...v[t], n_, m); };
      q([[A[0], ya, A[1]], [E[0], ya, E[1]], [C[0], yb, C[1]], [B_[0], yb, B_[1]]].reverse(), [0, 1, 0], [2, 0, 0, 0]);
      for (const [p, r, s] of [[A, B_, -1], [E, C, 1]]) { const nn = [-a[3] * s, 0, a[2] * s]; q([[p[0], ya - 1.2, p[1]], [r[0], yb - 1.2, r[1]], [r[0], yb + .9, r[1]], [p[0], ya + .9, p[1]]], nn, [8, 5, 0, 0]); }
      q([[A[0], ya - 1.2, A[1]], [E[0], ya - 1.2, E[1]], [C[0], yb - 1.2, C[1]], [B_[0], yb - 1.2, B_[1]]], [0, -1, 0], [8, 5, 0, 0]);
      if (i % 6 === 3) { const gy = height(a[0], a[1]) - 1, u = [a[2], a[3]], M = { o: [a[0], a[1]], u, n: [u[1], -u[0]], y: 0 }; const bb = new Buf(); box(bb, M, -.6, .6, gy, ya - 1.2, -hw * .7, hw * .7, 0, null); for (let t = 0; t < bb.p.length; t += 3) o.v(bb.p[t], bb.p[t + 1], bb.p[t + 2], [bb.n[t / 3 * 4] / 127, bb.n[t / 3 * 4 + 1] / 127, bb.n[t / 3 * 4 + 2] / 127], [8, 5, 0, 0]); }
    } });
  const tr = [], g = o.out(tr); postMessage({ t: 'viaducts', g, D }, tr);
}
self.onmessage = async ({ data: m }) => {
  if (m.t === 'init') {
    ({ G, B, R } = m); TR = m.TR; ({ H, TILE, CELL, X0, Z0, NX, NZ } = TR);
    R.edges.forEach((e, id) => { let last = ''; for (let s = 0; s <= e.L + 10; s += 10) { const p = at(e, Math.min(s, e.L)), q = k(Math.floor(p[0] / TILE), Math.floor(p[1] / TILE)); if (q !== last) { (eIdx.get(q) || eIdx.set(q, new Set()).get(q)).add(id); last = q; } } });
    for (const [e, s] of R.crossings) (cross.get(e) || cross.set(e, []).get(e)).push(s / 10); for (const v of cross.values()) v.sort((a, b) => a - b);
    decks(); const ch = new Set(Object.keys(B).map(q => { const [x, z] = q.split(',').map(Number); return k(Math.floor(x / 2), Math.floor(z / 2)); }));
    const [px, pz] = m.start; const l = [...ch].map(q => q.split(',').map(Number)).sort((a, b) => Math.hypot(a[0] * 480 - px, a[1] * 480 - pz) - Math.hypot(b[0] * 480 - px, b[1] * 480 - pz));
    let i = 0; const step = () => { const t0 = performance.now(); while (i < l.length && performance.now() - t0 < 30) buildChunk(...l[i++]); if (i < l.length) setTimeout(step, 0); else postMessage({ t: 'chunksDone', n: l.length }); }; step();
  } else if (m.t === 'tile') tile(m.tx, m.tz);
};
