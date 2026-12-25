#!/usr/bin/env python3
"""Convierte datos abiertos en la ciudad del juego (ver README).
Uso: build_city.py <dir con parquet/npz> <dir salida>
Entradas: Overture Maps (edificios, calles, usos, lugares), Google Open Buildings 2.5D (alturas),
Terrain Tiles (relieve) y Sentinel-2 (color). Unidades de salida: decímetros respecto al Parque Santa Catalina."""
import sys, json, math, collections, zlib
import numpy as np, duckdb, shapely, shapely.wkb as swkb
from shapely import STRtree
from shapely.geometry import box, Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union, substring
from pyproj import Transformer
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
from multiprocessing import Pool
from PIL import Image, ImageDraw
import os
SRC, OUT = sys.argv[1], sys.argv[2]
tr = Transformer.from_crs(4326, 32628, always_xy=True)
OX, OY = tr.transform(-15.4300, 28.1410)
CELL, NC = 12, 20; TILE = CELL*NC
TX0, TX1, TZ0, TZ1 = -19, 19, -21, 31          # rango de teselas [ini, fin)
X0, X1, Z0, Z1 = TX0*TILE, TX1*TILE, TZ0*TILE, TZ1*TILE
con = duckdb.connect()
def proj(g):
    def f(a):
        x, y = tr.transform(a[:, 0], a[:, 1]); return np.stack([x-OX, OY-y], 1)
    return shapely.transform(shapely.force_2d(g), f)
def load(sql): return [(*r[:-1], proj(swkb.loads(bytes(r[-1])))) for r in con.execute(sql).fetchall()]
def P(n): return f"'{SRC}/{n}.parquet'"
def polys(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    if hasattr(g, 'geoms'): return [q for p in g.geoms for q in polys(p)]
    return []
GR=.02
def AND(a,b):
    try: return shapely.intersection(a,b,grid_size=GR)
    except Exception: return shapely.intersection(a.buffer(.03),b.buffer(.03),grid_size=GR)
def SUB(a,b):
    try: return shapely.difference(a,b,grid_size=GR)
    except Exception: return shapely.difference(a.buffer(.03),b.buffer(.03),grid_size=GR)
def hsh(*a): return zlib.crc32(repr(a).encode())
world = box(X0, Z0, X1, Z1)

# ---------- costa ----------
ocean = unary_union([g.buffer(0) for (g,) in load(f"select geometry from {P('water')} where class='ocean'")])
ocean = ocean.intersection(world.buffer(300))
beach = unary_union([g.buffer(0) for (g,) in load(f"select geometry from {P('land')} where class in('beach','sand')") if g.area > 0])
beach = beach.difference(ocean)

# ---------- relieve ----------
d = np.load(f"{SRC}/dem.npz"); A = d['A']; Z = int(d['Z']); n = 2**Z
itr = Transformer.from_crs(32628, 4326, always_xy=True)
nx, nz = (X1-X0)//CELL+1, (Z1-Z0)//CELL+1
gx, gz = np.meshgrid(X0+np.arange(nx)*CELL, Z0+np.arange(nz)*CELL)
def dem_at(x, z, A=A, X0t=int(d['X0']), Y0t=int(d['Y0']), n=n):
    lon, lat = itr.transform(np.asarray(x, float)+OX, OY-np.asarray(z, float))
    px = ((lon+180)/360*n-X0t)*256-.5; py = ((1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n-Y0t)*256-.5
    return map_coordinates(A, [py, px], order=1, mode='nearest')
H = dem_at(gx, gz)
im = Image.new('L', (nx, nz), 0); dr = ImageDraw.Draw(im)
bm = Image.new('L', (nx, nz), 0); db = ImageDraw.Draw(bm)
def ras(dr, g, v=1):
    for p in polys(g):
        dr.polygon([((x-X0)/CELL, (z-Z0)/CELL) for x, z in p.exterior.coords], fill=v)
        for h in p.interiors: dr.polygon([((x-X0)/CELL, (z-Z0)/CELL) for x, z in h.coords], fill=0)
ras(dr, ocean); ras(db, beach)
sea = np.asarray(im) > 0; bch = np.asarray(bm) > 0
idx = distance_transform_edt(sea, return_distances=False, return_indices=True)
Hl = H[idx[0], idx[1]]                                  # tierra extrapolada bajo el mar
w = gaussian_filter((~sea).astype(float), 1.3)+1e-6
Hl = gaussian_filter(np.where(sea, 0, H), 1.3)/w*(w > .02)+Hl*(w <= .02)
Hl = np.maximum(Hl, 2.4)
dsea = distance_transform_edt(~sea)*CELL
dbch = distance_transform_edt(~bch)*CELL
low = np.clip(dsea*.045-.1, -.6, 9)
Hl = np.where(bch | ((dbch < 14) & (dsea < 30)), np.minimum(Hl, low), Hl)
Hl = gaussian_filter(Hl, .6)
def hgt(x, z):
    fx, fz = (np.asarray(x)-X0)/CELL, (np.asarray(z)-Z0)/CELL
    return map_coordinates(Hl, [fz, fx], order=1, mode='nearest')

# ---------- calles ----------
R = load(f"select names.primary,class,road_flags,access_restrictions,speed_limits,level_rules,connectors,geometry from {P('segment')} where subtype='road'")
CLS = ['motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street','service']
def flag(fl, name, L=None):
    for f in fl or []:
        if name in f['values']:
            if f['between'] is None: return 1
            return f['between'][1]-f['between'][0] > .5
    return 0
def oneway(ac):
    b = f = 0
    for a in ac or []:
        w = a['when'] or {}
        if a['access_type'] == 'denied' and w.get('heading') == 'backward': b = 1
        if a['access_type'] == 'denied' and w.get('heading') == 'forward': f = 1
    return -1 if f and not b else 1 if b else 0
ped, cars = [], []
for name, cl, fl, ac, sp, lv, cn, g in R:
    if g.geom_type != 'LineString' or not g.intersects(world): continue
    if cl == 'pedestrian': ped.append((name, g)); continue
    if cl not in CLS: continue
    if cl == 'service' and not name and g.length < 25: continue
    ow = oneway(ac); link = flag(fl, 'is_link'); kmh = 0
    for s in sp or []:
        if s['max_speed']: kmh = s['max_speed']['value']
    cars.append(dict(name=name or '', cl=CLS.index(cl), ow=ow, link=int(link), br=int(bool(flag(fl, 'is_bridge'))), tu=int(bool(flag(fl, 'is_tunnel'))), kmh=kmh, cn=cn, g=g))
# ---------- edificios ----------
OB = np.load(f"{SRC}/ras.npz"); HB = OB['H']; OW = OB['W']; OR = float(OB['res'])
def bheight(p):
    x0, z0, x1, z1 = p.bounds
    a, b = int((x0+OX-OW[0])/OR), int((x1+OX-OW[0])/OR)+1
    c, e = int((OW[3]-(OY-z0))/OR), int((OW[3]-(OY-z1))/OR)+1
    s = HB[:, max(c, 0):e, max(a, 0):b]
    if s.size == 0: return 0
    m = Image.new('L', (s.shape[2], s.shape[1]), 0)
    ImageDraw.Draw(m).polygon([((x+OX-OW[0])/OR-a, (OW[3]-(OY-z))/OR-c) for x, z in p.exterior.coords], fill=1, outline=1)
    v = s[0][(np.asarray(m) > 0) & (s[1] > .35)]
    return float(np.percentile(v, 70)) if v.size > 2 else 0
B = []
has = set()
raw = load(f"select id,names.primary,class,height,num_floors,has_parts,coalesce(is_underground,false),geometry from {P('building')}")
parts = load(f"select id,cast(null as varchar),cast(null as varchar),height,num_floors,false,coalesce(is_underground,false),geometry from {P('building_part')}")
ptree = STRtree([r[-1] for r in parts]); used = set()
cal = []
for id_, name, cl, h, nf, hp, ug, g in raw:
    if ug: continue
    group = [(name, cl, h, nf, g)]
    if hp:
        q = [int(i) for i in ptree.query(g.buffer(.5), 'contains') if parts[i][-1].area > 4 and i not in used]
        if q and sum(parts[i][-1].area for i in q) > .55*g.area:
            used.update(q)
            keep = []
            for i in q:                                    # descarta partes contenidas en otra más alta
                keep.append((name, cl, parts[i][3], parts[i][4], parts[i][-1]))
            group = keep
    for nm, c, hh, f, geo in group:
        for p in polys(geo.buffer(0)):
            if p.area < 9 or not p.within(world): continue
            B.append(dict(n=nm, c=c, h=hh, f=f, p=p, r=bheight(p)))
for b in B:
    if b['f'] and b['r'] > 2: cal.append((b['f'], b['r'], b['h'] or 0))
cal = np.array(cal)
print('edificios', len(B), 'calibración r/planta', [(k, round(float(np.median(cal[cal[:, 0] == k, 1])), 1), int((cal[:, 0] == k).sum())) for k in (1,2,3,4,5,6,7,9,12,15)])
# esperanza de plantas dada la altura del ráster, ajustada con los edificios de plantas conocidas
bins = np.array([0,4,6,7,8,9,10,11,12,13,14,16,18,20,23,27,32,40,60,95]); bc = (bins[1:]+bins[:-1])/2
bf = [np.mean(cal[(cal[:,1]>=a)&(cal[:,1]<b_),0]) if ((cal[:,1]>=a)&(cal[:,1]<b_)).sum()>8 else np.nan for a,b_ in zip(bins,bins[1:])]
bf = np.array([v if v==v else c_/3.4 for v,c_ in zip(bf,bc)]); bf = np.maximum.accumulate(bf)
print('plantas(r)', [(float(a),round(float(b_),1)) for a,b_ in zip(bc,bf)])
def est(r): return float(np.interp(r, bc, bf))
gmax = collections.defaultdict(float)
for b in B:
    if b['n']: gmax[b['n']] = max(gmax[b['n']], b['f'] or b['r']/3.4 or 1)
KNOWN = {'Hotel AC Gran Canaria': 84, 'Edificio Solyvista': 88, 'Torre Yaiza I': 84, 'Torre Yaiza II': 80, 'Edificio Granca': 74, 'Catedral de Santa Ana': 24, 'Edificio Elder': 11, 'Edificio Miller': 9,
         'Castillo de la Luz': 11, 'Teatro Pérez Galdós': 19, 'Torre Woermann': 71, 'Gran Canaria Arena': 27, 'El Corte Inglés': 24, 'Mercado del Puerto': 9, 'Mercado de Vegueta': 9, 'Ermita de San Telmo': 9}
# el AC Hotel Gran Canaria (84 m) no trae nombre: es el más alto junto a Eduardo Benot
ac = Point(*[v for v in proj(Point(-15.42830, 28.14235)).coords[0]])
cand = sorted((b for b in B if b['p'].distance(ac) < 130), key=lambda b: -b['r'])[:4]
print('AC cand', [(b['n'], b['f'], round(b['r']), round(b['p'].area), [round(v) for v in b['p'].centroid.coords[0]]) for b in cand])
btree = STRtree([b['p'] for b in B])
print('muy altos', sorted([(round(b['r']), b['f'], b['n'], [round(v) for v in b['p'].centroid.coords[0]]) for b in B if b['r'] > 45 or (b['f'] or 0) > 16], key=lambda t: -t[0])[:30])

vegueta = Polygon([proj(Point(*c)).coords[0] for c in [(-15.4185,28.1035),(-15.4128,28.1038),(-15.4118,28.0985),(-15.4165,28.0975),(-15.4195,28.1005)]])
triana = Polygon([proj(Point(*c)).coords[0] for c in [(-15.4205,28.1095),(-15.4150,28.1095),(-15.4128,28.1038),(-15.4185,28.1035)]])
isleta = Polygon([proj(Point(*c)).coords[0] for c in [(-15.4400,28.1560),(-15.4235,28.1555),(-15.4240,28.1478),(-15.4355,28.1462),(-15.4410,28.1500)]])
ciudadj = Polygon([proj(Point(*c)).coords[0] for c in [(-15.4335,28.1285),(-15.4275,28.1285),(-15.4215,28.1175),(-15.4300,28.1165),(-15.4335,28.1230)]])
port = Polygon([proj(Point(*c)).coords[0] for c in [(-15.4260,28.1500),(-15.4235,28.1680),(-15.3950,28.1700),(-15.4000,28.1200),(-15.4240,28.1420)]])
print('vegueta centro', vegueta.centroid.coords[0])

allb = [b['p'] for b in B]
# ---------- anchura de calzada según fachadas reales ----------
def lanes(c):
    cl, ow, lk = c['cl'], c['ow'], c['link']
    if lk: return 1, 5.0
    if cl == 0: return (3, 11.2) if ow else (4, 15)
    if cl == 1: return (3, 10.4) if ow else (4, 14.4)
    if cl == 2: return (2, 7.6) if ow else (4, 13.6)
    if cl == 3: return (2, 9.0) if ow else (2, 11.2)
    if cl == 4: return (1, 7.6) if ow else (2, 10.6)
    if cl in (5, 6): return (1, 7.4) if ow else (2, 9.8)
    if cl == 7: return (1, 4.6) if ow else (2, 5.6)
    return (1, 4.0) if ow else (2, 5.6)
for c in cars:
    if c['ow'] == -1: c['g'] = c['g'].reverse(); c['cn'] = [dict(connector_id=k['connector_id'], at=1-k['at']) for k in reversed(c['cn'])]; c['ow'] = 1
    ln, wd = lanes(c); g = c['g']; L = g.length
    ss = np.arange(min(3, L/2), max(L-2, L/2+.1), 5.)
    pts = shapely.line_interpolate_point(g, ss)
    near = btree.query_nearest(pts, return_distance=True, all_matches=False, max_distance=16)
    dist = np.full(len(pts), 16.); dist[near[0][0]] = near[1]
    clear = float(np.percentile(dist, 25))*2
    side = 1.1 if clear < 7 else 1.5 if clear < 10 else 2
    c['w'] = round(max(3.0 if ow_ else 3.6, min(wd, clear-2*side)) if (ow_ := c['ow']) or True else 0, 1)
    c['ln'] = ln if c['w'] >= ln*2.6 else (1 if c['ow'] else 2)
    extra = c['w']-c['ln']*(3.0 if c['cl'] > 3 else 3.2)
    c['pk'] = 0 if c['cl'] < 3 or c['cl'] >= 7 or c['link'] else 3 if extra >= 4 else 1 if extra >= 2 else 0   # aparcamiento: bit1 der, bit2 izq
# ---------- grafo ----------
nodes, nid, edges, names, nmi = [], {}, [], [], {}
def node(k, p):
    if k not in nid: nid[k] = len(nodes); nodes.append([p.x, p.y])
    return nid[k]
def nmx(s):
    if s not in nmi: nmi[s] = len(names); names.append(s)
    return nmi[s]
usedc = collections.Counter(k['connector_id'] for c in cars for k in c['cn'])
for c in cars:
    g, L = c['g'], c['g'].length
    cs = sorted(c['cn'], key=lambda k: k['at'])
    cs = [k for i, k in enumerate(cs) if i in (0, len(cs)-1) or usedc[k['connector_id']] > 1]
    for a, b in zip(cs, cs[1:]):
        if (b['at']-a['at'])*L < .5: 
            continue
        s = substring(g, a['at'], b['at'], normalized=True).simplify(.12)
        if s.geom_type != 'LineString' or s.length < .5 or not s.within(world): continue
        edges.append(dict(c, a=node(a['connector_id'], Point(s.coords[0])), b=node(b['connector_id'], Point(s.coords[-1])), g=s))
inc = collections.defaultdict(list)
for i, e in enumerate(edges): inc[e['a']].append(i); inc[e['b']].append(i)
# puentes: solo si el terreno deja gálibo; túneles: solo si van enterrados
for e in edges:
    L = e['g'].length; ss = np.linspace(0, 1, max(3, int(L/6)))
    p = shapely.get_coordinates(shapely.line_interpolate_point(e['g'], ss, normalized=True))
    h = hgt(p[:, 0], p[:, 1]); line = h[0]+(h[-1]-h[0])*ss
    e['deck'] = int(e['br'] and (line-h).max() > 3.2 and L > 12)
    e['hid'] = int(e['tu'] and (h-line).max() > 7)
    e['h0'], e['h1'] = float(h[0]), float(h[-1])
print('aristas', len(edges), 'nodos', len(nodes), 'viaductos', sum(e['deck'] for e in edges), 'túneles', sum(e['hid'] for e in edges))
for i, e in enumerate(edges):
    for k, nd in (('ta', e['a']), ('tb', e['b'])):
        o = [edges[j]['w']/2 for j in inc[nd] if j != i]
        e[k] = min(round(max(o)+1.8, 1), e['g'].length*.45) if len(inc[nd]) > 2 else 0
surf = [e['g'].buffer(e['w']/2, cap_style='round', quad_segs=4) for e in edges if not e['deck'] and not e['hid']]
fast = [e['cl'] < 2 for e in edges if not e['deck'] and not e['hid']]
sut = STRtree(surf)
# pasillo libre: ninguna fachada puede invadir el carril (huellas y ejes de fuentes distintas no casan al centímetro)
lane = [e['g'].buffer(min(e['w']/2-.1, max(1.75, e['w']/2-.5)), quad_segs=3) for e in edges if not e['deck'] and not e['hid'] and e['cl'] < 8]
ltr = STRtree(lane); nb, cut = [], [0, 0.]
for b in B:
    p = b['p']; hit = [lane[i] for i in ltr.query(p, predicate='intersects')]
    if hit:
        q = SUB(p, unary_union(hit)); cut[0] += 1; cut[1] += p.area-q.area
        nb += [dict(b, p=k) for k in polys(q.buffer(-.15).buffer(.15, join_style='mitre')) if k.area > 7]
    else: nb.append(b)
print('edificios recortados', cut, len(B), '->', len(nb)); B = nb; allb = [b['p'] for b in B]; btree = STRtree(allb)
# ---------- usos del suelo ----------
LU = load(f"select subtype,class,geometry from {P('land_use')}")
lay = {'plaza': [], 'grass': [], 'pitch': [], 'lot': []}
for st, cl, g in LU:
    if g.area < 6: continue
    k = {'pedestrian':'plaza','plaza':'plaza','garden':'grass','grass':'grass','park':'grass','flowerbed':'grass','green':'grass','dog_park':'grass','village_green':'grass','tee':'grass','pitch':'pitch','track':'pitch','playground':'pitch','school':'lot','industrial':'lot','retail':'lot','commercial':'lot','university':'lot','hospital':'lot'}.get(cl)
    if k == 'grass' and g.area > 250000: continue
    if k: lay[k].append(g.buffer(0))
for t, cl, g in load(f"select subtype,class,geometry from {P('infrastructure')} where class in('parking','pier')"):
    if g.area > 30: lay['lot'].append(g.buffer(0))
for name, g in ped:
    ss = shapely.line_interpolate_point(g, np.linspace(.1, .9, 5), normalized=True)
    dd = btree.query_nearest(ss, return_distance=True, all_matches=False, max_distance=12)
    m = np.median(dd[1]) if len(dd[1]) else 5
    lay['plaza'].append(g.buffer(max(2, min(m-.3, 6 if (name or '').startswith('Paseo') else 5)), cap_style='flat'))
pools = [g.buffer(0) for (g,) in load(f"select geometry from {P('water')} where subtype not in('ocean','stream','canal') and class not in('ocean')") if g.area > 8]
lt = {k: (STRtree(v), v) for k, v in lay.items()}; lt['water'] = (STRtree(pools), pools)
def near(tv, bx): return unary_union([tv[1][i] for i in tv[0].query(bx)]) if len(tv[1]) else Polygon()
def enc(g, tx, tz, out):
    """polígono con huecos -> anillos en decímetros, primer punto absoluto en la tesela y resto en deltas"""
    for p in polys(g):
        if p.area < .6: continue
        rr = []
        for r in [p.exterior, *p.interiors]:
            if r is not p.exterior and Polygon(r).area < .6: continue
            c = np.rint((np.asarray(r.coords[:-1])-[tx*TILE, tz*TILE])*10).astype(int)
            keep = np.any(c != np.roll(c, 1, 0), 1); c = c[keep]
            if len(c) < 3: continue
            dl = np.diff(c, axis=0, prepend=0); rr.append(dl.ravel().tolist())
        if rr: out.append(rr)
def tile(a):
    tx, tz = a; bx = box(tx*TILE, tz*TILE, (tx+1)*TILE, (tz+1)*TILE); mg = bx.buffer(14, join_style='mitre')
    land = SUB(mg,ocean)
    if land.intersection(bx).area < 2: return a, None
    ids = sut.query(mg)
    bl = unary_union([allb[i].buffer(.35, join_style='mitre') for i in btree.query(mg)])
    rd = AND(unary_union([surf[i] for i in ids]),mg)
    rd = AND(SUB(rd.buffer(3.2, quad_segs=3).buffer(-3.2, quad_segs=3),bl),land)
    rd = rd.buffer(-.5, join_style='mitre').buffer(.5, join_style='mitre').simplify(.08)
    slow = unary_union([surf[i] for i in ids if not fast[i]])
    quick = unary_union([surf[i] for i in ids if fast[i]])
    out = {}; left = SUB(land,rd)
    def take(k, g, simp=.1):
        nonlocal left
        g = AND(g,left)
        if g.is_empty: return
        left = SUB(left,g); enc(AND(g,bx).simplify(simp), tx, tz, out.setdefault(k, []))
    enc(AND(rd,bx), tx, tz, out.setdefault('r', []))
    take('w', SUB(near(lt['water'], mg),bl))
    take('p', SUB(near(lt['pitch'], mg),bl))
    pz = near(lt['plaza'], mg); gr = near(lt['grass'], mg)
    take('z', pz)
    take('s', SUB(slow.buffer(2.4, quad_segs=3),gr))
    take('q', SUB(quick.buffer(1.6, quad_segs=2),gr))
    take('g', gr)
    take('a', beach)
    hull = bl.buffer(9, quad_segs=2).buffer(-8, quad_segs=2)
    take('l', unary_union([hull, near(lt['lot'], mg)]), .3)
    wide = AND(left.buffer(-6, quad_segs=2).buffer(7, quad_segs=2),left)   # los retales estrechos entre calle y fachada son acera, no descampado
    urb = bl.buffer(26, quad_segs=2)
    take('s', AND(SUB(left,wide),urb))
    take('e', left, .3)
    # muro de costa
    sh = shapely.intersection(ocean.boundary,bx) if shapely.intersects(ocean,bx) else None
    if sh is not None and not sh.is_empty:
        c = []
        for l in getattr(sh, 'geoms', [sh]):
            if l.geom_type == 'LineString' and l.length > .3:
                q = np.rint((np.asarray(l.simplify(.3).coords)-[tx*TILE, tz*TILE])*10).astype(int); c.append(np.diff(q, axis=0, prepend=0).ravel().tolist())
        if c: out['c'] = c
    return a, {k: v for k, v in out.items() if v}
if __name__ == '__main__':
    with Pool(4) as pool:
        T = dict(pool.imap_unordered(tile, [(x, z) for x in range(TX0, TX1) for z in range(TZ0, TZ1)], chunksize=8))
    ground = {f"{k[0]},{k[1]}": v for k, v in T.items() if v}
    # ---------- estilo, alturas y aristas de fachada ----------
    ctr = np.array([b['p'].centroid.coords[0] for b in B])
    shapely.prepare(allb)
    bout = collections.defaultdict(list); bcount = collections.Counter(); facades = []
    for i, b in enumerate(B):
        p = b['p'].simplify(.25)
        if p.geom_type != 'Polygon' or p.area < 8: p = b['p']
        area = p.area; f = b['f'] or 0; r = b['r']; cl = b['c'] or ''; c = Point(ctr[i]); nm = b['n']
        if nm in KNOWN: h = KNOWN[nm]*(f or r/3.4 or 1)/gmax[nm]
        elif b['h'] and (b['h'] > 30 or not f): h = max(b['h'], r*.9) if r else b['h']
        elif f: h = f*3.15+.9 if r < 3 or r < 40 or f > 12 else (f*3.15+r)/2+.5
        elif r > 2.2: h = (est(r)+(hsh(i,7)%100/100-.5)*.9)*3.15+.7
        else: h = 3.6 if area < 40 else 6.6
        if cl in ('roof', 'shed', 'hut', 'garage', 'shelter', 'service'): h = min(h, 5)
        h = max(2.8, min(h, 95)); fl = max(1, round((h-.6)/3.15))
        inport = port.contains(c)
        if cl in ('cathedral', 'church', 'religious', 'chapel'): st = 8
        elif cl in ('industrial', 'warehouse', 'hangar', 'silo', 'storage_tank') or (inport and area > 500 and fl <= 4) or (area > 3000 and fl <= 3 and cl not in ('public', 'school', 'hotel', 'hospital')): st = 5
        elif vegueta.contains(c) and fl <= 4: st = 0
        elif triana.contains(c) and fl <= 5: st = 1 if hsh(i) % 3 else 0
        elif fl >= 13: st = 3 if hsh(i) % 5 < 2 or cl in ('hotel', 'office', 'commercial') else 2
        elif cl in ('office', 'public', 'government', 'civic', 'hospital', 'commercial', 'retail', 'university') and fl >= 3: st = 6
        elif cl in ('apartments', 'residential') and 4 <= fl <= 9 and (area > 230) and ctr[i][1] > 1200: st = 7
        elif fl <= 3: st = 9 if (cl == 'detached' or ciudadj.contains(c)) else 4
        else: st = 2
        if nm == 'Torre Woermann' : st = 10
        ring = np.asarray(shapely.geometry.polygon.orient(p, 1.).exterior.coords)     # antihorario en (x,z)
        A_, B_ = ring[:-1], ring[1:]; dv = B_-A_; ln = np.hypot(*dv.T)+1e-9
        nrm = np.stack([dv[:, 1], -dv[:, 0]], 1)/ln[:, None]
        fr = np.zeros(len(ln), int); mids = (A_+B_)/2
        for off in (.8,):
            q = shapely.points(mids+nrm*off); hit = btree.query(q, 'within')
            for a_, j in zip(*hit):
                if j != i: fr[a_] = 2
        op = np.where(fr == 0)[0]
        if len(op):
            pr = shapely.points(mids[op]+nrm[op]*1.5); nn = sut.query_nearest(pr, return_distance=True, all_matches=False, max_distance=22)
            for a_, dist in zip(nn[0][0], nn[1]):
                if dist < (14 if ln[op[a_]] > 2.5 else 8): fr[op[a_]] = 1
        for e_ in range(len(ln)):
            if fr[e_] == 1 and ln[e_] > 2.5: facades.append((i, e_, LineString([A_[e_], B_[e_]]), nrm[e_]))
        tx, tz = int(math.floor(ctr[i][0]/TILE)), int(math.floor(ctr[i][1]/TILE))
        q = np.rint((ring[:-1]-[tx*TILE, tz*TILE])*10).astype(int)
        hx = hgt(ring[:-1, 0], ring[:-1, 1])
        rec = [round(h*10), st, ''.join(map(str, fr)), np.diff(q, axis=0, prepend=0).ravel().tolist()]
        if nm: rec.append(nm)
        b['key'] = (tx, tz); b['st'] = st; b['H'] = h; bcount[st] += 1
        bout[f"{tx},{tz}"].append(rec)
    print('estilos', sorted(bcount.items()), 'fachadas', len(facades))
    # ---------- rótulos con comercios reales ----------
    cols = [r[0] for r in con.execute(f"describe select * from {P('place')}").fetchall()]
    ty = 'taxonomy.primary' if 'taxonomy' in cols else 'basic_category' if 'basic_category' in cols else 'categories.primary'
    print('columnas lugares', cols)
    pl = load(f"select names.primary,{ty},confidence,geometry from {P('place')} where confidence>.55 and names.primary is not null order by confidence desc")
    ft = STRtree([f[2] for f in facades]); occ = collections.defaultdict(list); signs = collections.defaultdict(list); ns = 0
    bad = ('beach','park','bus_station','monument','landmark','plaza','atm','parking','neighborhood','real_estate_agent','structure','geographic')
    for nm, cat, cf, g in pl:
        if any(b_ in (cat or '') for b_ in bad) or len(nm) > 34: continue
        k = ft.query_nearest(g, max_distance=22, all_matches=False)
        if not len(k): continue
        i, e_, l, nr = facades[int(np.ravel(k)[0])]
        if B[i]['H'] < 3: continue
        s = l.project(g); W = min(l.length-.4, 5.2)
        if W < 2.2: continue
        free = None
        for ds in (0, 5.6, -5.6, 11.2, -11.2):
            t = min(max(s+ds, W/2+.2), l.length-W/2-.2)
            if all(abs(t-o) > (W+w_)/2+.25 for o, w_ in occ[(i, e_)]): free = t; break
        if free is None: continue
        occ[(i, e_)].append((free, W)); q = l.interpolate(free)
        t_ = (int(math.floor(q.x/TILE)), int(math.floor(q.y/TILE)))
        signs[f"{t_[0]},{t_[1]}"].append([round((q.x-t_[0]*TILE)*10), round((q.y-t_[1]*TILE)*10), round(math.degrees(math.atan2(nr[0], nr[1]))), round(W*10), nm, (cat or '')[:22]]); ns += 1
    print('rótulos', ns)
    # ---------- puntos ----------
    pts = collections.defaultdict(list)
    def put(k, x, z, *a):
        t_ = (int(math.floor(x/TILE)), int(math.floor(z/TILE))); pts[f"{t_[0]},{t_[1]}"].append([k, round((x-t_[0]*TILE)*10), round((z-t_[1]*TILE)*10), *a])
    et = STRtree([e['g'] for e in edges]); nt = 0
    trees = [(st, g) for st, g in load(f"select source_tags,geometry from {P('land')} where class='tree'") if g.within(world)]
    TP = [g for _, g in trees]
    inb = set(btree.query(TP, 'within')[0].tolist()); inr = {}
    for a_, j in zip(*sut.query(TP, 'within')): inr[int(a_)] = int(j)
    coastd = shapely.distance(np.array(TP), ocean)
    for i, (tg, g) in enumerate(trees):
        if i in inb: continue
        t_ = str(tg); x, z = g.x, g.y
        if i in inr:                                            # empuja a la acera los que caen en calzada
            j = int(et.query_nearest(g, all_matches=False)[0]) if False else int(np.ravel(et.query_nearest(g, all_matches=False))[-1]); e = edges[j]; q = e['g'].interpolate(e['g'].project(g))
            v = np.array([x-q.x, z-q.y]); l_ = np.hypot(*v)
            if l_ < .8 or l_ > 9: continue
            v = v/l_*(e['w']/2+.7); x, z = q.x+v[0], q.y+v[1]
        zone = hsh(int(x//45), int(z//45)) % 100
        palm = 'hoenix' in t_ or 'almera' in t_ or 'Arecaceae' in t_ or (not 'leaf_type' in t_ and zone < (62 if coastd[i] < 350 else 34))
        k = 0 if palm and hsh(i) % 4 else 1 if palm else 3 if 'icus' in t_ or zone > 86 else 4 if zone > 78 else 2
        put('t', x, z, k, hsh(i, 1) % 100); nt += 1
    sig = set()
    INF = load(f"select class,source_tags,geometry from {P('infrastructure')} where class in('crossing','traffic_signals','bus_stop','bench','waste_basket','bollard','recycling','street_lamp','fire_hydrant','fountain','post_box','bicycle_rental','artwork')")
    cross = []
    ntree = STRtree([Point(*n_) for n_ in nodes])
    for cl, tg, g in INF:
        if g.geom_type != 'Point': g = g.centroid
        if not g.within(world): continue
        if cl in ('crossing', 'traffic_signals'):
            j = int(np.ravel(et.query_nearest(g, all_matches=False))[-1]); e = edges[j]
            if e['g'].distance(g) > 5 or e['hid'] or e['deck'] or e['cl'] < 1: continue
            if cl == 'crossing' and 'unmarked' not in str(tg): cross.append((j, round(e['g'].project(g), 1)))
            if cl == 'traffic_signals' or (tg and 'traffic_signals' in str(tg)):
                b_ = [(Point(*nodes[n_]).distance(g), n_) for n_ in (e['a'], e['b']) if len(inc[n_]) > 2]
                if b_ and min(b_)[0] < 45: sig.add(min(b_)[1])
            continue
        if len(btree.query(g, 'within')): continue
        put({'bus_stop':'b','bench':'n','waste_basket':'w','bollard':'o','recycling':'c','street_lamp':'l','fire_hydrant':'h','fountain':'f','post_box':'p','bicycle_rental':'i','artwork':'x'}[cl], g.x, g.y)
    cr2 = []; seen = collections.defaultdict(list)
    for j, s in cross:
        if all(abs(s-o) > 6 for o in seen[j]) : seen[j].append(s); cr2.append([j, round(s*10)])
    print('árboles', nt, 'pasos', len(cr2), 'nodos con semáforo', len(sig))
    # ---------- salida ----------
    J = lambda o: json.dumps(o, separators=(',', ':'), ensure_ascii=False)
    def lines(o): return '{\n'+',\n'.join(J(k)+':'+J(v) for k, v in o.items())+'\n}\n'
    open(f'{OUT}/ground.json', 'w').write(lines(ground))
    keys = list(bout); hf = len(keys)//2
    open(f'{OUT}/buildings-1.json', 'w').write(lines({k: bout[k] for k in keys[:hf]})); open(f'{OUT}/buildings-2.json', 'w').write(lines({k: bout[k] for k in keys[hf:]}))
    open(f'{OUT}/signs.json', 'w').write(lines(signs)); open(f'{OUT}/points.json', 'w').write(lines(pts))
    E_ = []
    for e in edges:
        q = np.rint(np.asarray(e['g'].coords)*10).astype(int)
        E_.append([e['a'], e['b'], e['cl'], round(e['w']*10), e['ln'], e['ow'], e['pk'], e['kmh'], nmx(e['name']), e['deck'] | e['hid']*2 | e['link']*4, round(e['ta']*10), round(e['tb']*10), np.diff(q, axis=0, prepend=0).ravel().tolist()])
    open(f'{OUT}/roads.json', 'w').write('{"nodes":'+J([[round(a*10), round(b*10)] for a, b in nodes])+',\n"names":'+J(names)+',\n"signals":'+J(sorted(sig))+',\n"crossings":'+J(cr2)+',\n"edges":[\n'+',\n'.join(map(J, E_))+'\n]}\n')
    hh = np.rint(Hl*10).astype(int); dl = np.diff(hh, axis=1, prepend=0)
    # relieve lejano de la isla
    far = None
    if os.path.exists(f"{SRC}/demfar.npz"):
        f_ = np.load(f"{SRC}/demfar.npz"); fc = 400; fx = np.arange(-60, 61)*fc; fz = np.arange(-45, 100)*fc
        mx, mz = np.meshgrid(fx, fz); fh = dem_at(mx, mz, f_['A'], int(f_['X0']), int(f_['Y0']), 2**int(f_['Z']))
        far = dict(cell=fc, x0=int(fx[0]), z0=int(fz[0]), nx=len(fx), nz=len(fz), h=np.rint(gaussian_filter(fh, .5)).astype(int).ravel().tolist())
    open(f'{OUT}/terrain.json', 'w').write('{"cell":%d,"x0":%d,"z0":%d,"nx":%d,"nz":%d,"tile":%d,"far":%s,"rows":[\n' % (CELL, X0, Z0, nx, nz, TILE, J(far))+',\n'.join(J(r.tolist()) for r in dl)+'\n]}\n')
    S = Image.open(f"{SRC}/s2.png"); sw = 10.
    S.crop((int((X0+OX-OW[0])/sw), int((OW[3]-(OY-Z0))/sw), int((X1+OX-OW[0])/sw), int((OW[3]-(OY-Z1))/sw))).save(f'{OUT}/sat.jpg', quality=88)
