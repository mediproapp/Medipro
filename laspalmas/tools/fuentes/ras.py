import rasterio,os,numpy as np,sys
from rasterio.warp import reproject,Resampling,transform_bounds
from rasterio.transform import from_origin
from rasterio.windows import from_bounds
from concurrent.futures import ThreadPoolExecutor
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",CURL_CA_BUNDLE="/root/.ccr/ca-bundle.crt",GDAL_HTTP_MULTIPLEX="YES",VSI_CACHE="TRUE")
W=transform_bounds(4326,32628,-15.48,28.07,-15.38,28.19)
W=[round(v) for v in W]; res=2.0
w=int((W[2]-W[0])/res);h=int((W[3]-W[1])/res);T=from_origin(W[0],W[3],res,res)
print(W,w,h)
def ob(n):
    with rasterio.open("/vsicurl/https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/0c40c_2023_06_30/"+n) as r:
        print(r.crs,r.dtypes,r.nodata,r.block_shapes[0],r.overviews(1))
        b=[max(W[0],r.bounds[0]),max(W[1],r.bounds[1]),min(W[2],r.bounds[2]),min(W[3],r.bounds[3])]
        win=from_bounds(*b,r.transform); oh=int((b[3]-b[1])/res);ow=int((b[2]-b[0])/res)
        a=r.read([2,3],window=win,out_shape=(2,oh,ow),resampling=Resampling.average)
        return b,a
H=np.zeros((2,h,w),np.float32)
def s2():
    with rasterio.open("/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/28/R/DS/2024/9/S2B_28RDS_20240923_0_L2A/TCI.tif") as r:
        a=r.read(window=from_bounds(*W,r.transform)); return a
with ThreadPoolExecutor(5) as ex:
    f=ex.submit(s2)
    for b,a in ex.map(ob,["tile_dutFhoNC9UA.tif","tile_lhigZ5gVo_E.tif","tile_vm3nj63C9qU.tif","tile_RHlugEA-Be0.tif"]):
        x=int(round((b[0]-W[0])/res));y=int(round((W[3]-b[3])/res)); a=np.nan_to_num(a)
        s=H[:,y:y+a.shape[1],x:x+a.shape[2]]; np.maximum(s,a[:,:s.shape[1],:s.shape[2]],out=s)
    I=f.result()
np.savez_compressed("data/ras.npz",H=H,S=I,W=W,res=res); print(H.max(axis=(1,2)),I.shape,np.percentile(H[0][H[1]>.5],[5,25,50,75,95,99]))
from PIL import Image
Image.fromarray(I.transpose(1,2,0)).save("s2.png"); Image.fromarray(np.clip(H[0]*4,0,255).astype('u1')).resize((w//4,h//4)).save("h.png")
