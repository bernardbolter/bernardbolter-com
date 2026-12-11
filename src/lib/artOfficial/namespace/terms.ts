/**
 * Art/Official namespace term catalog — single source for /ns/ definitions.
 * Every `art-official:` term the corpus, page JSON-LD, or sessions endpoint
 * emits should appear here. Sync to art-official.org via
 * `pnpm exec tsx src/scripts/syncArtOfficialNs.ts`.
 */

export type ArtOfficialTermKind = 'property' | 'class'

export type ArtOfficialTerm = {
  name: string
  kind: ArtOfficialTermKind
  appliesTo: string
  comment: string
}

/** Proposed / unused in the reference site — still documented. */
export const ART_OFFICIAL_PROPOSED_TERMS: ArtOfficialTerm[] = [
  {
    name: 'ProjectEvent',
    kind: 'class',
    appliesTo: 'Practice (proposed)',
    comment:
      'Corpus readings, threshold recognitions, published dialogues — each requires a statement of exactly what the witness had access to (blind or conditioned, and with what).',
  },
  {
    name: 'participationContext',
    kind: 'property',
    appliesTo: 'Corpus / event record',
    comment:
      'Named in the white paper’s open questions as a proposed mediation-tracking field; not yet implemented in the reference site.',
  },
  {
    name: 'corpusBiasStatement',
    kind: 'property',
    appliesTo: 'Corpus-level',
    comment:
      'Named in the white paper’s open questions as a proposed field for stating known corpus-selection bias explicitly; not yet implemented in the reference site.',
  },
  {
    name: 'unresolved',
    kind: 'property',
    appliesTo: 'Vision analysis pass',
    comment:
      'Mandatory field on every blind vision pass — “I don’t know what this is doing but I keep coming back to it,” treated as signal, not gap.',
  },
]

/** Terms actually emitted by bernardbolter.com corpus / JSON-LD / sessions. */
export const ART_OFFICIAL_EMITTED_TERMS: ArtOfficialTerm[] = [
  {
    name: 'intent',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Artist-stated intent, captured through dialogue — never inferred.',
  },
  {
    name: 'makingNote',
    kind: 'property',
    appliesTo: 'Artwork',
    comment:
      'The experience of making this specific piece, kept distinct from intent and inspiration.',
  },
  {
    name: 'directInspiration',
    kind: 'property',
    appliesTo: 'Artwork',
    comment:
      'The work’s immediate seed, elicited through specific visual observation rather than direct questioning.',
  },
  {
    name: 'consciousRejections',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Paths deliberately not taken in making the work.',
  },
  {
    name: 'encounterNote',
    kind: 'property',
    appliesTo: 'Artwork',
    comment:
      'The blind-description / re-description gap captured near the close of a cataloguing session.',
  },
  {
    name: 'formalContributionAssessment',
    kind: 'property',
    appliesTo: 'Artwork',
    comment:
      'A significance assessment, arrived at indirectly rather than asked for directly.',
  },
  {
    name: 'workContext',
    kind: 'property',
    appliesTo: 'Artwork',
    comment:
      'Raw evidence of a threshold moment in the practice — a shift, a recognition, a connection surfacing. Evidence only, never a self-assessed claim.',
  },
  {
    name: 'intentVsOutcome',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Where the finished work landed relative to the stated intent.',
  },
  {
    name: 'seriesContext',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'How this work sits inside its series — role, hinge, or methodological place.',
  },
  {
    name: 'artHistoricalContext',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Art-historical framing prose for the work, distinct from structured references.',
  },
  {
    name: 'compositionalNotes',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Notes on composition and visual structure of the work.',
  },
  {
    name: 'sizeTier',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Physical display size band (sm / md / lg / xl) used by the archive grid.',
  },
  {
    name: 'orientation',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Portrait, landscape, or square orientation of the physical work.',
  },
  {
    name: 'catalogueNumber',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Stable catalogue identifier for the work inside this archive.',
  },
  {
    name: 'reasoningStatus',
    kind: 'property',
    appliesTo: 'Artwork',
    comment:
      'Cataloguing completeness for the reasoned record (e.g. stub, partial, complete). Provenance of how finished the dialogue-derived fields are.',
  },
  {
    name: 'dominantColors',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Sampled dominant colour hex values for the primary image.',
  },
  {
    name: 'seriesHingeMarker',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Marks a work as a hinge or turning point inside its series.',
  },
  {
    name: 'relatedWorksAtMaking',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Works related at the time of making, with relation type and optional note.',
  },
  {
    name: 'provenanceConfidenceLayer',
    kind: 'property',
    appliesTo: 'Ownership event',
    comment:
      'Four-level confidence enum (documented-fact | credible-inference | institutional-assertion | speculation) attached to a specific claim, not a whole record.',
  },
  {
    name: 'provenanceConfidenceLevel',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Derived overall provenance confidence signal for public JSON-LD.',
  },
  {
    name: 'provenanceClaims',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Public provenance claim summaries derived from the confidence layer.',
  },
  {
    name: 'editionTierSpec',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Structured edition-tier specifications (size, dimensions, substrate, technique).',
  },
  {
    name: 'editionClaimSummary',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Per-tier claimed-count summary strings for limited editions.',
  },
  {
    name: 'originalEditionSize',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Edition size of the original (non-print) tier when present.',
  },
  {
    name: 'originalEditionApCount',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Artist’s-proof count on the original tier when present.',
  },
  {
    name: 'untrackedEditionsNote',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Free-text note when editions exist but are not tracked as a limited registry.',
  },
  {
    name: 'relatedWork',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Explicit related-work links from the artwork record.',
  },
  {
    name: 'relatedByThroughline',
    kind: 'property',
    appliesTo: 'Artwork',
    comment:
      'Lateral links to statement throughlines that include this work — archive distinguishing feature.',
  },
  {
    name: 'relatedByBioEvent',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Lateral links to biography timeline entries that include this work.',
  },
  {
    name: 'span',
    kind: 'property',
    appliesTo: 'Throughline / bio connector',
    comment: 'Optional span label on a connector (year range or work count).',
  },
  {
    name: 'primarySession',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Primary Art/Official cataloguing session for this work (CreativeWork @id / date / url).',
  },
  {
    name: 'VisionAnalysis',
    kind: 'class',
    appliesTo: 'Vision analysis',
    comment:
      'A dated model reading of the artwork image — text plus model identity as provenance.',
  },
  {
    name: 'visionAnalyses',
    kind: 'property',
    appliesTo: 'Artwork / VisionPage',
    comment: 'Array of VisionAnalysis entries attached to a work or vision page.',
  },
  {
    name: 'Embedding',
    kind: 'class',
    appliesTo: 'Vision / similarity',
    comment:
      'Image embedding metadata (model, dimensions, optional vector) used for visual similarity.',
  },
  {
    name: 'embeddings',
    kind: 'property',
    appliesTo: 'Artwork / VisionPage',
    comment: 'Array of Embedding entries for the work.',
  },
  {
    name: 'model',
    kind: 'property',
    appliesTo: 'VisionAnalysis / Embedding / DialogueSelfAudit',
    comment: 'Model identifier that produced the analysis, embedding, or session audit.',
  },
  {
    name: 'dimensions',
    kind: 'property',
    appliesTo: 'Embedding',
    comment: 'Vector dimensionality of an embedding.',
  },
  {
    name: 'specUrl',
    kind: 'property',
    appliesTo: 'Embedding',
    comment: 'URL of the model card or embedding specification.',
  },
  {
    name: 'shortDescription',
    kind: 'property',
    appliesTo: 'Embedding',
    comment: 'Short human description of what the embedding captures.',
  },
  {
    name: 'VisionPage',
    kind: 'class',
    appliesTo: 'HTML vision page',
    comment: 'JSON-LD type for /{slug}/vision — embeddings and analyses for one work.',
  },
  {
    name: 'visionPageUrl',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'URL of the HTML vision page for this work, when embeddings or analyses exist.',
  },
  {
    name: 'recordUrl',
    kind: 'property',
    appliesTo: 'Artwork / Session envelope',
    comment: 'URL of the work’s JSON corpus export (/api/corpus/{slug}).',
  },
  {
    name: 'sessionsUrl',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'URL of the work-scoped sessions JSON export.',
  },
  {
    name: 'sessionsPageUrl',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'HTML anchor for transcripts on the artwork page (/{slug}#sessions).',
  },
  {
    name: 'indexUrl',
    kind: 'property',
    appliesTo: 'Corpus envelope',
    comment: 'URL of the corpus index JSON export.',
  },
  {
    name: 'availableTiers',
    kind: 'property',
    appliesTo: 'Artwork',
    comment: 'Which corpus export depths exist for this work (booleans keyed by depth id).',
  },
  {
    name: 'tierMap',
    kind: 'property',
    appliesTo: 'Corpus / session envelope',
    comment:
      'Self-description of corpus export addresses (stable URLs) and what each depth holds.',
  },
  {
    name: 'tier',
    kind: 'property',
    appliesTo: 'Corpus envelope',
    comment: 'Numeric depth id of this response in the corpus export map.',
  },
  {
    name: 'scope',
    kind: 'property',
    appliesTo: 'Corpus envelope',
    comment: 'Whether this response covers the corpus, a subset, or a single work.',
  },
  {
    name: 'depth',
    kind: 'property',
    appliesTo: 'Corpus envelope',
    comment: 'Named depth of this response (gist, survey, record, sessions, vision).',
  },
  {
    name: 'feedRole',
    kind: 'property',
    appliesTo: 'Corpus list',
    comment: 'Role of a list feed when it is not a numbered ladder rung (e.g. bulk-export).',
  },
  {
    name: 'Session',
    kind: 'class',
    appliesTo: 'Cataloguing session',
    comment: 'An Art/Official cataloguing dialogue — transcript and process integrity fields.',
  },
  {
    name: 'DialogueSelfAudit',
    kind: 'class',
    appliesTo: 'Session',
    comment:
      'Process-integrity block on a session: model, notes, weak phases, and draft accuracy flags — provenance of how the record was made.',
  },
  {
    name: 'artworkSlug',
    kind: 'property',
    appliesTo: 'Session envelope',
    comment: 'Slug of the artwork this sessions export is scoped to.',
  },
  {
    name: 'artworkUrl',
    kind: 'property',
    appliesTo: 'Session envelope',
    comment: 'HTML URL of the artwork this sessions export is scoped to.',
  },
  {
    name: 'eventSlug',
    kind: 'property',
    appliesTo: 'Session envelope',
    comment: 'Slug of the event when the sessions export is event-scoped.',
  },
  {
    name: 'eventUrl',
    kind: 'property',
    appliesTo: 'Session envelope',
    comment: 'HTML URL of the event when the sessions export is event-scoped.',
  },
  {
    name: 'coverage',
    kind: 'property',
    appliesTo: 'Corpus / session envelope',
    comment: 'Counts and coverage signals for what this response includes.',
  },
  {
    name: 'gist',
    kind: 'property',
    appliesTo: 'Corpus index entry',
    comment: 'Short triage text for a work in the corpus index.',
  },
  {
    name: 'gistSource',
    kind: 'property',
    appliesTo: 'Corpus index entry',
    comment:
      'Which field the gist was derived from — provenance of the triage sentence.',
  },
  {
    name: 'intentLine',
    kind: 'property',
    appliesTo: 'Corpus survey entry',
    comment: 'Short intent line at survey depth.',
  },
  {
    name: 'hasThroughlineConnections',
    kind: 'property',
    appliesTo: 'Corpus index entry',
    comment: 'Boolean coverage signal that throughline links exist for this work.',
  },
  {
    name: 'slug',
    kind: 'property',
    appliesTo: 'Corpus index entry',
    comment: 'URL slug for the work inside this archive.',
  },
  {
    name: 'corpusEndpoint',
    kind: 'property',
    appliesTo: 'Homepage / WebSite',
    comment: 'URL of the corpus index JSON export advertised from site JSON-LD.',
  },
  {
    name: 'archiveVersion',
    kind: 'property',
    appliesTo: 'Homepage / WebSite',
    comment: 'Version label for the archive site JSON-LD.',
  },
  {
    name: 'corpusVersion',
    kind: 'property',
    appliesTo: 'Corpus artifact',
    comment: 'Version string for a nightly corpus artifact.',
  },
  {
    name: 'generatedAt',
    kind: 'property',
    appliesTo: 'Corpus artifact / briefing',
    comment: 'ISO timestamp when a corpus artifact or briefing was generated.',
  },
  {
    name: 'supersedesNote',
    kind: 'property',
    appliesTo: 'Corpus artifact / briefing',
    comment: 'How this snapshot relates to live endpoints and prior copies.',
  },
  {
    name: 'totalArtworks',
    kind: 'property',
    appliesTo: 'Corpus artifact',
    comment: 'Count of artworks in the artifact.',
  },
  {
    name: 'totalPublished',
    kind: 'property',
    appliesTo: 'Corpus artifact',
    comment: 'Count of published artworks in the artifact.',
  },
  {
    name: 'totalWorks',
    kind: 'property',
    appliesTo: 'Corpus briefing',
    comment: 'Work count advertised on a briefing document.',
  },
  {
    name: 'deeperFieldsNote',
    kind: 'property',
    appliesTo: 'Corpus briefing',
    comment: 'Note pointing readers to deeper live fields beyond the briefing.',
  },
  {
    name: 'protocolVersion',
    kind: 'property',
    appliesTo: 'Corpus briefing / contract',
    comment: 'Art/Official protocol version string.',
  },
  {
    name: 'contractVersion',
    kind: 'property',
    appliesTo: 'Corpus briefing / contract',
    comment: 'Art/Official contract version string.',
  },
  {
    name: 'dateRecognized',
    kind: 'property',
    appliesTo: 'Throughline',
    comment: 'When a throughline claim was recognized in the practice.',
  },
  {
    name: 'eventDate',
    kind: 'property',
    appliesTo: 'Bio entry',
    comment: 'Date associated with a biographical timeline entry.',
  },
  {
    name: 'statementThroughline',
    kind: 'property',
    appliesTo: 'Statement JSON-LD',
    comment: 'PropertyValue id for a statement throughline entry.',
  },
]

export const ART_OFFICIAL_ALL_TERMS: ArtOfficialTerm[] = [
  ...ART_OFFICIAL_EMITTED_TERMS,
  ...ART_OFFICIAL_PROPOSED_TERMS,
]

export function artOfficialTermNames(): string[] {
  return ART_OFFICIAL_ALL_TERMS.map((term) => term.name)
}

export function buildArtOfficialNsDocument(): Record<string, unknown> {
  const context: Record<string, string> = {
    'art-official': 'https://art-official.org/ns/',
    schema: 'https://schema.org/',
    rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
    rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
    label: 'rdfs:label',
    comment: 'rdfs:comment',
    domainIncludes: 'schema:domainIncludes',
  }

  for (const term of ART_OFFICIAL_ALL_TERMS) {
    context[term.name] = `art-official:${term.name}`
  }

  const graph = ART_OFFICIAL_ALL_TERMS.map((term) => {
    const node: Record<string, unknown> = {
      '@id': `art-official:${term.name}`,
      '@type': term.kind === 'class' ? 'rdfs:Class' : 'rdf:Property',
      label: term.name,
      comment: `(applies to: ${term.appliesTo}) ${term.comment}`,
    }
    if (term.appliesTo === 'Artwork' && term.kind === 'property') {
      node.domainIncludes = 'schema:VisualArtwork'
    }
    return node
  })

  return { '@context': context, '@graph': graph }
}
