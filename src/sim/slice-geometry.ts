// Distances at the API boundary are millimetres. Quantise boolean operations to 1 µm.
import C from 'clipper-lib'

export type XY = [number, number]
export type Region = C.Paths
export type Section = { slot: number; area: Region }[]
export const scale = 1000
export const point = (x: number, y: number) => ({ X: Math.round(x * scale), Y: Math.round(y * scale) })
export const xy = ({ X, Y }: C.IntPoint): XY => [X / scale, Y / scale]

export function shape(vertices: XY[]): Region {
  const p = vertices.map(([x, y]) => point(x, y))
  if (p.length < 3 || Math.abs(C.Clipper.Area(p)) < 25) return []
  return [C.Clipper.Orientation(p) ? p : p.reverse()]
}

export function rect(x0: number, y0: number, x1: number, y1: number): Region {
  if (x1 <= x0 || y1 <= y0) return []
  return shape([
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ])
}

export function radial(fn: (t: number) => XY, n: number): Region {
  return shape(Array.from({ length: n }, (_, i) => fn((i * Math.PI * 2) / n)))
}

export function oval(x: number, y: number, rx: number, ry = rx): Region {
  if (rx <= 0 || ry <= 0) return []
  const n = Math.max(16, 4 * Math.ceil(3.6 * Math.sqrt(Math.max(rx, ry))))
  return radial((t) => [x + rx * Math.cos(t), y + ry * Math.sin(t)], n)
}

function clip(subject: Region, areas: Region, mode: C.ClipType, fill = C.PolyFillType.pftNonZero): Region {
  const c = new C.Clipper()
  const out: Region = []
  c.AddPaths(subject, C.PolyType.ptSubject, true)
  c.AddPaths(areas, C.PolyType.ptClip, true)
  c.Execute(mode, out, fill, fill)
  return out
}

export function union(...regions: Region[]): Region {
  return clip(regions.flat(), [], C.ClipType.ctUnion)
}

export function subtract(a: Region, ...holes: Region[]): Region {
  if (!a.length) return []
  const b = holes.flat()
  return b.length ? clip(a, b, C.ClipType.ctDifference) : a
}

export function intersect(a: Region, b: Region): Region {
  return a.length && b.length ? clip(a, b, C.ClipType.ctIntersection) : []
}

// STL chains may be wound either way. Resolve holes by parity before offsetting.
export function parity(loops: Region): Region {
  return clip(loops, [], C.ClipType.ctUnion, C.PolyFillType.pftEvenOdd)
}

export function offset(area: Region, d: number, round = false): Region {
  if (!area.length) return []
  const tool = new C.ClipperOffset(2, 0.03 * scale)
  tool.AddPaths(area, round ? C.JoinType.jtRound : C.JoinType.jtMiter, C.EndType.etClosedPolygon)
  const result: Region = []
  tool.Execute(result, d * scale)
  return result
}

export function clean(area: Region, tol = 0.012): Region {
  return C.Clipper.CleanPolygons(area, tol * scale).filter(
    (loop) => loop.length >= 3 && Math.abs(C.Clipper.Area(loop)) > 0.002 * scale ** 2
  )
}

export function mono(area: Region, slot = 0): Section {
  return area.length ? [{ slot, area }] : []
}

// Paint from front to back. No two materials may occupy the same cross section.
export function compose(...layers: [number, Region][]): Section {
  const visible = new Map<number, Region>()
  let covered: Region = []
  for (const [slot, area] of layers) {
    if (!area.length) continue
    const piece = subtract(area, covered)
    if (piece.length) {
      visible.set(slot, visible.has(slot) ? union(visible.get(slot)!, piece) : piece)
      covered = union(covered, area)
    }
  }
  return [...visible].map(([slot, area]) => ({ slot, area }))
}
