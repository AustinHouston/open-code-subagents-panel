/**
 * The raccoon cast: twenty cute, warm woodland raccoons, each with one big job prop.
 *
 * Every sprite is painted on a shared 24 × 24 pixel grid (an exact 2× in a 48 px tile)
 * from integer rects and pixels only, so it stays crisp with `shape-rendering="crispEdges"`.
 * A shared body and face sit underneath every job; the face (and, when alert, a raised paw)
 * changes with the mood, while the job prop never does.
 */

export type RaccoonId =
  // Dev crew
  | 'scout'
  | 'builder'
  | 'tester'
  | 'scribe'
  | 'cartographer'
  | 'reviewer'
  | 'debugger'
  | 'planner'
  | 'archivist'
  | 'messenger'
  // Woodland
  | 'forager'
  | 'woodcutter'
  | 'beekeeper'
  | 'baker'
  | 'fisher'
  | 'gardener'
  | 'potter'
  | 'knitter'
  | 'lamplighter'
  | 'tea-brewer'

/** happy: default · sleepy: finished · alert: needs input · worried: failed. */
export type Mood = 'happy' | 'sleepy' | 'alert' | 'worried'

export const moods: readonly Mood[] = ['happy', 'sleepy', 'alert', 'worried']

export interface RaccoonSpec {
  id: RaccoonId
  job: string
  group: 'crew' | 'woodland'
  /** Earthy mid tone, used for the tile tint and the prop's main colour. */
  accent: string
  /** Deep tone of the same hue, used for the prop's shading and the dark-mode tile. */
  accentDark: string
  /** One-line description of the prop that names the job. */
  prop: string
}

export interface SpritePath {
  d: string
  fill: string
}

export const spriteSize = 24
export const spriteViewBox = '0 0 24 24'

export const raccoons: RaccoonSpec[] = [
  { id: 'scout', job: 'Scout', group: 'crew', accent: '#7a8a46', accentDark: '#4b5829', prop: 'pith helmet and brass spyglass' },
  { id: 'builder', job: 'Builder', group: 'crew', accent: '#a0703f', accentDark: '#5f3f22', prop: 'acorn-cap hard hat and hammer' },
  { id: 'tester', job: 'Tester', group: 'crew', accent: '#6b7f98', accentDark: '#3e4e63', prop: 'big magnifying glass' },
  { id: 'scribe', job: 'Scribe', group: 'crew', accent: '#7e5a7c', accentDark: '#4b334a', prop: 'tall quill and scroll' },
  { id: 'cartographer', job: 'Cartographer', group: 'crew', accent: '#93a684', accentDark: '#596d4f', prop: 'open folded map and compass' },
  { id: 'reviewer', job: 'Reviewer', group: 'crew', accent: '#8b4a35', accentDark: '#55291c', prop: 'round spectacles and clipboard' },
  { id: 'debugger', job: 'Debugger', group: 'crew', accent: '#3f6b58', accentDark: '#244236', prop: 'bug net with a beetle' },
  { id: 'planner', job: 'Planner', group: 'crew', accent: '#9e8a30', accentDark: '#625518', prop: 'checklist board on an easel' },
  { id: 'archivist', job: 'Archivist', group: 'crew', accent: '#9a405e', accentDark: '#5f2439', prop: 'tall stack of books' },
  { id: 'messenger', job: 'Messenger', group: 'crew', accent: '#646d99', accentDark: '#3a4062', prop: 'satchel and sealed envelope' },
  { id: 'forager', job: 'Forager', group: 'woodland', accent: '#b2453a', accentDark: '#72261f', prop: 'basket of mushrooms' },
  { id: 'woodcutter', job: 'Woodcutter', group: 'woodland', accent: '#5b8a58', accentDark: '#355736', prop: 'axe and plaid scarf' },
  { id: 'beekeeper', job: 'Beekeeper', group: 'woodland', accent: '#bf9858', accentDark: '#7d5d2e', prop: 'veiled hat and honey pot' },
  { id: 'baker', job: 'Baker', group: 'woodland', accent: '#c48d80', accentDark: '#84554b', prop: "baker's toque and bread loaf" },
  { id: 'fisher', job: 'Fisher', group: 'woodland', accent: '#4c8287', accentDark: '#2c5357', prop: 'fishing rod with a fish and bucket hat' },
  { id: 'gardener', job: 'Gardener', group: 'woodland', accent: '#a5aa68', accentDark: '#686c38', prop: 'watering can and head sprout' },
  { id: 'potter', job: 'Potter', group: 'woodland', accent: '#c4704a', accentDark: '#83412a', prop: 'clay vase on a wheel' },
  { id: 'knitter', job: 'Knitter', group: 'woodland', accent: '#a47896', accentDark: '#6a4961', prop: 'yarn ball, needles and pompom beanie' },
  { id: 'lamplighter', job: 'Lamplighter', group: 'woodland', accent: '#6c645d', accentDark: '#3f3a36', prop: 'lantern on a pole' },
  { id: 'tea-brewer', job: 'Tea brewer', group: 'woodland', accent: '#7fa498', accentDark: '#4c6c62', prop: 'kettle and teacup' },
]

/** Warm woodland inks shared by the body and the props. */
const palette = {
  outline: '#3b2a22',
  furDark: '#76655a',
  fur: '#a08f80',
  furLight: '#d4c4ad',
  cream: '#f3e7d0',
  mask: '#5e4b40',
  eye: '#231811',
  shine: '#fffaf0',
  earInner: '#d9a596',
  blush: '#e59a8a',
  wood: '#8c5e3c',
  woodDark: '#5c3b25',
  woodLight: '#b9875a',
  metal: '#b6aea3',
  metalDark: '#7a7168',
  metalLight: '#e2dbcf',
  brass: '#c09553',
  brassDark: '#7f5f2f',
  paper: '#f4ebd6',
  paperShade: '#d8c8a6',
  ink: '#4a3a33',
  glass: '#dbe5d8',
  glassShade: '#aebfae',
  leaf: '#6f9448',
  leafDark: '#476330',
  mushroom: '#b2453a',
  glow: '#f3d78c',
  glowLight: '#fbefc6',
  water: '#93b4b4',
  bread: '#c88d52',
  breadDark: '#8c5a2f',
  white: '#f7f1e3',
  sweat: '#a9c4c6',
} as const

type Ink = keyof typeof palette | (string & {})

const SIZE = spriteSize

/** A tiny integer raster clipped to the shared 24 × 24 grid. */
class Raster {
  private pixels = new Map<number, string>()

  private resolve(ink: Ink) {
    return ink in palette ? palette[ink as keyof typeof palette] : ink
  }

  pixel(x: number, y: number, ink: Ink) {
    if (!Number.isInteger(x) || !Number.isInteger(y)) throw new Error(`non-integer pixel ${x},${y}`)
    if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return
    this.pixels.set(y * SIZE + x, this.resolve(ink))
  }

  pixels_(points: [number, number][], ink: Ink) {
    for (const [x, y] of points) this.pixel(x, y, ink)
  }

  rect(x: number, y: number, width: number, height: number, ink: Ink) {
    for (let py = y; py < y + height; py++) for (let px = x; px < x + width; px++) this.pixel(px, py, ink)
  }

  clear(x: number, y: number) {
    this.pixels.delete(y * SIZE + x)
  }

  /** Straight or diagonal 1 px line (Bresenham), endpoints included. */
  line(x0: number, y0: number, x1: number, y1: number, ink: Ink) {
    const dx = Math.abs(x1 - x0)
    const sx = x0 < x1 ? 1 : -1
    const dy = -Math.abs(y1 - y0)
    const sy = y0 < y1 ? 1 : -1
    let error = dx + dy
    for (;;) {
      this.pixel(x0, y0, ink)
      if (x0 === x1 && y0 === y1) break
      const twice = 2 * error
      if (twice >= dy) {
        error += dy
        x0 += sx
      }
      if (twice <= dx) {
        error += dx
        y0 += sy
      }
    }
  }

  /**
   * Stamp character art. Each character is looked up in `legend`; `.` and spaces are
   * transparent. Rows start at (x, y).
   */
  stamp(x: number, y: number, rows: readonly string[], legend: Record<string, Ink>) {
    rows.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const ch = row[dx]!
        if (ch === '.' || ch === ' ') continue
        const ink = legend[ch]
        if (ink === undefined) throw new Error(`no ink for '${ch}'`)
        this.pixel(x + dx, y + dy, ink)
      }
    })
  }

  /** Row-run paths, one per colour, in first-painted order. */
  paths(): SpritePath[] {
    const byColor = new Map<string, string[]>()
    for (let y = 0; y < SIZE; y++) {
      let x = 0
      while (x < SIZE) {
        const fill = this.pixels.get(y * SIZE + x)
        if (!fill) {
          x++
          continue
        }
        let run = 1
        while (x + run < SIZE && this.pixels.get(y * SIZE + x + run) === fill) run++
        const commands = byColor.get(fill) ?? []
        commands.push(`M${x} ${y}h${run}v1h-${run}z`)
        byColor.set(fill, commands)
        x += run
      }
    }
    return [...byColor].map(([fill, commands]) => ({ fill, d: commands.join('') }))
  }
}

/** Legend for the shared body art. */
const bodyLegend: Record<string, Ink> = {
  o: 'outline',
  d: 'furDark',
  f: 'fur',
  l: 'furLight',
  c: 'cream',
  m: 'mask',
  p: 'earInner',
}

// prettier-ignore
const tailArt = [
  '.oo....',
  'oddo...',
  'olllo..',
  'odddo..',
  'ollllo.',
  '.oddddo',
  '..olllo',
  '...oooo',
]

// prettier-ignore
const bodyArt = [
  '........................', //  0
  '...ooo............ooo...', //  1
  '..odppo..........oppdo..', //  2
  '..odppfoooooooooofppdo..', //  3
  '..odpffffffddffffffpdo..', //  4
  '..offffffffddffffffffo..', //  5
  '..offllllffddffllllffo..', //  6
  '..offmmmmmffffmmmmmffo..', //  7
  '..ofmmmmmmffffmmmmmmfo..', //  8
  '..ofmmmmmmccccmmmmmmfo..', //  9
  '..ofmmmmmccccccmmmmmfo..', // 10
  '..olllllcccccccclllllo..', // 11
  '..olllllcccccccclllllo..', // 12
  '...olllllcccccclllllo...', // 13
  '....ollllccccccllllo....', // 14
  '.....oooooooooooooo.....', // 15
  '......offllllllffo......', // 16
  '.....offfllllllfffo.....', // 17
  '.....offfllllllfffo.....', // 18
  '.....offfllllllfffo.....', // 19
  '.....offffffffffffo.....', // 20
  '.....ollloooooolllo.....', // 21
  '.....ooooo....ooooo.....', // 22
  '........................', // 23
]

function drawBody(r: Raster) {
  r.stamp(0, 13, tailArt, bodyLegend)
  r.stamp(0, 0, bodyArt, bodyLegend)
  // Little paws resting on the tummy.
  paw(r, 6, 17)
  paw(r, 16, 17)
}

/** A 2 × 2 light paw with a dark rim on its outer bottom. */
function paw(r: Raster, x: number, y: number) {
  r.rect(x, y, 2, 2, 'furLight')
  r.rect(x, y + 2, 2, 1, 'outline')
  r.pixel(x - 1, y, 'outline')
  r.pixel(x - 1, y + 1, 'outline')
  r.pixel(x + 2, y, 'outline')
  r.pixel(x + 2, y + 1, 'outline')
}

/** Left eye top-left corner is (6,8); the right eye mirrors it at (16,8). The nose is at (11,10). */
function drawFace(r: Raster, mood: Mood) {
  const eyes = [6, 16] as const
  r.rect(11, 10, 2, 1, 'outline')

  if (mood === 'happy') {
    for (const x of eyes) {
      r.rect(x, 8, 2, 3, 'eye')
      r.pixel(x, 8, 'shine')
    }
    // A wide little "u" smile, one row clear of the nose.
    r.pixels_([[10, 12], [11, 13], [12, 13], [13, 12]], 'outline')
    blush(r)
  } else if (mood === 'sleepy') {
    // Closed, content eyes: a soft downward curve, and a small calm mouth.
    for (const x of eyes) r.pixels_([[x - 1, 9], [x, 10], [x + 1, 10], [x + 2, 9]], 'eye')
    r.pixels_([[11, 12], [12, 12]], 'outline')
    blush(r)
  } else if (mood === 'alert') {
    // Wide open eyes with a double sparkle, a little "o" mouth and a raised paw.
    for (const x of eyes) {
      r.rect(x - 1, 7, 3, 4, 'eye')
      r.pixel(x - 1, 7, 'shine')
      r.pixel(x + 1, 9, 'shine')
    }
    r.rect(11, 12, 2, 2, 'outline')
    // Paw raised high beside the head, like a hand up with a question.
    r.stamp(0, 1, ['.ooo.', 'olllo', 'olplo', 'olllo', '.ofo.', '.ofo.', '.ofo.', '.ofo.', '.ofo.', '..o..'], bodyLegend)
  } else {
    // Worried: brows lifted in the middle, eyes drooping outward, a frown and a sweat drop.
    for (const x of eyes) {
      r.rect(x, 8, 2, 3, 'eye')
      const outer = x < 12 ? x : x + 1
      const inner = x < 12 ? x + 1 : x
      r.pixel(outer, 8, 'mask')
      r.pixel(inner, 9, 'shine')
    }
    r.pixels_([[5, 6], [6, 6], [7, 6], [8, 5]], 'outline')
    r.pixels_([[18, 6], [17, 6], [16, 6], [15, 5]], 'outline')
    r.pixels_([[10, 13], [11, 12], [12, 12], [13, 13]], 'outline')
    r.pixels_([[20, 7], [20, 8], [21, 8]], 'sweat')
  }
}

function blush(r: Raster) {
  r.rect(4, 11, 2, 1, 'blush')
  r.rect(18, 11, 2, 1, 'blush')
}

type JobPainter = (r: Raster, spec: RaccoonSpec) => void

const legendFor = (spec: RaccoonSpec, extra: Record<string, Ink> = {}): Record<string, Ink> => ({
  o: 'outline',
  A: spec.accent,
  a: spec.accentDark,
  w: 'wood',
  W: 'woodDark',
  v: 'woodLight',
  m: 'metal',
  M: 'metalDark',
  n: 'metalLight',
  b: 'brass',
  B: 'brassDark',
  p: 'paper',
  P: 'paperShade',
  i: 'ink',
  g: 'glass',
  G: 'glassShade',
  l: 'furLight',
  L: 'leaf',
  K: 'leafDark',
  y: 'glow',
  Y: 'glowLight',
  r: 'mushroom',
  c: 'cream',
  u: 'water',
  x: 'white',
  ...extra,
})

// ---------------------------------------------------------------- dev crew

const paintScout: JobPainter = (r, spec) => {
  const k = legendFor(spec)
  // Pith helmet: tall rounded dome, dark band, wide brim.
  r.stamp(2, 0, [
    '.......oooooo.......',
    '.....ooAAAAnAoo.....',
    '....oAAAAAAAAAAo....',
    '....oaaaaaaaaaao....',
    'ooooAAAAAAAAAAAAoooo',
    '.oaaaaaaaaaaaaaaaao.',
  ], { ...k, n: '#a3b170' })
  // Telescoping brass spyglass held out to the right: three stepped segments, dark rings, glass lens.
  r.stamp(11, 13, [
    '.........oooo',
    '.........obnG',
    '.....oooooYbg',
    'oooooobbobbbg',
    'obbboBBBoBBBg',
    'ooooooooooooo',
  ], { ...k, n: 'glowLight', Y: 'brassDark', G: 'glass' })
  paw(r, 13, 18)
  paw(r, 19, 18)
}

const paintBuilder: JobPainter = (r, spec) => {
  const k = legendFor(spec)
  // Acorn-cap hard hat: scaly cap with a stem and a light rim.
  r.stamp(2, 0, [
    '........oWWo........',
    '.....oooAaAaooo.....',
    '...oaAaAaAaAaAaAo...',
    '..oAaAaAaAaAaAaAao..',
    '.ovvvvvvvvvvvvvvvvo.',
    '..oooooooooooooooo..',
  ], k)
  // Big claw hammer held up on the right.
  r.stamp(16, 4, [
    'oooooooo',
    'oMmmmmno',
    'oMMMMMmo',
    '.oo.oooo',
    '....oWo.',
    '....oWo.',
    '....oWo.',
    '....oWo.',
    '....oWo.',
    '....oWo.',
    '....oWo.',
    '....oWo.',
    '....oWo.',
    '.....o..',
  ], k)
  r.pixel(16, 7, 'outline')
  paw(r, 20, 14)
}

const paintTester: JobPainter = (r, spec) => {
  const k = legendFor(spec)
  // Big magnifying glass to the right: thick rim, glass with glare, handle to the paw.
  r.stamp(14, 6, [
    '...ooooo..',
    '..oAAAAAo.',
    '.oAggggGAo',
    'oAgYYgggGA',
    'oAgYgggggA',
    'oAgggggggA',
    'oAGgggggGA',
    '.oAGgggGAo',
    '..oAAAAAo.',
    '...oaaao..',
    '...oWWo...',
    '..oWWo....',
    '..oWo.....',
  ], k)
  for (let y = 9; y <= 12; y++) r.pixel(23, y, spec.accentDark)
  paw(r, 15, 17)
}

const paintScribe: JobPainter = (r, spec) => {
  const k = legendFor(spec)
  // Tall plume quill rising past the head on the right.
  r.stamp(17, 0, [
    '.....oo',
    '....oAo',
    '...oAAo',
    '..oAaAo',
    '..oAaAo',
    '.oAaAo.',
    '.oAaAo.',
    'oAaAo..',
    'oAaAo..',
    'oaAo...',
    'oaAo...',
    '.oWo...',
    '.oWo...',
    '.oWo...',
    '.oWo...',
    '.oWo...',
    '.oio...',
    '..o....',
  ], k)
  // Scroll held in front: cream sheet with rolled ends and writing.
  r.stamp(3, 16, [
    'oo..........oo',
    'oPoooooooooPPo',
    'oPppppppppppPo',
    'oPpiipiiippPPo',
    'oPppppppppppPo',
    'oPoooooooooPPo',
    'oo..........oo',
  ], k)
  paw(r, 3, 17)
  paw(r, 17, 16)
}

const paintCartographer: JobPainter = (r, spec) => {
  const k = legendFor(spec, { S: spec.accentDark, R: '#b2453a', u: 'water' })
  // A wide, folded map held open in both paws: three panels, rivers, a route and an X.
  r.stamp(1, 14, [
    'oooooooooooooooooooooo',
    'opppPpuupPpppPpppppPpo',
    'opSSPpuupPRpPPpSSppPpo',
    'opSSPpppuPpRpPpSSSpPpo',
    'oppPPppppPupRPpppppPpo',
    'opppPpSSpPuupPRpRpRPpo',
    'oppSPpSSpPpupPpppRppPo',
    'oppppPpppPpppPppRpRpPo',
    'oooooooooooooooooooooo',
  ], k)
  // Brass compass clipped to the corner.
  r.stamp(18, 10, [
    '.ooo.',
    'obnbo',
    'onRno',
    'obnbo',
    '.ooo.',
  ], k)
  paw(r, 1, 15)
  paw(r, 21, 15)
}

const paintReviewer: JobPainter = (r, spec) => {
  const k = legendFor(spec, { R: '#d9c08a' })
  // Big round spectacles around both eyes (light brass rims read on the dark mask).
  const rim = ['.RRRR.', 'R....R', 'R....R', 'R....R', '.RRRR.']
  r.stamp(4, 7, rim, k)
  r.stamp(14, 7, rim, k)
  r.rect(10, 8, 4, 1, '#d9c08a')
  // Clipboard on the right with written lines under a steel clip.
  r.stamp(15, 12, [
    '...ooo...',
    'oooMnMooo',
    'owwwwwwwo',
    'owppppppo',
    'owpiipppo',
    'owppppppo',
    'owpiiippo',
    'owppppppo',
    'owpiipppo',
    'owwwwwwwo',
    'ooooooooo',
  ], k)
  paw(r, 14, 18)
}

const paintDebugger: JobPainter = (r, spec) => {
  const k = legendFor(spec, { N: '#efe7d8', R: '#b2453a', E: '#231811' })
  // Bug net held high: dark hoop, pale mesh, a gold beetle caught inside, long handle.
  r.stamp(14, 0, [
    '...aaaaa..',
    '..aN.N.Na.',
    '.aN.N.N.Na',
    '.a.N.N.N.a',
    '.aN.NE.N.a',
    '.a.NEbBE.a',
    '.aN.bBb.Na',
    '..aNE.ENa.',
    '...aaaaa..',
    '....oWo...',
    '...oWo....',
    '...oWo....',
    '..oWo.....',
    '..oWo.....',
    '.oWo......',
    '.oWo......',
  ], k)
  for (let y = 3; y <= 5; y++) r.pixel(23, y, spec.accentDark)
  paw(r, 15, 15)
}

const paintPlanner: JobPainter = (r, spec) => {
  const k = legendFor(spec, { T: 'leafDark' })
  // Checklist board on an easel at the left: two big ticks on a framed sheet.
  r.stamp(0, 11, [
    'ooooooooo',
    'oApppppAo',
    'oApppTpAo',
    'oATpTppAo',
    'oApTpppAo',
    'oApppTpAo',
    'oATpTppAo',
    'oApTpppAo',
    'oAAAAAAAo',
    'ooWoooWoo',
    '.oWo.oWo.',
    'oWo...oWo',
    'oo.....oo',
  ], k)
  // Pencil tucked behind the right ear.
  r.stamp(19, 0, ['oo...', 'oyo..', '.oAo.', '..oAo', '...oo'], k)
  paw(r, 8, 15)
}

const paintArchivist: JobPainter = (r, spec) => {
  const k = legendFor(spec, { s: '#93a684', S: '#596d4f', h: '#bf9858', H: '#7d5d2e' })
  // A stack of books hugged in front, three spines with page edges.
  r.stamp(4, 14, [
    '..oooooooooooo..',
    '..oAAAAAAAAApo..',
    '..oaaaaxaaaaPo..',
    '.oooooooooooooo.',
    '.ossssssssssspo.',
    '.oSSSSSxSSSSSPo.',
    'oooooooooooooooo',
    'ohhhhhhhhhhhhhpo',
    'oHHHxHHHHHHHHHPo',
    'oooooooooooooooo',
  ], k)
  paw(r, 4, 17)
  paw(r, 18, 17)
}

const paintMessenger: JobPainter = (r, spec) => {
  const k = legendFor(spec, { s: '#b2453a' })
  // Peaked messenger cap.
  r.stamp(5, 1, [
    '...oooooooo...',
    '..oAAAAAAAAo..',
    '.oAAAAAAAAAAo.',
    'ooaaaaaaaaaaaoooo',
    '...........oaaao',
  ], k)
  // Strap across the chest and the satchel at the hip.
  r.line(7, 16, 15, 20, spec.accentDark)
  r.stamp(13, 17, [
    'ooooooooo',
    'owwwwwwwo',
    'owwwwwwwo',
    'oWWWvWWWo',
    'owwwwwwwo',
    'ooooooooo',
  ], k)
  // Sealed envelope held out in the left paw.
  r.stamp(0, 12, [
    'oooooooo',
    'oPppppPo',
    'opPppPpo',
    'oppssppo',
    'oppppppo',
    'oooooooo',
  ], k)
  paw(r, 5, 17)
}

// ---------------------------------------------------------------- woodland

const paintForager: JobPainter = (r, spec) => {
  const k = legendFor(spec, { r: 'mushroom', c: 'cream' })
  // Woven basket on the left arm, red-capped mushrooms with cream spots poking out.
  r.stamp(0, 10, [
    '..oooooo..',
    '.ow....wo.',
    '.ow....wo.',
    'oorrcorroo',
    'orcrrorcro',
    'orrrrorrro',
    'ooccoocco.',
    'owvwvwvwvo',
    'owwwwwwwwo',
    'owvwvwvwvo',
    'oWwwwwwwWo',
    '.oWWWWWWo.',
    '..oooooo..',
  ], k)
  paw(r, 8, 17)
}

const paintWoodcutter: JobPainter = (r, spec) => {
  const k = legendFor(spec)
  // Plaid scarf (accent checks) around the neck, one end hanging down.
  r.stamp(4, 14, [
    'oooooooooooooooo',
    'oAaAaAaAaAaAaAao',
    'oaAaAaAaAaAaAaAo',
    'ooooAaooooooooo.',
    '...oaAo.........',
    '...oAao.........',
    '...oaAo.........',
    '...oooo.........',
  ], k)
  // Axe on the right: long handle, big steel bit with a bright edge.
  r.stamp(17, 2, [
    '.ooo...',
    'oWWoooo',
    'oWoMmno',
    'oWoMmnn',
    'oWoMmnn',
    'oWoMmno',
    'oWoooo.',
    'oWo....',
    'oWo....',
    'oWo....',
    'oWo....',
    'oWo....',
    'oWo....',
    'oWo....',
    'oWo....',
    'oWo....',
    '.o.....',
  ], k)
  paw(r, 17, 14)
}

const paintBeekeeper: JobPainter = (r, spec) => {
  const k = legendFor(spec, { V: '#ece4d4' })
  // Wide straw hat with a mesh veil falling to the shoulders at both sides.
  r.stamp(0, 0, [
    '.......oooooooooo.......',
    '......oAAAAAAAAAAo......',
    '......oaaaaaaaaaao......',
    'oooooooooooooooooooooooo',
    'oAAAAAAAAAAAAAAAAAAAAAAo',
    '.oooooooooooooooooooooo.',
  ], k)
  for (let y = 6; y <= 13; y++) {
    r.pixel(1, y, y % 2 === 0 ? '#ece4d4' : 'outline')
    r.pixel(22, y, y % 2 === 0 ? '#ece4d4' : 'outline')
  }
  // Round honey pot hugged in front, honey welling over the rim, plus a little bee.
  r.stamp(7, 14, [
    '..oooooo..',
    '..oyyyyo..',
    '.ooAyAAoo.',
    'oAAAyAAAao',
    'oAAAAAAAao',
    'oAPPPPPAao',
    'oaAAAAAaao',
    '.oaaaaaao.',
    '..oooooo..',
  ], { ...k, P: 'paper' })
  r.stamp(18, 15, ['.xx.', 'oyoy', '.oo.'], { o: 'outline', y: 'glow', x: 'white' })
  paw(r, 5, 17)
  paw(r, 17, 17)
}

const paintBaker: JobPainter = (r, spec) => {
  const k = legendFor(spec, { x: 'white', P: 'paperShade' })
  // Tall puffy toque with a rose-clay band.
  r.stamp(5, 0, [
    '.ooo..oo..ooo.',
    'oxxxooxxooxxxo',
    'oxxxxPxxPxxxxo',
    'oxxxxPxxPxxxxo',
    '.oxxxPxxPxxxo.',
    '.oAAAAAAAAAAo.',
  ], k)
  // Round bread loaf with scored crust held to the right.
  r.stamp(13, 14, [
    '...oooooo...',
    '.oovvvvvvoo.',
    'ovvvcvvcvvvo',
    'owvvvcvvcvvo',
    'owwwvvcvvvwo',
    'oWwwwwwwwwWo',
    '.oWWWWWWWWo.',
    '..oooooooo..',
  ], { ...k, v: 'bread', w: 'breadDark', W: 'woodDark', c: 'paperShade' })
  paw(r, 13, 18)
}

const paintFisher: JobPainter = (r, spec) => {
  const k = legendFor(spec, { F: '#9db6b0', f: '#5f8681', E: '#231811' })
  // Bucket hat with a droopy brim.
  r.stamp(3, 0, [
    '.....oooooooo.....',
    '....oAAAAAAAAo....',
    '...oAAAAAAAAAAo...',
    '..oaaaaaaaaaaaao..',
    'ooAAAAAAAAAAAAAAoo',
    'oAAoooooooooooAAAo',
    'oo..............oo',
  ], k)
  // Rod over the left shoulder.
  r.line(4, 16, 1, 5, 'woodDark')
  r.pixel(0, 5, 'woodDark')
  r.line(0, 6, 0, 11, 'paperShade')
  paw(r, 3, 16)
  // A fresh catch held up by the tail in the right paw.
  r.stamp(15, 13, [
    'oo..oooo.',
    'ofooFFFFo',
    '.ofFFFFEFo',
    'ofooFffFo.',
    'oo..oooo..',
  ], k)
  r.pixel(23, 15, 'outline')
  paw(r, 15, 17)
}

const paintGardener: JobPainter = (r, spec) => {
  const k = legendFor(spec)
  // A sprout growing from the top of the head.
  r.stamp(8, 0, [
    'ooo..ooo',
    'oLLooKLo',
    '.oLLKLo.',
    '..ooKo..',
    '....o...',
  ], k)
  r.pixel(12, 3, 'leafDark')
  // Watering can on the right, spout up and out, two drops falling.
  r.stamp(14, 11, [
    '.....ooo..o',
    '....oAAAo.oo',
    '...oAo.oAoAo',
    'oooooooooAo.',
    'oAAAAAAAoAo.',
    'oAxAAAAAAAo.',
    'oAAAAAAAAo..',
    'oaaaaaaaao..',
    'oaaaaaaaao..',
    '.oooooooo...',
  ], { ...k, x: 'white' })
  r.pixels_([[23, 9], [22, 8]], 'outline')
  r.pixel(23, 8, 'water')
  r.pixel(23, 7, 'water')
  paw(r, 13, 16)
}

const paintPotter: JobPainter = (r, spec) => {
  const k = legendFor(spec, { c: '#dda07e' })
  // Clay vase on a turning wheel, held with both paws; a clay smudge on the cheek.
  r.stamp(6, 14, [
    '..oAAaaAAo..',
    '...ooAAoo...',
    '....oAAo....',
    '..ooAAAAoo..',
    '.oAcAAAAAao.',
    '.oAcAAAAAao.',
    '.oaaaaaaaao.',
    '.oAAAAAAAao.',
    'oooooooooooo',
    'oMMMMMMMMMMo',
  ], k)
  paw(r, 5, 16)
  paw(r, 17, 16)
}

const paintKnitter: JobPainter = (r, spec) => {
  const k = legendFor(spec, { c: 'cream' })
  // Knitted pompom beanie with a ribbed band.
  r.stamp(4, 0, [
    '......oooo......',
    '.....occcco.....',
    '...ooooccoooo...',
    '..oAAAAAAAAAAo..',
    '.oAAAAAAAAAAAAo.',
    'oaAaAaAaAaAaAaAo',
  ], k)
  // Knitting needles crossed above a big yarn ball at the right, a strand trailing off.
  r.line(15, 12, 20, 17, 'woodLight')
  r.line(23, 12, 18, 17, 'woodLight')
  r.pixel(15, 12, spec.accentDark)
  r.pixel(23, 12, spec.accentDark)
  r.stamp(15, 15, [
    '..oooo..',
    '.oAAaAo.',
    'oAaAAaAo',
    'oAAaAAao',
    'oaAAaAAo',
    'oAaAAaAo',
    '.oaAAao.',
    '..oooo..',
  ], k)
  r.pixels_([[14, 21], [13, 22], [12, 22]], spec.accent)
  paw(r, 13, 17)
}

const paintLamplighter: JobPainter = (r, spec) => {
  const k = legendFor(spec)
  // Long pole along the left edge with a crook, a glowing lantern hanging beside the ear.
  r.line(0, 0, 0, 20, 'woodDark')
  r.rect(1, 0, 3, 1, 'woodDark')
  r.pixel(3, 1, 'outline')
  r.stamp(1, 2, [
    '.ooo.',
    'oaaao',
    'oYYyo',
    'oYyyo',
    'oyyyo',
    'oaaao',
    '.ooo.',
  ], k)
  paw(r, 1, 15)
}

const paintTeaBrewer: JobPainter = (r, spec) => {
  const k = legendFor(spec, { x: 'white', s: '#cfc4b4' })
  // Round kettle at the right: arched handle, lid knob, spout and a curl of steam.
  r.stamp(14, 10, [
    '..oooo....',
    '.o.oo.o...',
    '.o.oAo.o..',
    '.ooaaaoo..',
    'oAAAAAAAo.',
    'oAxAAAAAo.',
    'oAxAAAAAAo',
    'oAAAAAAAAo',
    'oaAAAAAAo.',
    '.oaaaaaao.',
    '..oooooo..',
  ], k)
  r.pixels_([[23, 13], [22, 14], [23, 12]], 'outline')
  r.pixels_([[22, 15], [23, 14]], spec.accent)
  r.pixels_([[22, 10], [23, 9], [22, 8]], '#bfb3a3')
  // Teacup in the left paw.
  r.stamp(0, 16, [
    'ooooooo.',
    'oxwwwxoo',
    'oxxxxxo.o',
    '.oxxxxoo',
    '..oooo..',
  ], { ...k, w: 'bread' })
  paw(r, 6, 17)
}

const painters: Record<RaccoonId, JobPainter> = {
  scout: paintScout,
  builder: paintBuilder,
  tester: paintTester,
  scribe: paintScribe,
  cartographer: paintCartographer,
  reviewer: paintReviewer,
  debugger: paintDebugger,
  planner: paintPlanner,
  archivist: paintArchivist,
  messenger: paintMessenger,
  forager: paintForager,
  woodcutter: paintWoodcutter,
  beekeeper: paintBeekeeper,
  baker: paintBaker,
  fisher: paintFisher,
  gardener: paintGardener,
  potter: paintPotter,
  knitter: paintKnitter,
  lamplighter: paintLamplighter,
  'tea-brewer': paintTeaBrewer,
}

const cache = new Map<string, SpritePath[]>()

export function isRaccoonId(id: unknown): id is RaccoonId {
  return typeof id === 'string' && raccoons.some((raccoon) => raccoon.id === id)
}

export function raccoonById(id: RaccoonId | string): RaccoonSpec {
  const raccoon = raccoons.find((candidate) => candidate.id === id)
  if (!raccoon) throw new RangeError(`Unknown raccoon: ${id}`)
  return raccoon
}

export function spritePaths(id: RaccoonId, mood: Mood = 'happy'): SpritePath[] {
  const spec = raccoonById(id)
  const key = `${spec.id}:${mood}`
  const cached = cache.get(key)
  if (cached) return cached
  const raster = new Raster()
  drawBody(raster)
  drawFace(raster, mood)
  painters[spec.id](raster, spec)
  const paths = raster.paths()
  cache.set(key, paths)
  return paths
}

export function spriteSvg(id: RaccoonId, mood: Mood = 'happy'): string {
  const paths = spritePaths(id, mood)
    .map(({ d, fill }) => `<path d="${d}" fill="${fill}"/>`)
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${spriteSize}" height="${spriteSize}" viewBox="${spriteViewBox}" shape-rendering="crispEdges">${paths}</svg>`
}
