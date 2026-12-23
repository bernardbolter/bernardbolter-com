# Addendum — ACH protocol and import check (2026-12-23)

**Branch:** `ach-protocol-and-import-check` from `main` (`d476670`).  
**Production:** read only. No imports, no test writes, no schema changes.  
**Stop:** waiting for go. Not merged, pushed, or deployed.

The import check now walks the live Artworks collection config. Unknown artwork names reject the whole paste. After a write, a sent field that is missing on the saved record is reported as FAILED.

---

## 5. Group merge, arrays, English and German

### Setting `ach.location.colorfulFact` leaves the rest of `ach` alone

Yes.

The importer builds a nested patch from dotted paths in `src/lib/artOfficial/buildArtworkPatch.ts` lines 32–46. A write of only `ach.location.colorfulFact` becomes `{ ach: { location: { colorfulFact } } }` and does not mention sibling keys.

Payload then fills omitted keys from the existing document. In `node_modules/payload/dist/fields/hooks/beforeValidate/promise.js` lines 179–185, a field whose incoming value is `undefined` is taken from the original doc. Named groups recurse into that sibling doc at lines 330–346. `getFallbackValue` clones the existing value at `node_modules/payload/dist/fields/hooks/beforeValidate/getFallbackValue.js` lines 6–8.

Test: `builds a dotted colorfulFact patch that does not mention sibling ach keys`.

### Setting an array replaces it

Yes. It does not add.

If the incoming array is present, Payload walks that array as the new value (`beforeValidate/promise.js` lines 239–243). Rows that are not in the new array are not kept. The importer’s own merge does the same: `mergeArtworkPatches` replaces arrays wholesale (`src/lib/artOfficial/buildArtworkPatch.ts` lines 177–181).

Beat 8b therefore says: send the full `keyHistoricalDates` list every time.

Test: `replaces arrays when merging patches`.

### English and German

Locales are `en` and `de`. Default locale is `en` (`src/payload.config.ts` lines 127–133).

The importer calls `payload.update` with no `locale` (`src/lib/studio/applyArtworkFieldsImport.ts` lines 122–128). A localized string, including `keyHistoricalDates[].event` and `ach.location.colorfulFact`, is stored as English.

A `{ en, de }` map is rejected by the new check, with the message that German needs a second write.

German can be sent only after the importer accepts a locale:

1. a second `payload.update` with `locale: 'de'` and the German string, or
2. `locale: 'all'` and `{ en, de }` on each localized field, including inside array rows.

Neither path exists on the current import. This pass did not add it.

Tests: `rejects a localized {en, de} map on import fields`.

---

## 6. Three protocol / import mismatches

Where protocol and import disagreed, the protocol text now matches the import. Each change loses something that the live schema can hold but the envelope cannot carry. Those losses are listed here.

### Dates on `proposedAbstracts`

Sessions schema has `eventDate` and `dateRecognized` on each proposed-abstract row (`src/collections/Sessions.ts` lines 294–308). The envelope schema accepts only `targetCollection`, `text`, and `status` (`src/lib/studio/archiveImportSchemas.ts` lines 106–112). Apply writes only those three (`src/lib/studio/applyEnvelopeImport.ts` lines 404–408). Extra keys fail `.strict()`.

Protocol beat 10 no longer says “optional dates.”

**Lost:** a bio date or throughline recognition date cannot travel on `proposedAbstracts`. `bio-timeline.eventDate` and `statement-throughlines.dateRecognized` can still be sent on the append writes themselves.

### Slug and title on throughlines

Artist throughline rows have `slug` and `shortTitle` (`src/collections/Artists.ts` lines 510–525). The envelope append schema has neither (`archiveImportSchemas.ts` lines 76–85). Apply does not write them (`applyEnvelopeImport.ts` lines 307–316). Slug is generated from the claim text on save (`src/hooks/artistBeforeChange.ts` lines 85–96).

Protocol beat 10 no longer requires slug and short title on the envelope.

**Lost:** a 4–6 word `shortTitle` cannot be imported. It has to be entered in admin. Conversation may still propose a title for Bernard to confirm.

### Vision analysis fields

Payload `visionAnalyses` rows are `text`, `model`, and `date` (`src/collections/Artworks.ts` lines 1181–1204). The standalone import accepts exactly those three keys (`archiveImportSchemas.ts` lines 3–8). Extra keys, including conditioning, are rejected.

Protocol beat 3 no longer asks the agent to record conditioning on the analysis row.

**Lost:** what the model had access to is not stored on the vision analysis. It can still be written in session notes.

---

## 8. Field paths in beat 8b

The import-rules / contract page does not generate artwork paths from schema. It still describes artwork fields as a denylist (`src/lib/artOfficial/contract/buildContractArtifact.ts`). Beat 8b therefore keeps the agreed wording, including the handwritten row keys and select values. Those values match the live `keyHistoricalDates` schema (`Artworks.ts` lines 2704–2754).

---

## 10. August answers, read only

Read from production database `bernardbolter` through the local tunnel. Nothing was changed.

### baker-beach-1935

Session: `baker-beach-1935-2026-08-01`, completed, 43 messages. `fieldUpdateTimeline` is null. `fieldsCoveredThisSession` is empty.

`ach.location`: all empty. No `keyHistoricalDates` rows. English `colorfulFact`, `wikipediaUrl`, `wikipediaExcerpt`, `conceptCopy`, `olderStory`, `newerStory` empty. Wikidata, TGN, colorful-fact sources empty.

`ach.sourcePhotograph`: `sourceImage` 83. Title, creator, institution, license, Commons URL, capture type, dates, credit empty. `ach.sourcePhotoLinks`: no rows.

`ach.mapAndTour`: `mapPresence` false. `lat` / `lng` empty. `cityPlaceholderColor` `#F4F2EE`. Tour fields empty.

The transcript proposes historical dates, including 1905, 1933, and 1937. Those dates are not on the artwork.

### cliff-house-1902

Session: `cliff-house-1902-2026-08-05`, completed, 41 messages. Timeline null. Fields covered empty.

`ach.location`: all empty, including `keyHistoricalDates`.

`ach.sourcePhotograph`: `sourceImage` 54. Other source-photograph metadata empty. No `sourcePhotoLinks` rows.

`ach.mapAndTour`: `mapPresence` false. `lat` / `lng` empty. `cityPlaceholderColor` `#F4F2EE`.

Session notes say a five-entry historical timeline was logged, from the 1863 Cliff House through the 1907 fire. The artwork has no date rows.

### oranienburger-tor-1867

Session: `oranienburger-tor-1867-2026-08-04`, completed, 85 messages. Timeline null. Fields covered empty.

`ach.location`: all empty, including `keyHistoricalDates`.

`ach.sourcePhotograph`: `sourceImage` empty. Other metadata empty. No `sourcePhotoLinks` rows. No `sourcePhotographs` rows.

`ach.mapAndTour`: `mapPresence` false. `lat` / `lng` empty. `cityPlaceholderColor` `#A8D6E8`.

The transcript says the timeline, `olderStory`, and `newerStory` were confirmed, and names Friedrich Albert Schwartz as photographer. None of that is on the artwork record.

These three sessions have no timeline, so they cannot appear in the timeline-versus-empty list below. The transcripts and session notes still show ACH answers that are empty on the live records.

### Other completed ACH sessions whose timeline names a field that is empty

ACH-family series counted: `a-colorful-history`, `gates-of-perception`, `mediums-of-perception`, `mediums-of-war`. Ten completed sessions. Five have a timeline.

| Session | Empty fields named on the timeline |
|---|---|
| `brandenburger-tor-1899-2026-05-30-2` | `movementTags`, `styleTags`, `subjectTags`, `genreTags`, `periodTags`, `artHistoricalReferences` |
| `brandenburger-tor-1899-2026-05-31` | `movementTags`, `styleTags`, `subjectTags`, `genreTags`, `periodTags` |
| `brandenburger-tor-1899-2026-05-31-2` | `movementTags`, `styleTags`, `subjectTags`, `genreTags`, `periodTags` |

`cliff-house-1863-2026-06-02` has a timeline; every named field is filled, including three `keyHistoricalDates` rows.

`brandenburger-tor-1899-2026-05-30` has a timeline; the named ACH fields that were checked are filled, including five date rows.

Completed sessions with no timeline, so they cannot be scored this way: the three August sessions above, plus `world-war-one-2026-09-09` and `world-war-two-2026-09-09`.

---

## Example paste — hallesches-tor-1894

Validate only. Do not import.

```json
{
  "sourceSessionRef": "hallesches-tor-1894-validate-only",
  "writes": [
    {
      "collection": "artworks",
      "slug": "hallesches-tor-1894",
      "operation": "set",
      "fields": {
        "ach.location.keyHistoricalDates": [
          {
            "year": 1738,
            "event": "Hallesches Tor stands as a southern gate of Berlin.",
            "kind": "event",
            "sourceUrl": "https://en.wikipedia.org/wiki/Hallesches_Tor",
            "sourceName": "Wikipedia",
            "sourceType": "article",
            "singleSource": false
          },
          {
            "year": 1894,
            "event": "The source photograph records the gate.",
            "kind": "photograph",
            "sourceUrl": "https://example.org/hallesches-tor-1894-photo",
            "sourceName": "Source photograph record",
            "sourceType": "source-photograph",
            "singleSource": false
          },
          {
            "year": 2015,
            "event": "Bernard Bolter paints Hallesches Tor.",
            "kind": "painting",
            "sourceUrl": "https://bernardbolter.com/hallesches-tor-1894",
            "sourceName": "bernardbolter.com",
            "sourceType": "artist-archive",
            "singleSource": false
          }
        ],
        "ach.location.colorfulFact": "Hallesches Tor was named for the road south toward Halle.",
        "ach.location.colorfulFactSourceUrl": "https://en.wikipedia.org/wiki/Hallesches_Tor",
        "ach.location.colorfulFactSourceName": "Wikipedia"
      }
    }
  ]
}
```

Dry-run of this paste passed in unit test `accepts a correct full ACH paste for hallesches-tor-1894 without importing`. It was not posted to production.

---

## Protocol and briefing

Protocol version is `1.1.0`. Beat 8b sits after “Where has this lived” and before the formal re-ask. `/art-official/protocol` and the briefing both read `getArtOfficialProtocolDocument()`. The ACH block in `promptBlocks.ts` returns the same `getAchBeat8bText()` string.

The previous ACH prompt block also staged overlay, map, Wikipedia, source-photograph metadata, and MoP fields. Beat 8b does not. Photograph, pin, and neighbourhood gaps go to Studio.

Live briefing today is 96,471 bytes, protocol 11,499 characters, 238 works, last work `spittlemarkt-1909`. Replacing the live protocol with the new 14,374-character text gives an estimated 97,763 characters. That is under the 100k fetch cut, so the works tail should still arrive. It is over the 95,000-character soft budget in `BRIEFING_FETCH_CHAR_BUDGET`. The live briefing was not rebuilt.

---

## Tests

`tsc --noEmit`: pass.

New tests in `tests/unit/artworkImportSchemaCheck.spec.ts`: 12 pass.

- invented name
- missing `ach.` prefix, with the `keyHistoricalDates` suggestion
- wrong row key `wikipediaUrl`
- wrong select value
- correct full ACH paste for `hallesches-tor-1894`, validate only
- forbidden `askingPrice` still rejected as FORBIDDEN, not as an unknown name
- group patch, array replace, localized map reject, missing saved field
- protocol 1.1.0 and shared beat 8b
- envelope import fails the whole paste before any write

Existing import fixtures:

- `tests/unit/archiveImportSchemas.spec.ts` — 18 pass
- `tests/unit/artOfficialValidate.spec.ts` — 8 pass
- `tests/unit/applyEnvelopeImport.spec.ts` — 7 pass
- `tests/unit/fieldAllowlist.spec.ts` — 9 pass
- `tests/unit/contentFields.spec.ts` — 8 pass
- `tests/unit/fieldCatalog.spec.ts` — 1 pass

`pnpm test:int` was not run. The connected database is production.

Full `tests/unit` run: 935 pass, 1 skip, 6 fail, 1 suite fail. The failures are outside this change and were already failing on files this branch did not edit: `stagedMedia.spec.ts`, `mediaPublicUrl.spec.ts`, `getGridItemContainerSize.spec.ts`, `pgboss.spec.ts`, `artworkPageVerification.spec.ts`, `middleware.spec.ts`.

---

## Deviations

None from the implementation rules. Protocol text was changed to match the import, and the three losses in section 6 are reported as asked.

Item 8 did not generate beat 8b paths from schema, because the import-rules page does not do that.

No schema change. Payload types were not regenerated.
