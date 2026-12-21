import Link from 'next/link'

import {
  SOURCE_PHOTO_LINK_ROLE_OPTIONS,
} from '@/fields/sourcePhotoShared'
import type { StudioLinkRole } from '@/lib/studio/sourcePhotoLinkClient'

export type LinkRosterRow = {
  id: number
  title: string
  year?: number | null
  thumbnail?: string | null
  role: StudioLinkRole
  href: string
}

export type LinkRosterChoice = {
  id: number
  title: string
  year?: number | null
  thumbnail?: string | null
  detail?: string | null
}

type LinkRosterProps = {
  rows: LinkRosterRow[]
  empty: string
  query: string
  onQuery: (value: string) => void
  searchPlaceholder: string
  addLabel: string
  role: StudioLinkRole
  onRole: (role: StudioLinkRole) => void
  choices: LinkRosterChoice[]
  onAdd: (id: number) => void
  suggestions: LinkRosterChoice[]
  onSuggest: (id: number) => void
  onRemove: (id: number) => void
  onRowRole?: (id: number, role: StudioLinkRole) => void
  onMove?: (index: number, direction: -1 | 1) => void
  warning?: string | null
  onReplace?: () => void
  onDismissWarning?: () => void
  message?: string | null
  busy?: boolean
}

function Thumb({ src, alt }: { src?: string | null; alt: string }) {
  if (!src) return <span className="studio-link-row__empty">No image</span>
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  )
}

export function LinkRoster({
  rows,
  empty,
  query,
  onQuery,
  searchPlaceholder,
  addLabel,
  role,
  onRole,
  choices,
  onAdd,
  suggestions,
  onSuggest,
  onRemove,
  onRowRole,
  onMove,
  warning,
  onReplace,
  onDismissWarning,
  message,
  busy,
}: LinkRosterProps) {
  return (
    <div className="studio-link-roster">
      {rows.length === 0 ? <p className="studio-muted">{empty}</p> : null}
      <ul className="studio-link-list">
        {rows.map((row, index) => (
          <li key={row.id} className="studio-link-row">
            <Thumb src={row.thumbnail} alt="" />
            <div>
              <Link href={row.href}>{row.title}</Link>
              <p className="studio-muted">
                {row.year ?? '—'}
                {onRowRole ? null : ` · ${row.role}`}
              </p>
            </div>
            <div className="studio-link-row__actions">
              {onRowRole ? (
                <select
                  aria-label={`Role for ${row.title}`}
                  value={row.role}
                  disabled={busy}
                  onChange={(event) => onRowRole(row.id, event.target.value as StudioLinkRole)}
                >
                  {SOURCE_PHOTO_LINK_ROLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <span>{row.role}</span>
              )}
              {onMove ? (
                <>
                  <button type="button" onClick={() => onMove(index, -1)} disabled={busy}>
                    Up
                  </button>
                  <button type="button" onClick={() => onMove(index, 1)} disabled={busy}>
                    Down
                  </button>
                </>
              ) : null}
              <button type="button" onClick={() => onRemove(row.id)} disabled={busy}>
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>

      {suggestions.length > 0 ? (
        <div className="studio-link-chips">
          {suggestions.map((item) => (
            <button key={item.id} type="button" onClick={() => onSuggest(item.id)} disabled={busy}>
              Link? {item.title}
              {item.year != null ? ` · ${item.year}` : ''}
            </button>
          ))}
        </div>
      ) : null}

      <div className="studio-link-add">
        <h4>{addLabel}</h4>
        <label>
          Search
          <input
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder={searchPlaceholder}
          />
        </label>
        <label>
          Role
          <select
            value={role}
            onChange={(event) => onRole(event.target.value as StudioLinkRole)}
          >
            {SOURCE_PHOTO_LINK_ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {choices.length > 0 ? (
        <ul className="studio-link-list">
          {choices.map((choice) => (
            <li key={choice.id} className="studio-link-row">
              <Thumb src={choice.thumbnail} alt="" />
              <div>
                <strong>{choice.title}</strong>
                <p className="studio-muted">
                  {choice.year ?? '—'}
                  {choice.detail ? ` · ${choice.detail}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => onAdd(choice.id)} disabled={busy}>
                Add
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {warning ? (
        <div className="studio-link-warning">
          <p>{warning}</p>
          <button type="button" onClick={onReplace} disabled={busy}>
            Replace main
          </button>
          <button type="button" onClick={onDismissWarning} disabled={busy}>
            Cancel
          </button>
        </div>
      ) : null}
      {message ? <p>{message}</p> : null}
    </div>
  )
}
