import { _clearNearbyCache, fetchNearby, NearbyError } from './overpass';

const ok = (elements: unknown[]) => ({ ok: true, status: 200, json: async () => ({ elements }) }) as unknown as Response;
const el = { type: 'node', id: 1, lat: 40.7501, lon: -73.99, tags: { amenity: 'fuel', name: 'Shell' } };

beforeEach(() => _clearNearbyCache());

describe('fetchNearby', () => {
  it('POSTs a rounded query and falls back to the second server', async () => {
    const calls: string[] = [];
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(url);
      expect(init?.method).toBe('POST');
      expect(String(init?.body)).toContain('40.75%2C-73.99'); // rounded, url-encoded
      if (calls.length === 1) return { ok: false, status: 504 } as Response;
      return ok([el]);
    });
    const r = await fetchNearby({ lat: 40.75012, lon: -73.99031 }, [], { fetcher: fetcher as unknown as typeof fetch, endpoints: ['https://a', 'https://b'] });
    expect(calls).toEqual(['https://a', 'https://b']);
    expect(r).toHaveLength(1);
    expect(r[0].category).toBe('gas');
  });
  it('makes a second pass when every server is busy the first time', async () => {
    let n = 0;
    const fetcher = vi.fn(async () => (++n <= 2 ? ({ ok: false, status: 429 } as Response) : ok([el])));
    const r = await fetchNearby({ lat: 40.75, lon: -73.99 }, [], { fetcher: fetcher as unknown as typeof fetch, endpoints: ['https://a', 'https://b'] });
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(r).toHaveLength(1);
  });
  it('treats a 200 answer with a timeout remark as a failure and tries the next server', async () => {
    let n = 0;
    const fetcher = vi.fn(async () => (++n === 1 ? ({ ok: true, status: 200, json: async () => ({ elements: [], remark: 'runtime error: Query timed out in "query" at line 3' }) }) as unknown as Response : ok([el])));
    const r = await fetchNearby({ lat: 40.75, lon: -73.99 }, [], { fetcher: fetcher as unknown as typeof fetch, endpoints: ['https://a', 'https://b'] });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(r).toHaveLength(1);
  });
  it('caches in memory and filters by the real radius', async () => {
    const fetcher = vi.fn(async () => ok([el, { ...el, id: 2, lat: 40.80, name: 'far' }]));
    const opts = { fetcher: fetcher as unknown as typeof fetch, endpoints: ['https://a'], radiusM: 1500 };
    const a = await fetchNearby({ lat: 40.75, lon: -73.99 }, [], opts);
    const b = await fetchNearby({ lat: 40.7501, lon: -73.9899 }, [], opts);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(a).toHaveLength(1); expect(b).toHaveLength(1);
  });
  it('reports network errors and aborts', async () => {
    const down = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
    await expect(fetchNearby({ lat: 1, lon: 1 }, [], { fetcher: down as unknown as typeof fetch, endpoints: ['https://a', 'https://b'] })).rejects.toMatchObject({ kind: 'network' });
    const ctl = new AbortController(); ctl.abort();
    await expect(fetchNearby({ lat: 2, lon: 2 }, [], { fetcher: down as unknown as typeof fetch, signal: ctl.signal })).rejects.toBeInstanceOf(NearbyError);
  });
});
