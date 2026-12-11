import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'

import VisionPage from '@/components/artwork/VisionPage'
import CorpusBackLink from '@/components/corpus/CorpusBackLink'
import { resolveArtworkMenuPlusColor } from '@/lib/artwork/artworkMenuPlusColor'
import { resolveArtworkSeo } from '@/lib/artwork/seo'
import {
  getDirectR2ImageUrl,
  resolveVisionAnalyses,
} from '@/lib/artwork/visionPage'
import { buildVisionPageJsonLd } from '@/lib/jsonld/visionPage'
import { getSiteBaseUrl } from '@/lib/jsonld/site'
import { getArtworkForPage } from '@/lib/payload/artworkPage'
import { fetchArtworkClipEmbeddingRecord } from '@/lib/payload/clipEmbedding'
import { fetchArtworkDinov2EmbeddingRecord } from '@/lib/payload/dinov2Embedding'
import { getSimilarArtworksForPage } from '@/lib/payload/similarArtworksPage'
import { maybePermanentRedirect } from '@/lib/redirects/maybeRedirect'
import { ArtworkPageChromeProvider } from '@/providers/ArtworkPageChromeContext'

export const revalidate = 3600
export const dynamic = 'force-static'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const artwork = await getArtworkForPage(slug)
  if (!artwork) {
    return { title: 'Artwork not found' }
  }

  const base = getSiteBaseUrl()
  const workTitle = artwork.title?.trim() || 'Artwork'
  const title = `${workTitle} — Vision`
  const seo = resolveArtworkSeo(artwork)
  const description =
    seo.description || `Visual embeddings and vision analyses for ${workTitle}.`
  const directImageUrl = getDirectR2ImageUrl(artwork)
  const hasVisionAnalyses = resolveVisionAnalyses(artwork).length > 0

  return {
    title,
    description,
    alternates: { canonical: `${base}/${slug}/vision` },
    openGraph: { title, description, url: `${base}/${slug}/vision`, type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
    // Empty vision pages are near-duplicate boilerplate — keep crawlable links, skip indexing.
    ...(!hasVisionAnalyses ? { robots: { index: false, follow: true } } : {}),
    ...(directImageUrl
      ? {
          icons: {
            other: [{ rel: 'image', url: directImageUrl }],
          },
        }
      : {}),
  }
}

export default async function Page({ params }: Props) {
  const { slug } = await params
  const artwork = await getArtworkForPage(slug)
  if (!artwork || typeof artwork.id !== 'number') {
    const payload = await getPayload({ config })
    await maybePermanentRedirect(payload, `/${slug}/vision`)
    notFound()
  }

  const clipRecord = await fetchArtworkClipEmbeddingRecord(artwork.id)
  const dinov2Record = await fetchArtworkDinov2EmbeddingRecord(artwork.id)
  const vectorsByColumn: Record<string, number[]> = {}
  const similarWorksByColumn: Record<string, Awaited<ReturnType<typeof getSimilarArtworksForPage>>> =
    {}

  if (clipRecord?.embedding?.length) {
    vectorsByColumn.clip_embedding = clipRecord.embedding
    similarWorksByColumn.clip_embedding = await getSimilarArtworksForPage(
      artwork.id,
      3,
      'clip_embedding',
    )
  }

  if (dinov2Record?.embedding?.length) {
    vectorsByColumn.dinov2_embedding = dinov2Record.embedding
    similarWorksByColumn.dinov2_embedding = await getSimilarArtworksForPage(
      artwork.id,
      3,
      'dinov2_embedding',
    )
  }

  const baseUrl = getSiteBaseUrl()
  const artworkUrl = `${baseUrl}/${slug}`
  const artworkTitle = artwork.title?.trim() || 'Artwork'
  const directImageUrl = getDirectR2ImageUrl(artwork)
  const jsonLd = buildVisionPageJsonLd(artwork, artworkUrl, vectorsByColumn)

  return (
    <>
      {directImageUrl ? <link rel="image" href={directImageUrl} /> : null}
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      ) : null}
      <ArtworkPageChromeProvider
        menuPlusColor={resolveArtworkMenuPlusColor(artwork)}
        navBackLink={{
          href: `/${slug}`,
          label: `Back to ${artworkTitle}`,
        }}
      >
        <div className="bio-page__container">
          <div className="corpus-ladder-wrap">
            <CorpusBackLink />
          </div>
          <VisionPage
            artwork={artwork}
            vectorsByColumn={vectorsByColumn}
            similarWorksByColumn={similarWorksByColumn}
          />
        </div>
      </ArtworkPageChromeProvider>
    </>
  )
}
