"""Ortofoto 2024 (Gobierno de Canarias, CC-BY) -> bloques de 480 m para el juego y mosaico lejano.
uso: build_ortho.py <carpeta con X_Y.jpg de 400 m a 20 cm, UTM 28N> <data>"""
import sys, os, json, numpy as np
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
def one(g):                                          # lámina de 2x2 bloques
    M = Image.new('RGB', (2*N, 2*N)); R = []
    for i in (2*g[0], 2*g[0]+1):
        for j in (2*g[1], 2*g[1]+1):
            im = crop(i*B, j*B, B, N) if i in BX and j in BZ else None
            if im is None: continue
            a = np.asarray(im.resize((64, 64))).astype(float); im = flat(im)
            sea = ((a[..., 2] > a[..., 0]*1.25) & (a.std(2) > 4)).mean()
            if sea < .985: M.paste(im, ((i-2*g[0])*N, (j-2*g[1])*N))
            R.append((i, j, np.asarray(im.resize((150, 150), Image.BOX)), sea))
    if any(r[3] < .985 for r in R): M.save(f'{OUT}/orto/{g[0]}_{g[1]}.webp', quality=52, method=5)
    return R
if __name__ == '__main__':
    os.makedirs(f'{OUT}/orto', exist_ok=True); W = np.zeros((len(BZ)*150, len(BX)*150, 3), np.uint8)+90; I = []
    with Pool(4) as p:
        for R in p.imap_unordered(one, [(i, j) for i in sorted({b//2 for b in BX}) for j in sorted({b//2 for b in BZ})]):
            for r in R:
                W[(r[1]-BZ[0])*150:(r[1]-BZ[0]+1)*150, (r[0]-BX[0])*150:(r[0]-BX[0]+1)*150] = r[2]
                if r[3] < .985: I.append(f'{r[0]}_{r[1]}')
    json.dump(sorted(I), open(f'{OUT}/orto/indice.json', 'w'), separators=(',', ':'))
    Image.fromarray(W).save(f'{OUT}/orto.webp', quality=72, method=5); print('bloques', len(I), 'lejano', W.shape)
