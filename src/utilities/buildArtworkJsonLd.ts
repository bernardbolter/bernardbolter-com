import type { Artist, Artwork, Media, Series, Tag } from '@/payload-types'

import {
  findRelatedBioEvents,
  findRelatedThroughlines,
} from '@/lib/artist/reciprocalLinks'
import { collectArtworkSameAsUris } from '@/lib/artwork/sameAsUris'
import { buildArtMediumJsonLdValue } from '@/lib/artwork/mediumVocabulary'
import { lexicalToPlain } from '@/lib/artOfficial/lexicalToPlain'
import { artworkHasVisionTier, computeAvailableTiers } from '@/lib/corpus/availableTiers'
import { CORPUS_BASE, CORPUS_CONTEXT } from '@/lib/corpus/constants'
import { buildScopeDepthEnvelope } from '@/lib/corpus/scopeDepth'
import { buildSeriesNode } from '@/lib/corpus/seriesIdentity'
import { buildTierMap } from '@/lib/corpus/tierMap'
import { isIso8601Duration, normalizeDurationToIso8601 } from '@/lib/artwork/durationIso'
import { applyArtworkJsonLdExtensions } from '@/lib/jsonld/artworkExtensions'
import { isVideoArtwork } from '@/lib/jsonld/artworkMention'
import { artistAsSchemaPerson } from '@/lib/jsonld/artistPerson'
import { buildArtworkRemakeWorkExamples } from '@/lib/jsonld/artworkRemakeVersions'
import { buildArtworkSubjectOfEvents } from '@/lib/jsonld/artworkSubjectOf'
import {
  artworkHasEmbeddingMetadata,
  resolveEmbeddingMetadataList,
  visionPageUrl,
} from '@/lib/artwork/visionPage'
import { countryNameToIsoCode } from '@/utilities/countryNameToIsoCode'

const BIO_PERSON_ID = '/bio#person'

const LICENSE_TO_URI: Record<string, string> = {
  'all-rights-reserved': 'https://rightsstatements.org/vocab/InC/1.0/',
  'cc-by': 'https://creativecommons.org/licenses/by/4.0/',
  'cc-by-nc': 'https://creativecommons.org/licenses/by-nc/4.0/',
  'cc-by-nc-nd': 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
  'cc-by-sa': 'https://creativecommons.org/licenses/by-sa/4.0/',
}

export type ArtworkJsonLdPrimarySession = {
  sessionId: string
  /** Prefer completedAt; fall back to createdAt. */
  date?: string | null
  name?: string | null
}

export type BuildArtworkJsonLdOptions = {
  baseUrl?: string
  /** Completed sessions where this slug is primary or mentioned. */
  sessionCount?: number
  /**
   * Standalone Tier 4 response: traversal links + scope/depth/tier + tierMap.
   * Prefer this only when the artwork *is* the HTTP response body.
   */
  includeTraversalLinks?: boolean
  /**
   * Embedded in a list feed: per-work availableTiers only — never scope/depth/tier/feedRole/tierMap.
   */
  embedded?: boolean
  /** Artist row for live reciprocal throughline/bio reverse lookups (Tier 4). */
  artist?: Artist | null
  /**
   * Primary cataloguing session for page JSON-LD (CreativeWork @id / date / url).
   * Pass from the artwork page; corpus Tier 4 may omit.
   */
  primarySession?: ArtworkJsonLdPrimarySession | null
}

function trimString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function mediaUrl(m: number | Media | null | undefined): string | undefined {
  if (m && typeof m === 'object' && 'url' in m && m.url) return m.url
  return undefined
}

function tagLabels(tags: (number | Tag)[] | null | undefined): string[] {
  if (!tags?.length) return []
  return tags
    .map((tag) => (typeof tag === 'object' && tag && 'label' in tag ? String(tag.label) : null))
    .filter((label): label is string => Boolean(label))
}

function dimensionQuantitativeValue(
  whole: number | null | undefined,
  unit: Artwork['dimensionUnit'],
): Record<string, unknown> | undefined {
  if (whole == null || Number.isNaN(Number(whole))) return undefined
  const value = unit === 'in' ? Math.round(Number(whole) * 2.54 * 100) / 100 : Number(whole)
  return {
    '@type': 'QuantitativeValue',
    value,
    unitCode: 'CMT',
  }
}

function artworkDescription(artwork: Artwork): string | undefined {
  const long = lexicalToPlain(artwork.descriptionLong).replace(/\s+/g, ' ').trim()
  if (long) return long
  const short = trimString(artwork.descriptionShort)
  return short || undefined
}

function buildAdditionalProperty(artwork: Artwork, baseUrl: string): Record<string, unknown>[] {
  const additionalProperty: Record<string, unknown>[] = []

  const addProp = (id: string, name: string, value: unknown) => {
    if (value == null) return
    const normalized = typeof value === 'object' ? JSON.stringify(value) : String(value)
    if (!normalized.trim() || normalized === 'null') return
    additionalProperty.push({
      '@type': 'PropertyValue',
      propertyID: id,
      name,
      value: normalized,
    })
  }

  addProp('art-official:intent', 'Intent', artwork.intent)
  addProp(
    'art-official:formalContributionAssessment',
    'Formal Contribution Assessment',
    artwork.formalContributionAssessment,
  )
  addProp('art-official:consciousRejections', 'Conscious Rejections', artwork.consciousRejections)
  addProp('art-official:encounterNote', 'Encounter Note', artwork.encounterNote)
  addProp('art-official:intentVsOutcome', 'Intent vs Outcome', artwork.intentVsOutcome)
  addProp('art-official:makingNote', 'Making Note', artwork.makingNote)
  addProp('art-official:directInspiration', 'Direct Inspiration', artwork.directInspiration)
  addProp('art-official:workContext', 'Work Context', artwork.workContext)
  addProp('art-official:seriesContext', 'Series Context', artwork.seriesContext)
  addProp(
    'art-official:artHistoricalContext',
    'Art Historical Context',
    artwork.artHistoricalContext,
  )
  addProp('art-official:compositionalNotes', 'Compositional Notes', artwork.compositionalNotes)
  addProp('art-official:sizeTier', 'Size Tier', artwork.sizeTier)
  addProp('art-official:orientation', 'Orientation', artwork.orientation)
  addProp('art-official:catalogueNumber', 'Catalogue Number', artwork.catalogueNumber)

  if (artwork.seriesHingeMarker?.isHinge) {
    addProp('art-official:seriesHingeMarker', 'Series Hinge Marker', {
      hingeType: artwork.seriesHingeMarker.hingeType ?? null,
      note: artwork.seriesHingeMarker.note?.trim() || null,
    })
  }

  const relatedAtMaking = (artwork.relatedWorksAtMaking ?? [])
    .map((row) => {
      if (!row?.relationType) return null
      const linked =
        row.relatedArtwork && typeof row.relatedArtwork === 'object'
          ? {
              slug: row.relatedArtwork.slug,
              title: row.relatedArtwork.title,
              url: row.relatedArtwork.slug
                ? `${baseUrl}/${row.relatedArtwork.slug}`
                : undefined,
            }
          : null
      return {
        relationType: row.relationType,
        note: row.note?.trim() || null,
        ...(linked ? { relatedArtwork: linked } : {}),
      }
    })
    .filter(Boolean)
  if (relatedAtMaking.length) {
    addProp('art-official:relatedWorksAtMaking', 'Related Works at Making', relatedAtMaking)
  }

  const reasoningStatus = trimString(artwork.reasoningStatus)
  if (reasoningStatus && reasoningStatus !== 'stub') {
    addProp('art-official:reasoningStatus', 'Reasoning Status', reasoningStatus)
  }

  const dominantColors =
    artwork.dominantColors?.map((row) => trimString(row.hex)).filter(Boolean) ?? []
  if (dominantColors.length) {
    addProp('art-official:dominantColors', 'Dominant Colors', dominantColors.join(', '))
  }

  return additionalProperty
}

function buildSubjectOf(artwork: Artwork, baseUrl: string): Record<string, unknown>[] {
  return buildArtworkSubjectOfEvents(artwork.events?.docs, baseUrl)
}

function buildPrimarySessionCreativeWork(
  session: ArtworkJsonLdPrimarySession,
  artworkUrl: string,
  baseUrl: string,
): Record<string, unknown> {
  const sessionId = session.sessionId.trim()
  const url = `${baseUrl}/sessions/${sessionId}`
  const date = trimString(session.date) || undefined
  return {
    '@type': 'CreativeWork',
    '@id': url,
    url,
    name: trimString(session.name) || `Art/Official session ${sessionId}`,
    ...(date ? { dateCreated: date } : {}),
    isPartOf: { '@id': artworkUrl },
  }
}

function resolveSeries(artwork: Artwork): Series | null {
  if (!artwork.series || typeof artwork.series !== 'object') return null
  return artwork.series as Series
}

/**
 * Programmatic VisualArtwork JSON-LD per homepage-interaction-jsonld-spec.md Part 4.
 */
export function buildArtworkJsonLd(
  artwork: Artwork,
  artist?: Artist | null,
  options: BuildArtworkJsonLdOptions = {},
): Record<string, unknown> {
  const baseUrl = options.baseUrl ?? CORPUS_BASE
  const slug = artwork.slug?.trim()
  const url = `${baseUrl}/${slug}`
  const description = artworkDescription(artwork)
  const additionalProperty = buildAdditionalProperty(artwork, baseUrl)
  const subjectOf = buildSubjectOf(artwork, baseUrl)
  const series = resolveSeries(artwork)
  const location = artwork.locationCreated
  const addressCountry =
    trimString(location?.countryCode) ||
    countryNameToIsoCode(location?.country) ||
    trimString(location?.country)
  const sessionCount = options.sessionCount ?? 0
  const includeTraversal = options.includeTraversalLinks === true
  const embedded = options.embedded === true
  const artistRow = options.artist ?? artist ?? null
  const creator = {
    ...artistAsSchemaPerson(artistRow),
    '@id': `${baseUrl}${BIO_PERSON_ID}`,
  }
  const videoWork = isVideoArtwork(artwork)

  const doc: Record<string, unknown> = {
    '@context': CORPUS_CONTEXT,
    '@type': videoWork ? ['VisualArtwork', 'VideoObject'] : 'VisualArtwork',
    '@id': url,
    name: artwork.title,
    url,
    dateCreated: String(artwork.yearCreated),
    creator,
  }

  const altTitle = trimString(artwork.altTitle)
  if (altTitle) doc.alternateName = altTitle
  if (description) doc.description = description

  const artMedium = buildArtMediumJsonLdValue(artwork)
  if (artMedium) doc.artMedium = artMedium

  const width = dimensionQuantitativeValue(artwork.widthWhole, artwork.dimensionUnit)
  if (width) doc.width = width

  const height = dimensionQuantitativeValue(artwork.heightWhole, artwork.dimensionUnit)
  if (height) doc.height = height

  if (series?.name && series.slug) {
    doc.isPartOf = buildSeriesNode(series, baseUrl)
  }

  if (location?.city) {
    doc.locationCreated = {
      '@type': 'Place',
      name: location.city,
      address: {
        '@type': 'PostalAddress',
        addressLocality: location.city,
        ...(addressCountry ? { addressCountry } : {}),
      },
    }
  }

  const keywords =
    artwork.conceptualKeywords?.map((row) => trimString(row.keyword)).filter(Boolean) ?? []
  if (keywords.length) doc.keywords = keywords.join(', ')

  const genreLabels = tagLabels(artwork.genreTags)
  if (genreLabels.length) doc.genre = genreLabels.join(', ')

  const subjectLabels = tagLabels(artwork.subjectTags)
  if (subjectLabels.length) {
    doc.about = subjectLabels.map((label) => ({ '@type': 'Thing', name: label }))
  }

  const imageUrl = mediaUrl(artwork.primaryImage) ?? mediaUrl(artwork.posterImage)
  if (imageUrl) doc.image = imageUrl

  const remakeWorkExamples = buildArtworkRemakeWorkExamples(artwork, baseUrl)
  if (remakeWorkExamples) doc.workExample = remakeWorkExamples

  const sameAs = collectArtworkSameAsUris(artwork)
  if (sameAs.length) doc.sameAs = sameAs

  if (subjectOf.length) doc.subjectOf = subjectOf

  const licenseUri = artwork.license ? LICENSE_TO_URI[artwork.license] : undefined
  if (licenseUri) doc.license = licenseUri

  const creditText = trimString(artwork.creditText)
  if (creditText) doc.creditText = creditText

  if (videoWork) {
    const duration = normalizeDurationToIso8601(artwork.duration)
    if (duration && isIso8601Duration(duration)) doc.duration = duration
    const contentUrl = mediaUrl(artwork.videoFile) ?? (trimString(artwork.videoUrl) || undefined)
    if (contentUrl) doc.contentUrl = contentUrl
    const encodingFormat =
      artwork.videoFile && typeof artwork.videoFile === 'object'
        ? trimString(artwork.videoFile.mimeType)
        : ''
    if (encodingFormat) doc.encodingFormat = encodingFormat
  }

  if (additionalProperty.length) doc.additionalProperty = additionalProperty

  if (slug) {
    doc['art-official:recordUrl'] = `${baseUrl}/api/corpus/${slug}`
  }

  if (artworkHasEmbeddingMetadata(artwork) && slug) {
    doc['art-official:visionPageUrl'] = visionPageUrl(baseUrl, slug)
  }

  // Throughlines / bio connectors — page JSON-LD and Tier 4 (when artist is known).
  if (artistRow && !embedded) {
    const relatedByThroughline = findRelatedThroughlines(artistRow, artwork, baseUrl)
    if (relatedByThroughline.length) {
      doc['art-official:relatedByThroughline'] = relatedByThroughline.map((link) => ({
        '@type': 'CreativeWork',
        '@id': link.url,
        name: link.name,
        url: link.url,
        ...(link.claim ? { description: link.claim } : {}),
        ...(link.span ? { 'art-official:span': link.span } : {}),
      }))
    }
    const relatedByBioEvent = findRelatedBioEvents(artistRow, artwork, baseUrl)
    if (relatedByBioEvent.length) {
      doc['art-official:relatedByBioEvent'] = relatedByBioEvent.map((link) => ({
        '@type': 'CreativeWork',
        '@id': link.url,
        name: link.name,
        url: link.url,
        ...(link.claim ? { description: link.claim } : {}),
        ...(link.span ? { 'art-official:span': link.span } : {}),
      }))
    }
  }

  if (options.primarySession?.sessionId?.trim() && slug) {
    doc['art-official:primarySession'] = buildPrimarySessionCreativeWork(
      options.primarySession,
      url,
      baseUrl,
    )
  }

  if (includeTraversal && slug) {
    doc['art-official:indexUrl'] = `${baseUrl}/api/corpus/index`
    doc['art-official:sessionsUrl'] = `${baseUrl}/api/corpus/${slug}/sessions`
    doc['art-official:sessionsPageUrl'] = `${baseUrl}/${slug}#sessions`
    Object.assign(doc, buildScopeDepthEnvelope('record'))
    doc['art-official:availableTiers'] = computeAvailableTiers(artwork, sessionCount)
    doc['art-official:tierMap'] = buildTierMap(baseUrl, {
      includeVisionTier: artworkHasVisionTier(artwork),
    })
  } else if (embedded && slug) {
    // List context: work property only — envelope fields stay on the DataFeed.
    doc['art-official:availableTiers'] = computeAvailableTiers(artwork, sessionCount)
  }

  applyArtworkJsonLdExtensions(doc, artwork, baseUrl)

  return JSON.parse(JSON.stringify(doc)) as Record<string, unknown>
}
