import s2sphere as s,urllib.request,json,os,rasterio
from rasterio.warp import transform_bounds
from concurrent.futures import ThreadPoolExecutor
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",CURL_CA_BUNDLE="/root/.ccr/ca-bundle.crt")
c=s.CellId.from_lat_lng(s.LatLng.from_degrees(28.12,-15.43))
for l in range(6,10):print(l,c.parent(l).to_token())
tok=c.parent(7).to_token()
def L(p):
    u="https://storage.googleapis.com/storage/v1/b/open-buildings-temporal-data/o?maxResults=1000&prefix="+p
    return [i["name"] for i in json.load(urllib.request.urlopen(u)).get("items",[])]
for l in (6,7,8):
    t=c.parent(l).to_token(); n=L(f"v1/geotiffs/{t}_2023"); print(t,len(n))
    if n: names=n
def B(n):
    try:
        with rasterio.open("/vsicurl/https://storage.googleapis.com/open-buildings-temporal-data/"+n) as r: return n,transform_bounds(r.crs,4326,*r.bounds),r.res,r.count,r.descriptions
    except Exception as e: return n,str(e)[:100]
with ThreadPoolExecutor(16) as ex:
    for r in ex.map(B,[n for n in names if n.endswith(".tif")]):
        b=r[1]
        if isinstance(b,str) or (b[0]<-15.385 and b[2]>-15.475 and b[1]<28.185 and b[3]>28.075): print(r)
