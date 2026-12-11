// app/layout.tsx
import type { Metadata } from 'next'
import { Barlow, Barlow_Condensed, Source_Serif_4, Staatliches } from 'next/font/google'

import { JsonLdScript } from '@/components/seo/JsonLdScript'
import { SiteChrome } from '@/components/site/SiteChrome'
import { ArtworkChromeProvider } from '@/providers/ArtworkChromeProvider'
import { artistAsSchemaPerson } from '@/lib/jsonld/artistPerson'
import { getRootChromeData } from '@/lib/payload/layoutData'
import { getSiteBaseUrl } from '@/lib/jsonld/site'

import AnimationWrapper from './AnimationWrapper'
import './global.css'

const siteBaseUrl = getSiteBaseUrl()

const barlow = Barlow({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-barlow',          // <-- CSS variable
});

const barlowCondensed = Barlow_Condensed({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-barlow-condensed'
});

const staatliches = Staatliches({
  weight: ['400'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-staatliches',
});

/** Artist transcript voice on artwork / session pages. */
const sourceSerif = Source_Serif_4({
  weight: ['400', '600'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-source-serif',
});

export const metadata: Metadata = {
  title: {
    default: 'Bernard Bolter — artist archive',
    template: '%s | Bernard Bolter',
  },
  description:
    'The artist archive of Bernard Bolter: a catalogue of paintings, drawings, and mixed media from 1992 to present.',
  keywords: [
    'Bernard Bolter',
    'digital art',
    'mixed media art',
    'contemporary painting',
    'artist portfolio',
    'original artwork',
    'San Francisco artist',
    'cityscape art',
  ],
  metadataBase: new URL(siteBaseUrl),
  // Page-specific og:title / og:description / og:url / twitter:* belong on each
  // route via buildPageMetadata — do not hardcode homepage values here or they
  // freeze across every child page that only sets `description`.
  openGraph: {
    siteName: 'Bernard Bolter Art',
    images: [
      {
        url: '/bernard-bolter-portrait.jpeg',
        width: 811,
        height: 539,
        alt: 'Bernard Bolter Cityscape Artwork',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/bernard-bolter-portrait.jpeg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
}

// On-demand ISR: no generateStaticParams, no build-time DB. First request
// renders and caches. Do not restore force-dynamic — it emits no-store and
// makes every public HTML route uncacheable at origin and CDN.
export const revalidate = 3600

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { person, artistInfo, seriesSlugByArtworkSlug, archiveMedianAreaMm2 } = await getRootChromeData()
  const personLd = artistAsSchemaPerson(person ?? ({ name: 'Bernard Bolter' } as never))

  return (
    <html lang="en">
      <head>
        <JsonLdScript
          data={{
            '@context': 'https://schema.org',
            ...personLd,
            '@id': `${siteBaseUrl}/bio#person`,
            url: siteBaseUrl,
          }}
        />
      </head>
      <body
        className={`
          ${barlow.variable}
          ${barlowCondensed.variable}
          ${staatliches.variable}
          ${sourceSerif.variable}
          ${barlow.className}
        `}
      >
          <ArtworkChromeProvider
            artist={artistInfo}
            seriesSlugByArtworkSlug={seriesSlugByArtworkSlug}
            archiveMedianAreaMm2={archiveMedianAreaMm2}
          >
            <SiteChrome />
            <AnimationWrapper>
              {/*
                Do not wrap {children} in Suspense here. A parent Suspense (or
                loading.tsx) starts streaming before notFound() runs, so Next
                commits HTTP 200 and soft-404s unknown artwork slugs.
              */}
              {children}
            </AnimationWrapper>
          </ArtworkChromeProvider>
      </body>
    </html>
  );
}
