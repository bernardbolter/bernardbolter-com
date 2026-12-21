import sharp from 'sharp'

/** 64-bit difference hash as 16 hex characters. */
export async function dHashFromBytes(bytes: Buffer): Promise<string> {
  const { data, info } = await sharp(bytes, { failOn: 'none' })
    .rotate()
    .greyscale()
    .resize(9, 8, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true })

  if (info.width !== 9 || info.height !== 8) {
    throw new Error('dHash resize did not produce a 9×8 greyscale image.')
  }

  let bits = 0n
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const left = data[y * 9 + x]
      const right = data[y * 9 + x + 1]
      bits = (bits << 1n) | (left < right ? 1n : 0n)
    }
  }
  return bits.toString(16).padStart(16, '0')
}

export function hammingDistance(a: string, b: string): number {
  if (!/^[0-9a-f]+$/i.test(a) || !/^[0-9a-f]+$/i.test(b) || a.length !== b.length) {
    return Number.POSITIVE_INFINITY
  }
  let xor = BigInt(`0x${a}`) ^ BigInt(`0x${b}`)
  let count = 0
  while (xor > 0n) {
    count += Number(xor & 1n)
    xor >>= 1n
  }
  return count
}
