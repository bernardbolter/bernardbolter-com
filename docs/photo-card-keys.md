# Apply photo card keys

Parser: `parseSourcePhotoCard` in `src/lib/sourcePhotos/photoCard.ts`.

Paste a JSON object whose `card` value is exactly `source-photo/v1`. **Read card** checks it. **Apply ticked fields** writes the ticked fields into the photo form. Save is still required.

Numbers may be JSON numbers or numeric strings. Text is trimmed where the key is a slug or an enum.

## Envelope keys

Shown on the panel. Not stored on the photo.

| Key | Type | Allowed values |
|---|---|---|
| `card` | string | `source-photo/v1` |
| `label` | string | any string |
| `confidence` | string or number | any string or number |

A wrong `card`, or a `label` / `confidence` of the wrong type, blocks the card.

## Field keys

| Key | Type | Allowed values |
|---|---|---|
| `approximateDate` | string | any string, including empty |
| `approximateDateYear` | integer | whole year, 1–9999. Shown only. Save still derives the stored year from `approximateDate`. |
| `imageCaptureType` | string | non-empty slug. The panel skips a slug that is not a capture technology. |
| `captureNote` | string | any string. One line about what you can see because of how the picture was made. |
| `city` | string | non-empty city slug. Apply sets the city control only when that slug exists. |
| `neighbourhood` | string | non-empty slug. The panel skips a slug that is not a neighbourhood. Applying a real slug turns neighbourhood override on. |
| `use` | string | `paintable`, `b-roll`, `not-usable` |
| `status` | string | `available`, `held`, `commissioned`, `painted`, `open-for-repainting` |
| `institution` | string | any string |
| `creator` | string | any string |
| `licence` | string | `public-domain`, `cc0`, `cc-by`, `cc-by-sa`, `cc-by-nc-nd`, `other` |
| `licenceUrl` | string | any string |
| `objectPin` | object | `{ "lat", "lng" }` only. Latitude −90–90. Longitude −180–180. |
| `objectLat` | number | latitude −90–90. Set with `objectLng`. |
| `objectLng` | number | longitude −180–180. Set with `objectLat`. |
| `viewpointPin` | object | same shape as `objectPin` |
| `viewpointLat` | number | latitude −90–90. Set with `viewpointLng`. |
| `viewpointLng` | number | longitude −180–180. Set with `viewpointLat`. |
| `bearing` | number | 0–360, inclusive. Optional. Omit the key to leave bearing alone, unless pins are also applied (see below). |
| `bearingLocked` | boolean | `true` or `false` |
| `streetView` | object | optional `panoId` (string), `heading` (0–360), `pitch` (−90–90), `fov` (1–180). No other keys. |
| `storyNotes` | string | any string |
| `notes` | string | any string |
| `title` | string | any string |
| `altText` | string | any string |
| `sourceType` | string | `commons`, `archive`, `own`, `client` |
| `depicts` | string array | Wikidata ids such as `Q82425`. Stored uppercase. |
| `skyRoom` | string | `plenty`, `some`, `none` |
| `dateFrom` | integer | whole year, 1–9999 |
| `dateTo` | integer | whole year, 1–9999 |
| `datePrecision` | string | `exact-year`, `circa`, `range`, `decade` |
| `conditionNotes` | string | any string |

`objectLat` and `objectLng` must both be present. Same for `viewpointLat` and `viewpointLng`. If a pin object and the matching flat pair are both present, the coordinates must be equal. Flat coordinates are the ones applied when both forms are ticked.

## Unknown keys and bad values

An unknown key is a warning. That key is skipped. The rest of the card can still be applied.

A real value error blocks the whole card. Nothing is applied until the JSON is valid. Examples: `datePrecision: "sometime"`, latitude `200`, `depicts: ["not-a-qid"]`, a `streetView` key other than `panoId`, `heading`, `pitch`, and `fov`.

A capture-technology or neighbourhood slug that does not match a record is a warning. That key is skipped and does not block the card.

## What applying pins does

Same rules as dropping a pin on the map, and the same rules the photo save hook uses:

- The object point picks the neighbourhood by point-in-polygon, smallest boundary inside the selected city, unless neighbourhood override is already on.
- A `neighbourhood` slug on the card is an override. It wins over the point.
- Bearing is computed from viewpoint → object unless bearing is locked. A locked bearing on the card is kept. If the lock is on and the card supplies no number, the current bearing stays.

Card pins stay dashed estimates until they are dragged or confirmed.

## Keys before `photo-card-pins`

On `main` before this branch the validator already accepted every field key in the table except `objectLat`, `objectLng`, `viewpointLat`, and `viewpointLng`. `depicts`, `bearing`, `bearingLocked`, `objectPin`, `viewpointPin`, and `streetView` were already accepted.

Unknown keys were listed with bad values, and a bad value skipped only that key. The rest of a card could still be applied. A bad value now blocks the whole card. Unknown keys do not.
