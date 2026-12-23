export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return

  const { getPayload } = await import('payload')
  const { default: config } = await import('@payload-config')
  const { getPool } = await import('@/lib/payload/getPool')
  const { wrapPoolWaitLogging } = await import('@/lib/payload/poolWaitLog')

  const payload = await getPayload({ config })
  wrapPoolWaitLogging(getPool(payload))
}
