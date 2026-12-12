import { clean, intersect, offset, scale, subtract, union, xy } from './slice-geometry'
import type { Region, Section, XY } from './slice-geometry'

export type Path = { role?: 'support' | 'interface'; slot: number; points: XY[]; kind: 'wall' | 'infill' | 'skin' }
export const lineWidth = 0.42
const limit = 220000

function perimeters(paths: Path[], slot: number, loops: Region) {
  for (const ring of loops) {
    // Choose the rear seam rather than leaking arbitrary clipper vertex ordering into the print.
    let start = 0
    for (let i = 1; i < ring.length; ++i) {
      if (ring[i].Y > ring[start].Y || (ring[i].Y === ring[start].Y && ring[i].X < ring[start].X)) start = i
    }
    const points = ring
      .slice(start)
      .concat(ring.slice(0, start + 1))
      .map(xy)
    paths.push({ slot, kind: 'wall', points })
  }
}

// Intersect alternating ±45° scanlines with every island and hole. Half-open edges
// ensure that a scan through a vertex contributes exactly the intended crossings.
function hatch(paths: Path[], slot: number, area: Region, kind: 'infill' | 'skin', layer: number, span = false) {
  const pitch = kind === 'skin' ? lineWidth : lineWidth / 0.15
  const d = span ? 0 : layer % 2 ? 1 : -1
  const cosine = span ? 1 : Math.SQRT1_2
  const k = cosine / scale
  const rows = new Map<number, number[]>()
  for (const loop of area) {
    const uv = loop.map((p) => [(p.X + d * p.Y) * k, (p.Y - d * p.X) * k])
    for (let i = 0, j = uv.length - 1; i < uv.length; j = i++) {
      const [u0, v0] = uv[j],
        [u1, v1] = uv[i]
      const end = Math.ceil(Math.max(v1, v0) / pitch)
      for (let r = Math.ceil(Math.min(v1, v0) / pitch); r < end; ++r) {
        const row = rows.get(r) ?? []
        row.push(u0 + (u1 - u0) * ((r * pitch - v0) / (v1 - v0)))
        rows.set(r, row)
      }
    }
  }
  for (const r of [...rows.keys()].sort((a, b) => a - b)) {
    const v = r * pitch
    const row = rows.get(r)!.sort((a, b) => (r % 2 ? a - b : b - a))
    const fromUV = (u: number): XY => [(u - d * v) * cosine, (v + d * u) * cosine]
    for (let i = 1; i < row.length; i += 2) {
      if (Math.abs(row[i] - row[i - 1]) < 0.15) continue
      const a = fromUV(row[i - 1]),
        b = fromUV(row[i])
      const prev = paths.at(-1)
      const p = prev?.points.at(-1)
      if (
        kind === 'skin' &&
        prev?.kind === kind &&
        prev.slot === slot &&
        p &&
        Math.hypot(a[0] - p[0], a[1] - p[1]) < lineWidth * 1.55
      ) {
        prev.points.push(a, b)
      } else {
        paths.push({ slot, kind, points: [a, b] })
      }
    }
  }
}

export function layerCount(height: number, h: number) {
  if (!Number.isFinite(h) || h < 0.08 || h > 0.32) throw new Error('层高需在 0.08–0.32 mm 之间')
  return Math.max(1, Math.ceil(height / h - 1e-8))
}

export function sampleZ(index: number, h: number, height: number) {
  return (index * h + Math.min((index + 1) * h, height)) / 2
}

export function sliceSections(sections: Section[], h: number, bridges = new Set<number>()): Path[][] {
  const solidDepth = Math.max(3, Math.ceil(0.6 / h))
  const layers: Path[][] = []
  // Merge colors only for the surface test. Changes of pigment inside a solid
  // should add interface walls but not turn its entire interior into solid fill.
  const occupied = sections.map((s) => (s.length === 1 ? s[0].area : union(...s.map((p) => p.area))))
  let total = 0
  for (let i = 0; i < sections.length; i++) {
    const paths: Path[] = []
    let core: Region = []
    if (i >= solidDepth && i + solidDepth < sections.length) {
      core = intersect(occupied[i - solidDepth], occupied[i + solidDepth])
      // A short internal cavity may not cross the outermost sampling planes.
      if (core.length) core = intersect(core, intersect(occupied[i - 1], occupied[i + 1]))
    }
    for (const { slot, area } of sections[i]) {
      const inside = clean(offset(area, -1.5 * lineWidth))
      const outside = clean(offset(area, -0.5 * lineWidth))
      perimeters(paths, slot, inside)
      perimeters(paths, slot, outside)
      const fill = clean(offset(area, -2 * lineWidth + 0.06))
      if (!fill.length) continue
      const skin = bridges.has(i) ? fill : subtract(fill, core)
      hatch(paths, slot, skin, 'skin', i, bridges.has(i))
      hatch(paths, slot, skin.length ? subtract(fill, skin) : fill, 'infill', i)
    }
    for (const p of paths) total += p.points.length - 1
    if (total > limit) throw new Error('模型路径过多，请提高层高或简化网格')
    layers.push(paths)
  }
  if (!total) throw new Error('未生成可挤出路径，请检查模型尺寸与壁厚')
  return layers
}
