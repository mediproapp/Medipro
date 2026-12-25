// Ortofoto oficial 2024 en bloques de 480 m: los más cercanos al jugador viven en una textura matricial y el resto se ve en el mosaico lejano.
import * as T from '../vendor/three.module.js';
import { U } from './core.js';
const W = 20, H = 27;
export class Ortho {
  constructor(n, px) { this.n = n; this.px = px; const t = this.t = new T.DataArrayTexture(new Uint8Array(px * px * 4 * n), px, px, n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; this.idx = new T.DataTexture(new Float32Array(W * H), W, H, T.RedFormat, T.FloatType); this.idx.needsUpdate = true; U.uOA.value = t; U.uOI.value = this.idx; this.have = new Map(); this.none = new Set(); this.free = Array.from({ length: n }, (_, i) => i); this.busy = 0; this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = px; this.cx = this.cv.getContext('2d', { willReadFrequently: true }); }
  async init() { this.I = new Set(await (await fetch('data/orto/indice.json')).json()); this.pk = new Map(); for (let i = -10; i <= 9; i++) for (let j = -11; j <= 15; j++) if (!this.I.has(i + '_' + j)) this.none.add(i + '_' + j); const t = await new T.TextureLoader().loadAsync('data/orto.webp'); t.flipY = false; t.colorSpace = T.NoColorSpace; t.anisotropy = 8; U.uOF.value = t; }
  update(x, z) {
    if (this.busy >= 2) return; const bx = Math.floor(x / 480), bz = Math.floor(z / 480), L = []; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const i = bx + a, j = bz + b, k = i + '_' + j; if (i < -10 || i > 9 || j < -11 || j > 15 || this.none.has(k)) continue; L.push([Math.hypot((i + .5) * 480 - x, (j + .5) * 480 - z), k, i, j]); }
    L.sort((a, b) => a[0] - b[0]); L.length = Math.min(L.length, this.n); const w = new Set(L.map(l => l[1])), m = L.find(l => !this.have.has(l[1])); if (!m) return;
    if (!this.free.length) { let far = null, fd = -1; for (const [k, h] of this.have) if (!w.has(k) && h.l >= 0) { const d = Math.hypot((h.i + .5) * 480 - x, (h.j + .5) * 480 - z); if (d > fd) { fd = d; far = k; } } if (!far) return; const h = this.have.get(far); this.have.delete(far); this.free.push(h.l); this.set(h.i, h.j, 0); }
    const [, k, i, j] = m, l = this.free.pop(), h = { i, j, l: -1 }; this.have.set(k, h); this.busy++; this.load(i, j).then(im => { this.cx.drawImage(im, 0, 0, this.px, this.px); im.close(); this.t.image.data.set(this.cx.getImageData(0, 0, this.px, this.px).data, l * this.px * this.px * 4); this.t.addLayerUpdate(l); this.t.needsUpdate = true; h.l = l; this.set(i, j, l + 1); }).catch(() => { this.none.add(k); this.have.delete(k); this.free.push(l); }).finally(() => this.busy--);
  }
  async load(i, j) { // cada lámina reúne 2x2 bloques de 1024 px
    const a = i >> 1, b = j >> 1, n = a + '_' + b; if (!this.pk.has(n)) this.pk.set(n, fetch(`data/orto/${n}.webp`).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }));
    try { return await createImageBitmap(await this.pk.get(n), (i - 2 * a) * 1024, (j - 2 * b) * 1024, 1024, 1024); } catch (e) { this.pk.delete(n); throw e; }
  }
  set(i, j, v) { this.idx.image.data[(j + 11) * W + i + 10] = v; this.idx.needsUpdate = true; }
  ready(x, z) { const i = Math.floor(x / 480), j = Math.floor(z / 480), k = i + '_' + j, h = this.have.get(k); return this.none.has(k) || !!(h && h.l >= 0) || i < -10 || i > 9 || j < -11 || j > 15; }
}
