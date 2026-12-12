import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import type { PrintModel } from './models'
import { clean, mono, parity, point, type Region, type Section } from './slice-geometry'
import { layerCount, sampleZ, sliceSections } from './slice-paths'

const invalid = 'STL 格式不完整，请选择有效的二进制或 ASCII STL'
const complex = '网格过于复杂，请简化模型或提高层高'
const unclosed = '切面存在开放边，请先修复 STL 网格'
const maxSpan = 100
const pointId = (p: ReturnType<typeof point>) => p.X * 200001 + p.Y

type Segment = { a: number; b: number; visited: boolean }

// A horizontal cut yields unoriented segments. Join successive shared vertices
// on a micrometre lattice; use even-odd nesting for holes and disjoint islands.
function crossSection(mesh: Float64Array, faces: number[], z: number): Section {
  const vertices = new Map<number, ReturnType<typeof point>>()
  const adjacency = new Map<number, Segment[]>()
  const segments: Segment[] = []
  for (const f of faces) {
    const ends: number[] = []
    for (let i = 0; i < 9; i += 3) {
      const a = f + i,
        b = f + ((i + 3) % 9)
      const za = mesh[a + 2],
        zb = mesh[b + 2]
      if (za > z === zb > z) continue
      const t = (z - za) / (zb - za)
      const p = point(mesh[a] + (mesh[b] - mesh[a]) * t, mesh[a + 1] + (mesh[b + 1] - mesh[a + 1]) * t)
      const key = pointId(p)
      vertices.set(key, p)
      ends.push(key)
    }
    if (ends.length !== 2 || ends[0] === ends[1]) continue
    const edge = { a: ends[0], b: ends[1], visited: false }
    segments.push(edge)
    for (const id of ends) {
      const incident = adjacency.get(id) ?? []
      if (incident.length > 16) throw new Error(complex)
      incident.push(edge)
      adjacency.set(id, incident)
    }
  }
  const loops: Region = []
  for (const segment of segments) {
    if (segment.visited) continue
    segment.visited = true
    const start = segment.a
    let at = segment.b
    const loop = [vertices.get(start)!]
    while (at !== start) {
      loop.push(vertices.get(at)!)
      const edge = adjacency.get(at)?.find((e) => !e.visited)
      if (!edge) throw new Error(unclosed)
      edge.visited = true
      at = edge.a === at ? edge.b : edge.a
    }
    if (loop.length >= 3) loops.push(loop)
    if (loops.length > 300) throw new Error(complex)
  }
  const rings = clean(loops, 0.006)
  if (rings.reduce((n, ring) => n + ring.length, 0) > 5000) throw new Error(complex)
  return mono(parity(rings))
}

function sliceMesh(mesh: Float64Array, height: number, h: number) {
  const n = layerCount(height, h)
  const faces = Array.from({ length: n }, (): number[] => [])
  let count = 0
  for (let i = 0; i < mesh.length; i += 9) {
    const lo = Math.min(mesh[i + 2], mesh[i + 5], mesh[i + 8])
    const hi = Math.max(mesh[i + 2], mesh[i + 5], mesh[i + 8])
    if (lo === hi) continue
    const start = Math.max(0, Math.floor(lo / h))
    const end = Math.min(n, Math.ceil(hi / h))
    for (let j = start; j < end; j++) {
      const z = sampleZ(j, h, height)
      if (z >= lo && z < hi) {
        faces[j].push(i)
        if (++count > 1500000 || faces[j].length > 18000) throw new Error(complex)
      }
    }
  }
  const sections = faces.map((indices, i) => crossSection(mesh, indices, sampleZ(i, h, height)))
  // A pointed tip can be too narrow for even one wall. Drop empty end
  // slices so the first printable cross section actually lands on the bed.
  const layers = sliceSections(sections, h)
  const start = layers.findIndex((paths) => paths.length > 0)
  let end = layers.length
  while (end > start && !layers[end - 1].length) end--
  const printable = layers.slice(start, end)
  if (printable.some((paths) => !paths.length)) {
    throw new Error('模型中间存在空层，请检查断开的部件或过薄的连接')
  }
  return printable
}

export function importSTL(buffer: ArrayBuffer, name: string): PrintModel {
  if (buffer.byteLength > 16 * 1024 * 1024) throw new Error('STL 文件超过 16 MB，请先简化网格')
  if (buffer.byteLength < 84) throw new Error(invalid)
  // STLLoader allocates from the count in a binary header. Check it first.
  const count = new DataView(buffer).getUint32(80, true)
  if (84 + count * 50 !== buffer.byteLength) {
    const header = new TextDecoder().decode(new Uint8Array(buffer, 0, 80))
    if (!/^\s*solid\b/.test(header)) throw new Error(invalid)
    const data = new TextDecoder().decode(buffer).trimStart()
    if (!/endsolid/.test(data) || data.includes('\0')) throw new Error(invalid)
    // Normalise leading whitespace so STLLoader also recognises ASCII.
    buffer = new TextEncoder().encode(data).buffer
    if (buffer.byteLength < 84) throw new Error(invalid)
  } else if (count > 260000) {
    throw new Error(complex)
  }

  let geometry
  try {
    geometry = new STLLoader().parse(buffer)
  } catch {
    throw new Error(invalid)
  }
  const positions = geometry.getAttribute('position')
  geometry.dispose()
  if (!positions || positions.count < 12 || positions.count % 3) throw new Error(invalid)
  if (positions.count > 780000) throw new Error(complex)
  const mesh = Float64Array.from(positions.array)
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < mesh.length; ++i) {
    const p = mesh[i]
    if (!Number.isFinite(p)) throw new Error(invalid)
    min[i % 3] = Math.min(min[i % 3], p)
    max[i % 3] = Math.max(max[i % 3], p)
  }
  const span = max.map((n, i) => n - min[i])
  const ratio = Math.min(1, maxSpan / Math.max(...span))
  const size = span.map((d) => d * ratio) as PrintModel['size']
  if (Math.min(...size) < 0.08) throw new Error('模型过薄或尺寸异常，请检查 STL 的毫米单位')
  const origin = [(max[0] + min[0]) / 2, (max[1] + min[1]) / 2, min[2]]
  for (let i = 0; i < mesh.length; i++) mesh[i] = (mesh[i] - origin[i % 3]) * ratio
  return {
    id: 'stl',
    name: name.replace(/\.stl$/i, '').slice(0, 80) || '本地模型',
    description: ratio < 1 ? '已按比例缩小至最长边 100 mm' : '本地 STL · 按毫米尺寸切片',
    size,
    slots: [0],
    slice: (h) => sliceMesh(mesh, size[2], h),
  }
}
