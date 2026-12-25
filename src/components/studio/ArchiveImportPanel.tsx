'use client'

import { FormEvent, useState } from 'react'

import { StudioButton } from '@/components/studio/StudioButton'
import { parseImportJson } from '@/lib/studio/parseImportJson'
import {
  buildVisionAnalysisPrompt,
  buildVisionImportJsonPrompt,
  buildVisionImportTemplate,
  buildVisionPhoneWorkflowPrompt,
  VISION_ANALYSIS_PROMPT_A1_0,
  VISION_PROMPT_VERSION,
} from '@/lib/studio/visionImportTemplate'

const FIELDS_EXAMPLE = `{
  "slug": "gates-iii",
  "fields": {
    "intent": "What this work pushes against…",
    "formalContributionAssessment": "How it contributes formally…"
  }
}`

const VISION_BATCH_EXAMPLE = `{
  "items": [
    {
      "slug": "gates-iii",
      "analyses": [
        {
          "text": "Analysis for gates-iii…",
          "model": "claude-sonnet-4-6",
          "date": "2026-06-20"
        }
      ]
    }
  ]
}`

const FIELDS_BATCH_EXAMPLE = `{
  "items": [
    { "slug": "gates-iii", "fields": { "intent": "…" } }
  ]
}`

const ENVELOPE_EXAMPLE = `{
  "sourceSessionRef": "session-uuid-or-id",
  "writes": [
    {
      "collection": "sessions",
      "operation": "set",
      "sessionId": "session-uuid-or-id",
      "fields": {
        "sessionType": "artwork",
        "status": "completed",
        "primaryArtwork": "the-thinker",
        "messages": [
          { "role": "user", "content": "…" },
          { "role": "assistant", "content": "…" }
        ],
        "fieldUpdateTimeline": [
          { "field": "intent", "source": "conversation", "timestamp": "2026-07-15T12:00:00.000Z" }
        ]
      }
    },
    {
      "collection": "artworks",
      "slug": "the-thinker",
      "operation": "set",
      "fields": {
        "intent": "…",
        "formalContributionAssessment": "…"
      }
    },
    {
      "collection": "bio-timeline",
      "operation": "append",
      "entry": {
        "eventDate": "1993",
        "text": "…",
        "sourceSessionRef": "session-uuid-or-id",
        "linkedArtworkSlugs": ["the-thinker"]
      }
    },
    {
      "collection": "statement-throughlines",
      "operation": "append",
      "entry": {
        "dateRecognized": "2026-07-15",
        "text": "…",
        "sourceSessionRef": "session-uuid-or-id",
        "linkedArtworkSlugs": ["the-thinker"]
      }
    }
  ]
}`

type ImportKind = 'vision' | 'fields' | 'envelope'

type VisionImportResult = {
  slug: string
  appended: number
  total: number
}

type EnvelopeImportResult = {
  collection: string
  slug?: string
  sessionId?: string
  status: 'saved' | 'skipped' | 'failed'
  reason?: string
  warnings?: string[]
}

async function postImport(kind: ImportKind, body: string) {
  const endpoint =
    kind === 'vision'
      ? '/api/studio/archive/vision-analyses'
      : kind === 'envelope'
        ? '/api/studio/archive/envelope'
        : '/api/studio/archive/artwork-fields'
  const response = await fetch(endpoint, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
  const data = (await response.json().catch(() => ({}))) as {
    error?: string
    results?: VisionImportResult[] | EnvelopeImportResult[]
  }
  if (!response.ok && kind !== 'envelope') {
    throw new Error(data.error ?? `Import failed (${response.status})`)
  }
  if (kind === 'envelope' && !response.ok && response.status !== 200) {
    // Per-write results still returned on partial failure (200); total failure uses 412.
    if (!data.results?.length) {
      throw new Error(data.error ?? `Import failed (${response.status})`)
    }
  }
  return data
}

function formatEnvelopeSuccess(results: EnvelopeImportResult[] | undefined): string {
  if (!results?.length) return 'Imported.'
  return results
    .map((row) => {
      const target = row.slug
        ? `${row.collection}/${row.slug}`
        : row.sessionId
          ? `${row.collection}/${row.sessionId}`
          : row.collection
      const warning = row.warnings?.length ? ` ${row.warnings.join(' ')}` : ''
      return row.reason
        ? `${target}: ${row.status} (${row.reason})${warning}`
        : `${target}: ${row.status}${warning}`
    })
    .join(' · ')
}

function formatVisionSuccess(results: VisionImportResult[] | undefined): string {
  if (!results?.length) return 'Imported.'
  return results
    .map((row) => `${row.slug}: +${row.appended} (${row.total} total)`)
    .join(' · ')
}

export function ArchiveImportPanel() {
  const [visionJson, setVisionJson] = useState('')
  const [fieldsJson, setFieldsJson] = useState('')
  const [envelopeJson, setEnvelopeJson] = useState('')
  const [visionStatus, setVisionStatus] = useState<string | null>(null)
  const [fieldsStatus, setFieldsStatus] = useState<string | null>(null)
  const [envelopeStatus, setEnvelopeStatus] = useState<string | null>(null)
  const [visionError, setVisionError] = useState<string | null>(null)
  const [fieldsError, setFieldsError] = useState<string | null>(null)
  const [envelopeError, setEnvelopeError] = useState<string | null>(null)
  const [visionSubmitting, setVisionSubmitting] = useState(false)
  const [fieldsSubmitting, setFieldsSubmitting] = useState(false)
  const [envelopeSubmitting, setEnvelopeSubmitting] = useState(false)
  const [promptCopied, setPromptCopied] = useState<string | null>(null)
  const [visionSlug, setVisionSlug] = useState('')

  async function handleVisionSubmit(event: FormEvent) {
    event.preventDefault()
    setVisionSubmitting(true)
    setVisionError(null)
    setVisionStatus(null)
    try {
      const parsed = parseImportJson(visionJson)
      const data = await postImport('vision', JSON.stringify(parsed))
      setVisionStatus(formatVisionSuccess(data.results as VisionImportResult[] | undefined))
    } catch (error) {
      setVisionError(error instanceof Error ? error.message : String(error))
    } finally {
      setVisionSubmitting(false)
    }
  }

  async function handleFieldsSubmit(event: FormEvent) {
    event.preventDefault()
    setFieldsSubmitting(true)
    setFieldsError(null)
    setFieldsStatus(null)
    try {
      const parsed = parseImportJson(fieldsJson)
      const data = await postImport('fields', JSON.stringify(parsed))
      setFieldsStatus(`Updated ${data.results?.length ?? 0} artwork(s).`)
    } catch (error) {
      setFieldsError(error instanceof Error ? error.message : String(error))
    } finally {
      setFieldsSubmitting(false)
    }
  }

  async function handleEnvelopeSubmit(event: FormEvent) {
    event.preventDefault()
    setEnvelopeSubmitting(true)
    setEnvelopeError(null)
    setEnvelopeStatus(null)
    try {
      const parsed = parseImportJson(envelopeJson)
      const data = await postImport('envelope', JSON.stringify(parsed))
      const results = data.results as EnvelopeImportResult[] | undefined
      setEnvelopeStatus(formatEnvelopeSuccess(results))
      const failed = results?.filter((row) => row.status === 'failed') ?? []
      if (failed.length) {
        setEnvelopeError(
          `${failed.length} write(s) failed — other writes still applied. Fix and re-paste safely.`,
        )
      }
    } catch (error) {
      setEnvelopeError(error instanceof Error ? error.message : String(error))
    } finally {
      setEnvelopeSubmitting(false)
    }
  }

  async function copyPrompt(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setPromptCopied(label)
      window.setTimeout(() => setPromptCopied(null), 2000)
    } catch {
      setVisionError('Could not copy prompt — select and copy from the box below.')
    }
  }

  const visionPromptOptions = visionSlug.trim() ? { slug: visionSlug.trim() } : {}

  return (
    <div className="studio-archive">
      <p className="studio-archive__lede">
        Paste JSON from Claude on your phone. Vision analyses append to existing rows; field
        updates patch existing artworks only (no new records).
      </p>

      <form className="studio-archive__panel studio-archive__panel--primary" onSubmit={handleVisionSubmit}>
        <h3>Vision analyses</h3>
        <p className="studio-archive__hint">
          Appends to <code>visionAnalyses[]</code>. Prompt version{' '}
          <code>{VISION_PROMPT_VERSION}</code> — paste Claude output here (markdown code fences
          are OK).
        </p>

        <label className="studio-archive__label" htmlFor="vision-slug">
          Artwork slug (optional — pre-fills copied prompts)
        </label>
        <input
          id="vision-slug"
          className="studio-archive__input"
          type="text"
          value={visionSlug}
          onChange={(event) => setVisionSlug(event.target.value)}
          placeholder="gates-iii"
          autoComplete="off"
          spellCheck={false}
        />

        <div className="studio-archive__toolbar">
          <StudioButton type="button" variant="secondary" size="small" onClick={() => setVisionJson(buildVisionImportTemplate())}>
            Insert template
          </StudioButton>
          <StudioButton
            type="button"
            variant="secondary"
            size="small"
            onClick={() => copyPrompt('workflow', buildVisionPhoneWorkflowPrompt(visionPromptOptions))}
          >
            {promptCopied === 'workflow' ? 'Workflow copied' : 'Copy full workflow'}
          </StudioButton>
          <StudioButton
            type="button"
            variant="secondary"
            size="small"
            onClick={() => copyPrompt('analysis', buildVisionAnalysisPrompt(visionPromptOptions))}
          >
            {promptCopied === 'analysis' ? 'Analysis copied' : 'Copy analysis (A-1.0)'}
          </StudioButton>
          <StudioButton
            type="button"
            variant="secondary"
            size="small"
            onClick={() => copyPrompt('json', buildVisionImportJsonPrompt(visionPromptOptions))}
          >
            {promptCopied === 'json' ? 'JSON rules copied' : 'Copy JSON wrap'}
          </StudioButton>
        </div>

        <details className="studio-archive__details">
          <summary>Full workflow prompt (analysis + JSON)</summary>
          <pre className="studio-archive__prompt">
            {buildVisionPhoneWorkflowPrompt(visionPromptOptions)}
          </pre>
        </details>

        <details className="studio-archive__details">
          <summary>Analysis prompt only (A-1.0)</summary>
          <pre className="studio-archive__prompt">{VISION_ANALYSIS_PROMPT_A1_0}</pre>
        </details>

        <textarea
          className="studio-archive__textarea"
          value={visionJson}
          onChange={(event) => setVisionJson(event.target.value)}
          placeholder='Paste JSON here, e.g. { "slug": "gates-iii", "analyses": [...] }'
          rows={12}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
        />

        <details className="studio-archive__details">
          <summary>Batch example (multiple slugs)</summary>
          <pre>{VISION_BATCH_EXAMPLE}</pre>
        </details>

        <div className="studio-archive__actions">
          <StudioButton type="submit" variant="primary" loading={visionSubmitting} disabled={!visionJson.trim()}>
            {visionSubmitting ? 'Importing…' : 'Import vision analyses'}
          </StudioButton>
        </div>
        {visionStatus ? <p className="studio-archive__success">{visionStatus}</p> : null}
        {visionError ? <p className="studio-archive__error">{visionError}</p> : null}
      </form>

      <form className="studio-archive__panel" onSubmit={handleFieldsSubmit}>
        <h3>Artwork fields (Art/Official)</h3>
        <p className="studio-archive__hint">
          Same field allowlist as Art/Official dialogue.{' '}
          <code>reasoningStatus</code> is derived from session messages + why-fields and
          is rejected if included — do not write it.
        </p>
        <textarea
          className="studio-archive__textarea"
          value={fieldsJson}
          onChange={(event) => setFieldsJson(event.target.value)}
          placeholder={FIELDS_EXAMPLE}
          rows={10}
          spellCheck={false}
        />
        <details className="studio-archive__details">
          <summary>Single + batch examples</summary>
          <pre>{FIELDS_EXAMPLE}</pre>
          <pre>{FIELDS_BATCH_EXAMPLE}</pre>
        </details>
        <div className="studio-archive__actions">
          <StudioButton type="submit" variant="primary" loading={fieldsSubmitting} disabled={!fieldsJson.trim()}>
            {fieldsSubmitting ? 'Applying…' : 'Apply field updates'}
          </StudioButton>
        </div>
        {fieldsStatus ? <p className="studio-archive__success">{fieldsStatus}</p> : null}
        {fieldsError ? <p className="studio-archive__error">{fieldsError}</p> : null}
      </form>

      <form className="studio-archive__panel studio-archive__panel--primary" onSubmit={handleEnvelopeSubmit}>
        <h3>Multi-collection envelope</h3>
        <p className="studio-archive__hint">
          One paste routes to artworks + bio timeline + statement throughlines + sessions.
          Writes succeed or fail independently — not atomic across collections. Append is
          idempotent (same session + text skips duplicates). Sessions writes in a paste run
          before bio/throughline appends that reference them. Include{' '}
          <code>fieldUpdateTimeline</code> on session writes so coverage is retained —
          historical pastes without it cannot be reconstructed.{' '}
          <code>reasoningStatus</code> is derived and ignored if pasted.{' '}
          <code>sessionNotes</code> holds protocol version, session length, and skipped
          steps. Leave prices, buyers, insurance, private addresses, and names of owners
          who haven&apos;t agreed out of the export completely.
        </p>
        <textarea
          className="studio-archive__textarea"
          value={envelopeJson}
          onChange={(event) => setEnvelopeJson(event.target.value)}
          placeholder={ENVELOPE_EXAMPLE}
          rows={14}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
        />
        <details className="studio-archive__details">
          <summary>Envelope example</summary>
          <pre>{ENVELOPE_EXAMPLE}</pre>
        </details>
        <div className="studio-archive__actions">
          <StudioButton type="submit" variant="primary" loading={envelopeSubmitting} disabled={!envelopeJson.trim()}>
            {envelopeSubmitting ? 'Importing…' : 'Import envelope'}
          </StudioButton>
        </div>
        {envelopeStatus ? <p className="studio-archive__success">{envelopeStatus}</p> : null}
        {envelopeError ? <p className="studio-archive__error">{envelopeError}</p> : null}
      </form>
    </div>
  )
}
