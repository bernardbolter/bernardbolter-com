import { describe, expect, it } from 'vitest'

import {
  preservePrivateMessageFlagsOnImport,
  redactSessionMessagesForPublic,
} from '@/lib/corpus/sessionMessagePrivacy'

describe('sessionMessagePrivacy', () => {
  it('redacts private turns and drops tool payloads on those turns', () => {
    const redacted = redactSessionMessagesForPublic([
      { role: 'user', content: 'visible' },
      {
        role: 'assistant',
        content: 'hidden turn text',
        private: true,
        toolUses: [{ name: 'update_field', input: { field: 'intent', value: 'secret' } }],
      },
    ])
    expect(redacted).toEqual([
      { role: 'user', content: 'visible' },
      { role: 'assistant', content: '[private]', private: true },
    ])
    expect(JSON.stringify(redacted)).not.toContain('hidden turn text')
    expect(JSON.stringify(redacted)).not.toContain('secret')
  })

  it('keeps existing private flags by index on re-import', () => {
    const next = preservePrivateMessageFlagsOnImport(
      [
        { role: 'user', content: 'a' },
        { role: 'assistant', content: 'b', private: true },
      ],
      [
        { role: 'user', content: 'a' },
        { role: 'assistant', content: 'b' },
      ],
    )
    expect(next[1]).toEqual({ role: 'assistant', content: 'b', private: true })
  })

  it('refuses an import that would drop a flagged turn', () => {
    expect(() =>
      preservePrivateMessageFlagsOnImport(
        [
          { role: 'user', content: 'a' },
          { role: 'assistant', content: 'b', private: true },
        ],
        [{ role: 'user', content: 'a' }],
      ),
    ).toThrow(/drop private flags/)
  })
})
