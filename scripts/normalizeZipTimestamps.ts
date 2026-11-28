import { readFile, writeFile } from 'node:fs/promises'

const EOCD_SIG = 0x06054b50
const CEN_SIG = 0x02014b50
const LOC_SIG = 0x04034b50

// Fixed MS-DOS timestamp (1980-01-02 12:00:00) avoids 1979-11-30 date underflow
// in ZIP readers like adm-zip while keeping builds deterministic.
export const DEFAULT_DOS_TIME = 0x6000
export const DEFAULT_DOS_DATE = 0x0022

function findEocdOffset(buf: Buffer): number {
  const minOffset = Math.max(0, buf.length - 22 - 0xffff)
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (
      buf.readUInt32LE(i) === EOCD_SIG &&
      i + 22 + buf.readUInt16LE(i + 20) === buf.length
    ) {
      return i
    }
  }
  throw new Error('Invalid ZIP archive: End of Central Directory record not found')
}

/**
 * Replaces invalid zero MS-DOS dates in a ZIP buffer with a fixed valid date
 * in both Central Directory and Local File Headers. Returns the number of
 * updated header records.
 */
export function normalizeZeroDosTimestampsInBuffer(buf: Buffer): number {
  if (buf.length < 22) {
    throw new Error('Invalid ZIP archive: buffer too small')
  }

  const eocdOffset = findEocdOffset(buf)
  const centralDirSize = buf.readUInt32LE(eocdOffset + 12)
  const centralDirOffset = buf.readUInt32LE(eocdOffset + 16)

  if (centralDirSize === 0xffffffff || centralDirOffset === 0xffffffff) {
    return 0
  }

  const centralDirEnd = centralDirOffset + centralDirSize
  if (centralDirEnd > eocdOffset) {
    throw new Error('Invalid ZIP archive: Central Directory exceeds archive bounds')
  }

  let patched = 0
  let offset = centralDirOffset
  while (offset < centralDirEnd) {
    if (offset + 46 > centralDirEnd || buf.readUInt32LE(offset) !== CEN_SIG) {
      throw new Error(`Invalid ZIP archive: corrupt Central Directory header at ${offset}`)
    }

    const nameLen = buf.readUInt16LE(offset + 28)
    const extraLen = buf.readUInt16LE(offset + 30)
    const commentLen = buf.readUInt16LE(offset + 32)
    const localOffset = buf.readUInt32LE(offset + 42)

    if (buf.readUInt16LE(offset + 14) === 0) {
      buf.writeUInt16LE(DEFAULT_DOS_TIME, offset + 12)
      buf.writeUInt16LE(DEFAULT_DOS_DATE, offset + 14)
      patched += 1
    }

    if (localOffset + 30 <= centralDirOffset && buf.readUInt32LE(localOffset) === LOC_SIG) {
      if (buf.readUInt16LE(localOffset + 12) === 0) {
        buf.writeUInt16LE(DEFAULT_DOS_TIME, localOffset + 10)
        buf.writeUInt16LE(DEFAULT_DOS_DATE, localOffset + 12)
        patched += 1
      }
    }

    offset += 46 + nameLen + extraLen + commentLen
  }

  return patched
}

/**
 * Ensures ZIP entries created with zero DOS dates (such as by @aklinker1/zero-zip)
 * carry a valid deterministic MS-DOS timestamp on disk.
 */
export async function normalizeZipTimestamps(zipPath: string): Promise<number> {
  const buf = await readFile(zipPath)
  const patched = normalizeZeroDosTimestampsInBuffer(buf)
  if (patched > 0) {
    await writeFile(zipPath, buf)
  }
  return patched
}
