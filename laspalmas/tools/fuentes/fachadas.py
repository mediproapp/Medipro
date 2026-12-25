# Color medio real de cada fachada: proyecta las huellas sobre fotos de calle de Panoramax (CC-BY-SA) y mide la zona segmentada como edificio.
# uso: fachadas.py <pano_all.json> <carpeta fotos> <frozen_graph.pb ADE20K> <data del juego> <salida.json>
import sys,json,math,os,colorsys,collections
import numpy as np
from PIL import Image
from pyproj import Transformer
from shapely.geometry import Polygon,LineString,Point
from shapely import STRtree
import tensorflow as tf
FJ,FD,PB,DATA,OUT=sys.argv[1:6]
tr=Transformer.from_crs(4326,32628,always_xy=True); OX,OY=tr.transform(-15.43,28.141)
P=[];H=[]
for q in (1,2,3,4,5,6,7,8):
    f=f'{DATA}/buildings-{q}.json'
    if not os.path.exists(f): continue
    for k,L in json.load(open(f)).items():
        tx,tz=map(int,k.split(','))
        for b in L:
            a=np.cumsum(np.array(b[3]).reshape(-1,2),0)/10+[tx*240,tz*240]
            if len(a)>2: P.append(Polygon(a).buffer(0)); H.append(b[0]/10)
T=STRtree(P); print(len(P),'edificios')
g=tf.Graph()
with g.as_default():
    d=tf.compat.v1.GraphDef(); d.ParseFromString(open(PB,'rb').read()); tf.import_graph_def(d,name='')
s=tf.compat.v1.Session(graph=g); R=collections.defaultdict(list); n=0
for e in json.load(open(FJ)):
    p=e['properties']; f=f"{FD}/{e['id']}.jpg"
    if 'view:azimuth' not in p or not os.path.exists(f): continue
    im=Image.open(f).convert('RGB'); W_,H_=im.size
    if W_<H_*1.2: continue
    k=513/max(W_,H_); im=im.resize((int(W_*k),int(H_*k)),Image.LANCZOS); w,h=im.size; A=np.asarray(im)
    M=s.run('SemanticPredictions:0',{'ImageTensor:0':A[None]})[0]; bd=np.isin(M,(2,26,49,1)); L=A.astype(float)@[.3,.59,.11]
    if bd.sum()<1500: continue
    gain=min(1.7,max(.9,205/np.percentile(L[bd],88)))
    io=p.get('pers:interior_orientation',{}); fov=math.radians(io.get('field_of_view') or (67 if W_/H_<1.5 else 72)); F=w/2/math.tan(fov/2)
    x,y=tr.transform(*e['geometry']['coordinates']); O=np.array([x-OX,OY-y]); az=math.radians(p['view:azimuth']); hit={}
    for u in range(4,w,6):
        a=az+math.atan((u-w/2)/F); D=np.array([math.sin(a),-math.cos(a)]); l=LineString([O+D*2.5,O+D*70]); best=(1e9,-1)
        for i in T.query(l,'intersects'):
            q=l.distance(Point(O)); dd=P[i].intersection(l).distance(Point(O))
            if dd<best[0]: best=(dd,i)
        if best[1]<0 or best[0]<4: continue
        z=best[0]*math.cos(math.atan((u-w/2)/F)); v=lambda yy:int(h/2-(yy-1.6)*F/z)
        hit.setdefault(best[1],[]).append((u,max(0,v(max(4.5,H[best[1]]-1))),min(h,v(3.8))))
    for i,cs in hit.items():
        px=[]
        for u,a,b in cs:
            if b-a<6: continue
            m=bd[a:b,u-2:u+3]; px.append(A[a:b,u-2:u+3][m])
        px=np.concatenate(px) if px else np.zeros((0,3))
        if len(px)<350: continue
        l=px@np.array([.3,.59,.11]); q=px[(l>np.percentile(l,45))&(l<np.percentile(l,92))]   # paramento, sin huecos ni brillos
        R[i].append((len(px),*np.clip(np.median(q,0)*gain,0,250)))
    n+=1
    if n%50==0: print(n,len(R),flush=True)
o=[]
for i,L in R.items():
    a=np.array(L); w=a[:,0]/a[:,0].sum(); c=(a[:,1:]*w[:,None]).sum(0); m=P[i].representative_point(); o.append([round(m.x,1),round(m.y,1),*[int(v) for v in c],int(a[:,0].sum())])
json.dump(o,open(OUT,'w')); print('fotos',n,'fachadas medidas',len(o))
