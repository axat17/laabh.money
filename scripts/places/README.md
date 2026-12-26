# Local places

The store search also covers US places from [Overture Maps](https://overturemaps.org) (open data, free to reuse; credits in `docs/legal/OPEN-SOURCE.md`).

- `pull.py` downloads the US part of the newest release. `build.py` turns it into small text files: business name, kind, number of towns, and up to three of them. No street addresses, phones, websites or map positions, and no doctors, lawyers, home services or private homes.
- The files are too big for `main`. They live alone on the `places-data` branch (one commit, replaced each time). The Deploy workflow copies them into the site. If that fails, the site keeps working with the tiny sample in `public/data/places`.
- Refresh: run the **Refresh places** workflow (it also runs every three months), or by hand:

```bash
pip install pyarrow duckdb
python scripts/places/pull.py .staging/places
python scripts/places/build.py .staging/places .staging/places-out
```
