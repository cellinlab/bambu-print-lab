import * as T from 'three'
import { box, cyl, group, label, part, screw, tube } from './kit'
import { glass, mesh, joinPlastics, graphite, gray, black, rubber, silver, wire } from './h3-ams-parts'
import { sevenReels } from './p3-ams-feed'
import type { Frame } from '../sim/motion'

const sides = [-1, 1]
type Profile = [height: number, width: number, depth: number, radius: number]
// Continuous rounded annuli allow the waist and crown to taper independently.
function shell(owner: T.Group, rows: Profile[], material: T.Material, cap = false) {
  const p: number[] = [],
    faces: number[] = []
  const steps = 14,
    n = 4 * (steps + 1)
  for (const [h, w, d, r] of rows)
    for (let side = 0; side < 4; side++)
      for (let j = 0; j <= steps; j++) {
        const a = ((side + j / steps) * Math.PI) / 2
        p.push(
          (side === 1 || side === 2 ? -1 : 1) * (w / 2 - r) + Math.cos(a) * r,
          h,
          (side < 2 ? 1 : -1) * (d / 2 - r) + Math.sin(a) * r
        )
      }
  for (let ring = 0; ring < rows.length - 1; ring++)
    for (let i = 0; i < n; i++) {
      const a = ring * n + i,
        b = ring * n + ((i + 1) % n)
      faces.push(a, a + n, b, b, a + n, b + n)
    }
  if (cap) {
    const base = (rows.length - 1) * n
    for (let i = 1; i < n - 1; i++) faces.push(base, base + i + 1, base + i)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return mesh(owner, geo, material)
}

function lid(frame: T.Group) {
  const cover = part(
    frame,
    'p3-ams-lid',
    'AMS 3P 烟灰上盖',
    '后缘铰链、弧形罩和密封边组成一体式上盖。',
    [0, 752, -244],
    [0, 370, -318]
  )
  const panel = group(cover, [0, -752, 244])
  const shape: Profile[] = [
    [752, 402, 492, 28],
    [767, 402, 491, 28],
  ]
  for (let j = 1; j <= 28; j++) {
    const a = (j * Math.PI) / 56,
      c = Math.cos(a)
    shape.push([767 + 168 * Math.sin(a), 402 - 39 * (1 - c ** 0.48), 491 - 264 * (1 - c), 28 - 9 * Math.sin(a)])
  }
  shell(panel, shape, glass(0.51, '#252e3c'), true).renderOrder = 12
  shell(
    panel,
    [
      [751, 399, 490, 28],
      [752.5, 402, 492, 28],
      [757, 402, 492, 28],
    ],
    graphite
  )
  const handle = part(panel, 'p3-ams-handle', '上盖拉手', '拉手位于盖体前缘中间。', [0, 751, 246], [0, 0, 65])
  box(handle, [175, 19, 13], [0, 0, 0], black, 5.8)
  box(handle, [149, 4, 7], [0, -8, 1], rubber, 1.9)
  const struts = sides.map((s) => {
    for (let i = -1; i <= 1; i++) cyl(i === 0 ? frame : panel, 8.5, 31, [s * 136 + 32 * i, 752, -244], black, 'x')
    cyl(panel, 2.6, 99, [s * 136, 752, -244], silver, 'x')
    box(panel, [9, 18, 138], [s * 198, 752, -137], graphite, 4.4)
    box(panel, [4, 5, 28], [s * 200, 785, -131], gray, 1.9)
    const strut = part(
      frame,
      'p3-ams-strut-' + (s === 1 ? 'r' : 'l'),
      (s === 1 ? '右' : '左') + '侧盖撑',
      '镂空支撑杆随上盖转动，下端沿侧槽滑动。',
      [s * 170, 774, -125],
      [s * 74, 97, -37]
    )
    const slider = group(strut)
    box(panel, [29, 23, 36], [s * 185, 774, -125], graphite, 3)
    box(panel, [4.5, 44, 40], [s * 198, 796, -125], black, 2)
    for (let j = 0; j < 3; j++) box(panel, [17, 33, 2], [s * 190, 800, -137 + 12 * j], graphite, 0.6)
    cyl(slider, 4, 22, [0, 0, 0], silver, 'x')
    for (const k of sides) box(slider, [5, 140, 4], [0, -68, k * 8], gray, 0.9)
    for (const k of [0, -40, -117, -136]) box(slider, [6, 8, 18], [0, k, 0], graphite, 1.4)
    box(frame, [21, 9, 89], [s * 170, 741, -140], graphite, 2)
    box(frame, [8, 2, 74], [s * 170, 746, -140], rubber, 1)
    return slider
  })
  return (openness: number, inspect: boolean) => {
    panel.visible = !inspect
    const a = 1.055 * openness
    cover.rotation.x = -a
    for (const p of struts) {
      const y = 22 * Math.cos(a) + 119 * Math.sin(a),
        z = 119 * Math.cos(a) - 22 * Math.sin(a)
      p.position.set(0, y - 22, z - 119)
      p.rotation.x = Math.atan2(z - 78, y + 8)
    }
  }
}

function chassis(frame: T.Group) {
  const pane = part(
    frame,
    'p3-ams-window',
    '上腔室透窗',
    '前窗下方是可伸缩挂架，透过窗口可观察七路料管和供电线。',
    [0, 0, 0],
    [0, 0, 215]
  )
  const waist: Profile[] = [
    [540, 405, 498, 26],
    [554, 402, 495, 26],
    [664, 387, 470, 27],
    [685, 388, 471, 27],
    [718, 399, 485, 27],
    [752, 403, 493, 28],
  ]
  shell(pane, waist, glass(0.48, '#202632')).renderOrder = 7
  shell(
    frame,
    [
      [540, 405, 498, 26],
      [545, 405, 498, 26],
      [549, 402, 495, 26],
    ],
    black
  )
  shell(
    frame,
    [
      [685, 384, 466, 25],
      [703, 389, 473, 25],
      [742, 400, 488, 27],
      [749, 403, 492, 28],
      [752, 403, 492, 28],
      [752, 390, 480, 28],
    ],
    black
  )
  label(frame, 'A M S  3 P', [143, 727, 242], 56, 10, '#d6d9dd').rotation.x = -0.18
  for (const s of sides) {
    const code = s > 0 ? 'r' : 'l',
      title = s > 0 ? '右' : '左'
    const truss = part(
      frame,
      'p3-ams-truss-' + code,
      title + '侧支撑架',
      '三角形腹杆连接上部料仓和定位底座。',
      [s * 181, 0, 0],
      [s * 84, 0, 0]
    )
    const panel = part(
      truss,
      'p3-ams-side-' + code,
      title + '磁吸维护板',
      '下缘插入支撑架，磁铁固定上缘。取下后可接近导管及控制板接线。',
      [s * 12, 637, 0],
      [s * 106, 0, 0]
    )
    box(panel, [2.5, 173, 417], [0, 0, 0], glass(0.42, '#181c24'), 1.2).renderOrder = 9
    box(truss, [14, 11, 417], [0, 547, 0], black, 3)
    box(truss, [16, 18, 416], [0, 741, 0], graphite, 4)
    box(truss, [12, 13, 412], [0, 676, 0], graphite, 3)
    for (let k = 0; k < 5; k++)
      box(truss, [12, 98, 11], [0, 709, 76 * (k - 2)], graphite, 2).rotation.x = k % 2 === 0 ? 0.864 : -0.864
    for (const a of sides) {
      box(truss, [17, 201, 19], [0, 646, a * 205], black, 4)
      box(truss, [12, 67, 13], [0, 653, a * 181], graphite, 3).rotation.x = -0.77 * a
      cyl(truss, 6.7, 2, [s * 9, 719, a * 184], gray, 'x')
      cyl(truss, 4.9, 30, [-s * 14, 525, a * 186], gray)
      box(truss, [29, 5, 27], [-s * 10, 543, a * 186], black, 2)
      screw(truss, [-s * 14, 547, a * 186], 'y', 3)
    }
    const pocket = part(
      frame,
      'p3-ams-packet-' + code,
      title + '侧干燥剂槽',
      '上盖撑杆旁放置干燥剂包。',
      [s * 147, 724, -118],
      [s * 90, 138, -145]
    )
    box(pocket, [25, 55, 94], [0, 0, 0], graphite, 4)
    box(pocket, [17, 15, 76], [0, 28, 0], '#e6dec5', 4)
    for (let i = -4; i <= 4; i++) box(pocket, [22, 2, 2], [0, 36, i * 8], black, 0.5)
  }
  const tray = part(
    frame,
    'p3-ams-tray',
    '七盘托架与密封边',
    '奇数盘位在前，偶数盘位在后。后排 2、4 号位可另装烘干模块。',
    [0, 0, 0],
    [0, 88, 0]
  )
  box(tray, [360, 13, 461], [0, 696, 0], black, 5)
  for (const s of sides) {
    box(tray, [339, 7, 12], [0, 707, 229 * s], graphite, 2)
    for (let j = -3; j <= 3; j++) box(tray, [8, 8, 202], [j * 41, 705, s * 127], graphite, 2)
  }
  const back = part(
    frame,
    'p3-ams-back',
    '后壁与外挂料入口',
    '横向排列的外部料管入口位于后壁中部偏上。',
    [0, 634, -229],
    [0, 0, -98]
  )
  box(back, [354, 174, 9], [0, 0, 0], black, 4)
  box(back, [118, 24, 18], [0, 2, -7], graphite, 6)
  for (let i = -3; i <= 3; i++) {
    cyl(back, 6.4, 9, [i * 15, 2, -14], gray, 'z')
    cyl(back, 2.3, 2, [i * 15, 2, -19], rubber, 'z')
  }
  for (const a of sides) for (const b of sides) screw(back, [167 * a, 73 * b, -5], 'z', 2.6).rotation.y = Math.PI
  return tray
}

function wiring(frame: T.Group) {
  const data = part(
    frame,
    'p3-ams-bus',
    'Bambu Bus 六芯线',
    '连接后方 AMS 端子与打印机后板的六针插座。',
    [0, 0, 0],
    [0, 0, -125]
  )
  box(data, [24, 43, 13], [158, 718, -242], graphite, 4)
  for (const y of [708, 727]) {
    cyl(data, 8, 6, [158, y, -248], rubber, 'z')
    for (let k = 0; k < 6; k++)
      cyl(
        data,
        1.1,
        1.8,
        [158 + 4 * Math.sin((k * Math.PI) / 3), y + 4 * Math.cos((k * Math.PI) / 3), -251],
        silver,
        'z',
        8
      )
  }
  const plug = (x: number, y: number, z: number) => {
    cyl(data, 7, 19, [x, y, z - 9], black, 'z')
    box(data, [5, 3, 13], [x, y + 6, z - 7], gray, 1)
    for (let k = 0; k < 5; k++) cyl(data, 5 - k * 0.3, 1.7, [x, y, z - 19 - 2 * k], rubber, 'z')
  }
  plug(158, 727, -251)
  plug(-75, 272, -269)
  tube(
    data,
    [
      [158, 727, -277],
      [155, 710, -302],
      [127, 598, -315],
      [48, 375, -311],
      [-48, 255, -317],
      [-75, 265, -312],
      [-75, 272, -294],
    ],
    2.9,
    wire
  )
  const controller = part(
    frame,
    'p3-ams-board',
    '工具头线束控制板',
    '工具头控制板线缆通过右侧支撑架接至机身顶部右后角。',
    [0, 0, 0],
    [0, 31, -85]
  )
  box(controller, [260, 5, 18], [0, 649, -17], graphite, 1)
  for (let k = -3; k <= 3; k++) box(controller, [19, 9, 14], [38 * k - 4, 642, -17], black, 2)
  box(controller, [26, 14, 8], [157, 547, -230], rubber, 1.5)
  tube(
    controller,
    [
      [126, 649, -17],
      [149, 649, -89],
      [156, 628, -177],
      [159, 589, -223],
      [157, 549, -230],
    ],
    2.6,
    wire
  )
}

export function createP3AMS(upper: T.Group) {
  const frame = part(
    upper,
    'p3-ams-frame',
    'AMS 3P 七路供料系统',
    '按选装七个 1.75 mm 打印头演示。耗材需先手动穿入各自的打印头。',
    [0, 0, 0],
    [0, 60, 0]
  )
  const tray = chassis(frame)
  const raise = lid(frame)
  wiring(frame)
  const feeds = sevenReels(frame, tray)
  joinPlastics(frame)
  return {
    update(f: Frame, colors: string[], explode: number, open: number | boolean, inspect = false) {
      raise(Number(open), inspect)
      feeds(f, colors, explode)
    },
  }
}
