import type { Payload, Where } from 'payload'
import { getPayload } from 'payload'
import config from '@payload-config'

import { attachPublicSessionRefs } from '@/lib/artist/attachPublicSessionRefs'
import type { Artist, ArtistsSelect, Artwork, Event, Media } from '@/payload-types'

const ARTWORK_CARD_SELECT = {
  slug: true,
  title: true,
  yearCreated: true,
  status: true,
  posterImage: true,
  primaryImage: true,
  posterImageAltText: true,
  medium: true,
  measurementType: true,
  videoFile: true,
  videoUrl: true,
  videos: true,
} as const

const MEDIA_SELECT = {
  url: true,
  alt: true,
  width: true,
  height: true,
  filename: true,
  mimeType: true,
} as const

const SCENE_IMAGE_SELECT = {
  image: true,
  caption: true,
  imageType: true,
  id: true,
} as const

const THROUGHLINE_SELECT = {
  dateRecognized: true,
  text: true,
  shortTitle: true,
  slug: true,
  discoveryExcerpt: true,
  linkedArtworkSlugs: true,
  sourceSessionRef: true,
  reinforcingSessions: {
    session: true,
    reinforcementNote: true,
    id: true,
  },
  visibility: true,
  id: true,
} as const

const BIO_ENTRY_SELECT = {
  eventDate: true,
  text: true,
  shortTitle: true,
  slug: true,
  discoveryExcerpt: true,
  sourceSessionRef: true,
  linkedArtworkSlugs: true,
  visibility: true,
  id: true,
} as const

const LOCATION_SELECT = {
  city: true,
  country: true,
  type: true,
  primary: true,
  current: true,
  startYear: true,
  streetAddress: true,
  postalCode: true,
  buildingName: true,
  showOnContactPage: true,
  mapImage: true,
  mapLinkUrl: true,
  id: true,
} as const

export const STATEMENT_PAGE_SELECT = {
  name: true,
  nameLegal: true,
  ulanUri: true,
  wikidataUri: true,
  socialChannels: true,
  statementOpening: true,
  statementPullQuote: true,
  statementMiddleBody: true,
  statementClosingBody: true,
  statementClosingLine: true,
  statementFull: true,
  statementShort: true,
  statementLastRevised: true,
  statementSceneImagesFirst: SCENE_IMAGE_SELECT,
  statementSceneImagesSecond: SCENE_IMAGE_SELECT,
  statementRelatedWorks: { artwork: true, note: true, id: true },
  statementThroughlines: THROUGHLINE_SELECT,
  historicalStatements: { date: true, fullText: true, context: true, id: true },
  bioTimelineEntries: BIO_ENTRY_SELECT,
} as const satisfies ArtistsSelect

export const BIO_PAGE_SELECT = {
  name: true,
  nameLegal: true,
  birthCity: true,
  birthYear: true,
  workCity1: true,
  workCity2: true,
  locations: LOCATION_SELECT,
  bioShort: true,
  bioFull: true,
  bioPhotos: { image: true, caption: true, relatedEvent: true, id: true },
  bioTimelineEntries: BIO_ENTRY_SELECT,
  historicalBios: { date: true, fullText: true, context: true, id: true },
  statementThroughlines: THROUGHLINE_SELECT,
  education: {
    institution: true,
    degree: true,
    subject: true,
    yearStart: true,
    yearEnd: true,
    city: true,
    country: true,
    cvVisible: true,
    id: true,
  },
  ulanUri: true,
  wikidataUri: true,
  website: true,
  canonicalDomain: true,
  socialChannels: true,
} as const satisfies ArtistsSelect

export const CV_PAGE_SELECT = {
  name: true,
  nameLegal: true,
  birthCity: true,
  birthYear: true,
  workCity1: true,
  workCity2: true,
  locations: LOCATION_SELECT,
  selectedCollections: {
    institutionName: true,
    city: true,
    country: true,
    acquisitionYear: true,
    cvVisible: true,
    id: true,
  },
} as const satisfies ArtistsSelect

export const CONTACT_PAGE_SELECT = {
  name: true,
  ulanUri: true,
  wikidataUri: true,
  socialChannels: true,
  primarySocialChannel: true,
  contactPhoto: true,
  contactPhotoCaption: true,
  contactStatus: true,
  contactStatusNote: true,
  contactEnquiryIntro: true,
  contactCorrectionsText: true,
  contactProvenanceText: true,
  contactThankYouText: true,
  whatsappNumber: true,
  whatsappPrefilledMessage: true,
  impressum: true,
  locations: LOCATION_SELECT,
} as const satisfies ArtistsSelect

function relationId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'number' && Number.isFinite(id)) return id
  }
  return null
}

function collectIds(values: unknown[]): number[] {
  const ids = new Set<number>()
  for (const value of values) {
    const id = relationId(value)
    if (id != null) ids.add(id)
  }
  return [...ids]
}

async function findByIds<T>(
  payload: Payload,
  collection: 'artworks' | 'media' | 'events',
  ids: number[],
  select: Record<string, true>,
  depth: number,
  overrideAccess: boolean,
): Promise<Map<number, T>> {
  const map = new Map<number, T>()
  if (!ids.length) return map
  const result = await payload.find({
    collection,
    where: { id: { in: ids } } as Where,
    limit: ids.length,
    depth,
    overrideAccess,
    select,
  })
  for (const doc of result.docs) {
    if (typeof doc.id === 'number') map.set(doc.id, doc as T)
  }
  return map
}

function replaceRelation<T extends { id: number }>(
  value: unknown,
  docs: Map<number, T>,
): number | T | null | undefined {
  if (value == null) return value as null | undefined
  const id = relationId(value)
  if (id == null) return typeof value === 'number' ? value : null
  return docs.get(id) ?? id
}

async function hydrateMediaFields(payload: Payload, artist: Artist): Promise<Artist> {
  const mediaIds = collectIds([
    artist.contactPhoto,
    ...(artist.bioPhotos ?? []).map((row) => row.image),
    ...(artist.statementSceneImagesFirst ?? []).map((row) => row.image),
    ...(artist.statementSceneImagesSecond ?? []).map((row) => row.image),
    ...(artist.statementFooterImages ?? []).map((row) => row.image),
    ...(artist.locations ?? []).map((row) => row.mapImage),
  ])
  const media = await findByIds<Media>(payload, 'media', mediaIds, MEDIA_SELECT, 0, false)
  return {
    ...artist,
    contactPhoto: replaceRelation(artist.contactPhoto, media) as Artist['contactPhoto'],
    bioPhotos: (artist.bioPhotos ?? []).map((row) => ({
      ...row,
      image: replaceRelation(row.image, media) as typeof row.image,
    })),
    statementSceneImagesFirst: (artist.statementSceneImagesFirst ?? []).map((row) => ({
      ...row,
      image: replaceRelation(row.image, media) as typeof row.image,
    })),
    statementSceneImagesSecond: (artist.statementSceneImagesSecond ?? []).map((row) => ({
      ...row,
      image: replaceRelation(row.image, media) as typeof row.image,
    })),
    statementFooterImages: (artist.statementFooterImages ?? []).map((row) => ({
      ...row,
      image: replaceRelation(row.image, media) as typeof row.image,
    })),
    locations: (artist.locations ?? []).map((row) => ({
      ...row,
      mapImage: replaceRelation(row.mapImage, media) as typeof row.mapImage,
    })),
  }
}

async function hydrateArtworkCards(payload: Payload, artist: Artist): Promise<Artist> {
  const artworkIds = collectIds([
    ...(artist.statementRelatedWorks ?? []).map((row) => row.artwork),
    ...(artist.statementThroughlines ?? []).flatMap((row) => row.linkedArtworkSlugs ?? []),
    ...(artist.bioTimelineEntries ?? []).flatMap((row) => row.linkedArtworkSlugs ?? []),
  ])
  const artworks = await findByIds<Artwork>(
    payload,
    'artworks',
    artworkIds,
    ARTWORK_CARD_SELECT,
    1,
    false,
  )
  return {
    ...artist,
    statementRelatedWorks: (artist.statementRelatedWorks ?? []).map((row) => ({
      ...row,
      artwork: replaceRelation(row.artwork, artworks) as typeof row.artwork,
    })),
    statementThroughlines: (artist.statementThroughlines ?? []).map((row) => ({
      ...row,
      linkedArtworkSlugs: (row.linkedArtworkSlugs ?? []).map(
        (linked) => replaceRelation(linked, artworks) as Artwork | number,
      ),
    })),
    bioTimelineEntries: (artist.bioTimelineEntries ?? []).map((row) => ({
      ...row,
      linkedArtworkSlugs: (row.linkedArtworkSlugs ?? []).map(
        (linked) => replaceRelation(linked, artworks) as Artwork | number,
      ),
    })),
  }
}

async function hydrateBioPhotoEvents(payload: Payload, artist: Artist): Promise<Artist> {
  const eventIds = collectIds((artist.bioPhotos ?? []).map((row) => row.relatedEvent))
  const events = await findByIds<Event>(
    payload,
    'events',
    eventIds,
    { slug: true, hasPage: true, status: true },
    0,
    false,
  )
  return {
    ...artist,
    bioPhotos: (artist.bioPhotos ?? []).map((row) => ({
      ...row,
      relatedEvent: replaceRelation(row.relatedEvent, events) as typeof row.relatedEvent,
    })),
  }
}

export async function fetchPublicArtistPage(options: {
  select: ArtistsSelect
  locale?: 'en'
  attachSessions?: boolean
  hydrateArtworks?: boolean
  hydrateBioEvents?: boolean
}): Promise<Artist | null> {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'artists',
    locale: options.locale,
    limit: 1,
    depth: 0,
    overrideAccess: false,
    select: options.select,
  })
  const raw = result.docs[0] ?? null
  if (!raw) return null

  let artist = raw as Artist
  artist = await hydrateMediaFields(payload, artist)
  if (options.hydrateArtworks) {
    artist = await hydrateArtworkCards(payload, artist)
  }
  if (options.hydrateBioEvents) {
    artist = await hydrateBioPhotoEvents(payload, artist)
  }
  if (options.attachSessions) {
    artist = await attachPublicSessionRefs(artist)
  }
  return artist
}

export async function findStatementAboutEventId(
  relatedWorks: Artist['statementRelatedWorks'],
): Promise<number | null> {
  const artworkIds = collectIds((relatedWorks ?? []).map((row) => row.artwork))
  if (!artworkIds.length) return null

  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'events',
    where: { artworks: { in: artworkIds } },
    limit: 200,
    depth: 0,
    overrideAccess: false,
    select: { artworks: true },
  })

  const related = new Set(artworkIds)
  const counts = new Map<number, number>()
  for (const event of docs) {
    let count = 0
    for (const artwork of event.artworks ?? []) {
      const id = relationId(artwork)
      if (id != null && related.has(id)) count += 1
    }
    if (count > 0) counts.set(event.id, count)
  }

  let bestId: number | null = null
  let bestCount = 0
  for (const [id, count] of counts) {
    if (count > bestCount) {
      bestId = id
      bestCount = count
    }
  }
  return bestId
}
