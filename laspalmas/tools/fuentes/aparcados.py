# Comprueba en la ortofoto 2024 (20 cm) qué cordones tienen coches aparcados. uso: aparcados.py <carpeta ot> <data del juego> <salida.json>
import sys,json,math,os,collections
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import map_coordinates
from pyproj import Transformer
OT,DATA,OUT=sys.argv[1:4]; OX,OY=Transformer.from_crs(4326,32628,always_xy=True).transform(-15.43,28.141)
C=collections.OrderedDict()
def tile(i,j):
    k=(i,j)
    if k in C: C.move_to_end(k); return C[k]
    f=f'{OT}/{i}_{j}.jpg'; C[k]=np.asarray(Image.open(f)).astype(np.float32) if os.path.exists(f) else None
    if len(C)>40: C.popitem(False)
    return C[k]
R=json.load(open(f'{DATA}/roads.json'))['edges']; o={}; sam=[]
order=sorted(range(len(R)),key=lambda i:(R[i][12][0]//4000,R[i][12][1]//4000))
la,lb=np.meshgrid(np.arange(-2.3,2.31,.2),np.arange(-.8,.81,.2))
for ei in order:
    e=R[ei]
    if e[2]<1 or e[2]>6 or e[9]&3: continue
    p=np.cumsum(np.array(e[12]).reshape(-1,2),0)/10; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; L=s[-1]; w=e[3]/10; r=[0,0]
    if L<14: continue
    for sd in (0,1):
        hit=n=0
        for q in np.arange(e[10]/10+5,L-e[11]/10-4,5.2):
            c=np.array([np.interp(q,s,p[:,0]),np.interp(q,s,p[:,1])]); d=np.array([np.interp(q+1,s,p[:,0]),np.interp(q+1,s,p[:,1])])-np.array([np.interp(q-1,s,p[:,0]),np.interp(q-1,s,p[:,1])]); d/=np.hypot(*d)+1e-9
            c=c+np.array([-d[1],d[0]])*(1 if sd==0 else -1)*(w/2-1.0); X=c[0]+la*d[0]-lb*d[1]+OX; Y=OY-(c[1]+la*d[1]+lb*d[0])
            i,j=int(c[0]+OX)//400*400,int(OY-c[1])//400*400; t=tile(i,j)
            if t is None: continue
            v=np.stack([map_coordinates(t[...,k],[(j+400-Y)/.2,(X-i)/.2],order=1,mode='nearest') for k in range(3)],-1); l=v@[.3,.59,.11]
            if ((2*v[...,1]-v[...,0]-v[...,2])/(v.sum(-1)+1)).mean()>.045: continue
            n+=1; g=np.abs(np.diff(l,axis=1)).mean()+np.abs(np.diff(l,axis=0)).mean()
            # referencia: el asfalto del carril contiguo
            c2=c-np.array([-d[1],d[0]])*(1 if sd==0 else -1)*2.6; X2=c2[0]+la*d[0]-lb*d[1]+OX; Y2=OY-(c2[1]+la*d[1]+lb*d[0]); ref=np.median(map_coordinates(t[...,1],[(j+400-Y2)/.2,(X2-i)/.2],order=1,mode='nearest'))
            k_=min(1,max(.6,ref/95)); dv=(np.abs(v[...,1]-ref)>26*k_).mean(); cr=np.abs(np.diff(l[1:-1],axis=1)).mean()   # detalle a lo largo del coche (lunas, capó)
            h_=dv>.42 and g>12*k_ and cr>5*k_; hit+=h_; sam.append((round(float(c[0]),1),round(float(c[1]),1),int(h_)))
        r[sd]=round(hit/n,2) if n>1 else -1
    o[ei]=r
json.dump([[*(np.cumsum(np.array(R[i][12]).reshape(-1,2),0)/10)[len(R[i][12])//2*2//4].round(1).tolist(),R[i][2],*r] for i,r in o.items()],open(OUT,'w'))
a=np.array([[R[i][2],R[i][6],*r] for i,r in o.items()]); 
for c in range(1,7): b=a[(a[:,0]==c)]; print(c,len(b),'der med',[round(float(np.percentile(np.r_[b[b[:,2]>=0,2],0],q)),2) for q in(10,30,50,70,90)], 'antes con pk',(b[:,1]>0).mean().round(2),'ahora',((b[:,2]>.4)|(b[:,3]>.4)).mean().round(2))
if len(sys.argv)>4: json.dump(sam,open(sys.argv[4],'w'))
