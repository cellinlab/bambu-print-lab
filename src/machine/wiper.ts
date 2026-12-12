// A1 purge unit. Local origin is the purge nozzle, Z points out of the printer.
// The pressed sheet-metal cup never moves. Only the thin scraper crosses it.
import * as T from 'three'
import { box, cyl, fastener, group, label, mat, part, tube, type V } from './kit'
import { wasteX } from '../sim/motion'
import { scraperX } from '../sim/flush'
export function makeWiper(parent: T.Group) {
  const body = part(
    parent,
    'wiper',
    '甩料器',
    '固定接料槽托住废丝，工具头推动齿条，弹簧复位时刮片把料团推向左侧。',
    [wasteX, -48, 43],
    [-91, 2, 3]
  )
  const plastic = mat(0x53565b, 0.19, 0.46),
    black = mat(0x1f2329, 0.28, 0.33),
    steel = mat(0x959da6, 0.86, 0.31)
  const plate = mat(0x363a40, 0.64, 0.34)
  const post = part(
    body,
    'wiper-strut',
    '甩料器悬臂',
    '由横梁左端定位，承托齿轮盒与接料槽。',
    [-30, 0, -43],
    [-20, 24, -16]
  )
  box(post, [13, 6, 17], [0, 32, 0], plastic, 1.5)
  box(post, [11.2, 43, 9], [0, 13, 10], plastic, 1.5).rotation.x = -0.52
  box(post, [13.2, 14, 27], [0, -5, 20], plastic, 5.4)
  fastener(post, [0, 35, 0], 'y', 2.35)
  box(body, [37, 1.5, 22], [-6, -12, -22], plastic, 0.7)
  for (const side of [-1, 1]) box(body, [1.4, 12, 22], [-6 + 17.8 * side, -5.8, -22], plastic, 0.65)
  box(body, [35, 12, 1.2], [-6, -5.8, -32.6], plastic, 0.5)
  const top = part(
    body,
    'wiper-cover',
    '甩料器上壳',
    '长槽限定触发滑块和刮片的水平行程。选择甩料传动视角可观察内部。',
    [0, 0, 0],
    [0, 29, -3]
  )
  box(top, [37, 1.5, 12], [-6, 0.35, -20], plastic, 0.65)
  box(top, [37, 1.5, 3], [-6, 0.35, -31.5], plastic, 0.6)
  for (const x of [-20, 7]) box(top, [10, 1.5, 5], [x, 0.35, -28], plastic, 0.45)
  box(top, [37, 1.5, 2], [-6, 0.35, -11], plastic, 0.56)
  box(top, [37, 11, 1.4], [-6, -5.7, -10.7], black, 0.5)
  fastener(top, [-21.5, -4, -10], 'z', 1.8)
  const cup = part(
    body,
    'wiper-cup',
    '固定接料槽',
    '黑色折弯薄板，警示字样位于固定的前挡边。冲刷时废丝在槽底堆积。',
    [0, 0, 0],
    [0, -19, 29]
  )
  box(cup, [22.5, 0.72, 22], [-5, -8.16, 0.1], plate, 0.34)
  box(cup, [22.5, 8.4, 0.82], [-5, -4.4, 10.9], plate, 0.38)
  box(cup, [0.68, 6.9, 21], [6.1, -4.65, 0.05], plate, 0.28)
  box(cup, [22.5, 7.9, 0.69], [-5, -4.55, -9.66], plate, 0.26)
  for (let i = 0; i < 23; i++) box(cup, [1, 0.48, 0.48], [-16.15, -7.85, -9.4 + 0.85 * i], black).rotation.x = 0.78
  label(cup, '⚠', [-12.5, -4.35, 11.35], 6, 6, '#d8d9da')
  label(cup, 'KEEP CLEAR OF', [-2.4, -3.15, 11.36], 14.3, 2.45, '#d8d9da')
  label(cup, 'MOVING PARTS', [-2.4, -5.75, 11.36], 14.3, 2.45, '#d8d9da')
  fastener(cup, [1, -7.76, -3], 'y', 1.58)
  const drive = part(
    body,
    'wiper-input',
    '甩料触发齿条',
    '工具头靠近左端时压入，驱动小齿轮。',
    [0, 0, 0],
    [-14, 9, -27]
  )
  const key = group(drive)
  box(key, [22, 3.1, 2.7], [-2, -4.08, -26.7], black, 0.3)
  box(key, [6, 12.9, 3.2], [-4, 0.36, -28], plastic, 0.85)
  const blade = part(
    body,
    'wiper-flap',
    '甩料刮片与齿条',
    '向右让出接料空间。拉簧复位时快速向左扫过固定料槽。',
    [0, 0, 0],
    [17, 10, 43]
  )
  const slide = group(blade)
  box(slide, [0.6, 7.1, 18.6], [0, -3.96, 0], black, 0.23)
  box(slide, [0.7, 10, 1.6], [0, -2.45, -9], black, 0.3)
  box(slide, [6, 0.65, 6], [0, 1.54, -11.2], plate, 0.28)
  cyl(slide, 1.12, 11, [0, -3.34, -13], black)
  fastener(slide, [0, 1.94, -12.5], 'y', 1.78)
  box(slide, [27.6, 3, 2.4], [0, -8.17, -15.06], black, 0.24)
  // Rear input and front output move in opposite directions. Their pitch radii
  // and tooth counts are fitted, not a claim of factory gear measurements.
  const core = part(
    body,
    'wiper-gear',
    '甩料双层齿轮',
    '小齿轮和大齿轮同轴转动，放大刮片的位移。',
    [-5, 0, -22],
    [0, -28, -9]
  )
  const rotor = group(core)
  cyl(rotor, 1.35, 11, [0, -5.8, 0], steel)
  const resin = mat(0xc6d5df, 0.23, 0.29)
  for (const [n, y, r] of [
    [12, -4.08, 3.25],
    [24, -8.17, 6.5],
  ]) {
    cyl(rotor, r - 0.36, 3.2, [0, y, 0], resin)
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n
      box(rotor, [0.84, 3.1, 0.84], [Math.sin(a) * r, y, Math.cos(a) * r], resin, 0.13).rotation.y = a
    }
    const big = n === 24
    for (let j = -7; j <= 7; j++)
      box(big ? slide : key, [0.87, 2.9, 0.89], [(j * Math.PI * 6.5) / 12, y, big ? -16.13 : -25.3], plastic, 0.14)
  }
  const spring = part(
    body,
    'wiper-spring',
    '复位拉簧',
    '刮片向右退让时拉长，回程将刮片拉向废料出口。',
    [-22, -9.3, -12.2],
    [-14, -12, 8]
  )
  const coil = group(spring)
  const points: V[] = []
  for (let i = 0; i <= 264; i++)
    points.push([(i / 264) * 10, Math.cos((i * Math.PI) / 6) * 0.93, Math.sin((i * Math.PI) / 6) * 0.93])
  tube(coil, points, 0.19, steel)
  return {
    body,
    top,
    update(wipe: number) {
      key.position.x = -9.5 * wipe
      slide.position.x = scraperX(wipe)
      rotor.rotation.y = (9.5 * wipe) / 3.25
      coil.scale.x = (slide.position.x + 22) / 10
    },
  }
}
