# Addendum — Photo archive preparation check (Phase 0)

*Read-only. 20 Dec 2026. Code line numbers are from `main` at `1d1803d` (GitHub `bernardbolter/bernardbolter-com`, same commit as the deployed Netcup tree). Live data is from unauthenticated GET requests to `https://bernardbolter.com/api/…` on 20 Dec 2026. No recommendations.*

## Scope and sources

| Item | Value |
|---|---|
| Date of data reads | 20 Dec 2026 |
| Code authority | GitHub `main` `1d1803d307f07c89c53fb31f33facb0be06c57ef` — *Force-static public archive HTML under dynamic segments.* (11 Dec 2026) |
| Deployed tree | `/home/bernard/apps/bernardbolter` at `1d1803d`, branch `main` tracking `origin/main`. Working tree: modified `tsconfig.json`; untracked `.env.backup-*` and `.next-broken-20260824T152054Z/` |
| Local Desktop checkout | Source files under this workspace were not readable for grep/read during the check (macOS `Operation not permitted`). The output file was written successfully. Code inventory used GitHub/`1d1803d`, which matches the deployed tree. 19 Dec audit recorded local `Artworks.ts` as 141 bytes larger than `1d1803d`; that difference was not re-measured today. |
| Data source | Unauthenticated Payload REST GET. Collection `ach-neighborhood-sources` anonymous read is `published = true` only (`src/collections/AchNeighborhoodSources.ts` 27–31). |
| `.env` | Not opened. Variable **names** only, from code. |
| `tsc --noEmit` | Not run: Desktop checkout unreadable; `/tmp` clone has no `node_modules`. |
| Corpus regression GET | `https://bernardbolter.com/api/corpus/index` → HTTP 200, 43656 bytes, TTFB 0.401s |

---

## 1. `ach-neighborhood-sources`

Collection config: `src/collections/AchNeighborhoodSources.ts`. Registered in `src/payload.config.ts` 46, 161. Shared option lists: `src/fields/neighborhoodCommissionShared.ts`.

### 1.1 Fields

| Field | Type | Localized | Required | Relation | Default | File:line |
|---|---|---|---|---|---|---|
| `published` | checkbox | no | no | — | `false` | `AchNeighborhoodSources.ts` 38–44 |
| `status` | select (`available` \| `held` \| `commissioned` \| `painted`) | no | yes | — | `available` | `AchNeighborhoodSources.ts` 46–55; options `neighborhoodCommissionShared.ts` 16–21 |
| `sortOrder` | number | no | no | — | `0` | `AchNeighborhoodSources.ts` 57–63 |
| `city` | select (`san-francisco` only) | no | yes | — | `san-francisco` | `AchNeighborhoodSources.ts` 65–75; options `neighborhoodCommissionShared.ts` 2–6 |
| `neighborhood` | text | no | yes | — | — | `AchNeighborhoodSources.ts` 77–83 |
| `sourceImage` | upload | no | yes | `media` | — | `AchNeighborhoodSources.ts` 85–92 |
| `sourceImageAltText` | text | yes | no | — | — | `AchNeighborhoodSources.ts` 94–98 |
| `sourceTitle` | text | yes | no | — | — | `AchNeighborhoodSources.ts` 100–104 |
| `sourceCreator` | text | no | no | — | — | `AchNeighborhoodSources.ts` 106–111 |
| `sourceCreatorWikidataUri` | text | no | no | — | — | `AchNeighborhoodSources.ts` 113–116 |
| `approximateDate` | text | no | no | — | — | `AchNeighborhoodSources.ts` 118–121 |
| `imageCaptureType` | relationship | no | no | `image-capture-technologies` | — | `AchNeighborhoodSources.ts` 123–129 |
| `sourceWikidataUri` | text | no | no | — | — | `AchNeighborhoodSources.ts` 131–136 |
| `sourceWikimediaCommonsUrl` | text | no | no | — | — | `AchNeighborhoodSources.ts` 138–141 |
| `sourceInstitution` | text | no | no | — | — | `AchNeighborhoodSources.ts` 143–148 |
| `sourceInstitutionWikidataUri` | text | no | no | — | — | `AchNeighborhoodSources.ts` 150–153 |
| `sourceInstitutionUrl` | text | no | no | — | — | `AchNeighborhoodSources.ts` 155–160 |
| `sourceLicense` | select (`cc0` \| `cc-by` \| `cc-by-sa` \| `public-domain` \| `other`) | no | no | — | — | `AchNeighborhoodSources.ts` 162–166; options `neighborhoodCommissionShared.ts` 8–14 |
| `sourceLicenseUrl` | text | no | no | — | — | `AchNeighborhoodSources.ts` 168–171 |
| `sourceCredit` | text | no | no | — | — | `AchNeighborhoodSources.ts` 173–179 |
| `resultingArtwork` | relationship | no | no | `artworks` | — | `AchNeighborhoodSources.ts` 181–187 |
| `createdAt` / `updatedAt` | date (Payload timestamps) | no | — | — | auto | collection default; types `payload-types.ts` 4738–4739 |

Admin: `useAsTitle: 'sourceTitle'` (`AchNeighborhoodSources.ts` 22). No collection hooks that compute `sourceCredit` (unlike `artworkAchBeforeChange` on Artworks).

### 1.2 Records

| Probe | Result |
|---|---|
| `GET /api/ach-neighborhood-sources?limit=100&depth=1&locale=all` | HTTP 200, `totalDocs: 0` |
| Same with `where[published][equals]=false` | HTTP 200, `totalDocs: 0` (anonymous access still forces `published = true`) |
| `draft=true` | HTTP 200, `totalDocs: 0` |
| Authenticated / unpublished inventory | Not visible to this unauthenticated check |

| id | title/name | has image | stored px | filled fields |
|---|---|---|---|---|
| — | — | — | — | no records returned |

### 1.3 Artworks linking via `ach.neighborhoodCommission.neighborhoodSource`

Relation definition: `src/collections/Artworks.ts` 2778–2784.

| Probe | Result |
|---|---|
| `GET /api/artworks?where[ach.neighborhoodCommission.neighborhoodSource][exists]=true` | `totalDocs: 0` |
| Scan of published `a-colorful-history` (55), `gates-of-perception` (14), `mediums-of-perception` (3) | `neighborhoodSource` empty on all 72 |
| Global `neighborhood-commissions` | HTTP 200; `active: true`, `city: san-francisco` |

---

## 2. Source images on artworks

Query: `GET /api/artworks?limit=50&depth=1&locale=en&where[ach.sourcePhotograph.sourceImage][exists]=true` → `totalDocs: 35`. All 35 are `seriesSlug: a-colorful-history`, `status` published (anonymous read).

`ach.sourcePhotographs` is **not queryable** (`The following path cannot be queried: ach.sourcePhotographs`). Series scan of the 72 ACH-family records: 32 of the 35 also have `ach.sourcePhotographs[]`; 0 records have the array without `sourcePhotograph.sourceImage`. Gates (14) and Mediums of Perception (3): 0 source images.

Storage for every row below: Cloudflare R2, public host `images.bernardbolter.com`, object key = `filename` (no local `media/` directory on the server). Media records expose Payload upload metadata (`filename`, `width`, `height`, `filesize`, `mimeType`, `url`, `sizes.thumbnail`) and `alt`. No source-URL field exists on Media (`src/collections/Media.ts` 71–76).

`sourceWikimediaCommonsUrl`, `sourceInstitutionUrl`, and `sourceWikidataUri` are empty on all 35. No Commons / institution file URL was found on the artwork JSON or the media record.

| Count | Pattern |
|---|---|
| 35 | `ach.sourcePhotograph.sourceImage` filled |
| 32 | `ach.sourcePhotographs[]` also filled |
| 3 | primary image only, empty array: `berliner-schloss-1900`, `brandenburger-tor-1899`, `cliff-house-1863` |
| 1 | array media id ≠ primary: `jungfernstieg-1890` (array `357`, primary `358`; both 1200×902, both 194575 bytes) |
| 30 | stored width exactly 1500 px |
| 2 | metadata beyond the image: `brandenburger-tor-1899`, `cliff-house-1863` |
| 0 | Commons URL recorded |
| 20 | other published ACH slugs with neither primary nor array source image (listed after the table) |

| slug | primary media id | primary filename | stored px | filesize bytes | array media id | array filename | array px | R2 URL | Commons / source URL on artwork or media | metadata filled besides image | looks like |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `adolf-sutro-1830-1898` | 85 | `adolf-sutro-1830-1898-historical-photo.jpg` | 1500×2167 | 176465 | 85 | `adolf-sutro-1830-1898-historical-photo.jpg` | 1500×2167 | https://images.bernardbolter.com/adolf-sutro-1830-1898-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `alcatraz-1938` | 76 | `alcatraz-1938-historical-photo.jpg` | 1500×1639 | 236992 | 76 | `alcatraz-1938-historical-photo.jpg` | 1500×1639 | https://images.bernardbolter.com/alcatraz-1938-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `alexanderplatz-1903` | 60 | `alexanderplatz-1903-historical-photo.jpg` | 1500×1128 | 275697 | 60 | `alexanderplatz-1903-historical-photo.jpg` | 1500×1128 | https://images.bernardbolter.com/alexanderplatz-1903-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `baker-beach-1935` | 83 | `baker-bridge-1936-historical-photo.jpg` | 1500×1179 | 145875 | 83 | `baker-bridge-1936-historical-photo.jpg` | 1500×1179 | https://images.bernardbolter.com/baker-bridge-1936-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `berliner-schloss-1900` | 359 | `berlin-schloss-1900-web.jpg` | 3308×2156 | 758463 | — | `—` | — | https://images.bernardbolter.com/berlin-schloss-1900-web.jpg | none recorded | — | web copy by filename; stored long side 3308 px |
| `brandenburger-tor-1899` | 2 | `berlin-brandenburg-gate-1899-lucien-levy.jpg` | 1600×1213 | 685790 | — | `—` | — | https://images.bernardbolter.com/berlin-brandenburg-gate-1899-lucien-levy.jpg | none recorded | sourceCreator, approximateDate, approximateDateYear, imageCaptureType=dry-plate, sourceLicense, sourceCredit | looks like a web/downscaled copy (long side 1600 px) |
| `candlestick-park-1956` | 66 | `candlestick-1959-historical-photo.jpg` | 1500×1019 | 395246 | 66 | `candlestick-1959-historical-photo.jpg` | 1500×1019 | https://images.bernardbolter.com/candlestick-1959-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `city-hall-1906` | 52 | `city-hall-1906-historical-photo.jpg` | 1500×1049 | 232256 | 52 | `city-hall-1906-historical-photo.jpg` | 1500×1049 | https://images.bernardbolter.com/city-hall-1906-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `cliff-house-1863` | 21 | `cliff-house-1863-historical-photo.jpg` | 1500×1145 | 265511 | — | `—` | — | https://images.bernardbolter.com/cliff-house-1863-historical-photo.jpg | none recorded | sourceTitle, approximateDate, approximateDateYear, imageCaptureType=dry-plate, sourceInstitution, sourceLicense, sourceCredit | downscaled copy (width stored as 1500 px) |
| `cliff-house-1899` | 81 | `cliff-house-1899-historical-photo.jpg` | 1500×982 | 152616 | 81 | `cliff-house-1899-historical-photo.jpg` | 1500×982 | https://images.bernardbolter.com/cliff-house-1899-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `cliff-house-1901` | 68 | `cliff-house-1901-historical-photo.jpg` | 1500×883 | 151704 | 68 | `cliff-house-1901-historical-photo.jpg` | 1500×883 | https://images.bernardbolter.com/cliff-house-1901-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `cliff-house-1902` | 54 | `cliff-house-1902-historical-photo.jpg` | 1500×1186 | 157760 | 54 | `cliff-house-1902-historical-photo.jpg` | 1500×1186 | https://images.bernardbolter.com/cliff-house-1902-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `dennewitzstrasse-1905` | 64 | `dennewitz-straße-1905-historical-photo.jpg` | 1500×1126 | 293815 | 64 | `dennewitz-straße-1905-historical-photo.jpg` | 1500×1126 | https://images.bernardbolter.com/dennewitz-straße-1905-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `emperor-norton-1818-1880` | 79 | `emperor-norton-1818-1880-historical-photo.jpg` | 1500×2156 | 594981 | 79 | `emperor-norton-1818-1880-historical-photo.jpg` | 1500×2156 | https://images.bernardbolter.com/emperor-norton-1818-1880-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `ferry-building-1875` | 44 | `ferry-building-1875-historical-photo.jpg` | 1500×1159 | 298166 | 44 | `ferry-building-1875-historical-photo.jpg` | 1500×1159 | https://images.bernardbolter.com/ferry-building-1875-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `golden-gate-bridge-1935` | 26 | `golden-gate-bridge-1936-historical-photo.jpg` | 1500×1159 | 217462 | 26 | `golden-gate-bridge-1936-historical-photo.jpg` | 1500×1159 | https://images.bernardbolter.com/golden-gate-bridge-1936-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `grant-street-1906` | 28 | `grant-street-1906-historical-photo.jpg` | 1500×1159 | 326384 | 28 | `grant-street-1906-historical-photo.jpg` | 1500×1159 | https://images.bernardbolter.com/grant-street-1906-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `hallesches-tor-1894` | 58 | `hallesches-tor-1894-historical-photo.jpg` | 1500×1109 | 396401 | 58 | `hallesches-tor-1894-historical-photo.jpg` | 1500×1109 | https://images.bernardbolter.com/hallesches-tor-1894-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `hallesches-tor-1901` | 282 | `Hallesches_Tor_1901.jpg` | 3500×2126 | 2476963 | 282 | `Hallesches_Tor_1901.jpg` | 3500×2126 | https://images.bernardbolter.com/Hallesches_Tor_1901.jpg | none recorded | — | larger than the 1500 px set; original size unknown (no source URL recorded) |
| `judah-street-1903` | 56 | `judah-street-1903-historical-street.jpg` | 1500×1048 | 301341 | 56 | `judah-street-1903-historical-street.jpg` | 1500×1048 | https://images.bernardbolter.com/judah-street-1903-historical-street.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `jungfernstieg-1890` | 358 | `vintage-historic-photos-of-hamburg-germany-circa-1890s-19th-century-4.jpg` | 1200×902 | 194575 | 357 (differs from primary 358) | `vintage-historic-photos-of-hamburg-germany-circa-1890s-19th-century-03.jpg` | 1200×902 | https://images.bernardbolter.com/vintage-historic-photos-of-hamburg-germany-circa-1890s-19th-century-4.jpg | none recorded | — | looks like a web/downscaled copy (long side 1200 px) |
| `lombard-street-1922` | 34 | `lombard-street-1922_og.jpg` | 1600×1236 | 703656 | 34 | `lombard-street-1922_og.jpg` | 1600×1236 | https://images.bernardbolter.com/lombard-street-1922_og.jpg | none recorded | — | looks like a web/downscaled copy (long side 1600 px) |
| `market-street-1906` | 30 | `market-street-1906-historical-photo.jpg` | 1500×1159 | 466016 | 30 | `market-street-1906-historical-photo.jpg` | 1500×1159 | https://images.bernardbolter.com/market-street-1906-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `north-beach-1856` | 70 | `north-beach-1856-historical-photo.jpg` | 1500×1158 | 257013 | 70 | `north-beach-1856-historical-photo.jpg` | 1500×1158 | https://images.bernardbolter.com/north-beach-1856-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `portsmouth-square-1851` | 38 | `portsmouth-square-1851-historical-photo.jpg` | 1500×729 | 151606 | 38 | `portsmouth-square-1851-historical-photo.jpg` | 1500×729 | https://images.bernardbolter.com/portsmouth-square-1851-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `powell-street-1895` | 32 | `powell-street-1895-historical-photo.jpg` | 1500×1159 | 269761 | 32 | `powell-street-1895-historical-photo.jpg` | 1500×1159 | https://images.bernardbolter.com/powell-street-1895-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `san-francisco-city-1906` | 74 | `san-francisco-1906-historical-photo.jpg` | 1500×589 | 167288 | 74 | `san-francisco-1906-historical-photo.jpg` | 1500×589 | https://images.bernardbolter.com/san-francisco-1906-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `south-park-1865` | 36 | `south-park-1865-historical-photo.jpg` | 1500×1103 | 276995 | 36 | `south-park-1865-historical-photo.jpg` | 1500×1103 | https://images.bernardbolter.com/south-park-1865-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `spittlemarkt-1909` | 62 | `spittelmarkt-1909-historical-photo.jpg` | 1500×1185 | 378371 | 62 | `spittelmarkt-1909-historical-photo.jpg` | 1500×1185 | https://images.bernardbolter.com/spittelmarkt-1909-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `telegraph-hill-1868` | 24 | `telegraph-hill-1868-historical-photo.jpg` | 1500×1159 | 323496 | 24 | `telegraph-hill-1868-historical-photo.jpg` | 1500×1159 | https://images.bernardbolter.com/telegraph-hill-1868-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `twin-peaks-1882` | 46 | `twin-peaks-1868-historical-photograph.jpg` | 1500×1159 | 231674 | 46 | `twin-peaks-1868-historical-photograph.jpg` | 1500×1159 | https://images.bernardbolter.com/twin-peaks-1868-historical-photograph.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `union-rally-1861` | 40 | `union-rally-1863-historical-photo.jpg` | 1500×1159 | 360654 | 40 | `union-rally-1863-historical-photo.jpg` | 1500×1159 | https://images.bernardbolter.com/union-rally-1863-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `waterfront-1950` | 48 | `waterfront-1850-historical-photo.jpg` | 1500×1159 | 396104 | 48 | `waterfront-1850-historical-photo.jpg` | 1500×1159 | https://images.bernardbolter.com/waterfront-1850-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `west-portal-1920` | 42 | `west-portal-1920-historical-photo.jpg` | 1500×742 | 255579 | 42 | `west-portal-1920-historical-photo.jpg` | 1500×742 | https://images.bernardbolter.com/west-portal-1920-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |
| `yerba-buena-1936` | 50 | `yerba-buena-island-1936-historical-photo.jpg` | 1500×1161 | 334842 | 50 | `yerba-buena-island-1936-historical-photo.jpg` | 1500×1161 | https://images.bernardbolter.com/yerba-buena-island-1936-historical-photo.jpg | none recorded | — | downscaled copy (width stored as 1500 px) |


### 2.1 Published ACH slugs with no source image (20)

| slug |
|---|
| `berlin-1911-2011` |
| `berlin-wall-1961-2020` |
| `berliner-schloss-2019` |
| `brandenburg-gate-1857-1984` |
| `brandenburg-gate-1947-1961-2020` |
| `bulowstrasse-1912-2022` |
| `checkpoint-charlie-1961-2025` |
| `clay-street-1875` |
| `dennewitz-strasse-1905` |
| `elbphilharmonie-2019` |
| `friedrichstrasse-1912-2022` |
| `hamburg-hafen-1890` |
| `kaiserspeicher-a-1875` |
| `new-york-1912-2012` |
| `potsdammer-platz-1912-2022` |
| `reichstag-1894` |
| `reichstag-1971-2020` |
| `reichstag-2020` |
| `russian-hill-1875` |
| `telegraph-hill-1920` |

### 2.2 Artwork source-photograph schema (for the move)

| Field | Type | Localized | Required | Relation | File:line |
|---|---|---|---|---|---|
| `ach.sourcePhotographs` | array | — | no | — | `Artworks.ts` 2457–2478 |
| `ach.sourcePhotographs[].sourceImage` | upload | no | yes | `media` | `Artworks.ts` 2466–2470 |
| `ach.sourcePhotographs[].sourceTitle` | text | yes | no | — | `Artworks.ts` 2472–2476 |
| `ach.sourcePhotograph` | group | — | no | — | `Artworks.ts` 2480–2600 |
| `ach.sourcePhotograph.sourceImage` | upload | no | no | `media` | `Artworks.ts` 2488–2494 |
| `ach.sourcePhotograph.sourceImageAltText` | text | yes | no | — | `Artworks.ts` 2496–2500 |
| `ach.sourcePhotograph.sourceTitle` | text | yes | no | — | `Artworks.ts` 2502–2506 |
| `ach.sourcePhotograph.sourceCreator` | text | no | no | — | `Artworks.ts` 2508–2513 |
| `ach.sourcePhotograph.sourceCreatorWikidataUri` | text | no | no | — | `Artworks.ts` 2515–2518 |
| `ach.sourcePhotograph.approximateDate` | text | no | no | — | `Artworks.ts` 2520–2523 |
| `ach.sourcePhotograph.approximateDateYear` | number | no | no | — | `Artworks.ts` 2525–2531 (readOnly) |
| `ach.sourcePhotograph.imageCaptureType` | relationship | no | no | `image-capture-technologies` | `Artworks.ts` 2533–2540 |
| `ach.sourcePhotograph.sourceWikidataUri` | text | no | no | — | `Artworks.ts` 2542–2547 |
| `ach.sourcePhotograph.sourceWikimediaCommonsUrl` | text | no | no | — | `Artworks.ts` 2549–2552 |
| `ach.sourcePhotograph.sourceInstitution` | text | no | no | — | `Artworks.ts` 2554–2559 |
| `ach.sourcePhotograph.sourceInstitutionWikidataUri` | text | no | no | — | `Artworks.ts` 2561–2564 |
| `ach.sourcePhotograph.sourceInstitutionUrl` | text | no | no | — | `Artworks.ts` 2566–2572 |
| `ach.sourcePhotograph.sourceLicense` | select | no | no | — | `Artworks.ts` 2574–2584 |
| `ach.sourcePhotograph.sourceLicenseUrl` | text | no | no | — | `Artworks.ts` 2586–2589 |
| `ach.sourcePhotograph.sourceCredit` | text | no | no | — | `Artworks.ts` 2591–2598 (readOnly) |

---

## 3. Media and storage

### 3.1 Media collection

| Setting | Value | File:line |
|---|---|---|
| slug | `media` | `src/collections/Media.ts` 11 |
| `staticDir` | `media` | `Media.ts` 19 |
| `filesRequiredOnCreate` | `false` | `Media.ts` 21 |
| image sizes generated by Payload | one size: `thumbnail` width 300, height undefined, position centre | `Media.ts` 22–28 |
| `adminThumbnail` | `thumbnail` | `Media.ts` 29 |
| mimeTypes | `image/*`, video/*, audio/* (explicit list) | `Media.ts` 31–54 |
| extra stored field | `alt` text, required | `Media.ts` 72–76 |
| hooks | `beforeChange` mime normalize; `afterChange` `mediaAfterChange` | `Media.ts` 57–70 |
| access read | anyone | `Media.ts` 13 |

Live source-image media records include `sizes.thumbnail` at 300 px wide. Artwork-page derivatives (`400w` / `800w` / `1200w`) are a separate sharp pipeline on **primary** artwork images, not on source photographs (`src/lib/media/artworkR2Images.ts` 27–31; `src/lib/media/resizeArtworkDerivatives.ts`; hook `artworkAfterChangeImageResize`).

### 3.2 Storage adapters

| Adapter | Collections | File:line |
|---|---|---|
| `@payloadcms/storage-s3` (`s3Storage`) | `media` only | `src/payload.config.ts` 189–206 |
| bucket env | `R2_BUCKET_NAME` | `payload.config.ts` 196 |
| credentials env names | `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | `payload.config.ts` 198–200 |
| endpoint / region | `R2_ENDPOINT`, `region: 'auto'`, `forcePathStyle: true` | `payload.config.ts` 202–204 |
| public URL | `resolveMediaStorageUrl` → `NEXT_PUBLIC_IMAGE_DOMAIN` + filename; inbox files use `fieldnote-local:` | `src/lib/studio/fieldNoteLocalPaths.ts` 31–40 |
| live public host observed | `https://images.bernardbolter.com/{filename}` | media `url` on the 35 records |

Other upload collections (`dcs-capture-photos`, artwork upload fields) point at `media`; they do not have a separate adapter.

### 3.3 Local-disk upload storage today

| Path / mechanism | Role | File:line |
|---|---|---|
| Payload `staticDir: 'media'` | Declared on Media; server app root has **no** `media/` directory (`ls` on deploy tree) | `Media.ts` 19 |
| `FIELDNOTES_MEDIA_ROOT` or default `~/data/fieldnotes` | Studio FieldNotes inbox on local disk | `src/lib/studio/fieldNoteLocalStorage.ts` 27–31; `src/workers/README.md` 25 |
| `{FIELDNOTES_MEDIA_ROOT}/inbox/{YYYY}/{MM}/…` | Inbox files | `fieldNoteLocalStorage.ts` 40–45 |
| `{FIELDNOTES_MEDIA_ROOT}/tmp-uploads/` | Chunked studio uploads | `src/lib/studio/chunkedUpload.ts` 11, 26–27 |
| `GET /api/studio/local-media/[...path]` | Serves local FieldNote files | `src/app/(payload)/api/studio/local-media/[...path]/route.ts` |
| `mediaAfterChange` skip | Keys starting `field-notes-inbox/` skip R2 Cache-Control | `src/hooks/mediaAfterChange.ts` 23–24 |

On the server, `/home/bernard/data/fieldnotes` exists (`inbox/`, `tmp-uploads/`), **1.2G**. App `data/` is corpus + legacy, **2.2M**. Source photographs in this check are on R2, not in those local trees.

### 3.4 Server disk

SSH host alias `netcup-postgres` (read-only `df` / `ls` / `git`). Hostname `v2202607379963481676`, user `bernard`.

| Filesystem | Size | Used | Avail | Use% | Mounted on |
|---|---|---|---|---|---|
| `/dev/vda4` | 314G | 57G | 245G | 19% | `/` |
| `/dev/vda3` | 944M | 135M | 744M | 16% | `/boot` |
| `/dev/vda2` | 241M | 512B | 241M | 1% | `/boot/efi` |

| Path | Present | Notes |
|---|---|---|
| `/home/bernard/apps/bernardbolter` | yes | app root; pm2 `bernardbolter` + `bernardbolter-worker` |
| `/home/bernard/apps/bernardbolter/data` | yes | `corpus/`, `legacy/` |
| `/home/bernard/apps/bernardbolter/media` | no | |
| `/home/bernard/data/fieldnotes` | yes | FieldNotes local inbox |

Deploy script: `scripts/deploy-netcup.sh` (`package.json` `deploy:netcup`). Corpus timer docs: `deploy/systemd/README.md` (`cd /home/bernard/apps/bernardbolter`).

### 3.5 sharp

| Item | Value | File:line |
|---|---|---|
| package | `sharp` `0.34.2` | `package.json` 76 |
| Payload config | `import sharp from 'sharp'` passed as `sharp` | `payload.config.ts` 22, 188 |
| hook that calls sharp | none found | — |
| worker / lib use | `resizeArtworkDerivatives` (primary artwork derivatives); Moondream resize | `resizeArtworkDerivatives.ts` 1, 48, 67; `src/lib/workers/moondream.ts` 4, 131 |
| Media `afterChange` | cache purge + R2 Cache-Control; does not call sharp | `mediaAfterChange.ts` |

---

## 4. Studio and Art/Official

### 4.1 Art/Official admin views

| Route (under `/admin`) | Component | File:line |
|---|---|---|
| `/admin/art-official` | `ArtOfficialView` | `payload.config.ts` 103–107; `src/components/admin/ArtOfficialView.tsx` |
| `/admin/art-official/audit` | `AuditView` | `payload.config.ts` 108–112 |
| `/admin/art-official/:sessionId` | `ArtOfficialSessionView` | `payload.config.ts` 113–117 |
| nav | `ArtOfficialNavLink` | `payload.config.ts` 94; `src/components/admin/ArtOfficialNavLink.tsx` |
| dashboard | `ArtOfficialDashboardLink` | `payload.config.ts` 99 |
| Quick Upload UI | `QuickUpload` inside `ArtOfficialHome` | `src/components/admin/artOfficial/ArtOfficialHome.tsx` 12; `QuickUpload.tsx` |

### 4.2 Studio routes

Studio is a frontend app at `/studio`, linked from Payload admin (`StudioNavLink` → `/studio`, `src/components/admin/StudioNavLink.tsx` 10). Auth gate: `src/app/(frontend)/studio/(app)/layout.tsx`.

| Route | File |
|---|---|
| `/studio` | `src/app/(frontend)/studio/(app)/page.tsx` |
| `/studio/login` | `src/app/(frontend)/studio/login/page.tsx` |
| `/studio/paintings`, `/studio/paintings/new`, `/studio/paintings/[id]` | `…/paintings/` |
| `/studio/notes`, `/studio/notes/[id]` | `…/notes/` |
| `/studio/episodes`, `/studio/episodes/new`, `/studio/episodes/[id]` | `…/episodes/` |
| `/studio/digest` | `…/digest/page.tsx` |
| `/studio/archive` | `…/archive/page.tsx` |
| `/studio/tools/animation` | `…/tools/animation/page.tsx` (Painting Animation Maker / timelapse) |
| `/studio/tools/scripts` | `…/tools/scripts/page.tsx` |

Tab bar: `src/components/studio/TabBar.tsx` 17–61.

### 4.3 Photo / hero alignment tool

Not present as a route or component in this repo. The existing tools live in the sibling ACH repo (`acolorfulhistory.com`, clone used for reference only).

| Tool | Where | Reads | Writes | How opened |
|---|---|---|---|---|
| `seed-picker.html` | ACH `docs/hero/seed-picker.html` | square painting image file | downloads `*.seeds.json` (seeds, hex, optional `photoRect`) | local HTML file in a browser |
| `extract_hero_fields.py` | ACH `docs/hero/extract_hero_fields.py` | painting image + seeds JSON | `heroFields.json` (+ optional debug overlay) | CLI on netcup or local |
| `compositor.html` | ACH `docs/hero/tools/compositor.html` | `heroFields.json` + source photograph file | downloads `heroFields.json` with `photoRect` | local HTML file in a browser |
| Payload paste targets | this repo `Artworks.ts` 2840–2856 | — | `ach.hero.heroFields` (json), `ach.hero.heroPhoto` (upload → media), `ach.hero.heroEligible` | Payload admin ACH tab; brief `acolorfulhistory.com/docs/hero/brief-hero-list-system.md` 92–99 |

`ach.hero.heroPhoto` is documented as distinct from `ach.sourcePhotograph.sourceImage` (`Artworks.ts` 2854). Live: `heroPhoto` empty on all 35 source-image records.

Studio `/studio/tools/animation` regenerates painting timelapses; it does not edit `heroFields` / photo alignment (`tools/animation/page.tsx` 12–18).

### 4.4 Maps, Google Maps, Street View

| Item | In this repo? | File:line |
|---|---|---|
| MapLibre / `maplibre-gl` | no | not in `package.json`; ACH repo has `maplibre-gl` `^5.24.0` and `@vis.gl/react-maplibre` |
| Leaflet + react-leaflet | yes | `package.json` 65, 72 |
| Admin map picker | `MapField` — OSM tiles, click to set lat/lng | `src/components/admin/MapField.tsx`; wired `Artworks.ts` 1495–1501 |
| Studio map | `StudioLocationMap` — OSM tiles | `src/components/studio/StudioLocationMap.tsx` 74–76; used by `CreateEpisodeForm.tsx` |
| Google Maps URL field | contact/studio `mapLinkUrl` (outbound link, not an embed API) | `src/collections/Artists.ts` ~955; live values on `creator.locations[].mapLinkUrl` |
| DCS route map URL | text URL (Google Maps, Felt, etc.) | prompt `promptBlocks.ts` 478; schema docs `docs/dcs-tab-schema-spec.md` |
| Street View | no usage found | — |
| Google Maps / Street View API key env names | none found in code | searched `GOOGLE_`, `MAPS_`, `STREET_VIEW`, `MAPBOX` |

---

## 5. Image capture technologies

`GET /api/image-capture-technologies?limit=100&depth=1&locale=all` → 13 records. Schema: `src/collections/ImageCaptureTechnologies.ts`.

| slug | name en | name de | period start | period end | description filled | wikipediaUrl filled | exampleImage filled |
|---|---|---|---|---|---|---|---|
| `daguerreotype` | Daguerreotype | Daguerreotypie | 1839 | 1860 | no | no (en/de) | no |
| `ambrotype` | Ambrotype | Ambrotypie | 1851 | 1875 | no | no | no |
| `wet-plate-collodion` | Wet plate collodion | Kollodium-Nassplatte | 1851 | 1880 | no | no | no |
| `dry-plate` | Dry plate | Trockenplatte | 1871 | 1925 | no | no | no |
| `glass-plate` | Glass plate | Glasplatte | 1851 | 1925 | no | no | no |
| `lithograph` | Lithograph | Lithografie | 1796 | — | no | no | no |
| `engraving` | Engraving | Kupferstich | 1430 | — | no | no | no |
| `woodblock-print` | Woodblock print | Holzschnitt | 700 | — | no | no | no |
| `early-aerial` | Early aerial photograph | Frühe Luftaufnahme | 1858 | 1945 | no | no | no |
| `satellite` | Satellite imagery | Satellitenbild | 1959 | — | no | no | no |
| `digital-photograph` | Digital photograph | Digitalfotografie | 1975 | — | no | no | no |
| `color-photograph` | Color photograph | Farbfotografie | 1935 | — | en draft only; de empty | no | no |
| `video-16mm-film` | Video / 16mm film | Video / 16-mm-Film | 1965 | — | en draft only; de empty | no | no |

`dry-plate` is the capture type on `brandenburger-tor-1899` and `cliff-house-1863`.

---

## 6. Risks for the move — readers of source-photo / neighborhood-source fields

| What | Reads | File:line |
|---|---|---|
| ACH beforeChange hook | mirrors `ach.sourcePhotographs[0].sourceImage` → `ach.sourcePhotograph.sourceImage` when unset; parses `approximateDate` → `approximateDateYear`; writes `sourceCredit` | `src/hooks/artworkAch.ts` 101–124; registered `Artworks.ts` 69 |
| ACH hero validate | `ach.hero.heroFields` / `heroPhoto` (related, not sourcePhotograph) | `artworkAch.ts` 167–176 |
| Art/Official field catalog | `ach.sourcePhotographs`, `ach.sourcePhotograph.sourceImage`, `sourceCreator`, `sourceCreatorWikidataUri`, `sourceWikimediaCommonsUrl`, `sourceWikidataUri`, `sourceInstitution`, `sourceLicense`, `approximateDate`, `imageCaptureType` | `src/lib/artOfficial/fieldCatalog.ts` 163–172 |
| Art/Official field catalog | `ach.neighborhoodCommission.*` / `neighborhoodSource` | **not listed** in `fieldCatalog.ts` |
| Art/Official prompts | `ach.sourcePhotograph.*`, slot `ach-source` → `ach.sourcePhotographs` | `src/lib/artOfficial/promptBlocks.ts` 391–396, 417, 436 |
| Art/Official media slots | `nestedArrayPath: 'ach.sourcePhotographs'`, image field `sourceImage` | `src/lib/artOfficial/artworkMediaSlots.ts` 59–67 |
| Art/Official media prompt | `ach-source` appends to `ach.sourcePhotographs` | `src/lib/artOfficial/artworkMediaPrompt.ts` 32 |
| Art/Official staged media | nested array append using `sourceImage` | `src/lib/artOfficial/stagedMedia.ts` 168–174 |
| Art/Official agent tools | dotted path example `ach.sourcePhotograph.sourceTitle` | `src/lib/artOfficial/agentTools.ts` 320 |
| Art/Official refinement gaps | `ach.sourcePhotograph.sourceCreator` | `src/lib/artOfficial/artworkRefinement.ts` 100 |
| Field allowlist | `ach.*` not in FORBIDDEN; default allow if not forbidden | `src/lib/artOfficial/fieldAllowlist.ts` 8–35, 188 |
| Quick-upload API | writes `ach.sourcePhotographs` + `ach.sourcePhotograph.sourceImage` from `achSourceMediaIds` | `src/app/(payload)/api/art-official/quick-upload/route.ts` 264–267 |
| WordPress import mapping | collects `sourceImageUrls` from WP `artworkImage2`–`5`; **not imported as media** | `src/lib/artOfficial/wordpressImport.ts` 97–105, 155; `wordpressImport.shared.ts` 38–39 |
| Quick Upload UI | shows legacy `sourceImageUrls`; artist re-uploads into ACH source media ids | `QuickUpload.tsx` 78, 234, 1311–1328 |
| Neighborhood global comment | inventory lives in `ach-neighborhood-sources` | `src/globals/NeighborhoodCommissions.ts` 11 |
| Schema scripts | create/push `ach-neighborhood-sources` | `src/scripts/add-neighborhood-commissions-schema.ts` 3; `push-neighborhood-commissions-schema.ts` 3 |
| JSON-LD builders | `src/utilities/buildArtworkJsonLd.ts`, `src/lib/jsonld/*` | **no** `ach` / `sourcePhotograph` / `neighborhoodSource` reads |
| Corpus builders | `src/lib/corpus/*` | comment only: `assembleCorpusArtifact.ts` 86 mentions `ach.overlay.overlayColors`; no source-photo field reads |
| `mediaAfterChange` artwork lookup | `primaryImage`, `posterImage`, `alternateViewImages`, `detailImages` | `mediaAfterChange.ts` 45–49 — **does not** query `ach.sourcePhotograph.sourceImage` or `ach.sourcePhotographs` |
| ACH site fetch/mapper (sibling repo) | `ach.sourcePhotograph`, `ach.sourcePhotographs[0].sourceImage`, Commons URL, credit, license | `acolorfulhistory.com/lib/mappers/artworkFromPayload.ts` 57–65, 97–110, 317–319, 372–374; types `types/payload.ts` 115–116 |
| ACH neighborhood page fetch | global `neighborhood-page` (not present on this Payload: `GET /api/globals/neighborhood-page` → 404). Does not call `ach-neighborhood-sources` | `acolorfulhistory.com/lib/data.ts` 253–261 |
| Tests | hook + staged media | `tests/unit/artworkAch.spec.ts` 84–100; `tests/unit/stagedMedia.spec.ts` 66 |
| MoP leftover fields | `mop_sourcePhotographDetails` textarea; `ach.mop.imageCaptureType` copies Group 3 | `Artworks.ts` 2200–2203, 2993–2998 |

---

## Not found

| Requested item | Result |
|---|---|
| Local Desktop checkout source files / `git status` of this workspace | Unreadable during the check (`Operation not permitted`); output file written |
| `tsc --noEmit` | Not run (workspace source unreadable; clone has no `node_modules`) |
| `ach-neighborhood-sources` records (published or anonymous) | `totalDocs: 0` |
| Unpublished neighborhood-source records | Not visible without auth |
| Artworks with `ach.neighborhoodCommission.neighborhoodSource` set | 0 |
| `ach.sourcePhotographs` REST `exists` query | Path cannot be queried |
| Commons URL / institution URL / source Wikidata on the 35 artworks | none recorded |
| Source URL field on Media | no such field |
| Local `media/` directory on the server | not present |
| MapLibre in this repo | not present (present in ACH repo) |
| Street View usage | none |
| Google Maps / Street View API key variable names | none in code |
| Hero alignment tool inside this repo | none; tools are local HTML/Python in the ACH repo |
| JSON-LD emission of `ach.sourcePhotograph.*` | no reads in JSON-LD builders |
| `neighborhood-page` Payload global | 404 |
| `extract_hero_fields.py` in this repo | not present |
| sharp used inside collection hooks | not present |
| `.env` values | not read |
