import type { PrintModel } from './models'
import { mono, offset, oval, rect, subtract, union } from './slice-geometry'
import { layerCount, lineWidth, sampleZ, sliceSections } from './slice-paths'

// The front shot of the X1E shows three cells across. The underside and
// overhead views confirm two rows, a radius at each corner and two bores
// where the partitions meet (iGo3D Russia, 516–520 s). Dimensions estimated.
const pitch = 18
const wall = 2 * lineWidth
const round = 2.8
const cells = [-pitch, 0, pitch].flatMap((x, column) =>
  [-1, 1].map((row) => {
    const left = x - pitch / 2 + (column === 0 ? wall : wall / 2)
    const right = x + pitch / 2 - (column === 2 ? wall : wall / 2)
    const front = row < 0 ? -pitch + wall : wall / 2
    const back = row < 0 ? -wall / 2 : pitch - wall
    const r = round - wall
    return offset(rect(left + r, front + r, right - r, back - r), r, true)
  })
)
const rim = offset(rect(-27 + round, -18 + round, 27 - round, 18 - round), round, true)
const bores = [-9, 9].map((x) => oval(x, 0, 1))
const hubs = [-9, 9].map((x) => oval(x, 0, 1 + wall))
const floor = mono(subtract(rim, ...bores), 3)
const dividers = mono(subtract(union(subtract(rim, ...cells), ...hubs), ...bores), 3)

export const sixTray: PrintModel = {
  id: 'six-tray',
  name: '六格零件盒',
  description: '三列两排圆角格，隔板交点的两个小孔贯穿盒底',
  size: [54, 36, 8],
  slots: [3],
  slice(h) {
    const sections = Array.from({ length: layerCount(8, h) }, (_, i) => (sampleZ(i, h, 8) <= 1 ? floor : dividers))
    return sliceSections(sections, h)
  },
}
