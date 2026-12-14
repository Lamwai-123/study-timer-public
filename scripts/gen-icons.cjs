// Generates the PWA icons as valid PNGs using only Node's zlib (no deps).
// Design: brand-purple (#6c5ce7) background with a white "stopwatch" motif
// (outer ring + inner dot). Maskable variant fills the whole square so the
// center 80% safe zone keeps the glyph uncropped.
const zlib = require('zlib')
const fs = require('fs')
const path = require('path')

const BG = [0x6c, 0x5c, 0xe7]
const WHITE = [0xff, 0xff, 0xff]

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return (~c) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const body = Buffer.concat([typeBuf, data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([len, body, crc])
}

function makePNG(size, maskable) {
  const w = size
  const h = size
  const raw = Buffer.alloc((w * 4 + 1) * h)
  const cx = w / 2
  const cy = h / 2
  // For maskable, keep the motif within the central 60% so the 80% safe zone is safe.
  const outerR = maskable ? w * 0.26 : w * 0.34
  const ringW = Math.max(2, w * 0.06)
  const dotR = outerR * 0.34
  for (let y = 0; y < h; y++) {
    const rowStart = y * (w * 4 + 1)
    raw[rowStart] = 0 // filter: none
    for (let x = 0; x < w; x++) {
      const dx = x - cx
      const dy = y - cy
      const d = Math.sqrt(dx * dx + dy * dy)
      let color = BG
      // outer ring
      if (d <= outerR && d >= outerR - ringW) color = WHITE
      // center dot
      else if (d <= dotR) color = WHITE
      const o = rowStart + 1 + x * 4
      raw[o] = color[0]
      raw[o + 1] = color[1]
      raw[o + 2] = color[2]
      raw[o + 3] = 255
    }
  }
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const idat = zlib.deflateSync(raw)
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0))
  ])
}

const outDir = path.join(__dirname, '..', 'public', 'icons')
fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(path.join(outDir, 'icon-192.png'), makePNG(192, false))
fs.writeFileSync(path.join(outDir, 'icon-512.png'), makePNG(512, false))
fs.writeFileSync(path.join(outDir, 'icon-maskable-512.png'), makePNG(512, true))
console.log('Icons written to', outDir)
