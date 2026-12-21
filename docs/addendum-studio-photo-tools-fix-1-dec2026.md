# Addendum — Studio photo tools fix pass 1

*21 Dec 2026. Branch `studio-photo-tools-fix-1`. No deploy, no push. Production database was not written. `.env` values were not printed.*

## What changed

### Commons import

`src/lib/sourcePhotos/commons.ts` now:

1. Cleans `DateTimeOriginal`. Hidden Commons QS blocks such as `date QS:P,+1860-00-00…` are stripped. `circa 1860` becomes `c. 1860`. `approximateDateYear` still comes from the cleaned string (`c. 1860` → 1860).
2. Sets use from licence: public domain or CC0 → `paintable`; CC BY or CC BY-SA → `b-roll`; CC BY-NC-ND → `not-usable`. Other licences still become `b-roll`.
3. Infers city from the file title, Commons categories, and coordinates, for Berlin, San Francisco, Hamburg, Rotterdam, New York, Munich, and Vienna. Conflicting or missing evidence leaves city empty.
4. Fills `institution` from Commons `Source`, then `Credit`, when that text names an archive, museum, or library.
5. Suggests capture technology from the year: 1839–1850 daguerreotype, 1851–1870 wet plate collodion, 1871–1925 dry plate. The suggestion is shown on the photo page. Import does not write `imageCaptureType`.

The Commons query now asks for `imageinfo|categories|coordinates`.

Live mapping, no database write:

| File | Date | Year | Licence → use | City | Institution | Suggestion |
|---|---|---|---|---|---|---|
| `File:Brandenburger Tor abends.jpg` | `2008-05-03` | 2008 | CC BY-SA → b-roll | berlin | empty | none |
| `File:(View of a brick building, and wagons with teams of horses.) - NARA - 528100.jpg` | `between c. 1860 and c. 1865` | 1860 | public domain → paintable | empty | U.S. National Archives and Records Administration | wet plate collodion |
| `File:Abraham Lincoln O-77 by Gardner, 1863.jpg` | `1863-11-08` | 1863 | public domain → paintable | empty | Library of Congress | wet plate collodion |

### Photo page

`src/components/studio/PhotoEditor.tsx`:

- Labels sit above inputs. Checkboxes are in a spaced row.
- Sections: Photo · Details · Source & licence · Location · Match today · Story & notes · Linked paintings.
- One large source image at the top. Match today shows that image beside Street View at the same height.
- Sticky Save at the top right. Status reads `Saved` after a successful save. Leaving with unsaved changes asks for confirmation, including in-app links.

Capture technology is a select plus a Confirm button when a year-band suggestion exists and the field is empty.

### Map

`src/components/studio/StudioPhotoMap.tsx`:

- Centres on the pins when they exist. Otherwise centres on the selected city at zoom 14. Berlin uses Mitte (`52.517, 13.3888`). No city falls back to Berlin Mitte.
- Object pin is rust; viewpoint pin is blue. Toggle buttons and a small legend use those colours.
- Bearing reads as degrees and a compass word, e.g. `190° · south`.

### Navigation

Reference tab `/studio/photos` is labelled **Source photos**. The list page heading matches. Input → Photos is unchanged.

### Apply photo card

The photo page has a collapsible **Apply photo card** panel. It accepts JSON with `"card": "source-photo/v1"`. Parser: `src/lib/sourcePhotos/photoCard.ts`. Panel: `src/components/studio/PhotoCardPanel.tsx`.

Accepted keys match the prompt. `label` and `confidence` are shown and not stored. Unknown keys and bad values are listed; those keys are not applied. The panel shows current → new per valid field with a checkbox. **Apply ticked fields** writes into the form only. Save is still required.

Card pins appear as dashed estimate markers until dragged or confirmed.

`approximateDateYear` is accepted and shown. The stored year is still derived from `approximateDate` on save.

### Web image sizes

When the 2000 px web JPEG is written, `sourcePhotosAfterChange` calls `resizeArtworkDerivatives`, which writes `{basename}-400w.jpg`, `-800w.jpg`, and `-1200w.jpg` on R2. The shared pipeline sizes by width, same as primary artwork images.

Backfill, not run in this sitting:

```bash
npx tsx src/scripts/backfill-source-photo-derivatives.ts
```

## Checks

| Check | Result |
|---|---|
| `tsc --noEmit` | pass |
| `tests/unit/commonsImport.spec.ts` | 24 passed |
| `tests/unit/sourcePhotos.spec.ts` | 11 passed |
| `tests/unit/photoCard.spec.ts` | 3 passed |
| Live `GET /api/source-photos?limit=1` | 200, `totalDocs` 0 |
| Local `/studio/photos` | 307 to `/studio/login`. Editor UI was not opened. |

## Production database

No test writes. Live `source-photos` count is 0, so there was no unpublished record to open. Studio login was not used.

## Deviations

None from the fix-pass prompt.

## Not done

- Not deployed. Not pushed. Waiting for go before backup, merge, and live deploy.
- Source-photo derivative backfill was not run.
- `docs/corpus/art-official-source-of-truth.md` already had uncommitted WIP on this checkout, so this pass did not edit that file.
