import type { Pool, PoolClient } from 'pg'

const WRAPPED = Symbol.for('bernardbolter.poolWaitWrapped')
const WAIT_LOG_MS = 5_000

type WrappedPool = Pool & { [WRAPPED]?: boolean }

async function currentRoute(): Promise<string> {
  try {
    const { headers } = await import('next/headers')
    const headerStore = await headers()
    return headerStore.get('x-pathname')?.trim() || 'unknown'
  } catch {
    return 'unknown'
  }
}

function logWait(waitedMs: number): void {
  void currentRoute().then((route) => {
    console.warn(
      `[pg-pool] waited ${waitedMs}ms for a connection route=${route}`,
    )
  })
}

/** Log once when acquiring a Postgres client takes more than 5 seconds. */
export function wrapPoolWaitLogging(pool: Pool): void {
  const wrapped = pool as WrappedPool
  if (wrapped[WRAPPED]) return
  wrapped[WRAPPED] = true

  const originalConnect = pool.connect.bind(pool)

  pool.connect = ((
    callback?: (
      err: Error | undefined,
      client: PoolClient | undefined,
      done: (release?: unknown) => void,
    ) => void,
  ) => {
    const started = Date.now()
    const finish = () => {
      const waitedMs = Date.now() - started
      if (waitedMs > WAIT_LOG_MS) logWait(waitedMs)
    }

    if (typeof callback === 'function') {
      return originalConnect((err, client, done) => {
        finish()
        callback(err, client, done)
      })
    }

    return originalConnect().then(
      (client) => {
        finish()
        return client
      },
      (err: unknown) => {
        finish()
        throw err
      },
    )
  }) as typeof pool.connect
}
