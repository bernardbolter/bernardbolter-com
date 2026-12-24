/**
 * Public session transcripts keep turn order and replace private message text
 * with a placeholder. Stored messages stay complete for signed-in staff.
 */

export const PRIVATE_SESSION_MESSAGE_PLACEHOLDER = '[private]'

export function isPrivateSessionMessage(entry: unknown): boolean {
  if (!entry || typeof entry !== 'object') return false
  return (entry as { private?: unknown }).private === true
}

export function publicSessionMessageContent(
  entry: unknown,
  content: unknown,
): unknown {
  if (isPrivateSessionMessage(entry)) return PRIVATE_SESSION_MESSAGE_PLACEHOLDER
  return content
}

/**
 * Copy messages for public HTML/JSON. Private turns keep role and become
 * `[private]`; tool payloads on those turns are dropped so values cannot leak.
 */
export function redactSessionMessagesForPublic(messages: unknown): unknown {
  if (!Array.isArray(messages)) return messages
  return messages.map((entry) => {
    if (!entry || typeof entry !== 'object') return entry
    if (!isPrivateSessionMessage(entry)) return entry
    const record = entry as Record<string, unknown>
    return {
      role: record.role,
      content: PRIVATE_SESSION_MESSAGE_PLACEHOLDER,
      private: true,
    }
  })
}

type IncomingSessionMessage = {
  role: 'user' | 'assistant'
  content: string
  private?: boolean
}

/**
 * Envelope import replaces messages wholesale. Keep existing private flags by
 * index. Refuse when a flagged stored turn would disappear.
 */
export function preservePrivateMessageFlagsOnImport(
  existingMessages: unknown,
  incomingMessages: IncomingSessionMessage[],
): IncomingSessionMessage[] {
  if (!Array.isArray(existingMessages) || existingMessages.length === 0) {
    return incomingMessages
  }

  const flaggedIndexes: number[] = []
  for (let i = 0; i < existingMessages.length; i++) {
    if (isPrivateSessionMessage(existingMessages[i])) flaggedIndexes.push(i)
  }
  if (flaggedIndexes.length === 0) return incomingMessages

  const missing = flaggedIndexes.filter((index) => index >= incomingMessages.length)
  if (missing.length > 0) {
    throw new Error(
      `Session import refused: incoming messages would drop private flags at indexes ${missing
        .map((index) => index + 1)
        .join(', ')}`,
    )
  }

  return incomingMessages.map((message, index) => {
    if (!isPrivateSessionMessage(existingMessages[index])) return message
    return { ...message, private: true }
  })
}
