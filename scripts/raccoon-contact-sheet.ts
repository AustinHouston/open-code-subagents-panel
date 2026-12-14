import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { moods, raccoons, spritePaths, spriteSize, spriteViewBox, type Mood, type RaccoonId } from '../src/assets/raccoons'

// Layout -----------------------------------------------------------------------------------
const columns = 5
const large = spriteSize * 7 // 168 px: a 7× preview of the 24 × 24 grid
const cardWidth = 276
const cardHeight = 264
const gap = 14
const margin = 28
const header = 64
const rows = Math.ceil(raccoons.length / columns)
const gridHeight = rows * (cardHeight + gap)
const moodTile = 48
const moodGap = 8
const moodHeader = 56
const moodLabel = 84
const moodSectionHeight = moodHeader + moods.length * (moodTile + moodGap) + 24
const width = columns * (cardWidth + gap) - gap + margin * 2
const height = margin + header + gridHeight + moodSectionHeight + margin

const ink = '#2f2722'
const muted = '#756a62'
const board = '#f6f3ee'
const alertAmber = '#d8a23a'

const markup = (id: RaccoonId, mood: Mood = 'happy') =>
  spritePaths(id, mood)
    .map(({ d, fill }) => `<path d="${d}" fill="${fill}"/>`)
    .join('')

/** A tile like the panel's: accent-tinted square with a 1 px accent border, sprite drawn at `size`. */
const tile = (x: number, y: number, size: number, id: RaccoonId, accent: string, mood: Mood = 'happy') => `
  <rect x="${x - 0.5}" y="${y - 0.5}" width="${size + 1}" height="${size + 1}" rx="4" fill="${accent}" fill-opacity="0.17" stroke="${accent}"/>
  <svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${spriteViewBox}" shape-rendering="crispEdges">${markup(id, mood)}</svg>`

/** Greedy word wrap for the small caption lines. */
const wrap = (text: string, width: number) =>
  text.split(' ').reduce<string[]>((lines, word) => {
    const last = lines.at(-1)
    if (last !== undefined && (last + ' ' + word).length <= width) lines[lines.length - 1] = last + ' ' + word
    else lines.push(word)
    return lines
  }, [])

const cards = raccoons
  .map((raccoon, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    const x = margin + column * (cardWidth + gap)
    const y = margin + header + row * (cardHeight + gap)
    return `<g transform="translate(${x} ${y})">
      <rect width="${cardWidth}" height="${cardHeight}" rx="8" fill="${board}" stroke="#ddd6cc"/>
      <rect x="12" y="12" width="${large}" height="${large}" fill="url(#checker)"/>
      <svg x="12" y="12" width="${large}" height="${large}" viewBox="${spriteViewBox}" shape-rendering="crispEdges">${markup(raccoon.id)}</svg>
      ${tile(196, 16, 48, raccoon.id, raccoon.accent)}
      <text x="220" y="80" text-anchor="middle" class="small">48 px</text>
      ${tile(204, 98, 32, raccoon.id, raccoon.accent)}
      <text x="220" y="146" text-anchor="middle" class="small">32 px</text>
      <rect x="196" y="158" width="22" height="14" rx="2" fill="${raccoon.accent}"/>
      <rect x="222" y="158" width="22" height="14" rx="2" fill="${raccoon.accentDark}"/>
      <text x="12" y="206" class="label">${raccoon.job}</text>
      <text x="${cardWidth - 12}" y="206" text-anchor="end" class="small">${raccoon.group}</text>
      <text x="12" y="223" class="small">${raccoon.id} · ${raccoon.accent} · ${raccoon.accentDark}</text>
      ${wrap(raccoon.prop, 38)
        .map((line, i) => `<text x="12" y="${239 + i * 14}" class="small">${line}</text>`)
        .join('')}
    </g>`
  })
  .join('\n')

const moodTop = margin + header + gridHeight
const moodStrip = moods
  .map((mood, row) => {
    const y = moodTop + moodHeader + row * (moodTile + moodGap)
    const label = { happy: 'happy · default', sleepy: 'sleepy · finished', alert: 'alert · needs input', worried: 'worried · failed' }[mood]
    const tiles = raccoons
      .map((raccoon, index) => tile(margin + moodLabel + index * (moodTile + 6), y, moodTile, raccoon.id, raccoon.accent, mood))
      .join('')
    return `<text x="${margin}" y="${y + 22}" class="small strong">${mood}</text>
      <text x="${margin}" y="${y + 37}" class="tiny">${label.split(' · ')[1]}</text>${tiles}`
  })
  .join('\n')

const swatchColors = [...raccoons.map((r) => r.accent), alertAmber]
const swatches = swatchColors
  .map((color, index) => {
    const x = width - margin - (swatchColors.length - index) * 18
    const stroke = color === alertAmber ? ` stroke="${ink}" stroke-width="1.5"` : ''
    return `<rect x="${x}" y="${margin + 6}" width="14" height="14" rx="2" fill="${color}"${stroke}/>`
  })
  .join('')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <pattern id="checker" width="14" height="14" patternUnits="userSpaceOnUse">
      <rect width="14" height="14" fill="#f3efe8"/>
      <rect width="7" height="7" fill="#e9e3da"/>
      <rect x="7" y="7" width="7" height="7" fill="#e9e3da"/>
    </pattern>
    <style>
      .title { font: 700 24px ui-monospace, SFMono-Regular, Menlo, monospace; fill: ${ink}; }
      .subtitle { font: 13px ui-monospace, SFMono-Regular, Menlo, monospace; fill: ${muted}; }
      .label { font: 700 16px ui-monospace, SFMono-Regular, Menlo, monospace; fill: ${ink}; }
      .small { font: 11px ui-monospace, SFMono-Regular, Menlo, monospace; fill: ${muted}; }
      .strong { font-weight: 700; fill: ${ink}; }
      .tiny { font: 10px ui-monospace, SFMono-Regular, Menlo, monospace; fill: ${muted}; }
    </style>
  </defs>
  <rect width="100%" height="100%" fill="#e7e2da"/>
  <text x="${margin}" y="${margin + 18}" class="title">Woodland raccoon crew</text>
  <text x="${margin}" y="${margin + 38}" class="subtitle">Shared 24 × 24 raster · 7× preview, panel tiles at 48 px (exact 2×) and 32 px · accents vs. alert amber ${alertAmber} (outlined, far right)</text>
  ${swatches}
  ${cards}
  <rect x="${margin - 10}" y="${moodTop}" width="${width - margin * 2 + 20}" height="${moodSectionHeight}" rx="8" fill="${board}" stroke="#ddd6cc"/>
  <text x="${margin}" y="${moodTop + 32}" class="label">Moods at 48 px</text>
  <text x="${margin + 150}" y="${moodTop + 32}" class="subtitle">spritePaths(id, mood): only the face and paw change, the job prop stays</text>
  ${moodStrip}
</svg>`

const output = fileURLToPath(new URL('../docs/raccoons.png', import.meta.url))
const provenance = {
  exif: {
    IFD0: {
      ImageDescription:
        'OpenCode Subagents Panel raccoon roster. Generated from src/assets/raccoons.ts by scripts/raccoon-contact-sheet.ts; no AI image generation.',
      Copyright: 'MIT',
    },
  },
}
await sharp(Buffer.from(svg)).withMetadata(provenance).png().toFile(output)
console.log(`Wrote ${output} (${width}×${height})`)
