import { compose, intersect, mono, offset, oval, radial, rect, shape, subtract, union } from './slice-geometry'
import type { Region, Section } from './slice-geometry'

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
