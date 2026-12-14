import { describe, expect, it } from 'vitest'
import {
  isRaccoonId,
  moods,
  raccoonById,
  raccoons,
  spritePaths,
  spriteSize,
  spriteSvg,
  spriteViewBox,
  type Mood,
  type RaccoonId,
  type RaccoonSpec,
} from '../src/assets/raccoons'

const crew = ['scout', 'builder', 'tester', 'scribe', 'cartographer', 'reviewer', 'debugger', 'planner', 'archivist', 'messenger']
const woodland = ['forager', 'woodcutter', 'beekeeper', 'baker', 'fisher', 'gardener', 'potter', 'knitter', 'lamplighter', 'tea-brewer']
const alertAmber = '#d8a23a'

const runCommand = /M(\d+) (\d+)h(\d+)v1h-(\d+)z/g

/** Decode a sprite into a map of "x,y" → fill, checking every run on the way. */
function pixels(id: RaccoonId, mood?: Mood): Map<string, string> {
  const out = new Map<string, string>()
  for (const { d, fill } of spritePaths(id, mood)) {
    const runs = [...d.matchAll(runCommand)]
    expect(runs.map((match) => match[0]).join('')).toBe(d)
    for (const [, xs, ys, ws, back] of runs) {
      const [x, y, w] = [Number(xs), Number(ys), Number(ws)]
      expect(Number(back)).toBe(w)
      expect(w).toBeGreaterThan(0)
      expect(x >= 0 && x + w <= spriteSize && y >= 0 && y < spriteSize).toBe(true)
      for (let px = x; px < x + w; px++) {
        const key = `${px},${y}`
        expect(out.has(key)).toBe(false)
        out.set(key, fill)
      }
    }
  }
  return out
}

/** CIE L*a*b* from sRGB hex, for perceptual colour checks. */
function lab(hex: string): [number, number, number] {
  const channel = (offset: number) => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = [channel(1), channel(3), channel(5)]
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047)
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b)
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const deltaE = (a: string, b: string) => Math.hypot(...lab(a).map((value, i) => value - lab(b)[i]!))
const chroma = (hex: string) => Math.hypot(lab(hex)[1], lab(hex)[2])

describe('raccoon roster', () => {
  it('has ten dev-crew and ten woodland raccoons, each exactly once', () => {
    expect(raccoons).toHaveLength(20)
    expect(raccoons.map(({ id }) => id)).toEqual([...crew, ...woodland])
    expect(raccoons.filter(({ group }) => group === 'crew').map(({ id }) => id)).toEqual(crew)
    expect(raccoons.filter(({ group }) => group === 'woodland').map(({ id }) => id)).toEqual(woodland)
  })

  it('looks up each public spec by id and rejects retired ids', () => {
    for (const raccoon of raccoons) {
      const spec: RaccoonSpec = raccoonById(raccoon.id)
      expect(spec).toBe(raccoon)
      expect(isRaccoonId(raccoon.id)).toBe(true)
      expect(spec.job.length).toBeGreaterThan(0)
      expect(spec.prop.length).toBeGreaterThan(0)
      expect(spec.accent).toMatch(/^#[0-9a-f]{6}$/)
      expect(spec.accentDark).toMatch(/^#[0-9a-f]{6}$/)
    }
    for (const retired of ['scientist', 'astronaut', 'blacksmith', '', 42, undefined]) {
      expect(isRaccoonId(retired)).toBe(false)
    }
    expect(() => raccoonById('astronaut')).toThrow(RangeError)
  })

  it('uses muted, earthy accents that are distinct from each other and from the alert amber', () => {
    for (const { accent, accentDark } of raccoons) {
      expect(chroma(accent)).toBeLessThan(56)
      expect(lab(accentDark)[0]).toBeLessThan(lab(accent)[0])
      expect(deltaE(accent, alertAmber)).toBeGreaterThan(18)
    }
    for (let i = 0; i < raccoons.length; i++) {
      for (let j = i + 1; j < raccoons.length; j++) {
        expect(deltaE(raccoons[i]!.accent, raccoons[j]!.accent), `${raccoons[i]!.id} vs ${raccoons[j]!.id}`).toBeGreaterThan(12)
      }
    }
  })
})

describe('raccoon sprites', () => {
  it('exposes the 24 × 24 grid', () => {
    expect(spriteSize).toBe(24)
    expect(spriteViewBox).toBe('0 0 24 24')
    expect(moods).toEqual(['happy', 'sleepy', 'alert', 'worried'])
  })

  it.each(raccoons.map(({ id }) => id))('%s paints valid row runs inside the grid for every mood', (id) => {
    for (const mood of moods) {
      const paths = spritePaths(id, mood)
      expect(paths.length).toBeGreaterThan(5)
      expect(paths.every(({ d, fill }) => d.length > 0 && /^#[0-9a-f]{6}$/.test(fill))).toBe(true)
      expect(pixels(id, mood).size).toBeGreaterThan(250)
    }
  })

  it('defaults to the happy mood', () => {
    for (const { id } of raccoons) expect(spritePaths(id)).toBe(spritePaths(id, 'happy'))
  })

  it('gives every job a different sprite', () => {
    for (const mood of moods) {
      const sprites = new Set(raccoons.map(({ id }) => spritePaths(id, mood).map(({ d, fill }) => fill + d).join('')))
      expect(sprites.size).toBe(20)
    }
  })

  it.each(raccoons.map(({ id }) => id))('%s changes only face and paw pixels between moods', (id) => {
    const happy = pixels(id, 'happy')
    for (const mood of moods.filter((m) => m !== 'happy')) {
      const other = pixels(id, mood)
      const changed = new Set<string>()
      for (const key of new Set([...happy.keys(), ...other.keys()])) {
        if (happy.get(key) !== other.get(key)) changed.add(key)
      }
      expect(changed.size, `${id} ${mood}`).toBeGreaterThan(0)
      for (const key of changed) {
        const [, y] = key.split(',').map(Number)
        // Face, brows, sweat drop and the raised paw all live in the head band, above the body.
        expect(y, `${id} ${mood} ${key}`).toBeLessThanOrEqual(14)
      }
    }
  })

  it('serializes a standalone crisp SVG with the shared viewBox', () => {
    const id: RaccoonId = 'scout'
    const svg = spriteSvg(id, 'sleepy')
    expect(svg).toContain(`viewBox="${spriteViewBox}"`)
    expect(svg).toContain('width="24" height="24"')
    expect(svg).toContain('shape-rendering="crispEdges"')
    expect(svg).toContain(spritePaths(id, 'sleepy')[0]!.d)
    expect(svg).not.toBe(spriteSvg(id))
    expect(svg.startsWith('<svg ')).toBe(true)
    expect(svg.endsWith('</svg>')).toBe(true)
  })
})
