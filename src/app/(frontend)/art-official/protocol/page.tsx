import type { Metadata } from 'next'
import { getPayload } from 'payload'

import { DocumentScrollShell } from '@/components/layout/DocumentScrollShell'
import { loadLiveProtocol } from '@/lib/artOfficial/protocol/protocolDocument'
import { buildPageMetadata } from '@/lib/seo/pageMetadata'
import config from '@payload-config'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  let version = ''
  try {
    const payload = await getPayload({ config })
    version = (await loadLiveProtocol(payload)).version
  } catch {
    try {
      version = (await loadLiveProtocol(null)).version
    } catch {
      version = ''
    }
  }
  return buildPageMetadata({
    title: 'Art/Official protocol',
    description: version
      ? `Artwork cataloguing session protocol v${version} — beats, conduct, confirmation.`
      : 'Artwork cataloguing session protocol — beats, conduct, confirmation.',
    path: '/art-official/protocol',
  })
}

export default async function ArtOfficialProtocolPage() {
  let text = ''
  try {
    const payload = await getPayload({ config })
    text = (await loadLiveProtocol(payload)).text
  } catch {
    text = (await loadLiveProtocol(null)).text
  }

  return (
    <div className="bio-page__container">
      <DocumentScrollShell
        title="PROTOCOL"
        closeHref="/"
        scrollClassName="bio-container"
        closeClassName="bio__close-container"
      >
        <article className="bio__content-container art-official-doc">
          <pre className="art-official-doc__protocol">{text}</pre>
        </article>
      </DocumentScrollShell>
    </div>
  )
}
