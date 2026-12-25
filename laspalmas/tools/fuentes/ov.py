import pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.parquet as pq, pyarrow.fs as pf, sys, os, time, fsspec
from concurrent.futures import ThreadPoolExecutor
REL="2026-12-16.0"
BB=(-15.475,28.075,-15.385,28.185)
prox=os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
fs=pf.S3FileSystem(anonymous=True,region="us-west-2",proxy_options=prox,tls_ca_file_path="/root/.ccr/ca-bundle.crt") if 'tls_ca_file_path' in (pf.S3FileSystem.__init__.__doc__ or '') else None
if fs is None:
    pf.initialize_s3  if hasattr(pf,'initialize_s3') else None
    fs=pf.S3FileSystem(anonymous=True,region="us-west-2",proxy_options=prox)
for th,ty in [("buildings","building"),("buildings","building_part"),("transportation","segment"),("transportation","connector"),("base","water"),("base","land_use"),("base","land"),("base","infrastructure"),("places","place")]:
    out=f"data/{ty}.parquet"
    if os.path.exists(out): continue
    t=time.time()
    try:
        d=ds.dataset(f"overturemaps-us-west-2/release/{REL}/theme={th}/type={ty}/",filesystem=fs,format="parquet")
        f=(pc.field("bbox","xmin")<BB[2])&(pc.field("bbox","xmax")>BB[0])&(pc.field("bbox","ymin")<BB[3])&(pc.field("bbox","ymax")>BB[1])
        tb=d.to_table(filter=f); pq.write_table(tb,out)
        print(ty,tb.num_rows,round(time.time()-t),"s",flush=True)
    except Exception as e: print(ty,"ERR",str(e)[:300],flush=True)
