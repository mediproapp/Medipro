# Paso 2 de 2: descarta árboles sin verde en la ortofoto, sustituye por palmeras reales y escribe data/trees.json
import json,numpy as np,duckdb,shapely.wkb as W,os
from pyproj import Transformer
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import uniform_filter
from multiprocessing import Pool
exec(open('arbolado.py').read().split("print('osm',len(T)")[0].split('import sys')[1])
g=np.load('tg.npy'); gp=np.load('pg.npy')
def one(a):
    k,q=a; f=f'ot/{k[0]}_{k[1]}.jpg'
    if not os.path.exists(f): return np.full((len(q),6),np.nan)
    a=np.asarray(Image.open(f)).astype(np.float32); s=a.sum(2)+1; r,gg,b=a[...,0],a[...,1],a[...,2]; ex=(2*gg-r-b)/s; m=((ex>.035)|((ex>.0)&(s<230))).astype(np.float32)
    x=((q[:,0]-k[0])/.2).astype(int).clip(0,1999); y=((k[1]+400-q[:,1])/.2).astype(int).clip(0,1999)
    o=[uniform_filter(m,int(w/.2)|1)[y,x] for w in (4,7,11)]; w=m+1e-3; n=uniform_filter(w,13)[y,x]
    return np.stack(o+[uniform_filter(c*w,13)[y,x]/n for c in (r,gg,b)],1)
def run(p):
    out=np.full((len(p),6),np.nan); key=(p//400*400).astype(int); J=[];I=[]
    for k in {tuple(map(int,x)) for x in key}: ix=np.where((key==k).all(1))[0]; J.append((k,p[ix])); I.append(ix)
    with Pool(4) as q:
        for ix,r in zip(I,q.imap(one,J)): out[ix]=r
    return out
# palmeras que siguen existiendo
kp=~(gp<.1); PP=P[kp]; fp=run(PP)
d,i=cKDTree(PP).query(T); inside=~np.isnan(g)
near=(d<3.2); keep=(~near)&~(g<.14); TT=T[keep]; ft=run(TT)
def size(f): # radio de copa estimado
    return np.nan_to_num(1.6+f[:,0]*1.2+f[:,1]*1.7+f[:,2]*2.2,nan=3.)
rp,rt=size(fp),size(ft)
OX,OY=tr.transform(-15.43,28.141); out=[]
for (x,y),r,(tip) in zip(PP,rp,range(len(PP))): out.append([round(x-OX,2),round(OY-y,2),0 if r>3.1 else 1,int(np.clip((r-1.5)/5*99,0,99))])
bl=0
for (x,y),r,f,t in zip(TT,rt,ft,np.array(tg)[keep]):
    c=f[3:]; bloom=c[0]>c[1]*1.12 and c[0]>90; bl+=bloom
    k=1 if('hoenix' in t or 'almera' in t or 'Arecaceae' in t) else 4 if bloom else 3 if('icus' in t or r>4.6) else 2
    out.append([round(x-OX,2),round(OY-y,2),k,int(np.clip((r-1.5)/5*99,0,99))])
json.dump(out,open('../data/trees.json','w'),separators=(',',':'))
print('palmeras',len(PP),'descartadas',(~kp).sum(),'| árboles',len(TT),'eliminados por ortofoto',((g<.14)&~near).sum(),'sustituidos por palmera real',near.sum(),'en flor',bl); print(np.percentile(rp,[5,25,50,75,95]),np.percentile(rt,[5,25,50,75,95]))
