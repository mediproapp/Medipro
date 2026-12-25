// Carga de datos, teselas en streaming, relieve y consultas de física sobre el terreno.
import * as T from '../vendor/three.module.js';
import { shadowTwin, U } from './core.js';
import { groundMaterial, marksMaterial, terrainMaterial, seaMaterial, buildingMaterial, detailMaterial } from './materials.js';
const attr = (g, n, a, s, norm = false) => g.setAttribute(n, new T.BufferAttribute(a, s, norm));

export class City {
  constructor(scene) { this.scene = scene; this.tiles = new Map(); this.pend = new Map(); this.decks = []; this.chunks = []; this.R = 2; this.last = ''; this.onTile = null; }
  async load(prog) {
    const files = { terrain: 2.01, ground: 4.36, 'buildings-1': 1.66, 'buildings-2': 1.25, roads: .8, points: .99, signs: .42 }, tot = Object.values(files).reduce((a, b) => a + b) * 1e6; let got = 0; const D = {};
    await Promise.all(Object.keys(files).map(async f => {
      const r = await fetch(`data/${f}.json`); if (!r.ok) throw new Error(`No se pudo cargar data/${f}.json (${r.status})`);
      const rd = r.body.getReader(), parts = []; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; prog(Math.min(1, got / tot)); }
      D[f] = JSON.parse(await new Blob(parts).text());
    }));
    const t = D.terrain, H = this.H = new Float32Array(t.nx * t.nz); t.rows.forEach((r, j) => { let v = 0; for (let i = 0; i < t.nx; i++) { v += r[i]; H[j * t.nx + i] = v / 10; } });
    Object.assign(this, { cell: t.cell, x0: t.x0, z0: t.z0, nx: t.nx, nz: t.nz, TILE: t.tile, far: t.far });
    const R = this.roads = D.roads; R.nodes = R.nodes.map(n => [n[0] / 10, n[1] / 10]);
    R.edges = R.edges.map((e, id) => {
      const q = e[12], p = [], s = [0]; let x = 0, z = 0; for (let i = 0; i < q.length; i += 2) { x += q[i]; z += q[i + 1]; p.push([x / 10, z / 10]); if (i) { const a = p[p.length - 2], b = p[p.length - 1]; s.push(s[s.length - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } }
      return { id, a: e[0], b: e[1], cl: e[2], w: e[3] / 10, ln: e[4], ow: e[5], pk: e[6], kmh: e[7], nm: e[8], fl: e[9], ta: e[10] / 10, tb: e[11] / 10, p, s, L: s[s.length - 1] };
    });
    this.points = D.points; this.signs = D.signs; this.B = { ...D['buildings-1'], ...D['buildings-2'] }; this.G = D.ground;
    const tl = new T.TextureLoader(); this.sat = await tl.loadAsync('data/sat.jpg'); this.sat.colorSpace = T.NoColorSpace; this.sat.anisotropy = 8;
    this.ext = [t.x0, t.z0, (t.nx - 1) * t.cell, (t.nz - 1) * t.cell];
    this.mat = { g: groundMaterial(), m: marksMaterial(), b: buildingMaterial(), d: detailMaterial(), t: terrainMaterial(this.sat, this.ext), s: seaMaterial(this.sat, this.ext) };
    // índice espacial de aristas
    this.eGrid = new Map(); for (const e of R.edges) { let last; for (let s = 0; s <= e.L + 20; s += 20) { const p = this.at(e, Math.min(s, e.L)), k = Math.floor(p[0] / 60) + ',' + Math.floor(p[1] / 60); if (k !== last) { let a = this.eGrid.get(k); if (!a) this.eGrid.set(k, a = []); if (!a.includes(e)) a.push(e); last = k; } } }
    this.inc = R.nodes.map(() => []); for (const e of R.edges) { this.inc[e.a].push(e); this.inc[e.b].push(e); }
  }
  start(x, z) {
    this.buildSeaMask();
    this.w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.w.onerror = e => { throw new Error('Worker: ' + (e.message || 'no disponible')); };
    this.w.onmessage = ({ data }) => this[data.t](data);
    this.w.postMessage({ t: 'init', G: this.G, B: this.B, R: { edges: this.roads.edges, crossings: this.roads.crossings }, TR: { H: this.H, TILE: this.TILE, CELL: this.cell, X0: this.x0, Z0: this.z0, NX: this.nx, NZ: this.nz }, start: [x, z] });
    this.terrain(); this.G = null;
  }
  at(e, s) { let i = 0, n = e.s.length - 2; while (i < n && e.s[i + 1] <= s) i++; const a = e.p[i], b = e.p[i + 1], l = e.s[i + 1] - e.s[i] || 1, t = (s - e.s[i]) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
  project(e, x, z) { let best = [1e9, 0, 0]; for (let i = 0; i < e.p.length - 1; i++) { const a = e.p[i], b = e.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), px = x - a[0] - dx * t, pz = z - a[1] - dz * t, d = px * px + pz * pz; if (d < best[0]) best = [d, e.s[i] + Math.sqrt(l2) * t, (px * -dz + pz * dx) / Math.sqrt(l2)]; } return [Math.sqrt(best[0]), best[1], best[2]]; } // dist, s, lateral (+derecha)
  nearEdge(x, z, f = () => true) { let b = null, bd = 1e9; const i = Math.floor(x / 60), j = Math.floor(z / 60); for (let a = i - 1; a <= i + 1; a++) for (let c = j - 1; c <= j + 1; c++) for (const e of this.eGrid.get(a + ',' + c) || []) if (f(e)) { const p = this.project(e, x, z), d = p[0] - e.w * .3; if (d < bd) { bd = d; b = { e, d: p[0], s: p[1], off: p[2] }; } } return b; }
  ground(x, z) {
    const u = Math.min(this.nx - 1.001, Math.max(0, (x - this.x0) / this.cell)), v = Math.min(this.nz - 1.001, Math.max(0, (z - this.z0) / this.cell)), i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * this.nx + i, H = this.H, N = this.nx;
    return f + g <= 1 ? H[o] + (H[o + 1] - H[o]) * f + (H[o + N] - H[o]) * g : H[o + N + 1] + (H[o + N] - H[o + N + 1]) * (1 - f) + (H[o + 1] - H[o + N + 1]) * (1 - g);
  }
  tileAt(x, z) { return this.tiles.get(Math.floor(x / this.TILE) + ',' + Math.floor(z / this.TILE)); }
  /** 1 calzada, 2 resto de tierra, 0 mar */
  kind(x, z) { const t = this.tileAt(x, z); return t ? t.mask[Math.floor((z - t.z) * 2) * 480 + Math.floor((x - t.x) * 2)] : 2; }
  onRoad(x, z) { return this.kind(x, z) === 1; }
  /** altura de rodadura; y: altura actual para distinguir viaductos */
  height(x, z, y = -1e9) { const k = this.kind(x, z); let h = k || !this.sea(x, z) ? this.ground(x, z) + (k === 1 ? 0 : .15) : -7; for (const d of this.decks) { if (x < d.x0 || x > d.x1 || z < d.z0 || z > d.z1) continue; const p = this.project(d.e, x, z); if (p[0] < d.e.w / 2 + .5) { const q = d.h0 + (d.h1 - d.h0) * p[1] / d.e.L; if (y > q - 1.2 && q > h) h = q; } } return h; }
  normal(x, z, y, out) { const e = .6, a = this.height(x + e, z, y) - this.height(x - e, z, y), b = this.height(x, z + e, y) - this.height(x, z - e, y); return out.set(-a, 2 * e, -b).normalize(); }
  edgeY(e, s) { if (e.fl & 1) { const a = this.ground(...e.p[0]), b = this.ground(...e.p[e.p.length - 1]); return a + (b - a) * s / e.L; } const p = this.at(e, s); return this.ground(p[0], p[1]); }
  isSea(x, z) { return this.kind(x, z) === 0 && this.sea(x, z); }

  terrain() {
    const mk = (nx, nz, cell, x0, z0, h, mat) => { const p = new Float32Array(nx * nz * 3), n = new Float32Array(nx * nz * 3), idx = []; const at = (i, j) => h(Math.min(nx - 1, Math.max(0, i)), Math.min(nz - 1, Math.max(0, j))); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = (j * nx + i) * 3; p[o] = x0 + i * cell; p[o + 1] = at(i, j); p[o + 2] = z0 + j * cell; const a = at(i + 1, j) - at(i - 1, j), b = at(i, j + 1) - at(i, j - 1), l = Math.hypot(a, 2 * cell, b); n[o] = -a / l; n[o + 1] = 2 * cell / l; n[o + 2] = -b / l; if (i < nx - 1 && j < nz - 1) { const q = j * nx + i; idx.push(q, q + nx, q + 1, q + 1, q + nx, q + nx + 1); } } const g = new T.BufferGeometry(); attr(g, 'position', p, 3); attr(g, 'normal', n, 3); g.setIndex(idx); const m = new T.Mesh(g, mat); this.scene.add(m); return m; };
    // bloque urbano por parches; bajo las teselas detalladas queda ligeramente hundido. El mar se detecta por la imagen/huella de teselas
    const S = 40; const land = new Set(Object.keys(this.G)); this.patches = [];
    for (let a = 0; a < this.nx - 1; a += S) for (let b = 0; b < this.nz - 1; b += S) {
      const has = [0, 1].some(i => [0, 1].some(j => land.has(Math.floor((this.x0 + (a + i * 20 + 1) * this.cell) / this.TILE) + ',' + Math.floor((this.z0 + (b + j * 20 + 1) * this.cell) / this.TILE)))); if (!has) continue;
      const m = mk(Math.min(S, this.nx - 1 - a) + 1, Math.min(S, this.nz - 1 - b) + 1, this.cell, this.x0 + a * this.cell, this.z0 + b * this.cell, (i, j) => { const x = this.x0 + (a + i) * this.cell, z = this.z0 + (b + j) * this.cell; return this.sea(x, z) ? -9 : this.H[(b + j) * this.nx + a + i] - .45; }, this.mat.t);
      m.layers.enable(2); this.patches.push(m);
    }
    const f = this.far; mk(f.nx, f.nz, f.cell, f.x0, f.z0, (i, j) => { const x = f.x0 + i * f.cell, z = f.z0 + j * f.cell, ins = x > this.ext[0] - 200 && x < this.ext[0] + this.ext[2] + 200 && z > this.ext[1] - 200 && z < this.ext[1] + this.ext[3] + 200, h = f.h[j * f.nx + i]; return ins || h < 4 ? -60 : h - 3; }, this.mat.t).layers.enable(2);
    const g = new T.PlaneGeometry(90000, 90000, 1, 1).rotateX(-Math.PI / 2), s = this.seaM = new T.Mesh(g, this.mat.s); s.frustumCulled = false; s.renderOrder = 2; this.scene.add(s);
  }
  /** celda marina según el mapa de costa derivado de las teselas (relleno aproximado con polígonos de costa) */
  sea(x, z) { const i = Math.round((x - this.x0) / this.cell), j = Math.round((z - this.z0) / this.cell); return this.seaMask[j * this.nx + i] === 1; }
  buildSeaMask() { // cada tesela: puntos no cubiertos por ningún polígono de tierra
    const M = this.seaMask = new Uint8Array(this.nx * this.nz).fill(1), C = this.cell;
    for (const key in this.G) { const [tx, tz] = key.split(',').map(Number), ox = tx * this.TILE, oz = tz * this.TILE; for (const m in this.G[key]) { if (m === 'c' || m === 'y' || m === 'v') continue; for (const rr of this.G[key][m]) { const rs = rr.map(r => { const o = []; let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; o.push([ox + x / 10, oz + z / 10]); } return o; });
      let z0 = 1e9, z1 = -1e9; for (const p of rs[0]) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      for (let j = Math.ceil((z0 - .05 - this.z0) / C); j * C + this.z0 <= z1 + .05; j++) { const z = Math.min(z1 - .01, Math.max(z0 + .01, j * C + this.z0)), xs = []; for (const r of rs) for (let i = 0, n = r.length - 1; i < r.length; n = i++) { const A = r[n], B = r[i]; if ((A[1] > z) !== (B[1] > z)) xs.push(A[0] + (z - A[1]) / (B[1] - A[1]) * (B[0] - A[0])); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let q = Math.ceil((xs[i] - .3 - this.x0) / C); q * C + this.x0 <= xs[i + 1] + .3; q++) if (q >= 0 && q < this.nx && j >= 0 && j < this.nz) M[j * this.nx + q] = 0; } } } }
  }
  chunk({ cx, cz, g, top }) {
    const b = new T.BufferGeometry(); attr(b, 'position', g.p, 3); attr(b, 'normal', g.n, 4, true); attr(b, 'aA', g.a, 4); attr(b, 'aF', g.u, 2); attr(b, 'aK', g.c, 4, true); attr(b, 'aW', g.w, 2); b.setIndex(new T.BufferAttribute(g.i, 1));
    const m = new T.Mesh(b, this.mat.b); m.position.set(cx * this.TILE * 2, 0, cz * this.TILE * 2); m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.layers.enable(2); shadowTwin(m); this.scene.add(m); this.chunks.push(m); m.userData.top = top; this.nChunks = (this.nChunks || 0) + 1;
  }
  chunksDone() { this.allChunks = true; }
  mesh(g, mat, x, z, extra) { const b = new T.BufferGeometry(); attr(b, 'position', g.p, 3); attr(b, 'normal', g.n, 4, true); attr(b, 'aM', g.a, 4); if (g.u) attr(b, 'aF', g.u, 2); if (g.c) attr(b, 'aK', g.c, 4, true); if (!g.p.length) return null; const m = new T.Mesh(b, mat); m.position.set(x, 0, z); m.updateMatrixWorld(); m.matrixAutoUpdate = false; if (extra) extra(m); return m; }
  tile({ tx, tz, ground, marks, det, segs, mask }) {
    const k = tx + ',' + tz, x = tx * this.TILE, z = tz * this.TILE; this.pend.delete(k); const g = new T.Group();
    const a = this.mesh(ground, this.mat.g, x, z), b = this.mesh(marks, this.mat.m, x, z), c = this.mesh(det, this.mat.d, x, z, m => shadowTwin(m)); if (b) b.renderOrder = 1; for (const m of [a, b, c]) if (m) g.add(m);
    const cells = new Map(); for (let i = 0; i < segs.length; i += 4) { const [ax, az, bx, bz] = segs.subarray(i, i + 4); for (let p = Math.floor(Math.min(ax, bx) / 12); p <= Math.floor(Math.max(ax, bx) / 12); p++) for (let q = Math.floor(Math.min(az, bz) / 12); q <= Math.floor(Math.max(az, bz) / 12); q++) { const h = p * 100003 + q; let l = cells.get(h); if (!l) cells.set(h, l = []); l.push(i); } }
    this.scene.add(g); this.tiles.set(k, { tx, tz, x, z, g, segs, mask, cells }); this.onTile && this.onTile(tx, tz);
  }
  eachWall(x, z, r, f) { const T0 = this.TILE; for (let a = Math.floor((x - r) / T0); a <= Math.floor((x + r) / T0); a++) for (let b = Math.floor((z - r) / T0); b <= Math.floor((z + r) / T0); b++) { const t = this.tiles.get(a + ',' + b); if (!t) continue; const seen = new Set(); for (let p = Math.floor((x - r) / 12); p <= Math.floor((x + r) / 12); p++) for (let q = Math.floor((z - r) / 12); q <= Math.floor((z + r) / 12); q++) for (const i of t.cells.get(p * 100003 + q) || []) if (!seen.has(i)) { seen.add(i); f(t.segs[i], t.segs[i + 1], t.segs[i + 2], t.segs[i + 3]); } } }
  viaducts({ g, D }) {
    const m = this.mesh(g, this.mat.g, 0, 0, m => shadowTwin(m)); if (m) this.scene.add(m);
    this.decks = D.map(i => { const e = this.roads.edges[i], xs = e.p.map(p => p[0]), zs = e.p.map(p => p[1]); return { e, h0: this.ground(...e.p[0]), h1: this.ground(...e.p[e.p.length - 1]), x0: Math.min(...xs) - 9, x1: Math.max(...xs) + 9, z0: Math.min(...zs) - 9, z1: Math.max(...zs) + 9 }; });
  }
  update(x, z) {
    if (this.ortho) this.ortho.update(x, z);
    if (this.mon) this.mon.update(x, z);
    this.seaM.position.set(Math.round(x / 100) * 100, 0, Math.round(z / 100) * 100);
    const tx = Math.floor(x / this.TILE), tz = Math.floor(z / this.TILE), R = this.R, want = [];
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) want.push([tx + a, tz + b, Math.hypot((tx + a + .5) * this.TILE - x, (tz + b + .5) * this.TILE - z)]);
    want.sort((a, b) => a[2] - b[2]); for (const [a, b] of want) { const k = a + ',' + b; if (!this.tiles.has(k) && !this.pend.has(k) && this.pend.size < 2) { this.pend.set(k, 1); this.w.postMessage({ t: 'tile', tx: a, tz: b }); } }
    for (const [k, t] of this.tiles) if (Math.max(Math.abs(t.tx - tx), Math.abs(t.tz - tz)) > R + 1) { this.scene.remove(t.g); t.g.traverse(o => o.geometry && o.geometry.dispose()); this.tiles.delete(k); this.onDrop && this.onDrop(t.tx, t.tz); }
  }
  ready(x, z) { if (this.ortho && !this.ortho.ready(x, z)) return false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!this.tiles.has((Math.floor(x / this.TILE) + a) + ',' + (Math.floor(z / this.TILE) + b))) return false; return true; }
}
