import type { PrintModel } from './models'
import { mono, offset, oval, rect, subtract, union } from './slice-geometry'
import { layerCount, sampleZ, sliceSections } from './slice-paths'

export const refillColors = ['#cdb68f', '#25272a', '#ff6713', '#25272a']

// One continuous part. Subdivide an actual contour at a vertex on the right
// flange so the head returns to the same interrupted bead after refilling.
export const refill: PrintModel = {
  id: 'refill',
  name: '同料续打 · 连接架',
  description: '2 号黑色 PLA 用完，4 号同料接续。观察两段排废和断点恢复。',
  slots: [1, 3],
  size: [126, 52, 18],
  slice(h) {
    const blank = offset(rect(-56, -19, 56, 19), 7, true)
    const holes = [-54, 54].flatMap((x) => [-17, 17].map((y) => oval(x, y, 3.1)))
    const windows = [-24, 24].map((x) => offset(rect(x - 13, -11, x + 13, 11), 6, true))
    const body = subtract(blank, ...holes, ...windows)
    const sides = union(rect(-65, -27, -45, 27), rect(45, -27, 65, 27))
    const well = subtract(blank, sides)
    const sections = Array.from({ length: layerCount(18, h) }, (_, k) => {
      const z = sampleZ(k, h, 18)
      if (z < 4) return mono(body, 1)
      const chamfer = Math.max(0, z - 16.8)
      const channel = offset(well, -3.1 - Math.max(0, 9 - z))
      return mono(subtract(chamfer ? offset(body, -chamfer) : body, channel), 1)
    })
    // Slice as a single material before assigning slots. A runout must not
    // create an internal top/bottom skin at the boundary.
    const layers = sliceSections(sections, h)
    const stop = Math.round(13.6 / h) - 1
    const row = layers[stop]
    const i = row.findIndex((p) => p.kind === 'wall' && p.points.slice(1, -1).some(([x]) => x > 59))
    if (i < 0) throw Error('未找到连接架右侧外壁')
    const p = row[i]
    const j = p.points.findIndex(([x], k) => k > 0 && x > 59)
    row.splice(i, 1, { ...p, points: p.points.slice(0, j + 1) }, { ...p, points: p.points.slice(j) })
    for (const path of row.slice(i + 1)) path.slot = 3
    for (const layer of layers.slice(stop + 1)) for (const path of layer) path.slot = 3
    return layers
  },
}
