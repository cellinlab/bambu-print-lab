import type { PrintModel } from './models'
import { mono, shape, type XY } from './slice-geometry'
import { layerCount, lineWidth, sampleZ, sliceSections } from './slice-paths'

const height = 120
// Keep angular samples aligned from one layer to the next. The flutes
// wind around the axis, but the start of every perimeter stays at the rear.
const angles = Array.from({ length: 132 }, (_, i) => {
  const a = Math.PI / 2 + (2 * Math.PI * i) / 132
  return { a, x: Math.cos(a), y: Math.sin(a) }
})

function outline(z: number, inset: number) {
  const t = z / height
  const shoulder = 40.5 + 11 * Math.sin(Math.PI * t)
  const turn = (Math.PI / 2) * t
  return angles.map(({ a, x, y }): XY => {
    // A shallow ramp feeding into a round crest and a steeper trailing edge.
    const arc = 6 * (a - turn)
    const flute = (1 + Math.cos(arc + 0.32 * Math.cos(arc))) / 2
    const radius = shoulder + 3.5 * flute ** 3 - inset
    return [x * radius, y * radius]
  })
}

export const wideVase: PrintModel = {
  id: 'vase-wide',
  name: '宽腹螺旋花瓶',
  description: '六道弧棱旋转 90°，宽腹收口，实底以上每层只有一圈 0.42 mm 外壁',
  size: [110, 110, height],
  slots: [0],
  slice(h) {
    const count = layerCount(height, h)
    const floor = layerCount(0.8, h)
    const base = Array.from({ length: floor }, (_, i) => mono(shape(outline(sampleZ(i, h, height), 0))))
    const layers = sliceSections(base, h)
    // The normal solid slicer puts two lines on each edge. The body has
    // exactly one line, no inner perimeter, roof or infill. Z steps once
    // per closed loop, as for the other layer-based printer jobs.
    for (let i = floor; i < count; i++) {
      const points = outline(sampleZ(i, h, height), lineWidth / 2)
      points.push(points[0])
      layers.push([{ kind: 'wall', slot: 0, points }])
    }
    return layers
  },
}
