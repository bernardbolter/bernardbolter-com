# Addendum — Studio tab “Is” (2026-12-23)

Branch: `studio-is-tab`, from `main` at `29aa45c`. Production database was read only. Schema script written and rehearsed on a local throwaway database. Nothing merged, pushed, or deployed. Waiting for go.

Production `now-lines`: **0 rows**. `now_lines_time_of_day` and `now_lines_season`: **0 rows**. The drop of `timeOfDay` and `season` is allowed, and the script still refuses if `now-lines` is not empty.

Payload types were regenerated (`pnpm generate:types`).

## What was built

The painting page can ask for three sentences worked out at view time:

1. `{place}, {time}.` or `{place}, {time} and dark.`
2. `{years} years since this photograph.`
3. A now-line chosen from matching sentences, then the status sentence.

### Data

| Piece | Where |
|---|---|
| Collection `moments` | `src/collections/Moments.ts` |
| `now-lines` extended: `moments`, `onlyDays`, `light`, `howOften`. `timeOfDay` and `season` removed | `src/collections/NowLines.ts` |
| Global `is-sentences`, localized, unknown blanks rejected | `src/globals/IsSentences.ts` |
| Optional localized `ach.location.placeName` | `src/collections/Artworks.ts` |
| Schema script, one transaction | `src/scripts/add-studio-is-schema.ts` |

`{place}` is the artwork title without its years. An override on the painting wins.

Holiday keys, names in English and German, and the place each holiday belongs to live in `src/lib/is/holidays.ts`. No outside service.

### Choosing a sentence

One pure function, `chooseIsLine` / `matchLines` in `src/lib/is/chooseSentence.ts`, used by the Studio preview and by `GET /api/is/[slug]`.

Chance = howOften (often 3, normal 2, rare 1) × place (this painting 8, neighbourhood 4, district 3, city 2, anywhere 1) × precision (exact hours or chosen days 2, otherwise 1). A holiday, an exact date, or a `specialDay` moment restricts the pool to those lines. `not` drops the sentence just seen when another remains. No match leaves the now-line out.

Light is sunrise/sunset at the painting pin (`objectLat`/`objectLng`, otherwise the viewpoint), from a NOAA calculation in `src/lib/is/sun.ts`. Local time uses the city time zone.

### Public endpoint

`GET /api/is/[slug]?locale=en&not=<line id>`

Returns finished text only: `opening`, `years`, `now`, `status`, `lineId`, `localTime`, `light`, `locale`, `fallbackFromEnglish`. `Cache-Control: no-store`. Published artworks only. Unpublished neighbourhoods may be read on the server. German missing falls back to English and sets `fallbackFromEnglish`. CORS uses the same `/api/*` middleware as the other public endpoints.

Checked on the local throwaway server:

```
Hallesches Tor, 17:06 and dark.
132 years since this photograph.
Commuters cross Hallesches Tor with coffee.
This painting is sold. The photograph can be painted again.
```

`not` returned the other matching line. `locale=de` with no German lines set `fallbackFromEnglish: true`. Unknown slug: 404.

### Studio tab

`/studio/is`, menu label **Is**, signed in, existing Studio chrome.

Preview, sentence filters, place × moment grid with empty boxes, add (one sentence per line; place and moment kept after save), moments in plain words with sentence counts, delete blocked while a moment is in use, fixed sentences in English and German. Warnings do not block saving.

## Place names for all 72 paintings

Computed from the English title, with no override stored. These are the strings `{place}` would show today.

| Title | `{place}` | Override likely? |
|---|---|---|
| Adolf Sutro . 1830-1898 | Adolf Sutro | |
| Alcatraz . 1938 | Alcatraz | |
| Alexanderplatz . 1903 | Alexanderplatz | |
| Anhalters Tor 2018 | Anhalters Tor | |
| Baker Beach . 1935 | Baker Beach | |
| Berlin 1911-2011 | Berlin | |
| Berlin Wall . 1961-2020 | Berlin Wall | |
| Berliner Schloss 1900 | Berliner Schloss | |
| Berliner Schloss 2019 | Berliner Schloss | |
| Brandenburg Gate . 1947-1961-2020 | Brandenburg Gate | |
| Brandenburg Gate 1857-1984 | Brandenburg Gate | |
| Brandenburger Tor. 1899 | Brandenburger Tor | |
| Bulowstrasse 1912-2022 | Bulowstrasse | yes — Bülowstraße |
| CHeckpoint Charlie . 1961-2025 | CHeckpoint Charlie | yes — Checkpoint Charlie |
| Candlestick Park . 1956 | Candlestick Park | |
| Charlottenburger Tor 1910 | Charlottenburger Tor | |
| City Hall . 1906 | City Hall | |
| Clay Street 1875 | Clay Street | |
| Cliff House . 1863 | Cliff House | |
| Cliff House . 1899 | Cliff House | |
| Cliff House . 1901 | Cliff House | |
| Cliff House . 1902 | Cliff House | |
| Dennewitz Strasse 1905 | Dennewitz Strasse | yes — Dennewitzstraße, and the two 1905 titles disagree |
| Dennewitzstrasse . 1905 | Dennewitzstrasse | yes — Dennewitzstraße |
| Elbphilharmonie 2019 | Elbphilharmonie | |
| Emperor Norton . 1818 - 1880 | Emperor Norton | |
| Ferry Building . 1875 | Ferry Building | |
| Frankfurtor Tor 2018 | Frankfurtor Tor | yes — Frankfurter Tor |
| Friedrichstrasse 1912-2022 | Friedrichstrasse | yes — Friedrichstraße |
| Golden Gate Bridge . 1935 | Golden Gate Bridge | |
| Gorlitzer Tor 2018 | Gorlitzer Tor | yes — Görlitzer Tor |
| Grant Street . 1906 | Grant Street | |
| Hallesches Tor . 1894 | Hallesches Tor | |
| Hallesches Tor 1901 | Hallesches Tor | |
| Hamburg Hafen 1890 | Hamburg Hafen | |
| Judah Street . 1903 | Judah Street | |
| Jungfernstieg 1890 | Jungfernstieg | |
| Kaiserspeicher A 1875 | Kaiserspeicher A | |
| Kotbusser Tor 2018 | Kotbusser Tor | yes — Kottbusser Tor |
| Landsberger Tor 2018 | Landsberger Tor | |
| Lombard Street . 1922 | Lombard Street | |
| Market Street . 1906 | Market Street | |
| New York 1912-2012 | New York | |
| North Beach . 1856 | North Beach | |
| Oranienburger Tor . 1867 | Oranienburger Tor | |
| Portsmouth Square . 1851 | Portsmouth Square | |
| Potsdammer Platz 1912-2022 | Potsdammer Platz | yes — Potsdamer Platz |
| Potsdammer Tor 2018 | Potsdammer Tor | yes — Potsdamer Tor |
| Powell Street . 1895 | Powell Street | |
| Prenzlauer Tor 2018 | Prenzlauer Tor | |
| Reichstag . 1971 - 2020 | Reichstag | |
| Reichstag 1894 | Reichstag | |
| Reichstag 2020 | Reichstag | |
| Rosenthaler Tor 1860 | Rosenthaler Tor | |
| Russian Hill 1875 | Russian Hill | |
| San Francisco City 1906 | San Francisco City | |
| Schlesisches Tor 1910 | Schlesisches Tor | |
| Schonhauser Tor 2018 | Schonhauser Tor | yes — Schönhauser Tor |
| South Park . 1865 | South Park | |
| Spittlemarkt . 1909 | Spittlemarkt | |
| Stralauer Tor 1902 | Stralauer Tor | |
| Telegraph Hill .1868 | Telegraph Hill | |
| Telegraph Hill 1920 | Telegraph Hill | |
| Twin Peaks . 1882 | Twin Peaks | |
| Union Rally . 1861 | Union Rally | |
| Vietnam War in Video Stills | Vietnam War in Video Stills | yes — no years to strip; not a place name |
| Wasser Tor 1865 | Wasser Tor | |
| Waterfront . 1950 | Waterfront | |
| West Portal . 1920 | West Portal | |
| World War One | World War One | yes — no years to strip; not a place name |
| World War Two | World War Two | yes — no years to strip; not a place name |
| Yerba Buena . 1936 | Yerba Buena | |

No painting currently has `ach.location.placeName` set.

## Holiday dates for 2027

Everywhere, on every city list: Valentine’s Day 14 Feb, first day of spring 20 Mar, first day of summer 21 Jun, first day of autumn 23 Sep, Halloween 31 Oct, first day of winter 22 Dec, Christmas Eve 24 Dec, New Year’s Eve 31 Dec. Clock changes follow the city: Berlin and the Netherlands 28 Mar and 31 Oct; San Francisco 14 Mar and 7 Nov.

### Berlin

| Date | Holiday |
|---|---|
| 2027-01-01 | New Year's Day |
| 2027-02-14 | Valentine's Day |
| 2027-03-08 | International Women's Day |
| 2027-03-20 | First day of spring |
| 2027-03-26 | Good Friday |
| 2027-03-28 | Clocks go forward |
| 2027-03-29 | Easter Monday |
| 2027-05-01 | Labour Day |
| 2027-05-06 | Ascension Day |
| 2027-05-17 | Whit Monday |
| 2027-06-21 | First day of summer |
| 2027-09-23 | First day of autumn |
| 2027-10-03 | German Unity Day |
| 2027-10-31 | Clocks go back; Halloween |
| 2027-12-22 | First day of winter |
| 2027-12-24 | Christmas Eve |
| 2027-12-25 | Christmas Day |
| 2027-12-26 | Boxing Day |
| 2027-12-31 | New Year's Eve |

### San Francisco (US federal, observed dates)

| Date | Holiday |
|---|---|
| 2027-01-01 | New Year's Day |
| 2027-01-18 | Martin Luther King Jr. Day |
| 2027-02-14 | Valentine's Day |
| 2027-02-15 | Presidents' Day |
| 2027-03-14 | Clocks go forward |
| 2027-03-20 | First day of spring |
| 2027-05-31 | Memorial Day |
| 2027-06-18 | Juneteenth (observed; 19 Jun is Saturday) |
| 2027-06-21 | First day of summer |
| 2027-07-05 | Independence Day (observed; 4 Jul is Sunday) |
| 2027-09-06 | Labor Day |
| 2027-09-23 | First day of autumn |
| 2027-10-11 | Columbus Day |
| 2027-10-31 | Halloween |
| 2027-11-07 | Clocks go back |
| 2027-11-11 | Veterans Day |
| 2027-11-25 | Thanksgiving |
| 2027-12-22 | First day of winter |
| 2027-12-24 | Christmas Eve; Christmas Day (observed; 25 Dec is Saturday) |
| 2027-12-31 | New Year's Eve |

### Netherlands (Amsterdam and Rotterdam)

| Date | Holiday |
|---|---|
| 2027-01-01 | New Year's Day |
| 2027-02-14 | Valentine's Day |
| 2027-03-20 | First day of spring |
| 2027-03-26 | Good Friday |
| 2027-03-28 | Clocks go forward; Easter Sunday |
| 2027-03-29 | Easter Monday |
| 2027-04-27 | King's Day |
| 2027-05-06 | Ascension Day |
| 2027-05-16 | Whit Sunday |
| 2027-05-17 | Whit Monday |
| 2027-06-21 | First day of summer |
| 2027-09-23 | First day of autumn |
| 2027-10-31 | Clocks go back; Halloween |
| 2027-12-22 | First day of winter |
| 2027-12-24 | Christmas Eve |
| 2027-12-25 | Christmas Day |
| 2027-12-26 | Boxing Day |
| 2027-12-31 | New Year's Eve |

Liberation Day is included only in lustrum years (`year % 5 === 0`). 2027 is not one, so 5 May is absent. 2025 and 2030 include it.

## Screenshots

Throwaway data only: local database `studio_is_test`, restored from a production dump, then the schema script, then three test moments and four English sentences. The Next.js “N” badge is the local dev overlay.

| File | Width |
|---|---|
| `docs/studio-is-tab/is-1280.png` | 1280 |
| `docs/studio-is-tab/is-1280-moments.png` | 1280 |
| `docs/studio-is-tab/is-390.png` | 390 |
| `docs/studio-is-tab/is-390-sentences.png` | 390 |
| `docs/studio-is-tab/is-390-moments.png` | 390 |

Preview on Hallesches Tor, 23 Dec 2026, 17:08 Berlin, dark: opening, 132 years, a now-line, sold and can be painted again, chances 4% and 96%.

## Tests

`pnpm typecheck` (`tsc --noEmit`): pass.

`tests/unit/studioIs.spec.ts`: 16 tests, pass. Covers midnight and New Year ranges, both clock changes, Berlin and San Francisco at the same instant, dark at 16:30 in December and light at 21:00 in June in Berlin, Easter Monday 2027, Liberation Day only in lustrum years, Rush hour plus Saturday, a holiday winning, a Kreuzberg special day for Hallesches Tor and not for Brandenburger Tor, `not`, no match, chances adding to 100 per cent, place-name stripping, unknown blanks, German fallback.

`tests/unit/contentFields.spec.ts`: 8 tests, pass.

## Schema rehearsal

The Netcup app user cannot create a database, and Docker was not available, so the throwaway database is local Postgres 16 `studio_is_test` on port 5432, restored from a production dump. pgvector 0.8.0 was installed against that local Postgres. Restore warning: `transaction_timeout` is unknown on Postgres 16; ignored.

`npx tsx src/scripts/add-studio-is-schema.ts` against `studio_is_test`:

1. First run: COMMITTED. Created `moments` and related tables, added now-lines columns, dropped empty `timeOfDay`/`season`, created `is_sentences`, added `artworks_locales.ach_location_place_name`.
2. Second run: COMMITTED, idempotent.

Production was not written.

## Starter moments, for the go, not written

Early morning 5:00 to 7:00 · Morning 6:00 to 12:00 · Rush hour Mon to Fri 7:00 to 9:30 and 16:00 to 18:30 · Lunch 12:00 to 14:00 · Afternoon 12:00 to 18:00 · Evening 18:00 to 23:00 · Night 23:00 to 6:00 · Friday night Fri 20:00 to 23:59 · Saturday · Sunday morning Sun 6:00 to 12:00 · Weekend · Spring, Summer, Autumn, Winter · December 1 to 26 Dec · Christmas Eve · New Year's Eve · New Year's Day · Any public holiday.

No starter sentences.

## Production steps, after go

1. Confirm again that production `now-lines` has 0 rows. If not, stop.
2. Rehearse `npx tsx src/scripts/add-studio-is-schema.ts` on a throwaway copy if one can be created on the server. Local rehearsal already COMMITTED twice.
3. Run the same script against production, in one transaction. It prints the database name and COMMITTED or ROLLED BACK.
4. Merge, push, deploy. Do not write starter moments until that go.
5. After deploy, `curl` `https://bernardbolter.com/api/is/hallesches-tor-1894?locale=en` and confirm `Cache-Control: no-store` and finished sentences. Recheck CORS for `https://acolorfulhistory.com`.
6. Bernard writes the sentences in `/studio/is`.

## Decisions and mismatches

- Liberation Day is a Dutch public holiday only every five years. The file follows that, not every 5 May.
- US federal holidays use the observed weekday when the calendar date falls on a weekend.
- Season starts are astronomical dates, not the meteorological 1 March / 1 June / 1 September / 1 December.
- The years-months-days sentence is used only when the photo `approximateDate` is an ISO `YYYY-MM-DD`. Current ACH photos are year-level, so the preview shows `132 years since this photograph.`
- Status sentences cover `available`, `original-available`, `sold`, and sold with `revisitedSubjectAvailable`. Other statuses omit the status sentence.
- Live `GET /api/artworks?limit=1` with `Origin: https://acolorfulhistory.com` currently returns Payload allow-methods and allow-headers, and does not return `Access-Control-Allow-Origin`. `/api/is` uses the same middleware path. Recheck after deploy.
- The place × moment grid lists every neighbourhood, including unpublished ones, because Studio is signed in. Empty boxes stay visible.
- Server throwaway database could not be created (`createdb` is false for the app user). Rehearsal was local.

Report of other spec deviations: none.
