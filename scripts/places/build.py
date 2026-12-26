"""Step 2: turn the downloaded places into small text files the search box can load a piece at a time.
Usage: python scripts/places/build.py <work folder> <output folder>

Each file holds names that start with the same letters ("ani.txt"). One line per name and kind:
  Ani Ramen House<TAB>d<TAB>7<TAB>Montclair NJ;Jersey City NJ;Summit NJ      (kind, in how many towns, up to three of them)
We keep only a business name, its kind and its town: no street address, phone, website or map position."""
import collections, json, os, re, shutil, sys, unicodedata
import duckdb

work, out = sys.argv[1], sys.argv[2]
LIMIT = 120_000   # split a file when it gets bigger than this (bytes, before compression)
root = os.path.join(os.path.dirname(__file__), '..', '..')

# Kind letters; keep in step with KIND_CODE in src/lib/places/index.ts. First match wins. None = leave out.
FOOD_SHOP_OTHER = {'liquor_store', 'beer_wine_spirits_store', 'tobacco_shop', 'vitamin_and_supplement_store'}
FUN = {'movie_theater', 'amusement_attraction', 'museum', 'performing_arts_venue', 'stadium_arena', 'animal_attraction', 'gaming_venue'}
SPORT_FUN = {'bowling_alley', 'miniature_golf_course', 'indoor_playcenter', 'skating_rink', 'batting_cage', 'water_park'}
SPORT_SHOP = {'gym', 'fitness_studio', 'golf_course', 'dance_studio', 'gymnastics_center', 'cycling_class', 'boxing_gym'}
CARE = {'hair_salon', 'beauty_salon', 'nail_salon', 'barber', 'spa', 'pet_care_service', 'veterinary_care', 'massage_therapy', 'tanning_salon', 'skin_care_and_makeup', 'hair_removal', 'shoe_repair'}
def kind(tax):
    a, b, c = (list(tax) + [None] * 3)[:3]
    if a == 'food_and_drink': return 'd'
    if a == 'lodging': return None if b in ('private_lodging', 'cabin', 'cottage', 'retreat') else 'h'  # private homes stay out
    if a == 'shopping':
        if c == 'pharmacy_and_drug_store': return 'p'
        if b == 'food_and_beverage_store': return 'o' if c in FOOD_SHOP_OTHER else 'g'
        if c == 'farmers_market': return 'g'
        return None if c == 'pawn_shop' or b == 'kiosk' else 'o'
    if a == 'travel_and_transportation':
        if b == 'fueling_station': return None if c == 'ev_charging_station' else 'f'
        if b == 'vehicle_service': return 'o' if c in ('automotive_service', 'motorcycle_service') else None
        if b == 'parking': return 't' if c != 'bike_parking' else None
        if b == 'ground_transport_facility_or_service': return 't' if c in ('taxi_or_ride_share_service', 'rail_facility_or_service') else None
        return 'v' if c in ('travel_agent', 'tour_operator') else None
    if a == 'arts_and_entertainment': return 'e' if b in FUN and c != 'casino' else None
    if a == 'sports_and_recreation': return 'e' if c in SPORT_FUN else 'o' if c in SPORT_SHOP else None
    if a == 'lifestyle_services': return 'o' if c in CARE else None
    return None

plain = lambda s: re.sub(r'[\u0300-\u036f]', '', unicodedata.normalize('NFD', s.lower()))
def key(s):  # same rule as placeKey() in src/lib/places/index.ts
    k = re.sub(r'[^a-z0-9]+', ' ', re.sub(r"['’`]", '', plain(s))).strip()
    return re.sub(r'^the ', '', k).replace(' ', '')
def tidy(name):
    n = re.sub(r'\s+', ' ', name).strip().strip('-–|,. ')
    if not 2 <= len(n) <= 60 or re.search(r'https?:|www\.|\.com\b|@|\d{6,}|[\t;<>{}\\]', n) or not re.search('[A-Za-z]', n): return None
    if re.search(r'\bclosed\b|\bparking lot$', n, re.I): return None
    return n.title().replace('’S', '’s').replace("'S", "'s") if n.isupper() and len(n) > 5 else n
def tidy_city(c, st):
    c = re.sub(r'\s+', ' ', c or '').strip(); st = (st or '').replace('US-', '').upper()
    if not re.fullmatch(r"[A-Za-z .'’-]{2,28}", c) or not re.fullmatch('[A-Z]{2}', st): return None
    return f'{c.title() if c.isupper() or c.islower() else c} {st}'

known = {key(n) for m in json.load(open(f'{root}/public/data/merchants.json')) for n in [m['name'], *m['aliases']]}
con = duckdb.connect()
rows = con.execute(f"""select name, city, st, tax, count(*) n from '{work}/us*.parquet'
  where name is not null and tax is not null and coalesce(op,'open')='open' and conf >= case when tax[1]='food_and_drink' then 0.6 else 0.75 end
  group by all""")
names, kinds, towns = collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter)
while (batch := rows.fetchmany(200_000)):
    for name, city, st, tax, n in batch:
        k = kind(tax); t = tidy(name) if k else None
        if not t: continue
        q = key(t)
        if len(q) < 2 or q in known: continue  # chains in our own list already have a better entry
        names[q][t] += n; kinds[q][k] += n
        if (c := tidy_city(city, st)): towns[q, k][c] += n
lines = {}
for q, ks in kinds.items():
    total = sum(ks.values()); best = names[q].most_common(1)[0][0]
    lines[q] = ''.join(f"{best}\t{k}\t{len(towns[q, k]) or 1}\t{';'.join(c for c, _ in towns[q, k].most_common(3))}\n" for k, n in ks.most_common() if n >= total * .25)
print('names', len(lines), 'places', sum(sum(k.values()) for k in kinds.values()), 'MB', sum(map(len, lines.values())) >> 20)

shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
index = []
def write(prefix, qs):
    qs.sort(key=lambda q: (-sum(len(towns[q, k]) for k in kinds[q]), q))
    open(f'{out}/{prefix}.txt', 'w', encoding='utf-8').write(''.join(lines[q] for q in qs)); index.append(prefix)
def split(prefix, qs):
    if len(prefix) >= 2 and (sum(len(lines[q]) for q in qs) <= LIMIT or len(prefix) >= 14): return write(prefix, qs)
    groups = collections.defaultdict(list)
    for q in qs: groups[q[:len(prefix) + 1]].append(q)
    own = groups.pop(prefix, None)
    if own: write(prefix, own)
    for p, g in groups.items(): split(p, g)
split('', list(lines))
release = open(f'{work}/release.txt').read().strip()
json.dump({'release': release, 'places': sum(sum(k.values()) for k in kinds.values()), 'names': len(lines), 'files': ' '.join(sorted(index))}, open(f'{out}/index.json', 'w'), separators=(',', ':'))
print('files', len(index), 'kinds', collections.Counter(k for ks in kinds.values() for k in ks.elements()).most_common())
# Never publish a broken download: a normal release has far more than this.
if len(lines) < 1_000_000 or 'd' not in {k for ks in kinds.values() for k in ks}: sys.exit('Too few places. Something went wrong with the download.')
