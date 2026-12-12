import type { Phase } from './timeline'

// H2C, BV115SyBsE5C, 30 fps. Vertical image displacement of the #6
// tag. Rounded to neutral at each entry for continuous contact. Both
// approaches are normalised to full engagement in model coordinates.
const placeUp = [0, 32, 78, 122, 164, 175, 178, 181, 184, 186, 189] // 757–767
const placeDown = [189, 185, 181, 178, 175, 159, 113, 64, 16, 0] // 787–796
const takeUp = [0, 49, 92, 138, 171, 176] // 812–817
const takeDown = [176, 168, 161, 161, 153, 153, 153, 152, 152, 132, 83, 36, 4, 0] // 822–835

// Harmonic-mean tangents avoid oscillation across the latch dwell. A
// zero slope at either end makes the joins to the stationary poses C1.
function tangent(points: number[], i: number) {
  if (i === 0 || i === points.length - 1) return 0
  const left = points[i] - points[i - 1]
  const right = points[i + 1] - points[i]
  return left * right <= 0 ? 0 : (2 * left * right) / (left + right)
}

export function bankRatio(phase: Phase, hotend: number, progress: number, fallback: number): number {
  if (phase !== 'liftBank' && phase !== 'lowerBank') return fallback
  // A cartridge rides on the head during the first ascent and last
  // descent. The other two strokes occur with an empty heating seat.
  const points = phase === 'liftBank' ? (hotend < 0 ? takeUp : placeUp) : hotend < 0 ? placeDown : takeDown
  const last = points.length - 1
  const x = Math.max(0, Math.min(1, progress)) * last
  const i = Math.min(last - 1, Math.floor(x))
  const t = x - i,
    u = 1 - t
  const y =
    points[i] * u * u * (1 + 2 * t) +
    points[i + 1] * t * t * (1 + 2 * u) +
    tangent(points, i) * t * u * u -
    tangent(points, i + 1) * u * t * t
  return Math.max(0, Math.min(1, y / Math.max(points[0], points[last])))
}
