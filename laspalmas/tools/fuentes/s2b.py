import rasterio,os,numpy as np
from rasterio.windows import from_bounds
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",CURL_CA_BUNDLE="/root/.ccr/ca-bundle.crt")
W=np.load("data/ras.npz")["W"]
C=["2024/4/S2B_28RDS_20240416_0_L2A","2024/7/S2B_28RDS_20240715_0_L2A","2025/8/S2B_28RDS_20250809_0_L2A","2023/5/S2B_28RDS_20230502_0_L2A","2025/3/S2B_28RDS_20250312_0_L2A","2025/7/S2A_28RDS_20250717_0_L2A","2023/3/S2A_28RDS_20230328_0_L2A","2025/8/S2A_28RDS_20250809_1_L2A","2023/10/S2B_28RDS_20231012_0_L2A"]
def g(c):
    try:
        with rasterio.open(f"/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/28/R/DS/{c}/TCI.tif") as r: return c,r.read(window=from_bounds(*W,r.transform))
    except Exception as e: return c,None
with ThreadPoolExecutor(9) as ex: R=list(ex.map(g,C))
o=Image.new("RGB",(5*330,2*446))
for i,(c,a) in enumerate(R):
    if a is None: print(c,"err");continue
    print(i,c,a.shape,(a.max(0)==0).mean().round(3),a.mean().round(1)); im=Image.fromarray(a.transpose(1,2,0)); im.save(f"s2_{i}.png"); o.paste(im.resize((329,444)),((i%5)*330,(i//5)*446))
o.save("v.png")
