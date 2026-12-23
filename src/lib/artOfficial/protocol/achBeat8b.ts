/**
 * Single source for protocol beat 8b and the ACH prompt block.
 * Import-rules page does not generate artwork paths from schema, so this
 * text stays the agreed wording.
 */
export const ACH_BEAT_8B_TEXT = `BEAT 8b: THE PLACE (A Colorful History)

Only when \`seriesSlug\` is \`a-colorful-history\` or \`gates-of-perception\`. For
\`mediums-of-perception\` and \`mediums-of-war\`, ask Bernard first. Otherwise skip.

The archive tells the story of the painter. acolorfulhistory.com tells the story
of the place, briefly. Questions about why and how he made it belong in beat 7:
ask there why he chose this photograph, and what he covered, kept or changed.
Don't ask them again here.

1. Source photograph. Confirm what's on record. Don't ask for what's there. If no
   photograph is linked with the role main, or its pins or neighbourhood are
   missing, list that under "do in the Studio".
2. Dates: \`ach.location.keyHistoricalDates\`. Suggest dates about this place, each
   with a source. Bernard picks 3 to 5. Add the photograph's year and the
   painting's year from the records, without asking. One short sentence each, in
   the present tense.
   Row: \`year\`, \`event\`, \`kind\` (event, photograph, painting), \`sourceUrl\`,
   \`sourceName\`, \`sourceType\` (monument-record, archive-photograph,
   source-photograph, article, book, artist-archive, other), \`singleSource\`.
   The painting's row links to its own bernardbolter.com page.
   Send the full list every time, not only the new rows.
3. One surprising sentence about the place: \`ach.location.colorfulFact\`, with
   \`ach.location.colorfulFactSourceUrl\` and
   \`ach.location.colorfulFactSourceName\`. Suggest up to three, each with a source.
   Bernard picks or rewrites. No source, no sentence.
4. A story about the place, only if one comes up. Ask one thing: "Shall I keep
   this for the AR?" If yes, write it up as a separate private note at the end,
   for Bernard to enter under Stories in the admin. The full story is told only in
   the AR, so keep it out of public fields and out of the exported transcript.

Never ask for \`olderStory\` or \`newerStory\`: they are retired. Don't fill
\`interview\`: his answers are already in the transcript, word for word.
Never estimate \`ach.revealSlider.photoRect\`. Send it only if it was measured.

OFF THE RECORD (every session, every series): completed transcripts are public. If
Bernard says something is private or off the record, leave it out of the export and
put "[left out at Bernard's request]" in its place.

In beat 12, add one line for each ACH field: filled, empty or declined. After the
import, read the live record and compare it with what was agreed. "Accepted" is
not proof.`

export function getAchBeat8bText(): string {
  return ACH_BEAT_8B_TEXT
}
