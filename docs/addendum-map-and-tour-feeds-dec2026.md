# Addendum — map and tour feeds (2026-12-25)

Branch: `map-and-tour-feeds`, from `main` at `c20978f`. Part 2 only. Production was read. Feeds were measured on a local throwaway copy of production. Nothing merged, pushed, or deployed. No production tour. No production neighbourhood published. Streets were not written. Waiting for go.

Protocol 1.3.0 is already live. Backup taken before that publish: `/home/bernard/backups/bernardbolter-20261225-1420.sql.gz`. `/art-official/protocol` and `/api/corpus/briefing` both report 1.3.0, including step 8c.

## What was added

Five public JSON feeds. They do not use Payload’s `/api/tours`, `/api/source-photos`, or `/api/neighbourhoods`.

| Feed | Address |
|---|---|
| Map, paintings | `/api/map/paintings` |
| Map, photographs | `/api/map/photographs` |
| Map, outlines | `/api/map/outlines?city=berlin` |
| One neighbourhood | `/api/neighbourhood-page/{city}/{slug}` |
| One tour | `/api/tour/{slug}` |

Every answer is `Cache-Control: public, max-age=0, s-maxage=60, must-revalidate`, with `X-Feed-Bytes` set to the JSON size. `locale=en|de`, falling back to English. CORS is unchanged. Queries use allowlist `select` only. Full artworks are not loaded.

Shared place rule, used by every feed (`src/lib/mapFeeds/place.ts`): the main photograph’s object pin; if there is none, the painting’s `ach.mapAndTour.lat/lng`; otherwise no place. The neighbourhood comes from the photograph, or from the painting’s own point if there is no photograph. An unpublished neighbourhood is omitted from the painting, photograph, and tour answers. The neighbourhood page still names unpublished neighbours, with `published: false`.

`canBePainted` uses the pool rule: published, use paintable, status available or open-for-repainting, source type not client.

Small image is the 400w derivative.

GO additions, 25 Dec 2026: the paintings feed also sends the painting’s own `city` and `country`, and `photographId` when the main photograph is published. The photographs feed, and the photographs on the neighbourhood page, also send `fitsA4` and `fitsA3`.

Until Kreuzberg, Mitte, and the city of Berlin are published, `/api/map/outlines?city=berlin` and `/api/neighbourhood-page/berlin/kreuzberg` return 404. Paintings and photographs do not wait on that.

## Example answers

Measured on local `tour_and_map_test`, restored from the 14:20 production dump. For the measurement only, berlin, kreuzberg, and mitte were published, and two throwaway tours were created. Those writes were undone afterwards. Pretty-printed copies: `docs/map-and-tour-feeds/examples/`. Sizes below are the compact JSON on the wire.

### Map, paintings — 19,758 bytes, 72 paintings

All 16 gates named in protocol 1.3.0 are in this answer. Fourteen are series `gates-of-perception`. Brandenburger Tor 1899 and Hallesches Tor 1901 are series `a-colorful-history`.

Photograph pin, with neighbourhood:

```json
{
  "slug": "brandenburger-tor-1899",
  "title": "Brandenburger Tor. 1899",
  "series": "a-colorful-history",
  "paintingYear": 2017,
  "photographYear": { "year": "c. 1899", "yearFrom": 1899, "yearTo": 1899, "precision": "circa" },
  "place": { "lat": 52.5163, "lng": 13.3777 },
  "neighbourhood": { "slug": "mitte", "name": "Mitte", "city": "berlin" },
  "saleStatus": "sold",
  "image": "https://images.bernardbolter.com/brandenburger-tor-1899-400w.jpg"
}
```

No photograph, painting pin present. Neighbourhood is null here because the containing neighbourhood was still unpublished:

```json
{
  "slug": "reichstag-1894",
  "title": "Reichstag 1894",
  "series": "a-colorful-history",
  "paintingYear": 2020,
  "photographYear": null,
  "place": { "lat": 52.518942293816494, "lng": 13.375253685735897 },
  "neighbourhood": null,
  "saleStatus": "available",
  "image": "https://images.bernardbolter.com/reichstag-1894-400w.jpg"
}
```

No photograph and no painting pin:

```json
{
  "slug": "kotbusser-tor-2018",
  "title": "Kotbusser Tor 2018",
  "series": "gates-of-perception",
  "paintingYear": 2018,
  "photographYear": null,
  "place": null,
  "neighbourhood": null,
  "saleStatus": "sold",
  "image": "https://images.bernardbolter.com/kotbusser-tor-2018-400w.jpg"
}
```

`locale=de` returned the same English titles, 19,758 bytes. German titles are not in the catalogue yet.

### Map, photographs — 2,012 bytes

Unpublished photo 18 is absent. Photo 19 and photo 17 are painted, so `canBePainted` is false. Photo 4 is open for repainting. Photo 3 is available.

```json
{
  "locale": "en",
  "photographs": [
    {
      "id": 19,
      "title": "Brandenburger Tor, Berlin, 1899",
      "year": "c. 1899",
      "yearFrom": 1899,
      "yearTo": 1899,
      "precision": "circa",
      "place": { "lat": 52.5163, "lng": 13.3777 },
      "neighbourhood": { "slug": "mitte", "name": "Mitte", "city": "berlin" },
      "image": "https://images.bernardbolter.com/source-photo-19-web-400w.jpg",
      "captureTechnology": "Dry plate",
      "captureNote": null,
      "credit": "Lévy & Fils (L.L.), Paris — attributed, Brandenburger Tor, Berlin, 1899, c. 1899. public-domain.",
      "canBePainted": false
    },
    {
      "id": 17,
      "title": "Hallesches Tor, Berlin, 1901",
      "year": "1901",
      "yearFrom": 1901,
      "yearTo": 1901,
      "precision": "exact-year",
      "place": { "lat": 52.49776, "lng": 13.391969 },
      "neighbourhood": { "slug": "kreuzberg", "name": "Kreuzberg", "city": "berlin" },
      "image": "https://images.bernardbolter.com/source-photo-17-web-400w.jpg",
      "captureTechnology": "Dry plate",
      "captureNote": null,
      "credit": "Waldemar Titzenthaler, Hallesches Tor, Berlin, 1901, 1901. public-domain.",
      "canBePainted": false
    },
    {
      "id": 4,
      "title": "Hallesches Tor, Berlin, 1894",
      "year": "1894",
      "yearFrom": 1894,
      "yearTo": 1894,
      "precision": "exact-year",
      "place": { "lat": 52.498, "lng": 13.3911 },
      "neighbourhood": { "slug": "kreuzberg", "name": "Kreuzberg", "city": "berlin" },
      "image": "https://images.bernardbolter.com/source-photo-4-web-400w.jpg",
      "captureTechnology": "Dry plate",
      "captureNote": null,
      "credit": "Robert Prager, Hallesches Tor, Berlin, 1894, 1894. Berlinische Galerie. public-domain.",
      "canBePainted": true
    },
    {
      "id": 3,
      "title": "Berlin, Schloss, Schlossfreiheit und Schlossbruecke, Foto von Albert Schwartz, 1860.jpg",
      "year": "c. 1860",
      "yearFrom": 1860,
      "yearTo": 1860,
      "precision": "circa",
      "place": { "lat": 52.5174, "lng": 13.4022 },
      "neighbourhood": { "slug": "mitte", "name": "Mitte", "city": "berlin" },
      "image": "https://images.bernardbolter.com/source-photo-3-web-400w.jpg",
      "captureTechnology": "Wet plate collodion",
      "captureNote": null,
      "credit": "Friedrich Albert Schwartz, Berlin, Schloss, Schlossfreiheit und Schlossbruecke, Foto von Albert Schwartz, 1860.jpg, c. 1860. public-domain.",
      "canBePainted": true
    }
  ]
}
```

### Map, outlines — 14,052 bytes with berlin, kreuzberg, and mitte published

Credit: `ALKIS, Berlin Open Data, dl-de/zero-2.0`. Records: kreuzberg, mitte, berlin. Full outlines are in `docs/map-and-tour-feeds/examples/outlines.json`.

If all 110 Berlin records were published, the same feed would be 118,101 bytes, still under 2 MB.

Unpublished city: 404. Missing `city=`: 400.

### One neighbourhood, Kreuzberg — 4,794 bytes

Paintings: Hallesches Tor 1901 and Hallesches Tor 1894. Photographs that can be painted: here photo 4, close by photo 3, rest of city empty. Streets are still null. Full answer: `docs/map-and-tour-feeds/examples/kreuzberg.json`.

Neighbours:

```json
[
  { "slug": "alt-treptow", "name": "Alt-Treptow", "published": false },
  { "slug": "neukoelln", "name": "Neukölln", "published": false },
  { "slug": "schoeneberg", "name": "Schöneberg", "published": false },
  { "slug": "tempelhof", "name": "Tempelhof", "published": false },
  { "slug": "friedrichshain", "name": "Friedrichshain", "published": false },
  { "slug": "tiergarten", "name": "Tiergarten", "published": false },
  { "slug": "mitte", "name": "Mitte", "published": true }
]
```

Unpublished Neukölln: 404. `near=52.499,13.418` kept the same groups on this copy, because each group had one photograph.

### One tour — 1,146 bytes

Throwaway published tour only. Production still has no tour.

```json
{
  "locale": "en",
  "slug": "gates-of-perception",
  "title": "Gates of Perception",
  "idea": "A walk from gate to gate.",
  "introduction": "Start at the river.",
  "closing": "The wall is gone.",
  "line": { "type": "LineString", "coordinates": [[13.3777, 52.5163], [13.418, 52.499]] },
  "lineLabel": "Customs wall",
  "lineCredit": "throwaway rehearsal",
  "stops": [
    {
      "painting": {
        "slug": "brandenburger-tor-1899",
        "title": "Brandenburger Tor. 1899",
        "year": 2017,
        "image": "https://images.bernardbolter.com/brandenburger-tor-1899-400w.jpg"
      },
      "tourText": null,
      "photograph": {
        "image": "https://images.bernardbolter.com/source-photo-19-web-400w.jpg",
        "year": { "year": "c. 1899", "yearFrom": 1899, "yearTo": 1899, "precision": "circa" },
        "credit": "Lévy & Fils (L.L.), Paris — attributed, Brandenburger Tor, Berlin, 1899, c. 1899. public-domain."
      },
      "extraImage": null,
      "place": { "lat": 52.5163, "lng": 13.3777 },
      "neighbourhood": { "slug": "mitte", "name": "Mitte", "city": "berlin" }
    },
    {
      "painting": {
        "slug": "kotbusser-tor-2018",
        "title": "Kotbusser Tor 2018",
        "year": 2018,
        "image": "https://images.bernardbolter.com/kotbusser-tor-2018-400w.jpg"
      },
      "tourText": null,
      "photograph": null,
      "extraImage": null,
      "place": null,
      "neighbourhood": null
    }
  ]
}
```

Unpublished tour: 404.

## Kreuzberg streets, suggestion only

Seven named main streets from OpenStreetMap, Overpass, ways tagged primary, secondary, or tertiary:

1. Oranienstraße
2. Skalitzer Straße
3. Kottbusser Damm
4. Mehringdamm
5. Gitschiner Straße
6. Köpenicker Straße
7. Hasenheide

Source: OpenStreetMap. Licence: ODbL. Credit line: `© OpenStreetMap contributors`.

Picture: `docs/map-and-tour-feeds/kreuzberg-streets.png`. GeoJSON, not written to any database: `docs/map-and-tour-feeds/kreuzberg-streets.geojson` (164,439 bytes, 314 features). The ways were not clipped to the outline, so some lines run a little past the polygon.

Nothing was written to production.

## Tests

`pnpm typecheck`: pass.

`tests/unit/mapFeeds.spec.ts`: 9 tests, pass. Photograph pin before painting pin. Painting pin when there is no photograph. No place when neither pin exists. Neighbourhood from the photograph, otherwise from the painting point. Unpublished neighbourhood not sent. Pool `canBePainted`. Duplicate stop refused. `locale=de` otherwise English. The three map series, including the gates.

`tests/unit/tourStops.spec.ts`: 3 tests, pass.

`pnpm test:int`: 994 passed, 1 skipped, 6 failed, plus the known missing-import suite. Failures already known on main:

- `tests/unit/middleware.spec.ts` — missing `@/lib/cors`
- `tests/unit/getGridItemContainerSize.spec.ts` — 2 tests
- `tests/unit/mediaPublicUrl.spec.ts`
- `tests/unit/pgboss.spec.ts` — `boss.on`
- `tests/unit/stagedMedia.spec.ts` — `sourcePhotograph` vs `sourcePhotographs`

`tests/int/access-control.int.spec.ts` “artworks find uses published + artist-catalogued constraint” timed out at 5 seconds on this run. The other access-control tests passed. `tests/int/api.int.spec.ts` passed.

Throwaway checks, after the feeds were built:

- Unpublished tour 404. Unpublished neighbourhood 404. Unpublished photo 18 absent.
- No answer contained `askingPrice`, `hidden`, `releaseState`, `externalId`, `importedAt`, `clientPermission`, `storyNotes`, or `insuranceValue`.
- All 16 gates appear in the paintings feed.
- Reichstag 1894 has no photograph and uses its own pin.
- Kotbusser Tor 2018 has neither pin, so it has no place.
- `locale=de` fell back to English titles.

## Production steps, after go

Part 1 schema is already live. This deploy does not run `add-tour-and-map-schema.ts` and does not fill outlines again.

1. Back up production. Check the dump can be read.
2. Merge `map-and-tour-feeds` to `main`, push, deploy.
3. Checks, after deploy:
   - `GET /api/map/paintings` is 200, under 2 MB, and includes the gates.
   - `GET /api/map/photographs` is 200. Unpublished photo 18 is absent.
   - `GET /api/map/outlines?city=berlin` is 404 while the city is unpublished.
   - `GET /api/neighbourhood-page/berlin/kreuzberg` is 404 while Kreuzberg is unpublished.
   - `GET /api/tour/gates-of-perception` is 404. Do not create a tour.
   - `GET /api/tours` is still `totalDocs` 0.
   - Published neighbourhoods still 0, until the publish step below.
   - `/api/corpus/index` unchanged by this frontend work.
   - Homepage still has identity content without JavaScript.
4. Publish these three records, and only these three, when you say so:
   - city of Berlin (`berlin`)
   - Kreuzberg (`kreuzberg`)
   - Mitte (`mitte`)
5. After that publish:
   - `GET /api/map/outlines?city=berlin` is 200 and lists those three.
   - `GET /api/neighbourhood-page/berlin/kreuzberg` is 200.
   - `GET /api/neighbourhood-page/berlin/mitte` is 200.
   - Other neighbourhoods stay unpublished.

Do not write streets until the suggested lines are accepted. Do not create the tour record. German import and acolorfulhistory.com are out of scope.

## Decisions and mismatches

- Kotbusser Tor 2018 is supposed to use the painting pin, because its photograph is lost. The live record has no linked photograph and empty `ach.mapAndTour.lat/lng`, so the feed correctly returns no place. Cataloguing still needs to fill the pin.
- Protocol 1.3.0 names 16 gates. Fourteen published paintings are series `gates-of-perception`. Brandenburger Tor 1899 and Hallesches Tor 1901 are `a-colorful-history`. All 16 appear in the paintings feed.
- Neighbourhood-page photographs use the same public fields as `/api/map/photographs`, grouped with the pool’s ordering.
- The neighbourhood page returns 404 if the city record is unpublished, matching the outlines feed.
- Streets stay empty until a later write. The picture and GeoJSON are a suggestion only.

Report of other spec deviations: none.
