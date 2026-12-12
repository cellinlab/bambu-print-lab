import type { Path, PrintModel } from './models'
import { wideVase } from './model-wide-vase'
import { sixTray } from './model-six-tray'
import { compose, intersect, mono, offset, oval, radial, rect, shape, subtract, union } from './slice-geometry'
import type { Region, Section, XY } from './slice-geometry'
import { layerCount, lineWidth, sampleZ, sliceSections } from './slice-paths'

type Design = Omit<PrintModel, 'slice'>

function sliced(meta: Design, section: (z: number) => Section): PrintModel {
  return {
    ...meta,
    slice(h) {
      const height = meta.size[2]
      const sections = Array.from({ length: layerCount(height, h) }, (_, i) => section(sampleZ(i, h, height)))
      return sliceSections(sections, h)
    },
  }
}

function rounded(x0: number, y0: number, x1: number, y1: number, r: number) {
  return offset(rect(x0 + r, y0 + r, x1 - r, y1 - r), r, true)
}

// A 33 mm cantilever carried by a single bolted web. Nothing on the left
// catches the tip. Keep the two coupons geometrically identical for comparison.
function bracket(z: number): Section {
  if (z >= 18.8) return mono(union(...[-15, -10, -5, 0, 5].map((x) => rounded(x - 1, -9, x + 1, 9, 0.85))))
  const edge = Math.max(0, z - 18.2)
  const body =
    z <= 15 + 1e-8 ? rounded(13, -12, 20, 12, 1.8) : rounded(-20 + edge, -12 + edge, 20 - edge, 12 - edge, 1.8)
  const recess = 1.55 + Math.max(0, z - 18)
  return mono(subtract(body, oval(16.5, -7, recess), oval(16.5, 7, recess)))
}

// Fold a single strand back on itself to form removable parallel ribs.
// The adjacent pass spacing is measured between extrusion centre lines.
function accordion(vertical: boolean, dense: boolean): XY[] {
  const x0 = -19.4 + lineWidth / 2
  const x1 = 13 - 0.55 - lineWidth / 2
  const y = 11.3 - lineWidth / 2
  const [u0, u1, v0, v1] = vertical ? [-y, y, x0, x1] : [x0, x1, -y, y]
  const passes = Math.round((v1 - v0) / (dense ? lineWidth : 2.7))
  const points: XY[] = []
  for (let i = 0; i <= passes; ++i) {
    const v = v0 + ((v1 - v0) * i) / passes
    const a = i % 2 === 0 ? u0 : u1
    const b = i % 2 === 0 ? u1 : u0
    if (vertical) points.push([v, a], [v, b])
    else points.push([a, v], [b, v])
  }
  return points
}

function supported(full: boolean): PrintModel {
  return {
    id: full ? 'support-full' : 'support-interface',
    name: full ? '全异料支撑' : '异料接触面',
    description: full
      ? '悬臂托架，2 号料从底到顶支撑，异料界面零间隙'
      : '悬臂托架，1 号料打支撑，仅顶面密排改用 2 号料',
    slots: [0, 1],
    size: [40, 24, 20],
    slice(h, single?: number) {
      const parts = Array.from({ length: layerCount(20, h) }, (_, i) => bracket(sampleZ(i, h, 20)))
      // Distinct breakaway material touches the part. The single-material
      // fallback needs a free layer between support and cantilever.
      const deck = Math.round(15 / h)
      const layers = sliceSections(parts, h, new Set([deck]))
      const top = deck - (single === undefined ? 1 : 2)
      const depth = Math.ceil(0.6 / h - 1e-8)
      for (let i = 0; i <= top; ++i) {
        const contact = top - i < depth
        const dense = i === 0 || contact
        // The raft, ribs, first interface, subsequent interface and the
        // actual part each cross their supporting runs at right angles.
        const vertical = contact ? (top - i) % 2 === 0 : depth % 2 === (i === 0 ? 1 : 0)
        layers[i].push({
          role: contact ? 'interface' : 'support',
          slot: contact || full ? 1 : 0,
          kind: dense ? 'skin' : 'infill',
          points: accordion(vertical, dense),
        })
      }
      return layers
    },
  }
}

// A small single-stroke stencil. Each square is two nominal extrusion
// widths wide, including the point in front of each decimal clearance.
const digits = [
  ['111', '101', '101', '101', '111'],
  ['010', '110', '010', '010', '111'],
  ['111', '001', '111', '100', '111'],
  ['111', '001', '111', '001', '111'],
  ['101', '101', '111', '001', '001'],
  ['111', '100', '111', '001', '111'],
  ['111', '100', '111', '101', '111'],
]

function label(x: number, y: number, value: number, decimal = false) {
  const pixels: Region[] = []
  const unit = 0.88
  function cell(cx: number, cy: number) {
    pixels.push(rect(x + cx * unit, y + cy * unit, x + (cx + 1) * unit, y + (cy + 1) * unit))
  }
  if (decimal) cell(-4.5, -2.5)
  for (const [i, char] of [...String(value)].entries()) {
    digits[+char].forEach((row, j) => {
      for (let k = 0; k < row.length; ++k) if (row[k] === '1') cell((decimal ? -2.5 : -3.5) + 4 * i + k, 1.5 - j)
    })
  }
  return union(...pixels)
}

const positions = [-24, -12, 0, 12, 24]
const clearances = [15, 20, 25, 30, 35]
function fitGauge(z: number) {
  // Common facet directions, and radii measured to their flats, keep the
  // normal gap at the requested value after polygonisation.
  const circle = (x: number, radius: number) =>
    radial(
      (t) => [
        x + (radius * Math.cos(t)) / Math.cos(Math.PI / 40),
        2.1 + (radius * Math.sin(t)) / Math.cos(Math.PI / 40),
      ],
      40
    )
  const holes = positions.map((x, i) => circle(x, 3.7 + clearances[i] / 100))
  const plate = subtract(rounded(-30, -9, 30, 9, 2.8), ...holes)
  const labels = positions.map((x, i) => label(x, -5.1, clearances[i], true))
  const pins = positions.map((x) => {
    const head = circle(x, 3.7 - Math.max(0, z - 8.4))
    return z < 7.8 ? head : subtract(head, rect(x - 4, -0.65 + 2.1, x + 4, 0.65 + 2.1))
  })
  return mono(union(...pins, ...(z < 5 ? [plate] : z < 5.8 ? labels : [])), 2)
}

const angles = [30, 40, 50, 60, 65]
function slopes(z: number) {
  const offset = Math.min(12, Math.max(0, z - 2))
  const fins = positions.map((x, i) => {
    const y = 9 - offset * Math.tan((angles[i] * Math.PI) / 180)
    if (z >= 15.2) return label(x, y + 3, angles[i])
    return rounded(x - 4.5, y, x + 4.5, y + 6, 0.75)
  })
  return mono(z < 2 ? rounded(-30, 8, 30, 16.74, 1.8) : union(...fins))
}

function retraction(z: number) {
  const pair = (r: number) => [-20, 20].map((x) => oval(x, 0, r))
  if (z < 2) return mono(union(...pair(6.5), rounded(-20, -2.3, 20, 2.3, 1.4)), 3)
  const ring = Math.max(0, 0.45 - Math.abs(z - Math.round(z / 5) * 5))
  const radius = 4.6 - (z - 2) * 0.13 + ring
  return mono(union(...pair(radius)), 3)
}

const polar = (a: number, r: number): XY => [Math.cos(a) * r, Math.sin(a) * r]
function lighthouse(z: number): Section {
  const disk = (r: number) => oval(0, 0, r)
  if (z < 2.4) {
    const bevel = Math.max(0, z - 2)
    return mono(disk(15 - bevel), 2)
  }
  if (z < 3.6) {
    const rock = radial((a) => polar(a, 10.4 + 0.68 * Math.cos(5 * a) + 0.56 * Math.sin(7 * a) - 0.8 * (z - 2.4)), 84)
    const foam = subtract(offset(rock, 1.15, true), rock)
    const tide = intersect(
      subtract(disk(14.1), disk(13.2)),
      union(rect(-8, -15, 6, 0), rect(9, -4, 15, 11), rect(-12, 5, -4, 15))
    )
    return z < 3 ? compose([1, union(foam, tide)], [3, rock]) : mono(rock, 3)
  }
  if (z < 26) {
    const radius = 7.6 - (z - 3.6) * 0.115 + Math.max(0, 4.6 - z) * 0.75
    const body = disk(radius)
    // Arch and round portholes cut through the painted outer skin only.
    const cap = (dz: number, radius: number) => Math.sqrt(Math.max(0, radius ** 2 - dz ** 2))
    const door = cap(Math.max(0, z - 8), 1.75)
    const windows = [13.3, 18.1, 22.9].map((center) => {
      const w = cap(z - center, 1.15)
      return union(rect(-w, -9, w, -3), rect(-9, -w, -3, w), rect(3, -w, 9, w))
    })
    const slots = intersect(body, union(rect(-door, -9, door, -3), ...windows))
    const color = z < 5 || Math.floor((z - 5) / 4.8) % 2 === 1 ? 0 : 1
    return compose([3, slots], [color, body])
  }
  if (z < 29.6) return mono(disk(Math.min(7.8, 5.05 + (z - 26) * 0.94)), 3)
  if (z < 35) {
    const lantern = disk(4.55)
    const uprights: Region[] = [],
      posts: Region[] = []
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4
      const [x, y] = polar(angle, 4.25)
      uprights.push(oval(x, y, 0.63))
      const [u, v] = polar(angle, 7)
      posts.push(oval(u, v, 0.62))
    }
    const rail = z < 32.4 ? union(...posts) : z < 33.4 ? subtract(disk(7.68), disk(6.3)) : []
    return compose([3, union(rail, ...uprights)], [0, lantern])
  }
  if (z < 36.6) return mono(disk(Math.min(5.65, 4.55 + z - 35)), 3)
  if (z < 40) return mono(disk(5.65 - 1.28 * (z - 36.6)))
  return mono(disk(1.05), 3)
}

function sunset() {
  const disk = oval(0, 0, 32)
  const scene = oval(0, 0, 28.7)
  const rim = subtract(disk, scene)
  const sun = subtract(oval(9, 10.4, 10.3), rect(12, 12.4, 22, 13.7), rect(15.5, 14.85, 22, 15.95))
  const mountains = intersect(
    scene,
    shape([
      [-33, 7],
      [-23, 11],
      [-19, 9],
      [-10, 19],
      [-2, 10],
      [2, 11],
      [11, 3],
      [21, 9],
      [32, 4],
      [32, -5],
      [-33, -5],
    ])
  )
  const snow = intersect(
    mountains,
    shape([
      [-22, 9],
      [-15, 12],
      [-14, 11],
      [-10, 14],
      [-8, 12],
      [-6, 12.8],
      [-1, 8],
      [-2, 20],
      [-18, 22],
    ])
  )
  const near = intersect(
    scene,
    shape([
      [-32, 4],
      [-27, 7],
      [-16, 0],
      [-10, 4],
      [-4, -0.6],
      [1, 2],
      [7, -2],
      [15, 1.5],
      [21, 0.2],
      [28, 5],
      [34, 3],
      [33, -7],
      [-32, -7],
    ])
  )
  const lake = intersect(scene, rect(-33, -33, 33, -6))
  const light = union(
    ...[13, 8.5, 11, 4.5, 7, 3.2].map((w, i) => {
      const x = 8 + (i % 2 === 0 ? -1 : 1.15)
      const y = -8.6 - 2.45 * i
      return rounded(x - w / 2, y - 0.65, x + w / 2, y + 0.65, 0.52)
    })
  )
  const ripples = union(
    ...[
      [-7, -8, 6],
      [-10, -13, 10],
      [-1, -16.6, 5],
      [17, -12, 4],
      [0, -22, 3.5],
    ].map(([x, y, w]) => rounded(x - w / 2, y - 0.57, x + w / 2, y + 0.57, 0.48))
  )
  const tree = (x: number, y: number, height: number) => {
    const w = height * 0.23
    return union(
      rect(x - 0.64, y - 2, x + 0.64, y + height * 0.8),
      ...[0, 0.22, 0.43].map((level, i) => {
        const r = w * (1 - i * 0.16)
        return shape([
          [x - r, y + height * level],
          [x + r, y + height * level],
          [x, y + height * (level + 0.57)],
        ])
      })
    )
  }
  const shore = intersect(
    scene,
    union(
      shape([
        [-33, -4],
        [-19, -10],
        [-12, -16],
        [1, -25],
        [20, -17],
        [31, -8],
        [35, -34],
        [-34, -34],
      ]),
      tree(-19, -12, 18),
      tree(-24, -9, 12),
      tree(-13, -17, 11),
      tree(20, -19, 12),
      tree(24, -16, 16)
    )
  )
  const bird = (x: number, y: number) =>
    shape([
      [x - 3.65, y + 1.4],
      [x - 1.8, y + 1.4],
      [x, y + 0.45],
      [x + 1.8, y + 1.4],
      [x + 3.65, y + 1.4],
      [x + 1, y - 0.15],
      [x, y - 1.1],
      [x - 1, y - 0.15],
    ])
  const flock = union(bird(-5, 23), bird(2, 20.8))
  // Each relief level is a subset of the level below. Paint order carves
  // pigment boundaries out of the substrate rather than overprinting them.
  const front: [number, Region][] = [
    [3, shore],
    [3, rim],
  ]
  const mid: [number, Region][] = [...front, [1, ripples], [0, light], [3, near], [3, flock]]
  const back: [number, Region][] = [...mid, [1, snow], [2, mountains], [0, sun], [2, lake]]
  return [mono(disk, 3), compose(...back, [1, scene]), compose(...back), compose(...mid), compose(...front)]
}

let sunsetLevels: Section[] | undefined
function badge(z: number) {
  sunsetLevels ??= sunset()
  return sunsetLevels[z < 1 ? 0 : z < 1.8 ? 1 : z < 2.2 ? 2 : z < 2.6 ? 3 : 4]
}

// Independent multi-feature coupon. The X1E recording shows an arched
// overhang, tapered needles, a stepped centre, bridges and a row of holes.
function gauge(z: number): Section {
  const row = Array.from({ length: 6 }, (_, k) => k * 8 - 20)
  if (z <= 2)
    return mono(
      subtract(
        rounded(-32, -30, 32, 30, 3),
        ...row.map((y, i) => oval(26, y, 1.15 + 0.38 * i)),
        ...row.map((y) => rect(29, y - 1, 33, y + 1))
      )
    )
  const parts: Region[] = []
  const h = z - 2
  const radius = 31
  const outer = Math.sqrt(Math.max(0, radius ** 2 - h ** 2))
  const inner = Math.sqrt(Math.max(0, (radius - 3.4) ** 2 - h ** 2))
  parts.push(rect(-outer, -25, -inner, -16))
  for (const [i, y] of row.entries()) {
    const r = 2.45 - h / (7 + 0.72 * i)
    if (r > 0.44) parts.push(oval(-18, y * 0.88 + 7, r))
    if (h <= (i + 1) * 2) parts.push(rect(12, y - 1.35, 18, y + 1.35))
  }
  if (h < 24) {
    const r = h < 3 ? 9 : h < 13 ? 6.8 : h < 15 ? 8 : h < 21 ? 4.5 : 5.4
    parts.push(subtract(oval(0, 4, r), oval(0, 4, Math.max(2, r - 2.4))))
  }
  if (h <= 10) {
    parts.push(rect(-10, 20, -7, 25), rect(6, 20, 9, 25))
    if (h > 8) parts.push(rect(-10, 20, 9, 25))
  }
  return mono(union(...parts))
}

export const demoModels: PrintModel[] = [
  supported(false),
  supported(true),
  sliced(
    {
      id: 'clearance',
      name: '配合间隙规',
      description: '五枚开槽插销，单边间隙从 0.15 到 0.35 mm',
      slots: [2],
      size: [60, 18, 9],
    },
    fitGauge
  ),
  sliced(
    {
      id: 'overhang',
      name: '悬垂角度测试',
      description: '五道斜面与竖直方向夹角为 30°、40°、50°、60°、65°',
      slots: [0],
      size: [60, 33.47, 16],
    },
    slopes
  ),
  sliced(
    {
      id: 'retraction',
      name: '双塔回抽测试',
      description: '塔心间隔 40 mm，每隔 5 mm 一道凸环，观察空移和回抽',
      slots: [3],
      size: [53, 13, 30],
    },
    retraction
  ),
  sliced(
    {
      id: 'lighthouse',
      name: '海岬灯塔',
      description: '浪花、拱门、舷窗与灯室护栏，四色薄柱和圆弧',
      slots: [0, 1, 2, 3],
      size: [30, 30, 41],
    },
    lighthouse
  ),
  sliced(
    {
      id: 'gauge',
      name: '综合校准台',
      description: '圆弧悬垂、六枚尖锥、阶梯、通孔、薄壁和 13 mm 桥接',
      slots: [0],
      size: [64, 60, 33],
    },
    gauge
  ),
  sliced(
    {
      id: 'sunset',
      name: '山海落日浮雕',
      description: '雪峰、松林和水面晚霞，四色拼接与五级浮雕',
      slots: [0, 1, 2, 3],
      size: [64, 64, 3],
    },
    badge
  ),
  wideVase,
  sixTray,
]
