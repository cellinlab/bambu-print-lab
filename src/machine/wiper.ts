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
  // The arm is tucked outside the path of the pressed plunger.
  box(post, [6.6, 43, 9], [-5.4, 13, 10], plastic, 1.5).rotation.x = -0.52
  box(post, [12, 9, 11], [-3, 29, 1], plastic, 1.7)
  box(post, [11, 6, 5], [-3, -2.6, 18], plastic, 1.9)
  box(post, [12.6, 14, 18], [-2.6, -5.8, 24], plastic, 5.4)
  box(post, [6.8, 9.2, 19], [0, -8.3, 23], plastic, 1.2)
  cyl(post, 1.6, 2, [1.6, -4.3, 32.6], black, 'z')
  fastener(post, [0, 35, 0], 'y', 2.35)
  box(body, [44.4, 1.5, 24], [-5, -12, -22], plastic, 0.7)
  for (const side of [-1, 1]) box(body, [1.25, 12, 24], [-5 + 21.57 * side, -5.8, -22], plastic, 0.65)
  box(body, [42, 12, 1.2], [-5, -5.8, -33.4], plastic, 0.5)
  const top = part(
    body,
    'wiper-cover',
    '甩料器上壳',
    '长槽限定触发滑块和刮片的水平行程。选择甩料传动视角可观察内部。',
    [0, 0, 0],
    [0, 29, -3]
  )
  // The installed housing has two actual slots. No cap crosses the
  // input tongue at the rear or the moving blade stud at the front.
  box(top, [44.4, 1.4, 11], [-5, 0.16, -20.25], plastic, 0.54)
  box(top, [44.4, 1.4, 4.1], [-5, 0.16, -31.95], plastic, 0.6)
  box(top, [27.7, 1.4, 4.4], [3.35, 0.16, -27.85], plastic, 0.47)
  box(top, [9.6, 1.4, 4.8], [12.4, 0.16, -12.4], plastic, 0.48)
  box(top, [10, 1.4, 4.8], [-22.2, 0.16, -12.4], plastic, 0.48)
  box(top, [44.4, 11.7, 1.15], [-5, -5.8, -10.65], black, 0.48)
  fastener(top, [-23, -4, -10], 'z', 1.8)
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
  fastener(cup, [1, -7.76, -3], 'y', 1.58, false, 0.79)
  box(cup, [1.2, 6.3, 4.6], [5.55, -4.8, -7.3], plate, 0.5)
  cyl(cup, 0.52, 1.9, [5.56, -4, -5.2], steel, 'z')
  const drive = part(
    body,
    'wiper-input',
    '甩料触发齿条',
    '工具头靠左时，左侧风道外缘抵住凸台，压入齿条。接触面按侧视轮廓推算。',
    [0, 0, 0],
    [-14, 9, -27]
  )
  const key = group(drive)
  key.name = 'wiper-plunger'
  box(key, [24.5, 3.1, 2.7], [-4.2, -4.08, -27.12], black, 0.3)
  box(key, [4.1, 6.5, 3.1], [-13.55, -1.57, -27.8], plastic, 0.42)
  box(key, [10.4, 1.47, 5.84], [-17.24, 1.65, -26.46], plastic, 0.54)
  box(key, [5.5, 7.6, 3.55], [-19.7, 5.1, -25.16], plastic, 1.07)
  // Contact is on the outer left wall of the cooling duct, not on the
  // nozzle. At full stroke the plane is x = -16.95 - 9.5 = -26.45.
  group(key, [-16.95, 7.55, -25.16]).name = 'wiper-contact'

  const blade = part(
    body,
    'wiper-flap',
    '甩料刮片与齿条',
    '向右让出接料空间。拉簧复位时快速向左扫过固定料槽。',
    [0, 0, 0],
    [17, 10, 43]
  )
  const slide = group(blade)
  slide.name = 'wiper-slide'
  box(slide, [0.6, 7.1, 18.6], [0, -3.96, 0], black, 0.23)
  box(slide, [0.7, 10, 1.6], [0, -2.45, -9], black, 0.3)
  box(slide, [4.55, 0.65, 5.5], [0, 1.54, -11.2], plate, 0.28)
  cyl(slide, 1.12, 11, [0, -3.34, -13], black)
  fastener(slide, [0, 1.94, -12.5], 'y', 1.78)
  box(slide, [22.1, 3, 2.04], [0, -8.17, -13.94], black, 0.24)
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
  rotor.name = 'wiper-shaft'
  cyl(body, 2.55, 1.15, [-5, -10.62, -22], plastic)
  cyl(top, 2.55, 1.15, [-5, -1.08, -22], plastic)
  cyl(rotor, 1.35, 11, [0, -5.8, 0], steel)
  const resin = mat(0xc6d5df, 0.23, 0.29)
  for (const [n, y, r] of [
    [12, -4.08, 3.25],
    [24, -8.17, 6.5],
  ]) {
    cyl(rotor, r - 0.54, 3.2, [0, y, 0], resin)
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n
      box(rotor, [0.72, 3.1, 0.83], [Math.sin(a) * r, y, Math.cos(a) * r], resin, 0.13).rotation.y = a
    }
    const big = n === 24
    // The same pitch on both racks. Half a pitch puts the gear tooth
    // opposite a rack valley at the rest stop. Offset by the rack datum,
    // otherwise both tooth sets intersect as soon as the head moves.
    const pitch = (Math.PI * 2 * r) / n
    for (let j = big ? -12 : -2; j <= (big ? 0 : 7); j++) {
      const x = (big ? 9.7 : -5) + (j + 0.5) * pitch
      box(big ? slide : key, [0.73, 2.9, 1.02], [x, y, big ? -15.44 : -25.31], plastic, 0.13)
    }
  }
  const spring = part(
    body,
    'wiper-spring',
    '复位拉簧',
    '刮片向右退让时拉长，回程将刮片拉向废料出口。',
    [-24, -9.3, -11.99],
    [-14, -12, 8]
  )
  const coil = group(spring)
  coil.name = 'wiper-coil'
  cyl(spring, 0.61, 4, [0, 0, 0], steel)
  cyl(slide, 0.61, 3.5, [0, -9.3, -11.99], steel)
  box(slide, [2.74, 1.18, 2.3], [0, -7.76, -12.47], black, 0.32)
  const points: V[] = []
  for (let i = 0; i <= 216; i++)
    points.push([(i / 216) * 10, Math.cos((i * Math.PI) / 6) * 0.77, Math.sin((i * Math.PI) / 6) * 0.77])
  tube(coil, points, 0.19, steel)
  return {
    body,
    top,
    update(wipe: number) {
      key.position.x = -9.5 * wipe
      slide.position.x = scraperX(wipe)
      rotor.rotation.y = (9.5 * wipe) / 3.25
      coil.scale.x = (slide.position.x + 24) / 10
    },
  }
}
