import * as T from 'three'
import { box, cyl, fastener, group, mat, part, tube } from './kit'
import { blocker, front, selector } from './h2-drive'
import { contour, slab } from './chassis-detail'
import { stockPosition, throatLength } from './h2-feed'
import { type H2, alloy, amber, brass, charcoal, graphite, ink, sides, silver, steel, tau, text } from './h2-cabinet'
import type { Frame } from '../sim/motion'
import { vortek as makeVortek } from './h2-vortek'

const sock = mat(0x242325, 0.045, 0.79),
  nozzle = mat(0xa4998f, 0.79, 0.24)
const clamp = (x: number) => Math.max(0, Math.min(1, x))

function tip(parent: T.Group) {
  // Radius, elevation. The 0.4 mm orifice stays open even in the macro view.
  const profile = [
    [0.2, 1.4],
    [0.2, 0],
    [0.54, 0],
    [0.74, 0.15],
    [1.94, 2.3],
    [2.05, 2.55],
    [2.05, 4.35],
    [0.2, 4.35],
  ]
  const mesh = new T.Mesh(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      36
    ),
    nozzle
  )
  mesh.receiveShadow = mesh.castShadow = true
  parent.add(mesh)
  cyl(parent, 0.195, 0.1, [0, 1, 0], ink)
  cyl(parent, 3.5, 1.6, [0, 3.95, 0], steel, 'y', 6)
}

function hotend(host: T.Group, key: string, title: string, side: number, induction = false) {
  const unit = part(
    host,
    'h2-tool-hotend-' + key,
    title,
    induction
      ? '右侧可换感应热端。磁感应加热座和送料齿轮留在滑车上。'
      : '快拆热端内有隔热喉管、散热片、加热体和 0.4 mm 喷嘴。',
    [0, 0, 0],
    [side * 27, -46, 35]
  )
  const needle = part(
    unit,
    'h2-tool-nozzle-' + key,
    '喷嘴 · ' + title,
    '0.4 mm 出口在锥面底端中心。',
    [0, 0, 0],
    [0, -22, 14]
  )
  tip(needle)
  cyl(unit, 2.15, 14.5, [0, 21.8, 0], steel)
  cyl(unit, 1.16, 11.2, [0, 30.4, 0], brass)
  box(unit, [11, 12, 10], [0, 10.5, 0], brass, 0.9)
  for (let i = 0; i < 6; i++) box(unit, [15.2 - i * 0.42, 1.13, 10.3], [0, 20.3 + i * 2.15, 0], graphite, 0.25)
  box(unit, [14.6, 2.55, 11], [0, 33, 0], charcoal, 0.46)
  if (induction) {
    box(unit, [11.8, 12.7, 11.7], [0, 10, 0], charcoal, 0.7)
    box(unit, [13.9, 4.5, 11.4], [0, 17.4, 0], ink, 0.4)
    cyl(unit, 3.6, 2.8, [0, 3.5, 0], graphite)
    for (const s of sides) {
      box(unit, [1.8, 14.3, 2.24], [s * 6.59, 26, 5.41], ink, 0.51)
      box(unit, [1.5, 9.1, 8.4], [s * 6.15, 11.53, 0], graphite, 0.57)
    }
    box(unit, [14.2, 3.6, 12], [0, 32.8, 0], ink, 0.35)
    box(unit, [4.1, 2.6, 10.3], [0, 36, 0], graphite, 0.42)
    for (const s of sides) box(unit, [1.32, 15, 8.5], [s * 5.5, 10.8, 0], alloy, 0.5)
    cyl(unit, 3.7, 2.2, [0, 17.5, 0], charcoal)
    box(unit, [5, 6.5, 1.1], [0, 26, 5.25], charcoal)
    for (let i = -1; i <= 1; i++) box(unit, [0.68, 3.7, 0.33], [i * 1.2, 26, 5.91], brass)
  } else {
    const clip = part(
      unit,
      'h2-tool-lock-' + key,
      '热端卡簧 · ' + title,
      '弹簧夹和硅胶套分别覆盖加热体。',
      [0, 0, 0],
      [side * 15, 0, 29]
    )
    tube(
      clip,
      [
        [-6.65, 13, -4],
        [-6.6, 13, 5],
        [-5, 13, 6],
        [4, 13, 6],
        [6, 12, 4],
        [6, 11, -3],
      ],
      0.52,
      steel
    )
    for (const s of sides) cyl(clip, 1.3, 10, [s * 5.83, 10, 4.9], steel)
    // The pair of curled lugs and the sprung clasp remain on the
    // heater underneath the removable insulating boot (BV1cAZ8YiEAV).
    box(clip, [14.7, 10.8, 1.12], [0, 11, 5.7], steel, 0.62)
    for (const s of sides) {
      box(clip, [2.74, 9.85, 1.24], [s * 5.6, 11, 6.3], alloy, 0.46)
      cyl(clip, 0.87, 10.84, [s * 3.7, 11, 6.52], steel)
      cyl(clip, 1.18, 0.69, [s * 5.54, 11.1, 6.99], charcoal, 'z')
    }
    box(clip, [3.82, 10.4, 0.89], [0, 11, 6.47], graphite, 0.36)
    for (const x of [-1.13, 1.13]) box(clip, [0.43, 8.88, 0.45], [x, 11, 6.94], steel)
    const silicone = part(
      unit,
      'h2-tool-sock-' + key,
      '隔热套 · ' + title,
      '包覆加热体，前面为高温提示标记。',
      [0, 0, 0],
      [0, 1, 62]
    )
    box(silicone, [18.88, 16.64, 15.2], [0, 12.26, 0], sock, 1.62)
    box(silicone, [14.41, 5.21, 11.75], [0, 5.24, 0], sock, 0.93)
    box(silicone, [8.25, 1.72, 8.4], [0, 2.86, 0], charcoal, 0.38)
    box(silicone, [16.4, 5.2, 11.65], [0, 22.8, 0], charcoal, 0.61)
    // Only the nozzle size is legible. Use a nozzle pictogram
    // beside the separator, without inventing a revision number.
    for (const x of [-5.2, -2.85]) {
      cyl(silicone, 0.85, 1.68, [x, 23.33, 5.76], silver)
      cyl(silicone, 0.48, 0.74, [x, 22.11, 5.75], silver)
    }
    box(silicone, [0.22, 2.6, 0.19], [-0.42, 22.82, 5.83], alloy)
    text(silicone, '0.4', [3.37, 22.88, 5.9], 5.46, 3.25)
    text(silicone, 'CAUTION HOT', [0, 9.84, 7.68], 13.4, 1.94, '#ffa34b')
    for (let j = -1; j <= 1; j++) {
      const x = 2 * j
      tube(
        silicone,
        [
          [x, 12.4, 7.66],
          [x - 0.41, 13.63, 7.66],
          [x + 0.42, 15.89, 7.66],
          [x, 17.2, 7.66],
        ],
        0.2,
        amber
      )
    }
    box(silicone, [6.8, 0.32, 0.32], [0, 11.65, 7.7], amber)
  }
  return unit
}

function extruder(parent: T.Group, side: number, id: H2) {
  const dual = id !== 'h2s'
  const end = side === 1 ? 'right' : 'left'
  const title = dual ? (side === 1 ? '右' : '左') : ''
  const x = dual ? side * 12.5 : 0
  const feeder = part(
    parent,
    'h2-tool-feed-' + end,
    title + '挤出通道',
    '入口接头、驱动轮、压丝轮与回位弹簧。滚轮随耗材行程转动。',
    [x, 0, 0],
    [side * 36, 48, 44]
  )
  cyl(feeder, 4.96, 7, [0, 107, 0], graphite)
  cyl(feeder, 3.9, 1.4, [0, 111, 0], steel)
  cyl(feeder, 2.6, 1, [0, 111.7, 0], ink)
  box(feeder, [12, 14, 9], [0, 97, 0], graphite, 1)
  box(feeder, [13, 22, 11], [0, 51, 0], graphite, 0.8)
  cyl(feeder, 2.8, 20, [0, 81, 0], alloy)
  cyl(feeder, 2.45, 7.5, [0, 37.5, 0], graphite)
  box(feeder, [21.5, 6.4, 6.2], [0, 76, 1.5], ink, 1.3)
  box(feeder, [6.8, 5, 4], [side * 6, 91, 5], graphite, 0.64)
  for (const bias of sides) {
    cyl(feeder, 2.1, 8, [bias * 5.25, 67, -2.4], steel, 'z')
    box(feeder, [4, 13, 5.4], [bias * 7.6, 70, -0.5], silver, 0.91)
  }
  const rollers = sides.map((s) => {
    const r = group(feeder, [s * 5.25, 67, 4])
    cyl(r, 4.93, 7.7, [0, 0, 0], s === 1 ? steel : brass, 'z')
    for (let i = 0; i < 16; i++) {
      const angle = (i * tau) / 16
      box(r, [1.2, 0.8, 6.2], [4.88 * Math.sin(angle), 4.88 * Math.cos(angle), 0], alloy).rotation.z = -angle
    }
    cyl(r, 2.2, 8.6, [0, 0, 0], ink, 'z')
    fastener(r, [0, 0, 4.36], 'z', 1.55)
    return r
  })
  const pivot = group(feeder, [side * 13, 84, 10.8])
  const lever = part(
    pivot,
    'h2-tool-cutter-' + end,
    title + '切料臂',
    '侧面摆臂抵达碰桩时压下刀片。切料后弹簧复位。',
    [0, 0, 0],
    [side * 50, 0, 0]
  )
  box(lever, [5, 45, 5], [side * 4.12, -16, 0], silver, 1.46).rotation.z = side * 0.1
  box(lever, [6.8, 16, 5.8], [side * 2, -33.4, 0], alloy, 0.94).rotation.z = -side * 0.55
  cyl(lever, 3.93, 6, [0, 0, 0], alloy, 'z')
  fastener(lever, [0, 0, 3.22], 'z', 2.18)
  box(lever, [4.5, 5.4, 12], [side * 0.75, -37, -4.6], graphite, 0.52)
  const cutter = group(lever, [-side * 10.1, -39, -10.8])
  cutter.name = 'h2-edge-' + end
  box(cutter, [14.3, 1.2, 8], [side * 7.15, 0, 0], steel, 0.29)
  const strike = group(lever, [side * 5.8, -14.5, -4])
  strike.name = 'h2-strike-' + end
  box(strike, [6.4, 8, 14], [0, 0, 0], graphite, 0.65)
  const winding = Array.from({ length: 61 }, (_, i): [number, number, number] => [
    side * (4.6 + i * 0.152),
    91 + 1.63 * Math.sin((tau * i) / 8),
    8 + 1.63 * Math.cos((tau * i) / 8),
  ])
  tube(feeder, winding, 0.37, steel)
  const corePaint = new T.MeshStandardMaterial({ color: 0xd1d3d6 })
  const strand = cyl(feeder, 0.875, throatLength, [0, 74, 0], corePaint)
  strand.name = 'h2-filament-' + end
  strand.userData.dynamic = true
  return (f: Frame, mm: number, colors: string[]) => {
    const { slot, throat } = stockPosition(f, id, dual && side === 1)
    corePaint.color.set(colors[slot] ?? '#d1d3d6')
    strand.visible = throat > 0
    strand.scale.y = throat / throatLength
    strand.position.y = 112 - throat / 2
    for (const [i, r] of rollers.entries()) r.rotation.z = (sides[i] * mm) / 4.9
    const cut = dual && f.attached !== (side === 1 ? 1 : 0) ? 0 : clamp(f.cut)
    pivot.rotation.z = -side * cut * 0.2
  }
}

function fanAndDucts(parent: T.Group, dual: boolean, vortek: boolean) {
  const ducts = part(
    parent,
    'h2-tool-cooling',
    '模型冷却风道',
    '后部离心风扇向左右风道送风，出口朝向喷嘴下方。',
    [0, 0, 0],
    [0, -19, -80]
  )
  const rotor = group(ducts, [0, 77, -56])
  cyl(ducts, 21, 9, [0, 77, -50], charcoal, 'z')
  cyl(rotor, 7, 4, [0, 0, 0], graphite, 'z')
  for (let i = 0; i < 20; i++) {
    const a = (tau * i) / 20
    box(rotor, [10, 2, 4], [12.4 * Math.cos(a), 12.4 * Math.sin(a), 0], graphite, 0.52).rotation.z = a + 0.3
  }
  for (const s of sides) {
    if (vortek && s === 1) {
      // The induction pickup descends between the short duct and the fork.
      box(ducts, [10, 29, 13], [8, 24, -23], charcoal, 1.65)
      box(ducts, [12, 6.3, 17], [9, 10, -17], graphite, 0.91).rotation.x = 0.24
      for (let i = -2; i <= 2; i++) box(ducts, [1.3, 2, 0.6], [9 + i * 2.1, 8, -8.6], ink, 0.19)
      continue
    }
    const x = s * (dual ? 27.7 : 16)
    box(ducts, [10, 29, 28], [x, 21, -1], charcoal, 2.8)
    box(ducts, [dual ? 8.7 : 8.15, 7.7, 20], [x - s * 1.8, 8.85, 1.65], ink, 1.75).rotation.z = -s * 0.24
    text(ducts, 'Bambu Lab', [x + s * 5.03, 27, 0], 16.3, 3.42)?.rotation.set(0, (s * Math.PI) / 2, 0)
    if (dual) box(ducts, [9, 12, 19], [x, 35.6, -6.6], charcoal, 1.88)
    box(ducts, [10, 29, 14], [x, 30, -18], charcoal, 1.9).rotation.x = -0.62
    const lip = group(ducts, [x - s * 2.7, 8.75, 0])
    lip.rotation.z = -s * 0.5
    box(lip, [6.4, 7.6, 17], [0, 0, 0], graphite, 1)
    for (let k = -2; k <= 2; k++) box(lip, [5.3, 0.35, 2.3], [0, -3.79, k * 2.9], ink, 0.1)
  }
  box(ducts, [39, 35, 21], [0, 45, -43], charcoal, 5).rotation.x = -0.51
  // Two narrow light apertures reflected on the nozzle socks in the
  // front view. These illuminate the camera's field below the heat sinks.
  const light = new T.MeshBasicMaterial({ color: 0xd5eaff })
  for (const s of sides) {
    if (vortek && s > 0) {
      // The short right duct sits behind the Vortek latch. Mount the
      // illuminator on its lip, clear of the landing fork and cartridge.
      box(ducts, [2, 10, 8], [13.74, 14.9, -13.81], charcoal, 0.53)
      box(ducts, [1.13, 7.22, 0.61], [13.74, 14.9, -9.62], light, 0.21)
    } else {
      const x = dual ? s * 22.9 : s * 11.3
      box(ducts, [0.82, 9.6, 3.1], [x - s * 0.65, 15, 5.4], light, 0.41).rotation.z = -s * 0.13
    }
  }
  const lens = part(
    parent,
    'h2-tool-camera',
    '喷嘴观察相机',
    '热端后方的镜头朝向喷嘴尖端和排废槽。',
    [0, 13, -24],
    [0, -41, -50]
  )
  box(lens, [15, 10, 13], [0, 0, 0], ink, 2)
  cyl(lens, 3.8, 5, [0, -1, 6], graphite, 'z').rotation.x += 0.34
  cyl(lens, 2.6, 1.2, [0, -2, 8.2], mat(0x142538, 0.43, 0.13), 'z').rotation.x += 0.34
  return rotor
}

export function printHead(root: T.Group, carriage: T.Group, id: H2) {
  const dual = id !== 'h2s',
    vortek = id === 'h2c'
  const block = part(
    carriage,
    'h2-tool-main',
    id.toUpperCase() + ' 工具头',
    dual
      ? '同一滑车上的两条独立挤出通道，喷嘴水平间距按 25 mm 建模。'
      : '单通道直驱挤出机，侧面切料臂和后部冷却风机随滑车移动。',
    [0, 0, 0],
    [0, 0, 92]
  )
  const back = part(
    block,
    'h2-tool-carrier',
    '线轨滑块与电机座',
    '滑块沿水平导轨移动，皮带固定在上下夹槽内。',
    [0, 0, 0],
    [0, 19, -35]
  )
  box(back, [dual ? 57 : 45, 62, 24], [0, 73, -12], charcoal, 3)
  box(back, [45, 28, 12], [0, 71, -27], silver, 1.45)
  box(back, [45, 10, 43], [0, 105, -28], graphite, 1.5)
  cyl(back, 5.2, 8, [0, 109, -48], ink)
  for (const s of sides) {
    box(back, [11, 8, 21], [s * 18, 70 + s * 20, -27], ink, 0.64)
    for (const h of [49, 95]) fastener(back, [s * (dual ? 23 : 18), h, 1], 'z', 1.88)
  }
  const air = fanAndDucts(block, dual, vortek)
  const gear = dual ? selector(block) : undefined
  const feed = dual ? [extruder(block, -1, id), extruder(block, 1, id)] : [extruder(block, -1, id)]
  const cover = front(block, id)
  const chest = part(
    block,
    'h2-tool-chest',
    '挤出机护板',
    '前盖下方的固定护板。热端交接可见完整护板，切料特写可直接查看护板后的传动机构。',
    [0, 0, 0],
    [0, 23, 95]
  )
  if (dual) box(chest, [46, 59, 1.32], [0, 72, 17], graphite, 1.14)
  else {
    slab(chest, 39, 59, 1.23, 3.6, 0.44, [0, 72, 12.45], graphite, false, [contour(30.6, 19, 9.45)])
    for (const s of sides)
      for (let i = 0; i < 4; i++) box(chest, [7.64, 1.03, 0.51], [s * 12.5, 48 + i * 2.73, 13.31], ink, 0.29)
  }
  box(chest, [dual ? 45 : 38, 6.7, 3.1], [0, 41.2, 15.5], charcoal, 0.55)
  for (const s of sides) {
    for (const h of [47, 63, 96]) fastener(chest, [s * (dual ? 19.8 : 16.7), h, 17.7], 'z', 1.47)
    if (dual) {
      box(chest, [2.8, 25, 2], [s * 15.7, 71.5, 17.62], silver, 0.48).rotation.z = -s * 0.45
      box(chest, [2.3, 16, 2], [s * 15.6, 89.2, 17.62], silver, 0.42).rotation.z = s * 0.66
      box(chest, [2.34, 29.3, 2], [s * 10.32, 56.4, 17.62], alloy, 0.45)
      text(chest, s < 0 ? 'Extruder L' : 'Extruder R', [s * 10.84, 94.46, 18.78], 11.2, 2.28)
      fastener(chest, [s * 9.46, 52, 18.67], 'z', 1.52)
    }
  }
  if (dual) {
    cyl(chest, 9.72, 0.96, [0, 70.2, 17.66], charcoal, 'z')
    cyl(chest, 6.32, 1.6, [0, 70.2, 17.73], graphite, 'z')
    for (const y of [55, 70.2, 85.7]) fastener(chest, [0, y, 18.62], 'z', 1.83)
    box(chest, [2.9, 10.7, 1.4], [0, 44.7, 17.37], ink, 0.71)
    box(chest, [3.4, 8.7, 1.04], [0, 90.36, 17.36], ink, 0.52)
  }
  const first = group(block, [dual ? -12.5 : 0, 0, 0])
  hotend(first, 'left', dual ? '左热端' : '单热端', -1)
  const second = group(block, [12.5, 0, 0])
  const transfer = vortek
    ? makeVortek(root, (pivot, i) => hotend(pivot, 'v' + (i + 1), '感应热端 ' + (i + 1), 1, true))
    : undefined
  if (dual && !vortek) hotend(second, 'right', '右热端', 1)
  const shutter = dual ? blocker(block) : undefined
  let latch: T.Group | undefined
  if (dual) {
    const rail = part(
      block,
      'h2-tool-lift',
      '左热端升降线轨',
      '右侧热端座固定，左侧沿线轨升降。下行切换左喷嘴，上行让出右喷嘴。',
      [-12.5, 29, -9],
      [-28, -17, -36]
    )
    box(rail, [10, 34, 4], [0, 0, 0], steel, 0.33)
    for (const y of [-12, 0, 12]) fastener(rail, [0, y, 2], 'z', 1.35)
    box(first, [16, 15, 2.5], [0, 27, -6], alloy, 0.27)
    for (const s of sides) box(first, [1.54, 15, 4], [s * 6.68, 27, -8], graphite, 0.42)
  }
  {
    const camera = part(
      block,
      'h2-tool-sidecam',
      '工具头定位相机',
      dual ? '侧装镜头用于识别平台标识及双喷嘴偏移校准。' : '侧面小型观察镜头随工具头移动。',
      vortek ? [32, 26, -3] : dual ? [36, 24, 0] : [25.75, 34, 6],
      [36, 0, 24]
    )
    box(camera, [11, 14, 15], [0, 0, 0], charcoal, 2)
    // Square grille visible beside the right duct in BV1HJ5yzEESD.
    box(camera, [8.65, 10.51, 0.84], [0, 0.3, 7.58], graphite, 0.94)
    box(camera, [7.19, 9.37, 0.54], [0, 0.3, 8.1], ink, 0.52)
    for (const side of sides)
      box(camera, [3.58, 0.61, 0.54], [1.62 * side, 0.35, 8.38], graphite, 0.19).rotation.z = -side * 0.31
    box(camera, [0.62, 6.88, 0.54], [0, 2.11, 8.48], graphite, 0.15)
    cyl(camera, 4.2, 2, [0, -7, 0], ink)
    cyl(camera, 2.4, 2.3, [0, -7, 0], mat(0x162132, 0.55, 0.13))
    if (vortek) {
      const base = part(
        second,
        'h2-tool-inductor',
        '非接触感应加热座',
        '加热座跟随右挤出通道移动，交换时只释放感应热端。',
        [0, 0, 0],
        [41, 0, -20]
      )
      box(base, [15, 26, 5], [0, 21, -8], graphite, 1)
      for (let i = 0; i < 6; i++) cyl(base, 4.3, 0.82, [0, 10 + i * 1.6, -7.5], brass)
      box(base, [4.2, 6.7, 16.2], [9.21, 31, -1.24], charcoal, 0.88)
      box(base, [10.56, 6.71, 4.52], [5.24, 31, -8.04], graphite, 0.66)
      for (const y of [29.38, 32.62]) cyl(base, 0.71, 6.61, [9.4, y, 5.16], alloy, 'x')
      latch = group(base, [6, 31, 5.8])
      box(latch, [8, 4.8, 4], [0, 0, 0], steel, 0.8)
    }
  }
  return (f: Frame, colors: string[], lens: string, right: number) => {
    const x = f.x - (dual ? 25 * (right - 0.5) : 0)
    carriage.position.x = x
    // Nozzle coordinates are relative to the active print plane. The
    // corresponding 5 mm bed compensation is factored out in h2-series.
    // The right socket stays rigid in carriage coordinates.
    first.position.y = dual ? 10 * right - 5 : 0
    shutter?.(right)
    air.rotation.z = f.time * f.fan * 93
    const rightIndex = f.hotend
    transfer?.(f, second, rightIndex)
    if (latch) latch.position.x = rightIndex < 0 ? 9 : 6
    const leftSide = (k: number) => id === 'h2s' || (vortek ? k >= 4 : k < 4)
    let leftMM = 0,
      rightMM = 0
    for (const [i, len] of f.lengths.entries()) {
      if (leftSide(i)) leftMM += len
      else rightMM += len
    }
    gear?.(leftMM, rightMM, right)
    feed[0](f, leftMM, colors)
    feed[1]?.(f, rightMM, colors)
    cover(lens, leftMM)
    chest.visible = lens !== 'cut' && (vortek || lens !== 'switcher')
    return x
  }
}
