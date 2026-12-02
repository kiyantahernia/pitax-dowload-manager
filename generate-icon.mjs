import * as fs from 'node:fs'
import * as path from 'node:path'
import * as zlib from 'node:zlib'

function distPointToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax
  const vy = by - ay
  const wx = px - ax
  const wy = py - ay
  const lenSq = vx * vx + vy * vy
  if (lenSq === 0) return Math.hypot(px - ax, py - ay)
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq))
  const projX = ax + t * vx
  const projY = ay + t * vy
  return Math.hypot(px - projX, py - projY)
}

function distRoundedRect(px, py, cx, cy, halfW, halfH, radius) {
  const qx = Math.abs(px - cx) - (halfW - radius)
  const qy = Math.abs(py - cy) - (halfH - radius)
  const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0))
  const inDist = Math.min(Math.max(qx, qy), 0)
  return outDist + inDist - radius
}

function distQuarterArcBottomLeft(px, py, cx, cy, r) {
  // Arc in bottom-left quadrant: x <= cx, y >= cy (from angle 90 deg to 180 deg)
  if (px <= cx && py >= cy) {
    return Math.abs(Math.hypot(px - cx, py - cy) - r)
  }
  const d1 = Math.hypot(px - (cx - r), py - cy)
  const d2 = Math.hypot(px - cx, py - (cy + r))
  return Math.min(d1, d2)
}

function distQuarterArcBottomRight(px, py, cx, cy, r) {
  // Arc in bottom-right quadrant: x >= cx, y >= cy (from angle 0 deg to 90 deg)
  if (px >= cx && py >= cy) {
    return Math.abs(Math.hypot(px - cx, py - cy) - r)
  }
  const d1 = Math.hypot(px - (cx + r), py - cy)
  const d2 = Math.hypot(px - cx, py - (cy + r))
  return Math.min(d1, d2)
}

/**
 * Compute normalized distance (in 0..100 coordinate space) to the PitaXDM download mark.
 */
function logoStrokeSignedDist(nx, ny, halfStroke) {
  // Shaft: (50, 22) -> (50, 58)
  const dShaft = distPointToSegment(nx, ny, 50, 22, 50, 58)
  // Chevron left wing: (31, 41) -> (50, 60)
  const dLeftWing = distPointToSegment(nx, ny, 31, 41, 50, 60)
  // Chevron right wing: (50, 60) -> (69, 41)
  const dRightWing = distPointToSegment(nx, ny, 50, 60, 69, 41)
  // Tray left vertical arm: (20.5, 57) -> (20.5, 69)
  const dTrayLeft = distPointToSegment(nx, ny, 20.5, 57, 20.5, 69)
  // Tray right vertical arm: (79.5, 57) -> (79.5, 69)
  const dTrayRight = distPointToSegment(nx, ny, 79.5, 57, 79.5, 69)
  // Tray bottom-left quarter arc: center (29.5, 69), radius 9
  const dArcLeft = distQuarterArcBottomLeft(nx, ny, 29.5, 69, 9)
  // Tray bottom-right quarter arc: center (70.5, 69), radius 9
  const dArcRight = distQuarterArcBottomRight(nx, ny, 70.5, 69, 9)
  // Tray bottom bar: (29.5, 78) -> (70.5, 78)
  const dTrayBottom = distPointToSegment(nx, ny, 29.5, 78, 70.5, 78)

  const minCenterDist = Math.min(
    dShaft,
    dLeftWing,
    dRightWing,
    dTrayLeft,
    dTrayRight,
    dArcLeft,
    dArcRight,
    dTrayBottom
  )

  return minCenterDist - halfStroke
}

export function createLogoPng(width, height, options = {}) {
  const {
    darkBadgeBorder = true,
    transparentBackground = false,
    supersample = width <= 64 ? 8 : 4,
  } = options

  const stride = width * 4
  const rawData = Buffer.alloc((stride + 1) * height)

  const minDim = Math.min(width, height)
  // Slightly thicken stroke at <= 24px for crisp taskbar rendering
  const halfStroke = minDim <= 24 ? 6.0 : minDim <= 48 ? 5.6 : 5.25
  const pxScale = 100 / minDim
  const aaWidth = Math.max(0.35, 0.9 * pxScale)

  for (let y = 0; y < height; y++) {
    const rowOffset = y * (stride + 1)
    rawData[rowOffset] = 0 // PNG Filter: None

    for (let x = 0; x < width; x++) {
      const px = rowOffset + 1 + x * 4

      let sumR = 0
      let sumG = 0
      let sumB = 0
      let sumA = 0
      const samples = supersample * supersample

      for (let sy = 0; sy < supersample; sy++) {
        for (let sx = 0; sx < supersample; sx++) {
          const sampleX = x + (sx + 0.5) / supersample
          const sampleY = y + (sy + 0.5) / supersample

          // Map into centered 0..100 square space (supports Wide310x150 too)
          const ox = (width - minDim) / 2
          const oy = (height - minDim) / 2
          const nx = ((sampleX - ox) / minDim) * 100
          const ny = ((sampleY - oy) / minDim) * 100

          // Outer squircle card distance (centered in full canvas when wide)
          const cardDist = distRoundedRect(
            nx,
            ny,
            50,
            50,
            46,
            46,
            20
          )

          let cardAlpha = 0
          if (transparentBackground) {
            cardAlpha = 0
          } else {
            cardAlpha = Math.max(0, Math.min(1, 0.5 - cardDist / aaWidth))
          }

          // Mark ink coverage (deep obsidian #0B0B0D)
          const markDist = logoStrokeSignedDist(nx, ny, halfStroke)
          const markCov = Math.max(0, Math.min(1, 0.5 - markDist / aaWidth))

          if (transparentBackground) {
            sumR += 11 * markCov
            sumG += 11 * markCov
            sumB += 13 * markCov
            sumA += 255 * markCov
          } else if (cardAlpha > 0) {
            // Subtle crisp border on white card so it pops cleanly on light backgrounds too
            let bgR = 255
            let bgG = 255
            let bgB = 255
            if (darkBadgeBorder && cardDist > -2.5) {
              const borderMix = Math.max(0, Math.min(1, (cardDist + 2.5) / 1.5))
              bgR = 255 - borderMix * 36
              bgG = 255 - borderMix * 36
              bgB = 255 - borderMix * 34
            }

            // Blend #0B0B0D mark onto pure white card background
            const r = bgR * (1 - markCov) + 11 * markCov
            const g = bgG * (1 - markCov) + 11 * markCov
            const b = bgB * (1 - markCov) + 13 * markCov
            sumR += r * cardAlpha
            sumG += g * cardAlpha
            sumB += b * cardAlpha
            sumA += 255 * cardAlpha
          }
        }
      }

      if (sumA > 0.5) {
        const avgA = sumA / samples
        const premultFactor = 255 / sumA
        rawData[px] = Math.round(Math.min(255, sumR * premultFactor))
        rawData[px + 1] = Math.round(Math.min(255, sumG * premultFactor))
        rawData[px + 2] = Math.round(Math.min(255, sumB * premultFactor))
        rawData[px + 3] = Math.round(Math.min(255, avgA))
      } else {
        rawData[px] = 0
        rawData[px + 1] = 0
        rawData[px + 2] = 0
        rawData[px + 3] = 0
      }
    }
  }

  const compressed = zlib.deflateSync(rawData, { level: 9 })
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  return Buffer.concat([
    signature,
    createChunk('IHDR', ihdr),
    createChunk('IDAT', compressed),
    createChunk('IEND', Buffer.alloc(0)),
  ])
}

function createChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const payload = Buffer.concat([typeBuf, data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(calculateCrc(payload), 0)
  return Buffer.concat([len, payload, crc])
}

const crcTable = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) {
    if (c & 1) c = 0xedb88320 ^ (c >>> 1)
    else c = c >>> 1
  }
  crcTable[n] = c
}

function calculateCrc(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

/**
 * Create a multi-resolution Windows ICO container embedding crisp PNG frames
 * for every standard Windows shell size: 16, 24, 32, 48, 64, 128, 256.
 */
function createMultiSizeIco(sizes) {
  const pngBuffers = sizes.map((sz) => ({
    size: sz,
    buf: createLogoPng(sz, sz, { darkBadgeBorder: true }),
  }))

  const count = pngBuffers.length
  const headerSize = 6
  const dirEntrySize = 16
  let dataOffset = headerSize + count * dirEntrySize

  const header = Buffer.alloc(headerSize)
  header.writeUInt16LE(0, 0) // Reserved
  header.writeUInt16LE(1, 2) // Type: Icon
  header.writeUInt16LE(count, 4)

  const dirEntries = []
  for (const entry of pngBuffers) {
    const dir = Buffer.alloc(dirEntrySize)
    dir[0] = entry.size >= 256 ? 0 : entry.size
    dir[1] = entry.size >= 256 ? 0 : entry.size
    dir[2] = 0
    dir[3] = 0
    dir.writeUInt16LE(1, 4) // Planes
    dir.writeUInt16LE(32, 6) // Bits per pixel
    dir.writeUInt32LE(entry.buf.length, 8)
    dir.writeUInt32LE(dataOffset, 12)
    dirEntries.push(dir)
    dataOffset += entry.buf.length
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffers.map((p) => p.buf)])
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('generate-icon.mjs')) {
  const buildDir = path.join(process.cwd(), 'build')
  if (!fs.existsSync(buildDir)) fs.mkdirSync(buildDir, { recursive: true })

  // High-resolution app icon (512x512 PNG) & multi-size Windows ICO
  const png512 = createLogoPng(512, 512)
  fs.writeFileSync(path.join(buildDir, 'icon.png'), png512)
  fs.writeFileSync(path.join(buildDir, 'icon.ico'), createMultiSizeIco([16, 24, 32, 48, 64, 128, 256]))

  // High-DPI System Tray icon (32x32 crisp badge)
  const trayPng32 = createLogoPng(32, 32)
  fs.writeFileSync(path.join(buildDir, 'tray-icon.png'), trayPng32)

  // AppX assets
  fs.writeFileSync(path.join(buildDir, 'Square150x150Logo.png'), createLogoPng(150, 150))
  fs.writeFileSync(path.join(buildDir, 'Square44x44Logo.png'), createLogoPng(44, 44))
  fs.writeFileSync(path.join(buildDir, 'StoreLogo.png'), createLogoPng(50, 50))
  fs.writeFileSync(path.join(buildDir, 'Wide310x150Logo.png'), createLogoPng(310, 150))
  fs.writeFileSync(path.join(buildDir, 'Square310x310Logo.png'), createLogoPng(310, 310))
  fs.writeFileSync(path.join(buildDir, 'background.png'), createLogoPng(150, 150))

  // Chrome Extension Icons (16, 32, 48, 128)
  const extIconsDir = path.join(process.cwd(), 'chrome-extension', 'icons')
  if (!fs.existsSync(extIconsDir)) fs.mkdirSync(extIconsDir, { recursive: true })
  fs.writeFileSync(path.join(extIconsDir, 'icon16.png'), createLogoPng(16, 16))
  fs.writeFileSync(path.join(extIconsDir, 'icon32.png'), createLogoPng(32, 32))
  fs.writeFileSync(path.join(extIconsDir, 'icon48.png'), createLogoPng(48, 48))
  fs.writeFileSync(path.join(extIconsDir, 'icon128.png'), createLogoPng(128, 128))

  console.log('Generated icon assets in build/ and chrome-extension/icons/')
  console.log('TRAY_BASE64_32=' + trayPng32.toString('base64'))
}
