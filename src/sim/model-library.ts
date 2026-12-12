import { compose, intersect, mono, offset, oval, radial, rect, shape, subtract, union } from './slice-geometry'
import type { Region, Section, XY } from './slice-geometry'

const blank = rect(-10, -10, 10, 10)
const zGlyph = shape([
  [-5, 6],
  [5, 6],
  [5, 4],
  [-2.2, -3.8],
  [5, -3.8],
  [5, -6],
  [-5, -6],
  [-5, -4],
  [2.2, 3.8],
  [-5, 3.8],
])

export function xyz(z: number): Section {
  if (z >= 18.75) return mono(subtract(blank, zGlyph))
  if (z < 4 || z > 16) return mono(blank)
  const dx = Math.abs(z - 10) * 0.67
  const dy = Math.max(0, z - 9.7) * 0.65
  const yHalf = dy ? 1.23 : 1.06
  return mono(
    subtract(
      blank,
      rect(dx - 1.27, -11, dx + 1.27, -8.75),
      rect(-dx - 1.27, -11, -dx + 1.27, -8.75),
      rect(-11, dy - yHalf, -8.75, dy + yHalf),
      rect(-11, -dy - yHalf, -8.75, -dy + yHalf)
    )
  )
}

export function vase(z: number): Section {
  const t = z / 60
  const profile = 13.5 + 5.2 * Math.sin(2 * Math.PI * t) + 2.4 * t
  const section = radial((a) => {
    const r = profile + 1.3 * Math.cos(12 * a - 7 * Math.PI * t)
    return [r * Math.cos(a), r * Math.sin(a)]
  }, 120)
  // Open lip, two nested extrusion lines per side, solid base.
  return mono(z <= 1.2 ? section : subtract(section, offset(section, -0.89)), 2)
}

/** Four independent spans intersect uprights of increasing height. */
export function bridge(z: number): Section {
  if (z <= 1.2) return mono(rect(-30, -5, 30, 5), 1)
  let x = -30
  const parts: Region[] = []
  for (let i = 0; i < 4; i++) {
    const top = 6 + 3 * i,
      span = 5 * (i + 1)
    if (z <= top) parts.push(rect(x, -5, x + 2, 5))
    if (z > top - 1.2 && z <= top) parts.push(rect(x + 2, -5, x + 2 + span, 5))
    x += span + 2
  }
  parts.push(rect(x, -5, x + 2, 5))
  return mono(union(...parts), 1)
}

function ellipsoid(z: number, x: number, y: number, center: number, rx: number, ry: number, rz: number) {
  const k = Math.sqrt(Math.max(0, 1 - ((z - center) / rz) ** 2))
  return oval(x, y, rx * k, ry * k)
}

export function penguin(z: number): Section {
  const torso = ellipsoid(z, 0, 0.35, 15, 14.7, 12.2, 15.6)
  const head = ellipsoid(z, 0, -0.55, 27.8, 13.8, 11.8, 12.2)
  const base = union(torso, head)
  const s = [-1, 1]
  const flippers = s.map((i) => ellipsoid(z, i * (14.4 - (z - 13) * 0.22), 0, 13.9, 2.75, 5.2, 8.4))
  const suit = union(base, ...flippers)
  const belly = ellipsoid(z, 0, -8.6, 12.7, 9.8, 6, 10.4)
  const mask = s.map((i) => ellipsoid(z, 5.1 * i, -8.4, 27.2, 6.6, 5.7, 7.4))
  const white = intersect(base, union(belly, ...mask))
  const eyes = s.map((i) => ellipsoid(z, 5.9 * i, -10.42, 28.8, 1.48, 1.74, 1.88))
  const feet = s.map((i) => ellipsoid(z, 6.1 * i, -6.2, 1.1, 5.2, 6.4, 2.9))
  const beak = ellipsoid(z, 0, -12.1, 25.9, 3.4, 3.4, 1.8)
  const band = z > 18.9 && z < 22.3 ? subtract(offset(base, 1.1), offset(base, -0.85)) : []
  const drape = z > 10 && z < 21.3 ? intersect(offset(base, 0.95), oval(6.2 + (19 - z) * 0.19, -10, 2.18, 4.4)) : []
  return compose([0, union(beak, ...feet)], [2, union(band, drape)], [3, union(...eyes)], [1, white], [3, suit])
}

const polar = (a: number, r: number): XY => [r * Math.cos(a), r * Math.sin(a)]

// Bottom-to-top seven-segment glyphs, built as solids so slicing does not
// depend on installed fonts or SVG rasterisation.
function raisedNumber(x: number, y: number, digit: number): Region {
  const lit = ['bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abcdfg'][digit - 1]
  const stroke = 0.77
  const bars = Array.from(lit, (code) => {
    const horizontal = 'agd'.indexOf(code)
    if (horizontal >= 0) {
      const cy = y + (1 - horizontal) * 4.65
      return rect(x - 3.68, cy - stroke, x + 3.68, cy + stroke)
    }
    const cx = x + (digit === 1 ? 0 : 'bc'.includes(code) ? 3 : -3)
    const cy = y + ('bf'.includes(code) ? 2.325 : -2.325)
    return rect(cx - stroke, cy - 2.92, cx + stroke, cy + 2.92)
  })
  if (digit === 1) {
    bars.push(
      rect(x - 2.7, y - 5.4, x + 2.7, y - 3.86),
      shape([
        [x, y + 5.25],
        [x - 2.8, y + 3.6],
        [x - 2.8, y + 1.89],
        [x, y + 3.3],
      ])
    )
  }
  return union(...bars)
}

function colorChip(slot: number,count=9) {
  const angle = Math.PI / 2 - (slot * 2 * Math.PI) / count
  const radius = 1.7
  const arc = (r: number) => {
    // A constant linear clearance leaves room for the TPU at both radii.
    const half = Math.PI / count - Math.asin((1.25 + radius) / r)
    return Array.from({ length: 13 }, (_, i) => polar(angle + half * (i / 6 - 1), r))
  }
  const base = offset(shape([...arc(49 - radius), ...arc(19 + radius).reverse()]), radius, true)
  const [hx, hy] = polar(angle, 23.35)
  const plate = subtract(base, oval(hx, hy, 2.12))
  const [x, y] = polar(angle, 34.4)
  const number = raisedNumber(x, y, slot + 1)
  const steps = Array.from({ length: 4 }, (_, j) => {
    const a = angle + (j - 1.5) * 0.104
    return shape([polar(a - 0.026, 41.8), polar(a + 0.026, 41.8), polar(a + 0.026, 46.1), polar(a - 0.026, 46.1)])
  })
  return { slot, plate, number, steps }
}

const chips:Partial<Record<number,ReturnType<typeof colorChip>[]>>={}
export function spectrum(z: number,count=9): Section {
  const ring=chips[count]??=Array.from({length:count},(_,k)=>colorChip(k,count))
  return ring.map(({ slot, plate, number, steps }) => ({
    slot,
    area: z < 1.8 ? plate : [...number, ...steps.flatMap((step, j) => (z < 2 + 0.2 * j ? step : []))],
  }))
}

// Each cubic begins where the previous one ended. All outlines are in the
// build-plate XY plane, sampled at the same vertices on every relief level.
type Cubic = [number, number, number, number, number, number]
function outline(start: XY, ...segments: Cubic[]): Region {
  const points = [start]
  for (const [ax, ay, bx, by, x, y] of segments) {
    const [px, py] = points.at(-1)!
    for (let i = 1; i <= 10; ++i) {
      const t = i / 10,
        u = 1 - t
      points.push([
        u * u * u * px + 3 * t * u * u * ax + 3 * t * t * u * bx + t * t * t * x,
        u * u * u * py + 3 * t * u * u * ay + 3 * t * t * u * by + t * t * t * y,
      ])
    }
  }
  return shape(points)
}

function koiLayers() {
  const disk = oval(0, 0, 40)
  const band = subtract(oval(0, 0, 38.4), oval(0, 0, 36.92))
  const water = oval(0, 0, 35.7)
  const ripple = (x: number, y: number, r: number) => subtract(oval(x, y, r), oval(x, y, r - 1.4))
  const eddies = intersect(
    water,
    union(
      ripple(18, 14, 14),
      ripple(18, 14, 18),
      ripple(-20, -20, 11.6),
      ripple(-20, -20, 15.5),
      outline([-11, -22], [-2, -27, 4, -13, 14, -21], [6, -18, -3, -30, -11, -22])
    )
  )
  const bubbles = union(
    oval(22, -0.8, 1.5),
    oval(26.2, 1.3, 1),
    oval(-1, -26.4, 1.5),
    oval(-5, -28.8, 1.15),
    oval(-23.4, 21.6, 1.5),
    oval(-19.9, 25.4, 1.12)
  )
  const pad = subtract(
    oval(-20, -20, 8.3, 6.8),
    shape([
      [-20, -20],
      [-13, -13],
      [-9, -19],
    ])
  )
  const flower = radial((a) => {
    const r = 7.7 + 1.9 * Math.cos(7 * a + Math.PI / 2)
    return [18 + r * Math.cos(a), 14 + r * Math.sin(a)]
  }, 84)
  const petals = radial((a) => {
    const r = 4.05 + 0.72 * Math.cos(7 * a - Math.PI / 2)
    return [18 + r * Math.cos(a), 14 + r * Math.sin(a)]
  }, 70)
  const heart = oval(18, 14, 2.1)
  const bud = union(
    outline([-20, -23], [-24, -21, -24, -18, -20, -15], [-16, -18, -16, -21, -20, -23]),
    outline([-20, -23], [-24, -24, -26, -21, -26, -18], [-21, -19, -20, -20, -20, -23]),
    outline([-20, -23], [-16, -24, -14, -21, -14, -18], [-19, -19, -20, -20, -20, -23])
  )
  const fins = union(
    outline([-18, 14], [-26, 15, -32, 9, -31, 1], [-29, 5, -20, 3, -16, 8]),
    outline([-3, 10], [3, 12, 12, 8, 10, -1], [8, 2, 1, 0, -5, 4]),
    outline(
      [7, -12],
      [14, -8, 19, -14, 30, -7],
      [29, -14, 23, -18, 17, -18],
      [21, -21, 19, -27, 15, -31],
      [14, -22, 8, -22, 6, -16]
    )
  )
  const fish = outline(
    [-4, 25],
    [-11, 28, -21, 20, -22, 8],
    [-24, -5, -16, -13, -3, -15],
    [2, -16, 5, -16, 9, -19],
    [12, -19, 14, -15, 9, -12],
    [-1, -7, -5, -5, -2, 5],
    [0, 12, 8, 19, -4, 25]
  )
  const eyes = union(oval(-14.2, 20.28, 2.1), oval(0.35, 17.6, 2.1))
  const pupils = union(oval(-13.85, 20.69, 0.76), oval(0.66, 17.97, 0.76))
  const crest = oval(-6.6, 18.3, 4.25)
  const red = union(crest, oval(-14.6, 4, 4, 3.6), oval(0.1, -11.7, 3.1, 2))
  const scales = union(
    outline([-22, 12], [-17, 16, -9, 9, -3, 13], [1, 9, -5, 3, -10, 5], [-15, 4, -17, 9, -22, 7]),
    outline([-23, 2], [-16, 7, -12, -3, -4, 0], [-4, -7, -15, -6, -12, -15], [-18, -13, -24, -5, -23, 2]),
    oval(7.4, -14.4, 3.7, 3.2),
    outline([10, -16], [15, -13, 23, -17, 26, -12], [21, -19, 15, -18, 10, -16])
  )
  const gills = union(
    outline([-20, 14], [-16, 12, -13, 11, -10, 11], [-13, 9, -18, 10, -20, 14]),
    outline([1.5, 13], [-0.8, 11, -2.5, 10, -5, 10], [-2, 8, 1, 9, 1.5, 13])
  )
  const sparkle = (x: number, y: number, r: number) =>
    shape(
      Array.from({ length: 8 }, (_, k) => {
        const [dx, dy] = polar((k * Math.PI) / 4, k % 2 === 0 ? r : r * 0.45)
        return [x + dx, y + 1.1 * dy] as XY
      })
    )
  const glints = union(sparkle(1.4, 29, 3.6), sparkle(-6.9, 31, 2.1))
  const rays = union(
    outline([-20, 10], [-24, 11, -27, 8, -29, 5], [-25, 7, -24, 9, -20, 8]),
    outline([-2, 7], [2, 9, 6, 7, 8, 4], [3, 6, 3, 6, -2, 5]),
    outline([12, -17], [17, -20, 19, -24, 16, -28], [16, -24, 15, -22, 11, -19])
  )
  const arc = (x: number, y: number) =>
    outline([x - 2, y], [x - 2, y - 4, x + 2, y - 4, x + 2, y], [x + 0.4, y - 1.8, x - 0.4, y - 1.8, x - 2, y])
  const markings = intersect(union(arc(-17, 1), arc(-12, 0.2), arc(-14, -3), arc(-9, -3.1), arc(-16, -6.3)), scales)
  const outlineInk = offset(union(fish, fins), 1.15, true)
  // Build from the crest down. Each lower section includes the full relief
  // directly above it, so every colour island starts on solid material.
  const carp: [number, Region][] = [
    [1, pupils],
    [3, eyes],
    [4, intersect(red, fish)],
    [3, gills],
    [1, markings],
    [0, intersect(union(scales, rays), union(fish, fins))],
    [1, fish],
    [5, fins],
  ]
  const lotus: [number, Region][] = [
    [5, heart],
    [1, petals],
    [8, flower],
  ]
  const top = compose([4, crest], [5, heart])
  const details: [number, Region][] = [...carp, ...lotus, [8, bud]]
  const raised: [number, Region][] = [...details, [2, pad], [3, outlineInk], [5, band], [1, union(bubbles, glints)]]
  const relief = compose(...details)
  const edge = compose(...raised)
  const surface = compose(...raised, [2, eddies], [6, water], [3, disk])
  return { base: mono(disk, 3), surface, edge, relief, top }
}

let badge: ReturnType<typeof koiLayers> | undefined
export function koi(z: number): Section {
  badge ??= koiLayers()
  return z < 0.72 ? badge.base : z < 1.92 ? badge.surface : z < 2.36 ? badge.edge : z < 3.08 ? badge.relief : badge.top
}
