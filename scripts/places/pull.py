"""Step 1: download US places from Overture Maps (free, open data) into a work folder. Only the columns we need.
Usage: python scripts/places/pull.py <work folder>        needs: pip install pyarrow duckdb"""
import concurrent.futures as cf, os, re, sys
import pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq

work = sys.argv[1]; os.makedirs(work, exist_ok=True)
opts = {}
if (m := re.match(r'https?://(?:([^:]*):([^@]*)@)?([^:/]+):(\d+)', os.environ.get('HTTPS_PROXY', ''))):
    opts['proxy_options'] = {'scheme': 'http', 'host': m[3], 'port': int(m[4]), **({'username': m[1], 'password': m[2]} if m[1] else {})}
if os.environ.get('SSL_CERT_FILE'): opts['tls_ca_file_path'] = os.environ['SSL_CERT_FILE']
s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', **opts)
ROOT = 'overturemaps-us-west-2/release'
release = sorted(x.base_name for x in s3.get_file_info(fs.FileSelector(ROOT)) if x.type == fs.FileType.Directory)[-1]
files = [x.path for x in s3.get_file_info(fs.FileSelector(f'{ROOT}/{release}/theme=places/type=place'))]
COLS = ['names.primary', 'addresses.list.element.locality', 'addresses.list.element.region', 'addresses.list.element.country', 'confidence', 'operating_status', 'taxonomy.hierarchy.list.element', 'bbox.xmin', 'bbox.ymin']
US = [(-125.1, 24.3, -66.8, 49.5), (-180, 51, -129, 71.6), (-161, 18.7, -154.5, 22.4)]  # mainland, Alaska, Hawaii

def one(i):
    out = f'{work}/us{i}.parquet'
    if os.path.exists(out): return
    f = pq.ParquetFile(files[i], filesystem=s3, pre_buffer=True); md = f.metadata
    idx = {md.row_group(0).column(j).path_in_schema: j for j in range(md.num_columns)}
    def near(g):
        s = lambda n: md.row_group(g).column(idx[n]).statistics
        x0, x1, y0, y1 = s('bbox.xmin').min, s('bbox.xmax').max, s('bbox.ymin').min, s('bbox.ymax').max
        return any(x1 >= a and x0 <= c and y1 >= b and y0 <= d for a, b, c, d in US)
    groups = [g for g in range(md.num_row_groups) if near(g)]; parts = []
    for k in range(0, len(groups), 24):
        t = f.read_row_groups(groups[k:k + 24], columns=COLS)
        t = t.filter(pc.greater(pc.coalesce(pc.list_value_length(t['addresses']), 0), 0))
        a = pc.list_element(t['addresses'].combine_chunks(), 0)
        q = pa.table({'name': pc.struct_field(t['names'].combine_chunks(), 'primary'), 'city': pc.struct_field(a, 'locality'), 'st': pc.struct_field(a, 'region'),
                      'conf': t['confidence'].combine_chunks(), 'op': t['operating_status'].combine_chunks(), 'tax': pc.struct_field(t['taxonomy'].combine_chunks(), 'hierarchy')})
        parts.append(q.filter(pc.fill_null(pc.equal(pc.struct_field(a, 'country'), 'US'), False)))
    if parts: pq.write_table(pa.concat_tables(parts), out + '.part', compression='zstd'); os.rename(out + '.part', out)
    print(i, sum(p.num_rows for p in parts), flush=True)

with cf.ThreadPoolExecutor(6) as ex:
    for r in [ex.submit(one, i) for i in range(len(files))]: r.result()
open(f'{work}/release.txt', 'w').write(release)
