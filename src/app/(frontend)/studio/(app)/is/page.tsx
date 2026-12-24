import { IsTab } from '@/components/studio/IsTab'

export default function StudioIsPage() {
  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>Is</h2>
          <p className="studio-muted">Sentences that change with time, for the A Colorful History painting page.</p>
        </div>
      </header>
      <IsTab />
    </section>
  )
}
