import * as T from 'three'
import type { Frame } from '../sim/motion'
import { joinPlastics } from './h3-ams-parts'
import { advancingCore, feedRoutes, loadedDistance } from './h3-ams-feed'
import { flex } from './head'
import { box, cyl, group, label, part, screw, tube } from './kit'

import {
  work,
  front,
  stroke,
  home,
  sides,
  dark,
  inset,
  graphite,
  frame,
  satin,
  steel,
  chrome,
  gold,
  orange,
  tau,
  clamp,
  extrude,
  cap,
  screwPair,
  makeBridge,
  energyChain,
} from './h3-bridge'
// Side elevations of the cast shell, with the two actual triangular openings
// and the circular hot-end fan opening. Local outline X is world Z.
function shroud(carriage: T.Group, sign: number) {
  const side = part(
    carriage,
    'h3-tool-cover-' + (sign < 0 ? 'l' : 'r'),
    (sign < 0 ? '左' : '右') + '侧工具头外罩',
    sign > 0 ? '上方为窄槽，下部为热端风扇进气口。' : '后部三角窗减重，侧板包覆传动部件。',
    [sign * 21, 0, 0],
    [sign * 84, 43, 0]
  )
  const face = new T.Shape()
  face
    .moveTo(6, 19)
    .lineTo(6, 38)
    .quadraticCurveTo(6, 40, 4.5, 43)
    .lineTo(2.2, 47)
    .lineTo(2.2, 77)
    .lineTo(4.8, 77)
    .lineTo(4.8, 91)
    .quadraticCurveTo(4.8, 98, -2, 98)
    .lineTo(-57, 98)
    .quadraticCurveTo(-62, 98, -62, 92)
    .lineTo(-62, 20)
    .quadraticCurveTo(-62, 14, -56, 14)
    .lineTo(0, 14)
    .quadraticCurveTo(6, 14, 6, 19)
  const fan = new T.Path()
  fan.absarc(-10, 30, 11.1, 0, tau)
  if (sign > 0) face.holes.push(fan)
  for (const y of [31, 57]) {
    const p = new T.Path()
    p.moveTo(-55, y)
      .lineTo(-43, y + 10)
      .lineTo(-55, y + 19)
      .closePath()
    face.holes.push(p)
  }
  const slot = new T.Path()
  slot.moveTo(-12, 51).lineTo(-12, 90).absarc(-7, 90, 5, Math.PI, 0, true).lineTo(-2, 51).closePath()
  face.holes.push(slot)
  const shell = extrude(side, face, 3.65, 0.84, frame)
  shell.rotation.y = -Math.PI / 2
  shell.position.x = 1.825
  box(side, [1, 46, 10], [-sign * 2.65, 73, -7], dark, 0.75)
  box(side, [1, 43, 7.2], [-sign * 1.8, 73, -7], satin, 0.88)
  for (const [cy, cz] of [
    [46, -14],
    [93, -30],
    [52, -32],
    [19, -51],
  ]) {
    cyl(side, 1.7, 0.9, [sign * 2.5, cy, cz], dark, 'x', 14)
    cyl(side, 0.82, 0.7, [sign * 2.8, cy, cz], inset, 'x', 6)
  }
  for (const cy of [24, 79]) {
    cyl(side, 6.5, 6.4, [0, cy, -34], graphite, 'x')
    cyl(side, 5.3, 6.8, [0, cy, -34], steel, 'x')
  }
  for (const [cy, h, d] of [
    [27, 23, 5],
    [91, 13, 4],
    [68, 42, 0.5],
  ]) {
    box(side, [7, h, 13], [-sign * 5.7, cy, d - 6.5], frame, 1.8)
  }
  box(side, [3, 29, 2], [-sign * 5.7, 63, -0.4], satin, 0.63)
  box(side, [3, 3.2, 2.2], [-sign * 5.7, 33.7, 5.2], steel, 0.6)
  if (sign < 0) {
    box(side, [0.65, 22, 11], [-2.74, 31, -10], satin, 0.29)
    for (let k = 0; k < 6; ++k) box(side, [0.56, 1.24, 8], [-3.04, 23 + 3 * k, -10], dark, 0.25)
    return
  }
  cyl(side, 11.6, 1.8, [-sign * 3.65, 30, -10], inset, 'x')
  const wheel = group(side, [0, 30, -10])
  cyl(wheel, 5.5, 3.8, [0, 0, 0], graphite, 'x')
  cyl(wheel, 0.48, 4, [0, 0, 0], steel, 'x')
  for (let i = 0; i < 11; i++) {
    const a = (tau * i) / 11
    const blade = box(wheel, [2.5, 5.1, 1.55], [0, 7.5 * Math.cos(a), 7.5 * Math.sin(a)], graphite, 0.35)
    blade.rotation.set(a + 0.41, 0.58, 0)
  }
  return wheel
}

function makeCarriage(carriage: T.Group) {
  const back = part(
    carriage,
    'h3-tool-carrier',
    'SwapTek 取放工具头',
    '后部沿双光杆滑动，前部抓取整支打印头。',
    [0, 0, 0],
    [0, 12, -64]
  )
  box(back, [42, 84, 21], [0, 56, -24], frame, 2.9)
  box(back, [43, 81, 6], [0, 55, -59], graphite, 1.7)
  box(back, [38, 10, 41], [0, 93, -38], frame, 2.1)
  box(back, [23, 6, 14], [0, 97, -47], dark, 1.7)
  cyl(back, 5, 7, [0, 101.5, -48], dark, 'y', 20)
  cyl(back, 4.2, 1.12, [0, 100.4, -48], satin, 'y', 20)
  box(back, [37, 11, 42], [0, 17, -38], frame, 2)
  box(back, [36, 73, 7], [0, 55, -13.6], dark, 2)
  // Service cover with moulded vents on the chamber side.
  box(back, [39, 78, 1], [0, 55, -62.34], frame, 0.84)
  for (const s of sides) {
    box(back, [1.5, 73, 1], [s * 18, 55, -62.9], satin, 0.46)
    for (const y of [20, 90]) cap(back, s * 15.5, y, -63, -1, 1.3)
  }
  for (let k = 0; k < 7; ++k)
    for (let j = -3; j <= 3; ++j) box(back, [2, 1.72, 0.53], [j * 3.8, 63 + k * 3.53, -62.94], inset, 0.36)
  box(back, [34, 5, 23], [0, 95, -15], frame, 1.7)
  for (const y of [24, 79]) cyl(back, 7, 43, [0, y, -34], satin, 'x')
  for (const y of [35.5, 66.5]) box(back, [38, 11, 8], [0, y, -33], graphite, 1.3)
  for (const y of [82, 89]) screwPair(back, 5.8, y, -9.6, 1.42)
  for (const s of sides) {
    box(back, [5, 12, 9], [s * 11.2, 84, -5.8], satin, 0.7)
    box(back, [4, 39, 3], [s * 10, 56, -8], graphite, 0.7)
  }
  box(back, [11, 21, 2], [0, 67, -9.4], '#303b41', 0.35)
  box(back, [6.9, 4, 1.6], [0, 77, -7.7], steel, 0.3)
  for (let i = -2; i <= 2; i++) box(back, [0.62, 2.8, 0.6], [i, 77, -6.72], gold)
  for (let i = 0; i < 4; i++) {
    box(back, [3, 1.6, 1], [0, 54 + 4 * i, -8], dark)
    box(back, [1.1, 1, 0.25], [0, 54 + 4 * i, -7.41], i % 2 ? gold : '#f4fafb')
  }
  box(back, [7.2, 7.2, 2], [7, 70, -7.9], frame, 0.45)
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 7; i++) {
      if ((i * j + 3 * i + 2 * j + 1) % 7 < 3)
        box(back, [0.63, 0.63, 0.12], [5 + i * 0.66, 68 + j * 0.66, -6.83], inset)
    }
  const cooling = part(
    carriage,
    'h3-tool-air',
    '双侧冷却风道',
    '左右出口引导气流冷却刚铺下的料线。',
    [0, 0, 0],
    [0, -32, -22]
  )
  for (const s of sides) {
    box(cooling, [13, 10, 49], [s * 16, 9, -28], dark, 2.5)
    box(cooling, [10.4, 6.2, 13], [s * 13, 6, -5], graphite, 1.5).rotation.z = s * 0.24
    box(cooling, [9.5, 2.2, 8], [s * 11, 4, -5], inset, 0.7).rotation.z = s * 0.34
    for (let i = -1; i <= 1; i++) box(cooling, [1.2, 2, 1], [s * 9.9, 4.1, i * 2.55 - 5], graphite)
  }
  const blower = part(
    cooling,
    'h3-tool-blower',
    '5015 离心风机',
    '叶轮向两侧风道供气，右侧另有热端风扇。',
    [0, 44, -47],
    [0, 0, -61]
  )
  cyl(blower, 22.8, 13, [0, 0, 0], dark, 'z', 36)
  cyl(blower, 18.4, 1, [0, 0, -6.85], inset, 'z', 36)
  const rotor = group(blower)
  cyl(rotor, 8.8, 8, [0, 0, -3.5], graphite, 'z')
  for (let k = 0; k < 19; k++) {
    const a = (tau * k) / 19
    box(rotor, [10, 1.8, 6], [13 * Math.cos(a), 13 * Math.sin(a), -4.45], graphite, 0.32).rotation.z = a + 0.42
  }
  const lock = part(
    carriage,
    'h3-tool-lock',
    'ToolLock 锁紧机构',
    '锁紧弹片上下移动，配合锥形槽固定打印头。',
    [0, 0, 0],
    [0, -14, 62]
  )
  const throat = new T.Mesh(new T.TorusGeometry(6.62, 1.16, 9, 24, Math.PI), steel)
  throat.position.set(0, 7.1, -0.38)
  throat.rotation.x = -Math.PI * 0.5
  lock.add(throat)
  const spring = group(lock)
  box(spring, [16.8, 2.3, 4.7], [0, 20, -7.4], steel, 0.58)
  box(spring, [12.2, 3.2, 4.7], [0, 29, -8.15], satin, 0.61)
  cyl(spring, 2.6, 4, [0, 28, -6], steel, 'z')
  cap(spring, 0, 28, -4, 1, 1.47)
  for (const s of sides) {
    const jaw = group(spring)
    box(jaw, [4.1, 2.4, 6.3], [s * 5.78, 20, -4.32], steel, 0.45).rotation.y = -s * 0.46
    box(jaw, [4.1, 4.3, 14], [s * 8.8, 20, -3.4], satin, 0.5)
    box(jaw, [4.1, 3.7, 14], [s * 8.8, 7.3, -3.4], satin, 0.5)
    cyl(jaw, 1.3, 13, [s * 8.6, 13.7, 0.7], chrome)
    cyl(jaw, 2.4, 4.3, [s * 8.8, 20, 0.7], satin)
    box(jaw, [7.8, 6, 7], [s * 6.3, 29, -6], graphite, 0.75)
    cap(jaw, s * 6.4, 29, -2.5, 1)
    box(jaw, [1.7, 8.7, 4.1], [s * 6.88, 24.8, -7.4], graphite, 0.62).rotation.z = -s * 0.36
    cyl(jaw, 0.83, 3.1, [s * 6.2, 29, -3.8], steel, 'z', 10)
  }
  const feed = part(
    carriage,
    'h3-tool-flexfeed',
    'FlexFeed 送料机构',
    '主动轮与压轮从打印头中段的开口夹持耗材。转角由各工具的累计送料量计算。',
    [0, 0, 0],
    [0, 38, 45]
  )
  const arm = group(feed, [-6.3, 65, -4])
  box(arm, [5.4, 18, 4.3], [-1.1, -7.4, 0], dark, 0.77).rotation.z = 0.26
  for (const y of [-5.6, -8.2, -10.8]) box(arm, [7, 1.4, 3.8], [-1.5, y, 2.58], graphite, 0.46).rotation.z = -0.42
  box(arm, [2.3, 11.8, 3], [-0.86, -14.6, 2.48], graphite, 0.47).rotation.z = 0.03
  for (const y of [0, -12.4]) {
    cyl(arm, 2.86, 3.8, [0, y, 3.36], graphite, 'z')
    cyl(arm, 1.54, 1, [0, y, 5.4], steel, 'z')
  }
  const rollers = sides.map((s) => {
    const r = group(feed, [s * 6, 44, 0])
    cyl(r, 4.7, 7, [0, 0, 0], s < 0 ? inset : satin, 'z')
    cyl(r, 3.8, 7.4, [0, 0, 0], s < 0 ? graphite : frame, 'z')
    for (let k = 0; k < 20; k++) {
      const a = (tau * k) / 20
      box(r, [0.6, 1, 4.1], [4.75 * Math.cos(a), 4.75 * Math.sin(a), 0], s < 0 ? graphite : steel).rotation.z = a
    }
    cyl(r, 1.66, 7.9, [0, 0, 0], dark, 'z')
    cap(r, 0, 0, 4, 1, 1.09)
    cyl(r, 0.63, 0.9, [0, 3, 3.6], s < 0 ? satin : dark, 'z', 10)
    return r
  })
  shroud(carriage, -1)
  const fan = shroud(carriage, 1)!
  return (f: Frame, attached: number) => {
    // There is one drive shared by all tools. Its angle must not reset on pickup.
    const travel = f.lengths.reduce((n, len) => n + len, 0)
    let spread = attached < 0 ? 1 : 0
    const stopped = Math.abs(f.y + front) < 0.001 && f.speed < 0.001
    const phase = String(f.phase)
    const release = T.MathUtils.smoothstep(f.ratio, 0.1, 0.9)
    if (stopped && phase === 'dock') spread = release
    if (stopped && phase === 'pickup') spread = 1 - release
    spring.position.y = -1.35 * spread
    const gap = T.MathUtils.lerp((attached < 0 ? f.slot : attached) === 7 ? 1.1 : 0, 3.1, spread)
    arm.rotation.z = -gap / 21
    rollers[0].position.x = -5.91 - gap
    rollers[1].position.x = 5.91
    rollers[0].rotation.z = -travel / 5
    rollers[1].rotation.z = travel / 5
    fan.rotation.x = attached < 0 ? 0 : f.time * clamp((f.nozzle - 35) / 18) * 90
    rotor.rotation.z = f.time * f.fan * 82
  }
}

// Nine separate hot ends travel with the material, while the paired drive
// wheels, fans and ToolLock jaws stay on the carriage.
function cartridge(root: T.Group, slot: number, light: T.MeshStandardMaterial, material: T.MeshStandardMaterial) {
  const id = slot + 1,
    x = home(slot)
  const seat = group(root, [x, work + stroke, front])

  const body = part(
    seat,
    'h3-tool-' + id,
    '打印头 ' + id + ' · ' + (slot === 7 ? '2.85' : '1.75') + ' mm',
    '完整打印头随耗材一起停靠，中央敞开的料路供工具头夹持。停靠后仍可独立预热。',
    [0, 0, 0],
    [x * 0.57, 115, 174]
  )
  box(body, [16.4, 17, 12], [0, 67, 0], dark, 1.8)
  box(body, [17.8, 8.4, 13.4], [0, 58, 0], graphite, 0.92)
  box(body, [16.3, 5, 13], [0, 34.5, 0], dark, 0.89)
  // FeedView is a through-slot: the centreline itself supplies the colour.
  for (const s of sides) box(body, [4.8, 18.2, 2], [s * 4.45, 45.7, 5.7], dark, 0.65)
  // Intentionally leave both sides of the filament free for the pinch rollers.
  for (const s of sides) {
    box(body, [3.3, 20, 2.2], [s * 6.46, 45, 5.58], graphite, 0.48)
    box(body, [4.6, 5, 1.46], [s * 6.1, 53, 6.35], satin, 0.48)
    box(body, [4, 4, 0.55], [s * 6.1, 53, 7.31], steel, 0.25)
    cap(body, s * 6.19, 58.4, 6.86, 1, 1.01)
    cap(body, s * 5.61, 70, -6.06, -1, 1.04)
    for (let j = 0; j < 3; j++) box(body, [1.34, 2.3, 0.42], [s * (j * 1.8 + 1.1), 63, 6.1], gold)
  }
  box(body, [4.8, 6, 2], [0, 55, -4.7], dark, 0.4)
  cyl(body, 1.68, 1.2, [0, 55, -6.27], steel, 'z', 16)
  cyl(body, 1, 1.7, [0, 55, -6.42], inset, 'z', 12)
  const bypass = slot === 7
  const filRadius = bypass ? 1.425 : 0.875
  const { roof, tool, total } = feedRoutes[slot]
  // #8's wider idler gap shifts the drive contact 0.55 mm to the left.
  const idler = bypass ? -0.55 : 0
  const inside = tube(
    body,
    [
      [0, 97.5, 0],
      [0, 73, 0],
      [0, 55, 0],
      [idler, 43, 0],
      [0, 34.5, 0],
    ],
    filRadius,
    material
  )
  const fillHead = advancingCore(inside, slot, tool, total)
  box(body, [5.2, 4.1, 0.81], [0, 34.5, -6.52], satin, 0.32)
  box(body, [3.8, 2.9, 0.48], [0, 34.5, -7], light, 0.21)
  box(body, [3.8, 2.9, 0.48], [0, 34.5, 6.7], light, 0.21)

  const cutter = part(
    body,
    'h3-tool-cutter-' + id,
    '打印头 ' + id + ' · 切料组件',
    '独立进料套、刀片和拨杆。整头换色时保留原丝，切料仅用于退出或更换该路耗材。',
    [0, 0, 0],
    [0, 56, 5]
  )
  cyl(cutter, 6, 4, [0, 77, 0], graphite, 'y', 18)
  cyl(cutter, 5, 14, [0, 84.3, 0], dark, 'y', 18)
  cyl(cutter, 4.7, 1.4, [0, 91.6, 0], satin, 'y', 18)
  cyl(cutter, 4.4, 4.7, [0, 94.2, 0], dark, 'y', 18)
  cyl(cutter, 3.1, 1, [0, 96.9, 0], graphite, 'y', 18)
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    box(cutter, [0.93, 10, 1.29], [5.04 * Math.cos(a), 84, 5.04 * Math.sin(a)], graphite).rotation.y = -a
  }
  box(cutter, [10.6, 3.6, 4.1], [3.8, 73, 0], satin, 0.56)
  const blade = group(cutter)
  box(blade, [5.9, 0.47, 4.36], [4.71, 74.6, 0], steel, 0.21)
  box(blade, [1.05, 0.23, 4.14], [1.82, 74.58, 0], chrome).rotation.z = -0.23
  const lever = group(cutter, [7, 72, 0])
  box(lever, [2.35, 10, 4.15], [1.54, -3, 0], graphite, 0.48).rotation.z = 0.31
  cyl(lever, 1.5, 5.1, [0, 0, 0], steel, 'z', 16)
  box(lever, [2.38, 4, 5], [3, -7.6, 0], satin, 0.54)
  for (const s of sides) {
    box(cutter, [1.32, 11, 2.8], [6.13 * s, 84.5, 1.4], dark, 0.36)
    box(cutter, [1.3, 1.3, 6], [6.13 * s, 87, 1.8], graphite, 0.32).rotation.x = -0.62
  }
  if (bypass) {
    // #8's flexible filament is fed directly, with the *empty* PTFE tube
    // held alongside the locking tab.
    box(cutter, [6.2, 11, 4.2], [0, 91.6, 5.2], dark, 0.82)
    cyl(cutter, 2.7, 4, [0, 95.5, 5.6], graphite, 'y', 16)
  }
  const hot = part(
    body,
    'h3-tool-hotend-' + id,
    '打印头 ' + id + ' · 0.4 mm 热端',
    '散热鳍片下接隔热颈和加热区，锥尖保留出丝孔。',
    [0, 0, 0],
    [0, -71, 4]
  )
  cyl(hot, 4.2, 13, [0, 26, 0], satin, 'y', 18)
  for (let i = 0; i < 5; i++) box(hot, [16.9, 1.12, 12.6], [0, 22.7 + i * 2.15, 0], graphite, 0.38)
  for (const s of sides) box(hot, [1.35, 10.8, 3.8], [5.8 * s, 27, 0], dark, 0.3)
  cyl(hot, 3.5, 3.7, [0, 20, 0], steel, 'y', 18)
  cyl(hot, 3.95, 10.1, [0, 13.7, 0], dark, 'y', 18)
  cyl(hot, 3.8, 2, [0, 8.35, 0], satin, 'y', 18)
  cyl(hot, 4.4, 1.9, [0, 7, 0], chrome, 'y', 24)
  cyl(hot, 4.95, 4, [0, 4.4, 0], graphite, 'y', 24)
  cyl(hot, 4.14, 1, [0, 2.44, 0], dark, 'y', 24)
  label(hot, '0.4', [0, 4.39, 4.97], 2.84, 1.83, '#ccd0cf')
  // Revolve the bore with the cone rather than drawing a black dot on a disc.
  const section = [
    [0.2, 2.6],
    [0.2, 0],
    [0.53, 0],
    [1.55, 1.31],
    [2.7, 2.03],
    [2.7, 2.6],
  ]
  const tip = new T.Mesh(
    new T.LatheGeometry(
      section.map(([r, y]) => new T.Vector2(r, y)),
      32
    ),
    steel
  )
  hot.add(tip)
  const tubeBody = part(
    root,
    'h3-tool-guide-' + id,
    '通道 ' + id + ' · 导料管与连接线',
    bypass
      ? '8 号柔性耗材从旁路直接进入打印头。空导管插在侧卡座，夹子为耗材提供导向。'
      : '导料管和打印头信号线随装卸及平面运动改变弯曲形状。内芯对应本通道耗材。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const sleeve = new T.MeshStandardMaterial({
    color: '#888e95',
    transparent: true,
    opacity: 0.51,
    roughness: 0.53,
    depthWrite: false,
  })
  const ptfe = flex(tubeBody, 2, sleeve),
    filament = flex(tubeBody, filRadius, material),
    cable = flex(tubeBody, 1.3, dark)
  const fillGuide = advancingCore(filament.mesh, slot, roof, tool)
  cyl(tubeBody, 4.1, 5, [x, 577.5, 126], graphite, 'y', 18)
  cyl(tubeBody, 3.4, 1.3, [x, 574.4, 126], satin, 'y', 18)
  cyl(tubeBody, 2, 7.8, [x + 4.1, 576.1, 126], dark, 'y', 16)
  const clips = [0.15, 0.81].map((t) => {
    const holder = group(tubeBody)
    box(holder, [8.27, 2.45, 4.64], [0, 0, 0], dark, 0.78)
    if (bypass) box(holder, [4.37, 2.45, 6.56], [-1.9, 0, -4.52], dark, 0.78)
    return { holder, t }
  })
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    d = a.clone()
  const tangent = new T.Vector3(),
    lateral = tangent.clone(),
    normal = tangent.clone(),
    axis = new T.Vector3(1, 0, 0)
  const rotation = new T.Matrix4()
  return (f: Frame, attached: number, rack: number, colors: string[]) => {
    const taken = attached === slot
    if (taken) seat.position.set(f.x, work, -f.y)
    else seat.position.set(x, work + stroke * (1 - rack), front)
    material.color.set(colors[slot] ?? '#dadbdc')
    const temp = f.temps?.[slot] ?? (taken ? f.nozzle : 22)
    const target = f.targets?.[slot] ?? (f.phase === 'heat' && f.slot === slot ? 220 : 0)
    const heating = target > 50 && target - temp > 5
    const warning = temp >= 50 && (f.phase === 'cool' || f.phase === 'park')
    const color = heating || warning ? 0xff751c : 0xc7daf2
    light.color.setHex(color)
    light.emissive.setHex(color)
    light.emissiveIntensity = heating ? 0.48 + 0.41 * Math.cos(f.time * 4.8) : 0.48
    const cut = taken ? f.cut ?? 0 : 0
    lever.rotation.z = -cut * 0.33
    blade.position.x = -cut * 3.2
    // Work in root-local coordinates so the same routing survives exploded
    // views, camera work and moving the entire printer in the scene.
    a.copy(seat.position).add(body.position)
    a.y += 97.5
    a.add(cutter.position)
    d.set(x, 580, 126)
    const run = Math.hypot(d.z - a.z, d.x - a.x)
    const lift = Math.min(76, Math.abs(d.y - a.y) * 0.4 + run * 0.14)
    b.copy(a)
    b.y += lift
    c.copy(d)
    c.y -= Math.min(lift, 40)
    if (bypass) {
      d.z -= 6
      c.z -= 6
    }
    filament.set(d, c, b, a)
    const mm = loadedDistance(f, slot)
    fillGuide(f, mm)
    fillHead(f, mm)
    if (bypass) {
      a.z += 5.6
      b.z += 5.6
      d.z += 6
      c.z += 6
    }
    ptfe.set(a, b, c, d)
    for (const { holder, t } of clips) {
      ptfe.bezier.getPoint(t, holder.position)
      holder.position.x += 2.05
      ptfe.bezier.getTangent(t, tangent)
      normal.crossVectors(axis, tangent).normalize()
      lateral.crossVectors(tangent, normal).normalize()
      holder.quaternion.setFromRotationMatrix(rotation.makeBasis(lateral, tangent, normal))
    }
    for (const point of [a, b, c, d]) point.x += 4.1
    cable.set(a, b, c, d)
  }
}

// Nine through-windows in a single moulded bezel. In inspection mode only the
// obstructing trim and the central carrier beam are suppressed.
function facade(root: T.Group) {
  const panel = part(
    root,
    'h3-rack-fascia',
    '九位停靠窗',
    '通过编号窗口查看橙色导向槽和升降架。',
    [0, 436, 221],
    [0, 92, 330]
  )
  const shape = new T.Shape()
  shape.moveTo(-196, 1).lineTo(196, 1).lineTo(196, 80).lineTo(-196, 80).closePath()
  for (let i = 0; i < 9; i++) {
    const x = home(i),
      p = new T.Path()
    p.moveTo(x - 7, 13)
      .lineTo(x + 7, 13)
      .quadraticCurveTo(x + 10, 13, x + 10, 16)
      .lineTo(x + 10, 66)
      .quadraticCurveTo(x + 10, 69, x + 7, 69)
      .lineTo(x - 7, 69)
      .quadraticCurveTo(x - 10, 69, x - 10, 66)
      .lineTo(x - 10, 16)
      .quadraticCurveTo(x - 10, 13, x - 7, 13)
    shape.holes.push(p)
    label(panel, String(i + 1), [x, 6.2, 17.55], 5.3, 6.8, '#e2e5e6')
  }
  extrude(panel, shape, 15.9, 1.35, dark)
  for (const s of sides) {
    box(panel, [24, 80, 10], [s * 184, 41, 17], dark, 2.5)
    box(panel, [5.1, 75, 2.8], [s * 170, 42, 17], graphite, 1)
  }
  box(panel, [350, 5, 5], [0, 78, 17], graphite, 1)
  return panel
}

function makeLift(root: T.Group) {
  const lift = part(
    root,
    'h3-rack-drive',
    'SwapTek 升降传动',
    '横轴连接两端同步带，带动托架升降。',
    [0, 0, 0],
    [0, 45, 152]
  )
  const teeth = group(lift)
  cyl(lift, 3.6, 373, [0, 551, 212], chrome, 'x')
  for (const s of sides) {
    const x = s * 186
    box(lift, [18, 148, 16], [x, 490, 212], graphite, 2)
    box(lift, [21, 32, 27], [x, 550, 211], dark, 3)
    box(lift, [17, 19, 19], [x, 422, 212], dark, 1.7)
    cyl(lift, 3, 125, [x - s * 6, 488, 199], steel)
    for (const y of [423, 551]) {
      cyl(lift, 7.6, 14, [x, y, 212], dark, 'x')
      cyl(lift, 4.1, 15, [x, y, 212], satin, 'x')
    }
    box(lift, [8, 126, 1.75], [x, 487, 204], inset)
    for (let i = 0; i < 61; i++) box(teeth, [8, 1, 0.78], [x, 427 + i * 2, 202.91], graphite)
    box(lift, [11, 24, 13], [x, 438, 212], graphite, 1.4)
    screw(lift, [x, 421, 221.5], 'z', 1.84)
  }
  const sled = group(root, [0, work + stroke, front])
  const cross = part(
    sled,
    'h3-rack-crossbar',
    '停靠横架',
    '九个停靠位同步升降，打印时留一个空位。',
    [0, 0, 0],
    [0, 30, 181]
  )
  box(cross, [364, 12, 12], [0, 39, 18], graphite, 1.7)
  box(cross, [365, 6, 10], [0, 33.5, 18], dark, 0.83)
  box(cross, [360, 5, 9], [0, 83, 17], dark, 0.56)
  for (const s of sides) {
    box(cross, [16, 50, 10], [s * 177, 61, 19], dark, 2)
    box(cross, [19, 11, 18], [s * 178, 81, 18], satin, 1)
    for (const y of [39, 81]) cap(cross, s * 178, y, 27, 1, 1.92)
  }
  return { sled, cross, teeth }
}

function dock(sled: T.Group, slot: number, lamp: T.MeshStandardMaterial, material: T.MeshStandardMaterial) {
  const id = slot + 1,
    x = home(slot)
  const carrier = part(
    sled,
    'h3-rack-seat-' + id,
    '停靠位 ' + id + ' · 磁吸座',
    '橙色导向槽配合磁铁定位打印头。面板显示当前通道的耗材和工作状态。',
    [x, 0, 0],
    [x * 0.57, 30, 149]
  )
  const mount = group(carrier)
  box(mount, [21.2, 54, 3.6], [0, 59, 11.5], graphite, 0.86)
  box(mount, [17.4, 26, 5], [0, 83, 16], dark, 0.84)
  box(mount, [16.2, 15, 2.1], [0, 72, 20], satin, 0.92)
  box(mount, [6.7, 12.3, 2], [0, 70.4, 21.3], dark, 0.75)
  box(mount, [4.7, 10.8, 1.2], [0, 70.4, 22.4], inset, 0.55)
  box(mount, [6.1, 4.1, 1.3], [0, 63.2, 21.7], satin, 0.63)
  box(mount, [16.1, 13.3, 5.3], [0, 57.9, 16.1], dark, 0.64)
  box(mount, [4.7, 9.4, 8], [0, 40, 21], graphite, 0.54)
  const lightpipe = group(mount)
  const windowStrand = cyl(lightpipe, slot === 7 ? 1.425 : 0.875, 8.85, [0, 70.4, 23.3], material, 'y', 12)
  windowStrand.userData.dynamic = true
  box(lightpipe, [2.95, 8.4, 1.9], [0, 40, 25.5], lamp, 0.62)
  box(mount, [15.2, 10, 4], [0, 89, 18.8], graphite, 0.82)
  box(mount, [12, 5.2, 5], [0, 96, 21.4], orange, 0.91)
  box(mount, [10.2, 5.2, 4.4], [0, 99, 18.8], orange, 0.64)
  box(mount, [11, 6.1, 3.1], [0, 80.8, 8.4], orange, 0.86)
  box(mount, [6.1, 6, 1.1], [0, 58, 9.6], inset, 0.36)
  box(mount, [5, 9, 2.5], [0, 50.4, 13.6], inset, 0.37)
  for (let i = -1; i <= 1; i++) {
    cyl(mount, 1.02, 1, [i * 4.22, 88.9, 21], inset, 'z', 12)
    box(mount, [1.24, 1.35, 1], [i * 2.7, 77.6, 9.5], gold)
  }
  for (const s of sides) {
    box(mount, [5.4, 8.4, 3.1], [s * 7.1, 60, 9.3], steel, 0.57)
    box(mount, [4.1, 6, 0.65], [s * 7.1, 60, 7.8], satin, 0.47)
    box(mount, [2.3, 14, 7], [s * 10.14, 77, 9.1], graphite, 0.49)
    box(mount, [2.4, 14, 5.3], [s * 7.3, 68, 18], graphite, 0.5)
    cap(mount, s * 7, 72, 9.5, -1)
    for (const y of [36, 43]) cap(mount, s * 7.6, y, 13.7, 1, 1.28)
  }
  const fork = part(
    carrier,
    'h3-rack-blocker-' + id,
    '停靠位 ' + id + ' · 止流托',
    '开槽金属托臂下端安装弹性止流垫，承接停靠喷嘴，抑制待机渗料。',
    [0, 0, 0],
    [0, -54, 22]
  )
  box(fork, [17.2, 3.2, 5.5], [0, 31, 14.7], steel, 0.66)
  for (const s of sides) {
    box(fork, [3.5, 33.2, 3.1], [s * 7, 14.2, 15.5], steel, 0.68)
    box(fork, [2.2, 32.8, 2.1], [s * 8, 14.3, 13.2], satin, 0.6)
    box(fork, [2.32, 2.25, 22], [s * 8, -2.35, 5.2], steel, 0.54)
    box(fork, [2.5, 2.15, 13], [s * 7.86, 1, 9.7], satin, 0.45).rotation.x = -0.47
    cyl(fork, 1, 2, [s * 4.3, -4.3, 3.4], dark, 'y', 12)
  }
  box(fork, [17.7, 1.7, 19], [0, -2.9, 5.5], satin, 0.62)
  const pad = group(fork)
  box(pad, [12.4, 1.51, 13.3], [0, -1.28, 0], dark, 0.73)
  cyl(pad, 5, 0.65, [0, -0.24, 0], inset, 'y', 20)
  const update = (f: Frame, attached: number, rack: number) => {
    // With the tool removed, the compliant pad relaxes very slightly.
    const lift = attached === slot ? clamp(Math.abs(f.y + front) / 8 + 1 - rack) : 0
    pad.position.y = 0.27 * lift
    const windowFill = clamp((loadedDistance(f, slot) - feedRoutes[slot].tool - (97.5 - 74.825)) / 8.85)
    windowStrand.scale.y = windowFill
    windowStrand.position.y = 74.825 - 4.425 * windowFill
    lightpipe.visible = attached !== slot
  }
  return { mount, update }
}

export function createH3Tools(parent: T.Group) {
  const root = group(parent)
  const beam = group(root, [0, work, 0])
  const rails = group(beam)
  const belts = makeBridge(rails)
  const chain = energyChain(root)
  const carriage = group(beam)
  const drive = makeCarriage(carriage)
  const station = group(root)
  const trim = facade(station)
  const { sled, cross, teeth } = makeLift(station)
  const lamps = Array.from({ length: 9 }, () => new T.MeshStandardMaterial({ color: '#e5ecef', emissive: '#e1f2fc' }))
  const filaments = lamps.map(() => new T.MeshStandardMaterial({ color: '#f3f3f3', roughness: 0.58 }))
  const holders = lamps.map(() => group(root))
  const heads = lamps.map((lamp, i) => cartridge(holders[i], i, lamp, filaments[i]))
  const seats = lamps.map((lamp, i) => dock(sled, i, lamp, filaments[i]))
  joinPlastics(root, new Set([dark, inset, graphite, orange]))
  return {
    setInspect(enabled: boolean, isolate?: number) {
      station.visible = rails.visible = isolate === undefined
      holders.forEach((g, k) => {
        g.visible = isolate === undefined || isolate === k
      })
      trim.visible = cross.visible = !enabled
      for (const seat of seats) seat.mount.visible = !enabled
    },
    update(frame: Frame, colors: string[], _explode: number) {
      const attached = frame.attached ?? frame.slot
      const rack = clamp(frame.rack ?? 0)
      beam.position.z = -frame.y
      carriage.position.x = frame.x
      sled.position.y = work + stroke * (1 - rack)
      teeth.position.y = -(stroke * rack) % 2
      chain(frame.x, -frame.y)
      belts(frame.x)
      drive(frame, attached)
      for (let i = 0; i < 9; i++) {
        seats[i].update(frame, attached, rack)
        heads[i](frame, attached, rack, colors)
      }
    },
  }
}
