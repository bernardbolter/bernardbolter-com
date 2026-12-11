import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'

import ArtworkPage from '@/components/artwork/ArtworkPage'
import { JsonLdScript } from '@/components/seo/JsonLdScript'
import { getArtworkImageFallbackUrl, getArtworkImagePair } from '@/helpers/artworkCatalog'
import { isReservedFrontendSlug } from '@/lib/routes/reservedFrontendSlugs'
import { resolveArtworkMenuPlusColor } from '@/lib/artwork/artworkMenuPlusColor'
import { resolveArtworkSeo } from '@/lib/artwork/seo'
import { ArtworkPageChromeProvider } from '@/providers/ArtworkPageChromeContext'
import { getSiteBaseUrl } from '@/lib/jsonld/site'
import { buildArtworkJsonLd } from '@/lib/jsonld/artwork'
import { getArtworkForPage } from '@/lib/payload/artworkPage'
import { getPerson } from '@/lib/payload/person'
import { maybePermanentRedirect } from '@/lib/redirects/maybeRedirect'
import { corpusAlternateTypes, corpusRecordUrl } from '@/lib/seo/corpusDiscovery'

export const revalidate = 3600

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  if (isReservedFrontendSlug(slug)) {
    return { title: 'Not found' }
  }
  const artwork = await getArtworkForPage(slug)
  if (!artwork) {
    return { title: 'Artwork not found' }
  }

  const base = getSiteBaseUrl()
  const seo = resolveArtworkSeo(artwork)
  const imageUrl = getArtworkImageFallbackUrl(artwork)
  const canonical = `${base}/${slug}`
  const ogImages = imageUrl ? [{ url: imageUrl.startsWith('http') ? imageUrl : `${base}${imageUrl}` }] : undefined

  return {
    title: seo.title,
    description: seo.description,
    alternates: {
      canonical,
      ...corpusAlternateTypes(corpusRecordUrl(slug, base)),
    },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: canonical,
      type: 'website',
      images: ogImages,
    },
    twitter: {
      card: 'summary_large_image',
      title: seo.title,
      description: seo.description,
      images: ogImages?.map((image) => image.url),
    },
  }
}

export default async function Page({ params }: Props) {
  const { slug } = await params
  if (isReservedFrontendSlug(slug)) notFound()

  const [artwork, artist] = await Promise.all([
    getArtworkForPage(slug),
    getPerson(),
  ])
  if (!artwork) {
    const payload = await getPayload({ config })
    await maybePermanentRedirect(payload, `/${slug}`)
    notFound()
  }

  const imageUrl = getArtworkImageFallbackUrl(artwork)
  // Preload the same derivative Layer0 paints (800w), not the full original.
  const displayImageUrl = getArtworkImagePair(artwork, 'artwork-page')?.src ?? imageUrl
  const jsonLd = buildArtworkJsonLd(artwork, artist)

  return (
    <>
      <JsonLdScript data={jsonLd} />
      {displayImageUrl ? (
        <link rel="preload" as="image" href={displayImageUrl} fetchPriority="high" />
      ) : null}
      <ArtworkPageChromeProvider menuPlusColor={resolveArtworkMenuPlusColor(artwork)}>
        <div className="artwork-page__layout">
          <ArtworkPage artwork={artwork} artist={artist} />
        </div>
      </ArtworkPageChromeProvider>
    </>
  )
}
