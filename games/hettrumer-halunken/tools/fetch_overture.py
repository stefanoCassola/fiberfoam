#!/usr/bin/env python3
"""Download the raw open geodata for the game world (needs: pyarrow, shapely).

usage: fetch_overture.py OUT_DIR
Reads the Overture Maps release straight from its public S3 bucket and the
Terrarium elevation tiles from the AWS terrain tile bucket.
"""
import concurrent.futures as cf, json, os, sys, time, urllib.request
import pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
from shapely import wkb
from shapely.geometry import mapping

OUT = sys.argv[1]
REL = os.environ.get('OVERTURE_RELEASE', '2026-12-16.0')
BB = (8.030, 49.500, 8.095, 49.552)
opt = {}
if os.environ.get('HTTPS_PROXY'): opt['proxy_options'] = os.environ['HTTPS_PROXY']
if os.environ.get('SSL_CERT_FILE'): opt['tls_ca_file_path'] = os.environ['SSL_CERT_FILE']
s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', **opt)
TYPES = {'building': 'buildings', 'segment': 'transportation', 'connector': 'transportation', 'place': 'places',
         'address': 'addresses', 'land_use': 'base', 'land': 'base', 'water': 'base', 'infrastructure': 'base'}


def read(path):
    f = pq.ParquetFile(s3.open_input_file(path)); md = f.metadata
    names = [md.schema.column(i).path for i in range(md.num_columns)]
    ix = {k: names.index('bbox.' + k) for k in ('xmin', 'xmax', 'ymin', 'ymax')}
    out = []
    for g in range(md.num_row_groups):
        st = {k: md.row_group(g).column(i).statistics for k, i in ix.items()}
        if all(st.values()) and not (st['xmin'].min <= BB[2] and st['xmax'].max >= BB[0] and st['ymin'].min <= BB[3] and st['ymax'].max >= BB[1]):
            continue
        t = f.read_row_group(g); b = t['bbox'].combine_chunks()
        m = pc.and_(pc.and_(pc.less_equal(b.field('xmin'), BB[2]), pc.greater_equal(b.field('xmax'), BB[0])),
                    pc.and_(pc.less_equal(b.field('ymin'), BB[3]), pc.greater_equal(b.field('ymax'), BB[1])))
        out += t.filter(m).to_pylist()
    return out


os.makedirs(OUT + '/dem', exist_ok=True)
for ty, theme in TYPES.items():
    base = f'overturemaps-us-west-2/release/{REL}/theme={theme}/type={ty}/'
    files = [x.path for x in s3.get_file_info(fs.FileSelector(base)) if x.path.endswith('.parquet')]
    with cf.ThreadPoolExecutor(24) as ex: rows = [r for part in ex.map(read, files) for r in part]
    feats = []
    for r in rows:
        geo = mapping(wkb.loads(r.pop('geometry'))); r.pop('bbox', None)
        feats.append({'type': 'Feature', 'geometry': geo, 'properties': r})
    json.dump({'type': 'FeatureCollection', 'features': feats}, open(f'{OUT}/{ty}.geojson', 'w'), default=str)
    print(ty, len(feats))
for x in range(8557, 8561):
    for y in range(5587, 5592):
        urllib.request.urlretrieve(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/14/{x}/{y}.png', f'{OUT}/dem/{x}-{y}.png')
