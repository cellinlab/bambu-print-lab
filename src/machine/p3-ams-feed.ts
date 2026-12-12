import * as T from 'three'
import type { Frame } from '../sim/motion'
import { box, cyl, group, label, part, screw, tube, type V } from './kit'
import { flex } from './head'
import { flangeMaterial, filamentGeometry } from './ams'
import { black, rubber, graphite, gray, silver, white, orange, glass, mesh, wire } from './h3-ams-parts'

const signs = [-1, 1]
const spoolY = 814
const depth = 132
const inletY = 854
const inletZ = 36

function geometry() {
  const sheet = flangeMaterial()
  sheet.transparent = false
  sheet.depthWrite = true
  const bore = new T.LatheGeometry(
    [
      [27, -33],
      [36, -33],
      [36, 33],
      [27, 33],
      [27, -33],
    ].map(([r, y]) => new T.Vector2(r, y)),
    64
  )
  return {
    sheet,
    bore,
    roll: filamentGeometry(),
    rim: new T.TorusGeometry(98.7, 1.3, 8, 80),
    hub: new T.TorusGeometry(28, 1.15, 8, 48),
    flange: new T.RingGeometry(27, 99, 80),
    jig: new T.RingGeometry(78, 90, 72),
    grille: new T.TorusGeometry(87, 4.2, 8, 72),
    shield: glass(0.62, '#414751'),
    ptfe: glass(0.37, '#dfe3eb'),
  }
}
type Kit = ReturnType<typeof geometry>

function guides(tray: T.Group, kit: Kit) {
  const positions = [
    [1, -82],
    [1, 0],
    [1, 82],
    [-1, -41],
    [-1, 41],
  ]
  positions.forEach(([s, x], i) => {
    const guide = part(
      tray,
      'p3-ams-divider-' + (i + 1),
      '料盘隔环 ' + (i + 1),
      '相邻盘位之间的环形隔板，底部与托架相连。',
      [x, 805, s * depth],
      [x * 0.78, 128, s * 104]
    )
    mesh(guide, kit.jig, kit.shield).rotation.y = Math.PI / 2
    mesh(guide, kit.grille, graphite).rotation.y = Math.PI / 2
    for (const a of signs) {
      box(guide, [7, 47, 15], [0, -79, a * 59], graphite, 2)
      screw(guide, [0, -55, a * 59], 'y', 1.85)
    }
  })
}

function wind(tray: T.Group, index: number, x: number, s: number, tint: T.MeshStandardMaterial, kit: Kit) {
  const spool = part(
    tray,
    'p3-ams-spool-' + index,
    '料盘 ' + index + ' · PLA',
    (s > 0 ? '前' : '后') + '排料盘。打印头牵引线材，料盘与下方托辊按实际用量联动。',
    [x, spoolY, s * depth],
    [x * 0.7, 108, s * 187]
  )
  const rotor = group(spool)
  const winding = mesh(rotor, kit.roll, tint)
  winding.userData.dynamic = true
  mesh(rotor, kit.bore, white).rotation.z = Math.PI / 2
  const rail = part(
    tray,
    'p3-ams-rollers-' + index,
    '双托辊 ' + index,
    '成对托辊与料盘圆边相切，可随放卷及回抽双向滚动。',
    [x, spoolY - Math.sqrt(110 ** 2 - 67 ** 2), s * depth],
    [x * 0.48, -41, s * 105]
  )
  const rollers = signs.map((a) => {
    for (const [g, m] of [
      [kit.flange, kit.sheet],
      [kit.hub, white],
      [kit.rim, white],
    ] as const)
      mesh(rotor, g, m, [32.5 * a, 0, 0]).rotation.y = (a * Math.PI) / 2
    const roller = group(rail, [0, 0, a * 67])
    cyl(roller, 8.9, 74, [0, 0, 0], gray, 'x')
    cyl(roller, 4.4, 79, [0, 0, 0], silver, 'x')
    box(roller, [49, 0.27, 1], [0, 8.89, 0], graphite)
    for (const side of signs) {
      cyl(roller, 10, 9, [side * 31, 0, 0], rubber, 'x')
      box(rail, [4, 30, 17], [38 * side, -8, 67 * a], black, 1.6)
    }
    return roller
  })
  const strand = flex(spool, 0.875, tint, 18)
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    d = a.clone()
  // Tangency to a changing roll radius, with mirror-image payout at the back.
  return (mm: number, exploded: number) => {
    const radius = Math.sqrt(Math.max(36 ** 2, 87 ** 2 - (mm * 0.875 ** 2) / (61.25 * 0.86)))
    const angle = (-s * 2 * mm) / (87 + radius)
    rotor.rotation.x = angle
    winding.scale.set(1, radius / 87, radius / 87)
    for (const roller of rollers) roller.rotation.x = -angle * 10
    strand.mesh.visible = exploded < 0.025
    if (!strand.mesh.visible) return
    const y = inletY - spoolY,
      z = inletZ - depth,
      d2 = y * y + z * z,
      tangent = Math.sqrt(d2 - radius * radius)
    a.set(
      Math.sin(angle * 0.0147) * 23,
      (radius * (radius * y - tangent * z)) / d2,
      (s * radius * (radius * z + tangent * y)) / d2
    )
    d.set(0, y, s * z)
    b.lerpVectors(a, d, 0.42)
    c.set(d.x, d.y + 12, d.z + s * 12)
    strand.set(a, b, c, d)
  }
}

function lane(frame: T.Group, tray: T.Group, k: number, kit: Kit) {
  const index = k + 1,
    s = index % 2 ? 1 : -1,
    x = (k - 3) * 41,
    end = (k - 3) * 38
  const tint = new T.MeshStandardMaterial({ roughness: 0.46, metalness: 0.02 })
  const spin = wind(tray, index, x, s, tint, kit)
  const receiver = part(
    tray,
    'p3-ams-inlet-' + index,
    '手动进料口 ' + index,
    '从橙色喇叭口手动穿丝，耗材进入对应打印头后由挤出机牵引。',
    [x, inletY, s * inletZ],
    [x * 0.52, 114, s * 55]
  )
  const bell = group(receiver)
  bell.rotation.x = (s * Math.PI) / 4
  const lip = [
    [3, 0],
    [8.7, 0],
    [8.7, -2],
    [5.3, -6],
    [4.2, -14],
    [2.3, -14],
    [2.3, -5],
    [3, 0],
  ].map((p) => new T.Vector2(...p))
  mesh(bell, new T.LatheGeometry(lip.reverse(), 32), orange)
  cyl(bell, 7.6, 7, [0, -16, 0], black)
  cyl(bell, 2.3, 0.5, [0, -4, 0], rubber)
  box(receiver, [35, 19, 21], [6, -23, -s * 18], graphite, 4)
  box(receiver, [13, 3, 17], [15, -13, -s * 18], black, 1.2)
  const text = label(receiver, String(index), [15, -11, -s * 18], 10, 10, '#f8f8f8')
  text.rotation.x = -Math.PI / 2
  text.renderOrder = 6
  const indicator = new T.MeshStandardMaterial({ color: '#cee2d7', emissive: '#23da77' })
  box(receiver, [7, 1, 1.8], [15, -11.1, -s * 24], indicator, 0.42)
  // Only 1,3,4,5 and 7 have a physically independent straight-through mouth.
  if (index !== 2 && index !== 6) {
    const bypass = part(
      tray,
      'p3-ams-bypass-' + index,
      '直通口 ' + index,
      '为柔性耗材保留的独立通道。当前 1.75 mm PLA 使用上方普通进料口。',
      [x + 12, 705, s * 51],
      [23, 41, s * 145]
    )
    cyl(bypass, 5.1, 6, [0, 1, 0], gray)
    cyl(bypass, 3.8, 1.5, [0, 4, 0], white)
    cyl(bypass, 1.8, 1, [0, 4.5, 0], rubber)
  }
  const run = part(
    frame,
    'p3-ams-guide-' + index,
    'PTFE 导管与信号线 ' + index,
    '每路料管和线束从支架向前引出，分别连接独立打印头。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const route: V[] = [
    [x, inletY, s * inletZ],
    [x, 838, s * 20],
    [x, 808, s * 14],
    [x, 735, s * 14],
    [x, 702, s * 9],
    [end, 678, -31],
    [end, 652, -53],
    [end, 633, -32],
    [end, 630, 3],
    [end, 630, 40],
  ]
  tube(run, route, 2, kit.ptfe).renderOrder = 3
  tube(run, route, 0.875, tint)
  tube(
    run,
    [
      [end - 4.1, 646, -17],
      [end - 4.1, 632, -14],
      [end - 4.1, 630, 3],
      [end - 4.1, 630, 40],
    ],
    1.3,
    wire
  )
  box(run, [23, 17, 27], [end, 630, 8], black, 3)
  for (const [r, z, depth, material] of [
    [6, 23, 9, graphite],
    [5.2, 29, 4, silver],
    [4.45, 33, 4, gray],
    [4.8, 36, 2, orange],
  ] as const)
    cyl(run, r, depth, [end, 630, z], material, 'z')
  return (f: Frame, colors: string[], explode: number) => {
    tint.color.set(colors[k])
    indicator.emissiveIntensity = f.attached === k ? 0.92 : 0.015
    spin(f.lengths[k] ?? 0, explode)
  }
}

export function sevenReels(frame: T.Group, tray: T.Group) {
  const kit = geometry()
  guides(tray, kit)
  const rail = part(
    tray,
    'p3-ams-intake',
    '中央进料座',
    '左右交错的七个进料漏斗分别对应前后排盘位。',
    [0, 766, 0],
    [0, 45, 0]
  )
  box(rail, [325, 127, 38], [0, 0, 0], black, 5)
  box(rail, [322, 12, 52], [0, 60, 0], graphite, 5)
  for (const s of signs) for (const a of signs) screw(rail, [s * 151, 66, a * 18], 'y', 2.4)
  const bracket = part(
    frame,
    'p3-ams-bracket',
    '七路导管支架',
    '七组接头固定在料盘托架下方，前侧留出可动料管空间。',
    [0, 630, 0],
    [0, 18, -100]
  )
  box(bracket, [284, 11, 27], [0, 14, 10], graphite, 3)
  for (const x of [-135, 135]) box(bracket, [9, 64, 27], [x, 39, 10], black, 3)
  const lanes = Array.from({ length: 7 }, (_, k) => lane(frame, tray, k, kit))
  return (f: Frame, colors: string[], explode: number) => {
    for (const update of lanes) update(f, colors, explode)
  }
}
