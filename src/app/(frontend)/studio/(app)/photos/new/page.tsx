import { PhotoCreateForm } from '@/components/studio/PhotoCreateForm'

export default function StudioPhotoNewPage() {
  return (
    <section>
      <header className="studio-page-header">
        <div>
          <h2>Add a photo</h2>
          <p className="studio-muted">Import from Commons, or upload an original and fill the form.</p>
        </div>
      </header>
      <PhotoCreateForm />
    </section>
  )
}
