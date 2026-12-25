"""Ortofoto 2024 (Gobierno de Canarias, CC-BY) -> bloques de 480 m para el juego y mosaico lejano.
uso: build_ortho.py <carpeta con X_Y.jpg de 400 m a 20 cm, UTM 28N> <data>"""
import sys, os, glob, json, numpy as np
from multiprocessing import Pool
from PIL import Image
from pyproj import Transformer
from scipy.ndimage import gaussian_filter
SRC, OUT = sys.argv[1:3]
OX, OY = Transformer.from_crs(4326, 32628, always_xy=True).transform(-15.4300, 28.1410)
B, N = 480, 1024                                     # lado del bloque en metros y píxeles
BX, BZ = range(-10, 10), range(-11, 16)
def crop(x0, z0, side, px):                          # recorte en coordenadas del juego (z hacia el sur)
    X0, Y1 = x0+OX, OY-z0; im = Image.new('RGB', (int(side/.2), int(side/.2))); hit = 0
    for a in range(int(X0//400*400), int(X0+side)+1, 400):
        for b in range(int((Y1-side)//400*400), int(Y1)+1, 400):
            f = f'{SRC}/{a}_{b}.jpg'
            if os.path.exists(f): im.paste(Image.open(f), (round((a-X0)/.2), round((Y1-b-400)/.2))); hit = 1
    return im.resize((px, px), Image.LANCZOS) if hit else None
def flat(im):                                        # atenúa sombras propias y sobreexposición: el sol lo pone el juego
    a = np.asarray(im).astype(np.float32)/255; a = a**2.2; l = a.mean(2)
    k = np.clip((.17/np.maximum(l, .012))**.42, .55, 2.6); sh = np.clip((.075-l)/.06, 0, 1)[..., None]
    a = a*k[..., None]; a = a*(1-sh)+a*sh*np.array([1.12, 1., .84])
    return Image.fromarray((np.clip(a, 0, 1)**(1/2.2)*255+.5).astype(np.uint8))
def one(k):
    i, j = k; im = crop(i*B, j*B, B, N)
    if im is None: return None
    a = np.asarray(im.resize((64, 64))).astype(float)
    im = flat(im); sea = ((a[..., 2] > a[..., 0]*1.25) & (a.std(2) > 4)).mean()
    if sea < .985: im.save(f'{OUT}/orto/{i}_{j}.webp', quality=52, method=5)
    return i, j, np.asarray(im.resize((150, 150), Image.BOX)), sea
def pack(D):                                          # 4x4 bloques por paquete: menos peticiones; indice.json = bloque -> [paquete, inicio, bytes]
    G = {}; I = {}
    for f in sorted(glob.glob(f'{D}/orto/*.webp')):
        k = os.path.basename(f)[:-5]; i, j = map(int, k.split('_')); G.setdefault((i//4, j//4), []).append((k, f))
    for n, (_, L) in enumerate(sorted(G.items())):
        o = 0
        with open(f'{D}/orto/{n}.bin', 'wb') as w:
            for k, f in L: b = open(f, 'rb').read(); w.write(b); I[k] = [n, o, len(b)]; o += len(b); os.remove(f)
    json.dump(I, open(f'{D}/orto/indice.json', 'w'), separators=(',', ':')); print('paquetes', len(G))
if __name__ == '__main__':
    os.makedirs(f'{OUT}/orto', exist_ok=True); W = np.zeros((len(BZ)*150, len(BX)*150, 3), np.uint8)+90; n = 0
    with Pool(4) as p:
        for r in p.imap_unordered(one, [(i, j) for i in BX for j in BZ]):
            if r: W[(r[1]-BZ[0])*150:(r[1]-BZ[0]+1)*150, (r[0]-BX[0])*150:(r[0]-BX[0]+1)*150] = r[2]; n += r[3] < .985
    Image.fromarray(W).save(f'{OUT}/orto.webp', quality=72, method=5); print('bloques', n, 'lejano', W.shape); pack(OUT)
