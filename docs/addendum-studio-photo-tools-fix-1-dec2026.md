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

## Checks

| Check | Result |
|---|---|
| `tsc --noEmit` | pass |
| `tests/unit/commonsImport.spec.ts` | 24 passed |
| `tests/unit/sourcePhotos.spec.ts` | 11 passed |
| Live `GET /api/source-photos?limit=1` | 200, `totalDocs` 0 |
| Local `/studio/photos` | 307 to `/studio/login`. Editor UI was not opened. |

## Production database

No test writes. Live `source-photos` count is 0, so there was no unpublished record to open. Studio login was not used.

## Deviations

None from the fix-pass prompt.

## Not done

- Not deployed. Not pushed.
- `docs/corpus/art-official-source-of-truth.md` already had uncommitted WIP on this checkout, so this pass did not edit that file.
