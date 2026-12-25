import { ProtocolTab } from '@/components/studio/ProtocolTab'

export default function StudioProtocolPage() {
  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>Protocol</h2>
          <p className="studio-muted">The cataloguing script. One live version, one draft.</p>
        </div>
      </header>
      <ProtocolTab />
    </section>
  )
}
