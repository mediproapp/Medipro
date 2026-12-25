import math,io,urllib.request,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
Z=15; BB=(-15.485,28.065,-15.375,28.195)
def t(lon,lat):
    n=2**Z; return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
x0,y1=t(BB[0],BB[1]); x1,y0=t(BB[2],BB[3]); X0,X1,Y0,Y1=int(x0),int(x1),int(y0),int(y1)
def g(p):
    x,y=p
    for k in range(4):
        try:
            d=urllib.request.urlopen(f"https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{Z}/{x}/{y}.png",timeout=30).read()
            a=np.asarray(Image.open(io.BytesIO(d)).convert("RGB")).astype(float); return p,a[...,0]*256+a[...,1]+a[...,2]/256-32768
        except Exception as e: err=e
    raise err
ps=[(x,y) for x in range(X0,X1+1) for y in range(Y0,Y1+1)]
A=np.zeros(((Y1-Y0+1)*256,(X1-X0+1)*256),np.float32)
with ThreadPoolExecutor(8) as ex:
    for (x,y),a in ex.map(g,ps): A[(y-Y0)*256:(y-Y0+1)*256,(x-X0)*256:(x-X0+1)*256]=a
np.savez("data/dem.npz",A=A,X0=X0,Y0=Y0,Z=Z); print(A.shape,A.min(),A.max())
Image.fromarray(np.clip(A+5,0,255).astype(np.uint8)).resize((A.shape[1]//2,A.shape[0]//2)).save("dem.png")
