import Link from 'next/link'

import ArtworkReciprocalLinksCard from '@/components/artwork/ArtworkReciprocalLinksCard'
import ArtworkRecordMeta from '@/components/artwork/ArtworkRecordMeta'
import ArtworkSessionsSection from '@/components/artwork/ArtworkSessionsSection'
import ArtworkVisionAnalysisCard from '@/components/artwork/ArtworkVisionAnalysisCard'
import ArtworkVisualSimilarityCard from '@/components/artwork/ArtworkVisualSimilarityCard'
import Layer0Image from '@/components/artwork/Layer0Image'
import Layer0Video from '@/components/artwork/Layer0Video'
import Layer1ObjectRecord from '@/components/artwork/Layer1ObjectRecord'
import Layer2StatusAndProvenance from '@/components/artwork/Layer2StatusAndProvenance'
import Layer3ArtistAccount from '@/components/artwork/Layer3ArtistAccount'
import Layer4History from '@/components/artwork/Layer4History'
import RemakeVersionsRail from '@/components/artwork/RemakeVersionsRail'
import SeriesCard from '@/components/artwork/SeriesCard'
import type { SimilarWorkItem } from '@/components/artwork/similarWorkItem'
import CorpusBackLink from '@/components/corpus/CorpusBackLink'
import CorpusMachineLinks from '@/components/corpus/CorpusMachineLinks'
import {
  findRelatedBioEvents,
  findRelatedThroughlines,
} from '@/lib/artist/reciprocalLinks'
import { getCachedEditionTierLabelMaps } from '@/lib/artwork/getEditionTierLabelMaps'
import {
  artworkHasClipEmbedding,
  getSimilarArtworksForPage,
  type SimilarArtworkCard,
} from '@/lib/payload/similarArtworksPage'
import { isVideoPrimaryArtwork } from '@/lib/artwork/artworkGalleryImages'
import {
  buildLayer0ImageHeroProps,
  buildLayer0VideoHeroProps,
} from '@/lib/artwork/layer0HeroProps'
import { artworkShowsProseColumn } from '@/lib/artwork/layer3Prose'
import { buildRemakeVersionDisplayItems } from '@/lib/artwork/remakeVersionsDisplay'
import { visionAnalysesNewestFirst } from '@/lib/artwork/visionPage'
import { getArtworkImagePair, resolveSeriesSlug } from '@/helpers/artworkCatalog'
import { seriesColorBlurDataURLs } from '@/helpers/blurURLs'
import { getSeriesColor } from '@/helpers/seriesColor'
import { messagesForPublicTranscript } from '@/lib/corpus/sessionTranscript'
import { getArtworkPageSessions } from '@/lib/payload/artworkPageSessions'
import type { Artist, Artwork } from '@/payload-types'

import './artwork-page.css'
import './vision-page.css'

export type ArtworkPageProps = {
  artwork: Artwork
  artist: Artist | null
}

function similarWorkItems(works: SimilarArtworkCard[] | null | undefined): SimilarWorkItem[] {
  return (works ?? [])
    .slice(0, 3)
    .map((work) => {
      const imagePair = getArtworkImagePair(work, 'similar-works')
      if (!imagePair || !work.slug?.trim()) return null
      return {
        slug: work.slug.trim(),
        title: work.title?.trim() || 'Artwork',
        imageSrc: imagePair.src,
        imageFallback: imagePair.fallback,
      }
    })
    .filter((work): work is SimilarWorkItem => work !== null)
}

/**
 * Canonical DOM order (machines read this sequence):
 * 1 image · 2 label · 3 artist record · 4 status/editions/history ·
 * 5 connections · 6 visual similarity · 7 vision · 8 catalogue meta/JSON ·
 * 9 Art/Official session · 10 also-mentioned.
 * Desktop CSS may place 4 and 7 in a right rail; DOM order stays as above.
 */
export default async function ArtworkPage({ artwork, artist }: ArtworkPageProps) {
  const artworkId = typeof artwork.id === 'number' ? artwork.id : null
  const artworkSlug = artwork.slug?.trim() || ''
  const [similarWorksResult, hasClipEmbedding, editionTierLabelMaps, sessionGroups] =
    await Promise.all([
      artworkId != null ? getSimilarArtworksForPage(artworkId, 3) : Promise.resolve([]),
      artworkId != null ? artworkHasClipEmbedding(artworkId) : Promise.resolve(false),
      getCachedEditionTierLabelMaps(),
      artworkId != null && artworkSlug
        ? getArtworkPageSessions(artworkId, artworkSlug)
        : Promise.resolve({ primary: [], mentioned: [] }),
    ])
  const similarWorks = similarWorksResult ?? []
  const hasSessions = sessionGroups.primary.length + sessionGroups.mentioned.length > 0
  const relatedThroughlines = findRelatedThroughlines(artist, artwork, '')
  const relatedBioEvents = findRelatedBioEvents(artist, artwork, '')
  const hasReciprocalLinks =
    relatedThroughlines.length > 0 || relatedBioEvents.length > 0

  const showVideo = isVideoPrimaryArtwork(artwork)
  const hasTranscript =
    sessionGroups.primary.some(
      (session) => messagesForPublicTranscript(session.messages).length > 0,
    ) || sessionGroups.mentioned.length > 0
  const hasVision = visionAnalysesNewestFirst(artwork).length > 0
  const hasProseColumn =
    artworkShowsProseColumn({
      artwork,
      hasClipEmbedding,
      similarWorksCount: similarWorks.length,
      hasReciprocalLinks,
    }) || hasTranscript

  const seriesSlug = resolveSeriesSlug(artwork) ?? 'default'
  const seriesColor = getSeriesColor(seriesSlug)
  const similarItems = similarWorkItems(similarWorks)
  const artistName = artist?.name?.trim() || null
  const remakeVersions = buildRemakeVersionDisplayItems(artwork, { artistName })

  return (
    <article
      className={`artwork-page artwork-image__main-scroll-wrapper${hasProseColumn ? '' : ' artwork-page--single-column'}`}
    >
      <div className="corpus-ladder-wrap">
        <CorpusBackLink />
      </div>

      {/* 1 — Image */}
      {showVideo ? (
        <Layer0Video {...buildLayer0VideoHeroProps(artwork)} />
      ) : (
        <Layer0Image {...buildLayer0ImageHeroProps(artwork, { artistName })} />
      )}

      <div className="artwork-image__info-container artwork-image__info-container--layers">
        {/* 2 — Label (title / year / medium / dimensions live in Layer0; series here) */}
        <SeriesCard artwork={artwork} />

        <div className="artwork-page__canonical-flow">
          {/* 3 — Artist's written record */}
          <div className="artwork-page__flow-artist">
            <Layer3ArtistAccount
              artwork={artwork}
              similarWorks={[]}
              hasClipEmbedding={false}
              relatedThroughlines={[]}
              relatedBioEvents={[]}
              includeVisionAnalysis={false}
            />
          </div>

          {/* 4 — Status & ownership, editions, exhibition history */}
          <div className="artwork-page__flow-status">
            <Layer1ObjectRecord artwork={artwork} />
            {remakeVersions.length > 0 ? (
              <RemakeVersionsRail
                versions={remakeVersions}
                artworkTitle={artwork.title?.trim() || 'Artwork'}
                seriesColor={seriesColor}
                blurDataURL={
                  seriesColorBlurDataURLs[seriesSlug] ?? seriesColorBlurDataURLs.default
                }
              />
            ) : null}
            <Layer2StatusAndProvenance
              artwork={artwork}
              artist={artist}
              editionTierLabelMaps={editionTierLabelMaps}
            />
            <Layer4History artwork={artwork} />
          </div>

          {/* 5 — What runs through this work */}
          {hasReciprocalLinks ? (
            <div className="artwork-page__flow-connections">
              <ArtworkReciprocalLinksCard
                seriesColor={seriesColor}
                throughlines={relatedThroughlines}
                bioEvents={relatedBioEvents}
              />
            </div>
          ) : null}

          {/* 6 — Visual similarity */}
          {hasClipEmbedding ? (
            <div className="artwork-page__flow-similarity">
              <ArtworkVisualSimilarityCard
                artworkSlug={artworkSlug}
                seriesColor={seriesColor}
                similarWorks={similarItems}
              />
            </div>
          ) : null}

          {/* 7 — Vision analysis */}
          {hasVision ? (
            <div className="artwork-page__flow-vision" aria-label="Vision analysis">
              <header className="artwork-page__dialogue-head artwork-page__dialogue-head--in-record">
                <h2 className="artwork-page__dialogue-heading">Vision analysis</h2>
                <p className="artwork-page__dialogue-frame">
                  A description of the work written by an AI looking at the image, kept separate
                  from the artist&apos;s account so the two can be compared.
                </p>
              </header>
              <ArtworkVisionAnalysisCard
                artwork={artwork}
                seriesColor={seriesColor}
                showHeadingAndFrame={false}
              />
            </div>
          ) : null}

          {/* 8 — Catalogue ID, record status, JSON links */}
          <div className="artwork-page__flow-footer artwork-page__record-footer">
            <ArtworkRecordMeta artwork={artwork} />
            <CorpusMachineLinks
              slug={artwork.slug}
              hasSessions={hasSessions}
              className="corpus-page__links artwork-page__corpus-machine-links"
            />
          </div>

          {/* 9–10 — Art/Official session + also mentioned */}
          {hasTranscript ? (
            <section
              id="sessions"
              className="artwork-page__flow-sessions artwork-page__sessions-in-column"
              aria-label="Art/Official sessions"
            >
              <header className="artwork-page__dialogue-head">
                <h2 className="artwork-page__dialogue-heading">Art/Official sessions</h2>
                <p className="artwork-page__dialogue-frame">
                  Every work in this archive is catalogued through a{' '}
                  <Link href="/art-official/protocol" className="bio__inline-link">
                    recorded conversation
                  </Link>{' '}
                  between the artist and an AI. The record above was written during this session —
                  the transcript is where it came from, kept whole so any claim on this page can be
                  checked against what was actually said.
                </p>
              </header>
              <ArtworkSessionsSection
                artworkSlug={artwork.slug}
                artworkTitle={artwork.title?.trim() || 'Artwork'}
                primarySessions={sessionGroups.primary}
                mentionedSessions={sessionGroups.mentioned}
                wrapSection={false}
                framedByPage
              />
            </section>
          ) : null}
        </div>
      </div>
    </article>
  )
}
