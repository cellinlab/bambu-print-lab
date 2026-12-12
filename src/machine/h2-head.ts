import * as T from 'three'
import { box, cyl, fastener, group, mat, part, tube } from './kit'
import { slab } from './chassis-detail'
import {
  type H2,
  alloy,
  amber,
  bedY,
  brass,
  charcoal,
  graphite,
  ink,
  sides,
  silver,
  steel,
  tau,
  text,
} from './h2-cabinet'
import type { Frame } from '../sim/motion'
import { stations as rackY } from '../sim/profiles'

const rackX = 185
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
    box(unit, [10, 11, 11], [0, 10, 0], graphite, 0.7)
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
    const silicone = part(
      unit,
      'h2-tool-sock-' + key,
      '隔热套 · ' + title,
      '包覆加热体，前面为高温提示标记。',
      [0, 0, 0],
      [0, 1, 62]
    )
    box(silicone, [17.45, 14.8, 15.2], [0, 11.64, 0], sock, 1.62)
    box(silicone, [14.4, 5.2, 11.65], [0, 20.9, 0], charcoal, 0.61)
    text(silicone, side > 0 ? '1.2 | 0.4' : '1.1 | 0.4', [0, 21, 5.9], 12.6, 3.2)
    text(silicone, 'CAUTION HOT', [0, 8.55, 7.68], 12.8, 1.7, '#ffa34b')
    for (let j = -1; j <= 1; j++) {
      const x = 2 * j
      tube(
        silicone,
        [
          [x, 10.9, 7.66],
          [x - 0.41, 12.1, 7.66],
          [x + 0.42, 13.88, 7.66],
          [x, 15.2, 7.66],
        ],
        0.2,
        amber
      )
    }
    box(silicone, [6.8, 0.32, 0.32], [0, 10.15, 7.7], amber)
  }
  return unit
}

function rack(root: T.Group) {
  const base = part(
    root,
    'h2-rack-base',
    'Vortek 升降机构',
    '右侧双导杆和中央同步带驱动整排感应热端，六个槽位分成三对。',
    [0, 0, 0],
    [169, 0, 0]
  )
  const lift = group(base, [rackX, bedY - 72, 0])
  for (const s of sides) {
    cyl(base, 3.2, 181, [204, 325, 81 * s], steel)
    box(base, [28, 14, 17], [210, 240, s * 81], charcoal, 1.8)
    fastener(base, [196, 240, 81 * s], 'x', 2.1, true)
    cyl(lift, 5.9, 57, [19, 12, 81 * s], silver)
  }
  box(base, [35, 37, 46], [213, 246, 0], graphite, 3)
  cyl(base, 9.6, 20, [194, 246, 0], charcoal, 'x')
  for (const z of [-8, 8]) box(base, [6, 164, 1.8], [191, 324, z], ink, 0.32)
  cyl(base, 8.6, 12, [191, 407, 0], silver, 'x')
  const bar = part(
    lift,
    'h2-rack-bar',
    '六位热端托架',
    '每座设有定位槽和状态灯。下方两组回环随升降架移动。',
    [0, 0, 0],
    [0, 43, 0]
  )
  for (const h of [-11, 40]) box(bar, [12, 5, 208], [19, h, 0], charcoal, 0.85)
  for (const z of [-81, 0, 81]) box(bar, [6.5, 53, 7], [20, 15, z], graphite, 0.56)
  const latch = part(
    bar,
    'h2-rack-actuator',
    '热端锁扣致动器',
    '解锁右侧热端时，与打印头右侧卡扣配合。',
    [20, 50, -90],
    [32, 34, -20]
  )
  box(latch, [13, 19, 39], [0, 0, 0], graphite, 1.7)
  box(latch, [11, 5, 13], [-9, -6, 4], steel, 0.51)
  for (const z of [-11, 11]) fastener(latch, [-6.5, 3, z], 'x', 1.6, true)
  for (const s of sides) {
    const z = s * 47
    tube(
      bar,
      [
        [20, -11, z],
        [20, -50, z],
        [20, -66, z],
        [20, -75, z + s * 10],
        [20, -72, z + s * 20],
        [20, -52, z + s * 22],
        [20, -30, z + s * 22],
        [20, -11, z + s * 22],
      ],
      2.1,
      ink
    )
    for (let i = 0; i < 8; i++) box(bar, [6.8, 4.8, 6.7], [20, -20 - 6 * i, z], graphite, 0.45)
  }
  const hooks = rackY.map((y, i) => {
    const dock = part(
      bar,
      'h2-rack-seat-' + (i + 1),
      '感应热端座 ' + (i + 1),
      '两片导向侧壁定位感应热端，前部数字对应从后向前的工位。',
      [0, 0, -y],
      [-20, 8, (i - 2.5) * 25]
    )
    box(dock, [6, 52, 15], [14, 14, 0], ink, 1)
    box(dock, [29, 6, 16], [5, -9, 0], graphite, 0.5)
    for (const s of sides) box(dock, [13, 27, 2.2], [6, 8, 8 * s], charcoal, 0.6)
    box(dock, [4, 37, 6], [6, 10, 9.65], silver, 0.6)
    box(dock, [12, 10, 15], [-2, -5, 0], charcoal, 1)
    const n = text(dock, String(i + 1), [-8.1, -5, 0], 5, 7)
    if (n) n.rotation.y = -Math.PI / 2
    for (let j = 0; j < 4; j++) box(dock, [0.48, 1, 3.2], [-8.17, -9 + j * 2, 5.4], amber).rotation.x = 0.55
    const light = new T.MeshBasicMaterial({ color: 0xc2f4ff })
    box(dock, [1.3, 3.8, 3.65], [3.9, 24, 9.6], light, 0.5)
    // Keep one physical cartridge per seat. It follows the machine axes
    // until seated and the rack afterwards, with no duplicate display mesh.
    const pivot = group(root)
    hotend(pivot, 'v' + (i + 1), '感应热端 ' + (i + 1), 1, true)
    return { dock, pivot, light }
  })
  const at = new T.Vector3()
  return (frame: Frame, seat: T.Group, slot: number) => {
    lift.position.y = bedY - 72 * (1 - clamp(frame.rack))
    for (const [i, { dock, pivot, light }] of hooks.entries()) {
      const inUse = slot === i
      light.color.setHex(inUse ? 0x2c3038 : 0xc7f1ff)
      const origin = inUse ? seat : dock
      origin.getWorldPosition(at)
      pivot.position.copy(root.worldToLocal(at))
    }
  }
}

function extruder(parent: T.Group, side: number, dual: boolean) {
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
  box(lever, [17, 1.2, 8], [-8.5 * side, -39, -8], steel, 0.3)
  box(lever, [6.5, 8, 14], [side * 5.8, -7, -4], graphite, 0.65)
  const winding = Array.from({ length: 61 }, (_, i): [number, number, number] => [
    side * (4.6 + i * 0.152),
    91 + 1.63 * Math.sin((tau * i) / 8),
    8 + 1.63 * Math.cos((tau * i) / 8),
  ])
  tube(feeder, winding, 0.37, steel)
  return (f: Frame, mm: number) => {
    for (const [i, r] of rollers.entries()) r.rotation.z = (sides[i] * mm) / 4.9
    const cut = dual && f.attached !== (side === 1 ? 1 : 0) ? 0 : clamp(f.cut)
    pivot.rotation.z = -side * cut * 0.18
  }
}

// The twin extruder has a central drive and two ribbed links under
// the removable front cover. The tooth counts and ratios are illustrative.
function linkage(parent: T.Group) {
  const mount = part(
    parent,
    'h2-tool-linkage',
    '双路传动机构',
    '中央传动轮和两侧连杆。齿数及传动比例按外观估算。',
    [0, 0, 0],
    [0, 40, 70]
  )
  const wheel = (h: number, r: number, count: number, material: T.Material) => {
    const hub = group(mount, [0, h, 11])
    cyl(hub, r, 2.4, [0, 0, 0], material, 'z', count)
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count
      box(hub, [1, 1.38, 2.2], [(r + 0.25) * Math.sin(a), (r + 0.25) * Math.cos(a), 0], material).rotation.z = -a
    }
    cyl(hub, r * 0.66, 0.68, [0, 0, 1.39], silver, 'z')
    cyl(hub, 2.4, 1.1, [0, 0, 1.67], graphite, 'z')
    fastener(hub, [0, 0, 2.15], 'z', 1.76)
    return hub
  }
  const drive = wheel(61, 14.6, 40, ink)
  const pinion = wheel(91, 5.4, 15, alloy)
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3
    box(drive, [7, 3.3, 0.44], [6.4 * Math.sin(a), 6.4 * Math.cos(a), 1.82], charcoal, 0.19).rotation.z = -a
  }
  cyl(mount, 3.8, 11, [0, 80.65, 8.3], graphite)
  for (let k = 0; k < 6; k++) cyl(mount, 4.6, 0.82, [0, 76.25 + k * 1.72, 8.3], steel).rotation.z = 0.17
  for (const s of sides) {
    const link = group(mount, [s * 15, 78, 11.4])
    box(link, [4.2, 25, 2], [0, 3, 0], silver, 0.87).rotation.z = s * 0.31
    box(link, [4.1, 20, 2], [s * 1.5, -14, 0], silver, 0.82).rotation.z = -s * 0.21
    box(link, [1.75, 17, 0.58], [0, 3, 1], graphite, 0.24).rotation.z = s * 0.31
    box(link, [1.4, 15, 0.58], [s * 1.5, -14, 1], graphite, 0.26).rotation.z = -s * 0.21
    for (const [x, y] of [
      [-3.8, 15],
      [-1.4, 4.4],
      [3, -8],
      [0, -22],
    ]) {
      cyl(link, 2.6, 2.86, [s * x, y, 0], alloy, 'z')
      fastener(link, [s * x, y, 1.47], 'z', 1.26)
    }
    for (const [x, y, r] of [
      [-1, 10, 0.85],
      [-3.5, 5, -0.75],
      [-3, 0, 0.86],
      [3.5, -14, -0.56],
    ]) {
      box(link, [6, 1.22, 0.9], [s * x, y, 0.9], alloy, 0.23).rotation.z = s * r
    }
  }
  return (length: number) => {
    drive.rotation.z = length / 14.6
    pinion.rotation.z = (-drive.rotation.z * 40) / 15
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
      // The open right flank admits the induction hotend horizontally.
      box(ducts, [10, 29, 13], [8, 24, -23], charcoal, 1.65)
      box(ducts, [12, 6.3, 17], [9, 10, -17], graphite, 0.91).rotation.x = 0.24
      for (let i = -2; i <= 2; i++) box(ducts, [1.3, 2, 0.6], [9 + i * 2.1, 8, -8.6], ink, 0.19)
      continue
    }
    const x = s * (dual ? 27.7 : 16)
    box(ducts, [10, 28, 28], [x, 21, -1], charcoal, 2.8)
    box(ducts, [10, 29, 14], [x, 30, -18], charcoal, 1.9).rotation.x = -0.62
    const lip = group(ducts, [x - s * 2.7, 8.75, 0])
    lip.rotation.z = -s * 0.5
    box(lip, [6.4, 7.6, 17], [0, 0, 0], graphite, 1)
    for (let k = -2; k <= 2; k++) box(lip, [5.3, 0.35, 2.3], [0, -3.79, k * 2.9], ink, 0.1)
  }
  box(ducts, [39, 35, 21], [0, 45, -43], charcoal, 5).rotation.x = -0.51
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
  const gear = dual ? linkage(block) : undefined
  const feed = dual ? [extruder(block, -1, true), extruder(block, 1, true)] : [extruder(block, -1, false)]
  const guard = part(
    block,
    'h2-tool-cover',
    '前部防护盖',
    '前盖独立拆分，可查看下方送丝机构及热端锁扣。',
    [0, 0, 0],
    [0, 45, 118]
  )
  const outer = dual ? 54 : 46
  const translucent = new T.MeshPhysicalMaterial({
    color: 0x373d42,
    metalness: 0.14,
    clearcoat: 0.62,
    roughness: 0.23,
    opacity: 0.69,
    transparent: true,
    depthWrite: false,
  })
  slab(guard, outer, 65, dual ? 4.3 : 8, 6, 0.96, [0, 72, 16.4], id === 'h2d' ? translucent : silver, false)
  for (const s of sides)
    box(guard, [3, 60, 16], [s * (outer / 2 - 1.7), 72, 9], id === 'h2d' ? translucent : silver, 1.12)
  if (!dual) {
    cyl(guard, 14.6, 1.4, [0, 75, 20.7], graphite, 'z')
    cyl(guard, 12.64, 1.5, [0, 75, 20.87], ink, 'z')
    cyl(guard, 8.5, 1.6, [0, 75, 21], silver, 'z')
    for (let k = 0; k < 14; k++) {
      const a = (tau * k) / 14
      box(guard, [3.4, 0.66, 0.76], [10.5 * Math.cos(a), 75 + 10.5 * Math.sin(a), 21.84], silver).rotation.z = a + 0.2
    }
  }
  text(guard, 'Bambu Lab', [0, 48, id === 'h2d' ? 18.72 : 20.5], 33, 5.6)
  const status = new T.MeshBasicMaterial({ color: 0xd2f9fb })
  box(guard, [31, 1.6, 1.02], [0, 98, id === 'h2d' ? 18.6 : 20.55], status, 0.47)
  const first = group(block, [dual ? -12.5 : 0, 0, 0])
  hotend(first, 'left', dual ? '左热端' : '单热端', -1)
  const second = group(block, [12.5, 0, 0])
  const transfer = vortek ? rack(root) : undefined
  if (dual && !vortek) hotend(second, 'right', '右热端', 1)
  const shutter = group(block)
  let latch: T.Group | undefined
  if (dual) {
    const pad = part(
      shutter,
      'h2-tool-blocker',
      '联动挡料片',
      '非工作热端抬起后，挡片横移至其喷口下方，减少渗料。',
      [0, 0, 0],
      [0, -27, -18]
    )
    box(pad, [7.4, 1.2, 23], [0, -0.65, -8], graphite, 0.46)
    box(pad, [12, 2.2, 10], [0, -1.16, 0], ink, 0.65)
    cyl(pad, 2.37, 0.36, [0, -0.18, 0], sock)
    box(pad, [5.4, 14, 4.7], [0, 5.4, -17], charcoal, 0.61)
    cyl(pad, 3.5, 4, [0, 12, -17], alloy, 'z')
    const camera = part(
      block,
      'h2-tool-sidecam',
      '工具头定位相机',
      '侧装镜头用于识别平台标识及双喷嘴偏移校准。',
      vortek ? [11, 24, -26] : [36, 24, 0],
      [36, 0, 24]
    )
    box(camera, [11, 14, 15], [0, 0, 0], charcoal, 2)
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
      latch = group(base, [6, 31, 5.8])
      box(latch, [8, 4.8, 4], [0, 0, 0], steel, 0.8)
    }
  }
  return (f: Frame, colors: string[], lens: string) => {
    const t = f.phase === 'switch' ? clamp(f.switchRatio) : 1
    const right = dual ? (f.attached === 1 ? t : 1 - t) : 0
    const x = f.x - (dual ? 25 * (right - 0.5) : 0)
    carriage.position.x = x
    first.position.y = right * 5
    second.position.y = (1 - right) * 5
    shutter.position.set((0.5 - right) * 25, 5 - 3.2 * Math.sin(right * Math.PI) ** 2, 0)
    air.rotation.z = f.time * f.fan * 93
    status.color.set(colors[f.slot] ?? '#c7effd')
    const rightIndex = f.hotend
    transfer?.(f, second, rightIndex)
    if (latch) latch.position.x = rightIndex < 0 ? 9 : 6
    gear?.(f.lengths.reduce((a, b) => a + b, 0))
    const leftSide = (k: number) => id === 'h2s' || (vortek ? k >= 4 : k < 4)
    for (const [i, drive] of feed.entries()) {
      const distance = f.lengths.reduce((sum, n, k) => sum + (leftSide(k) === (i === 0) ? n : 0), 0)
      drive(f, distance)
    }
    guard.visible = lens !== 'cut' && lens !== 'switcher'
    return x
  }
}
