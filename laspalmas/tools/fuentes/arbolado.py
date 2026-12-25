# Paso 1 de 2. Ver arbolado_2.py. Trabajar en una carpeta con ot/ (teselas de la ortofoto 2024) y el mapa de palmeras 2017 de opendata.sitcan.es
# valida árboles OSM con ortofoto y cruza con el mapa de palmeras
import json,duckdb,shapely,shapely.wkb as W,numpy as np,glob,os
from pyproj import Transformer
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import uniform_filter
import sys
tr=Transformer.from_crs(4326,32628,always_xy=True)
R=duckdb.sql("select source_tags,geometry from '../data/land.parquet' where class='tree'").fetchall()
T=[];tg=[]
for t,g in R:
    p=W.loads(bytes(g)); T.append(tr.transform(p.x,p.y)); tg.append(str(t))
T=np.array(T); P=np.array(json.load(open('palm.json')))
print('osm',len(T),'palm',len(P))
d,i=cKDTree(P).query(T); print('osm a <2 m de palmera',(d<2).sum(),'<4',(d<4).sum())
d2,_=cKDTree(T).query(P); print('palmeras sin árbol osm <4 m',(d2>4).sum())
from multiprocessing import Pool
def one(a):
    k,q=a; f=f'ot/{k[0]}_{k[1]}.jpg'
    if not os.path.exists(f): return np.full(len(q),np.nan)
    a=np.asarray(Image.open(f)).astype(np.float32); r,g,b=a[...,0],a[...,1],a[...,2]
    s=a.sum(2)+1; ex=(2*g-r-b)/s; m=((ex>.035)|((ex>.0)&(s<230))).astype(np.float32); m=uniform_filter(m,13)
    x=((q[:,0]-k[0])/.2).astype(int).clip(0,1999); y=((k[1]+400-q[:,1])/.2).astype(int).clip(0,1999); return m[y,x]
def green(pts):
    out=np.full(len(pts),np.nan); key=(pts//400*400).astype(int); J=[];I=[]
    for k in {tuple(map(int,x)) for x in key}: ix=np.where((key==k).all(1))[0]; J.append((k,pts[ix])); I.append(ix)
    with Pool(4) as p:
        for ix,r in zip(I,p.imap(one,J)): out[ix]=r
    return out
g=green(T); np.save('tg.npy',g); gp=green(P); np.save('pg.npy',gp)
v=~np.isnan(g); print('cubiertos',v.sum(),'hist',np.histogram(g[v],bins=10,range=(0,1))[0]); vp=~np.isnan(gp); print('palm',np.histogram(gp[vp],bins=10,range=(0,1))[0])
