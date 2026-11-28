import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_DOS_DATE,
  DEFAULT_DOS_TIME,
  normalizeZeroDosTimestampsInBuffer,
  normalizeZipTimestamps,
} from './normalizeZipTimestamps'

function buildMinimalZip(entries: Array<{ name: string; content: string; dosTime?: number; dosDate?: number }>): Buffer {
  const localParts: Buffer[] = []
  const centralParts: Buffer[] = []
  let offset = 0

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8')
    const dataBuf = Buffer.from(entry.content, 'utf8')
    const dosTime = entry.dosTime ?? 0
    const dosDate = entry.dosDate ?? 0

    const local = Buffer.alloc(30 + nameBuf.length)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(dosTime, 10)
    local.writeUInt16LE(dosDate, 12)
    local.writeUInt32LE(dataBuf.length, 18)
    local.writeUInt32LE(dataBuf.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    nameBuf.copy(local, 30)
    localParts.push(local, dataBuf)

    const central = Buffer.alloc(46 + nameBuf.length)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(dosTime, 12)
    central.writeUInt16LE(dosDate, 14)
    central.writeUInt32LE(dataBuf.length, 20)
    central.writeUInt32LE(dataBuf.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt32LE(offset, 42)
    nameBuf.copy(central, 46)
    centralParts.push(central)

    offset += local.length + dataBuf.length
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralSize, 12)
  eocd.writeUInt32LE(offset, 16)

  return Buffer.concat([...localParts, ...centralParts, eocd])
}

describe('normalizeZeroDosTimestampsInBuffer', () => {
  it('replaces zero DOS timestamps in local and central headers and stays idempotent', () => {
    const buf = buildMinimalZip([
      { name: 'manifest.json', content: '{"name":"test","version":"1.0.0"}' },
      { name: 'background.js', content: 'console.log("ok")' },
    ])

    const firstPatchCount = normalizeZeroDosTimestampsInBuffer(buf)
    // 2 entries * (1 local header + 1 central directory header) = 4
    expect(firstPatchCount).toBe(4)
    expect(buf.readUInt16LE(10)).toBe(DEFAULT_DOS_TIME)
    expect(buf.readUInt16LE(12)).toBe(DEFAULT_DOS_DATE)

    const secondPatchCount = normalizeZeroDosTimestampsInBuffer(buf)
    expect(secondPatchCount).toBe(0)
  })

  it('preserves non-zero DOS dates', () => {
    const customTime = 0x1234
    const customDate = 0x5678
    const buf = buildMinimalZip([
      { name: 'manifest.json', content: '{}', dosTime: customTime, dosDate: customDate },
    ])

    expect(normalizeZeroDosTimestampsInBuffer(buf)).toBe(0)
    expect(buf.readUInt16LE(10)).toBe(customTime)
    expect(buf.readUInt16LE(12)).toBe(customDate)
  })

  it('normalizes a zip file on disk via normalizeZipTimestamps', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'zip-ts-'))
    const zipPath = path.join(dir, 'test.zip')
    try {
      await writeFile(zipPath, buildMinimalZip([{ name: 'manifest.json', content: '{}' }]))
      expect(await normalizeZipTimestamps(zipPath)).toBe(2)

      const updated = await readFile(zipPath)
      expect(updated.readUInt16LE(10)).toBe(DEFAULT_DOS_TIME)
      expect(updated.readUInt16LE(12)).toBe(DEFAULT_DOS_DATE)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
