import * as T from 'three'
import type { Frame } from '../sim/motion'
import { box, group, mat, part, cyl, label, fastener, tube, type V } from './kit'
import { slab } from './chassis-detail'
import { mesh } from './h3-ams-parts'
import { bridge, feedHarness } from './core-series-motion'
import {
  activeSide,
  coreSlot,
  nozzleGap,
  sides,
  steel,
  alloy,
  black,
  carbon,
  gray,
  ink,
  coat,
  pearl,
  brass,
  wire,
  copper,
  yellow,
  type Layout,
} from './core-series-layout'

function hotEnd(parent: T.Group, l: Layout, i: number) {
  const x = l.dual ? (i - 0.5) * nozzleGap : 0
  const slider = group(parent, [x, 0, 0])
  const tip = part(
    slider,
    'core-hotend-' + i,
    (i ? '右侧副' : l.dual ? '左侧主' : '') + '热端',
    i ? '接收背部远程挤出机的耗材，副热端沿导向槽升降。' : '隔热喉管将散热鳍片和陶瓷加热区分隔。',
    [0, 0, 0],
    [l.dual ? (i ? 42 : -42) : 0, -45, 0]
  )
  const shape = [
    [0.2, 0],
    [0.44, 0],
    [0.64, 0.14],
    [2.1, 1.84],
    [2.1, 2.37],
    [3.45, 2.85],
    [3.45, 5],
    [0.2, 5],
    [0.2, 0],
  ]
  mesh(
    tip,
    new T.LatheGeometry(
      shape.map((v) => new T.Vector2(v[0], v[1])),
      40
    ),
    steel
  )
  cyl(tip, 3.8, 2, [0, 3.7, 0], alloy, 'y', 6)
  const boot = part(tip, 'core-sock-' + i, '硅胶隔热套', '套住发热体，前方开孔显示喷嘴口径。', [0, 9, 0], [0, -8, 27])
  slab(boot, 13.1, 12.4, 11.3, 2.6, 0.77, [0, 0, 0], black)
  label(boot, '0.4', [0, -0.9, 6.28], 5.9, 3.1, '#dbdedd')
  box(tip, [10, 10, 9], [0, 9, 0], copper, 0.84)
  box(tip, [1.5, 8.8, 8], [-5.5, 9, 0], pearl, 0.53)
  cyl(tip, 2.6, 8, [0, 16.6, 0], alloy)
  cyl(tip, 3.8, 21, [0, 28, 0], steel)
  for (let j = 0; j < 9; j++) slab(tip, 15.5, 13.4, 1.19, 2, 0.22, [0, 19.2 + 2.07 * j, 0], alloy)
  box(tip, [15.7, 4.6, 13], [0, 38, 0], gray, 0.72)
  for (const s of sides) {
    fastener(tip, [s * 4.95, 38, 6.5], 'z', 1.35)
    tube(
      tip,
      [
        [s * 4.1, 9, -4],
        [s * 6, 15, -8],
        [s * 6.7, 34, -8],
        [s * 5, 40, -8],
      ],
      0.59,
      s === 1 ? wire : '#b34639'
    )
  }
  if (l.second) {
    const clip = part(tip, 'core-latch-' + i, '热端卡扣', '翻扣压紧快拆热端。', [0, 12, 6.35], [16, 0, 13])
    tube(
      clip,
      [
        [-6, 1, -3],
        [-6, 1, 0],
        [0, 1, 0.79],
        [6, 1, 0],
        [6, 1, -3],
      ],
      0.54,
      steel
    )
    box(clip, [5.8, 3.3, 1.25], [0, 1, 1], alloy, 0.37)
  }
  const plug = group(parent, [x, 0, 0])
  if (l.dual) {
    const arm = part(
      plug,
      'core-plug-' + i,
      '防滴料挡片',
      '缩回的热端下方插入挡片，减少空闲喷嘴漏料。',
      [0, 0, 0],
      [0, -18, -26]
    )
    box(arm, [6.8, 0.84, 14], [0, 4.6, -5], alloy, 0.32)
    box(arm, [6.8, 1.28, 4], [0, 5.65, 0], black, 0.53)
    box(arm, [6.8, 19, 1.65], [0, 13.5, -11.5], gray, 0.45)
  }
  return (side: number) => {
    const lift = i ? 1 - side : side
    slider.position.y = lift * 7
    plug.position.z = -11 * (1 - T.MathUtils.smoothstep(lift, 0.78, 1))
  }
}

function extruder(head: T.Group, l: Layout) {
  const x = l.dual ? -nozzleGap * 0.5 : 0
  const feed = part(head, 'core-extruder', '主挤出机', '电机驱动减速齿轮和一对压丝轮。', [x, 0, 0], [-34, 47, 0])
  const cap = part(
    feed,
    'core-extruder-cap',
    '挤出机前盖',
    '料道传感器、压轮和齿轮位于前盖内。',
    [0, 61, 11],
    [0, 6, 46]
  )
  slab(cap, 31, 37, 3.4, 4, 0.65, [0, 0, 0], coat, false)
  for (const s of sides) for (const a of sides) fastener(cap, [s * 12.5, a * 15, 1.9], 'z', 1.74)
  box(feed, [29, 37, 7], [0, 62, -8.4], gray, 1.3)
  const gears = sides.map((s) => {
    const gear = group(feed, [s * 5.8, 54, 0])
    cyl(gear, 4.78, 6, [0, 0, 0], steel, 'z')
    cyl(gear, 5.34, 3, [0, 0, 5], s < 0 ? brass : alloy, 'z')
    for (let k = 0; k < 18; k++) {
      const a = (k * Math.PI) / 9
      box(gear, [0.92, 1.13, 2.9], [5.73 * Math.sin(a), 5.73 * Math.cos(a), 5], alloy).rotation.z = -a
    }
    cyl(gear, 1.7, 15, [0, 0, 0], black, 'z')
    return gear
  })
  const reduction = group(feed, [-4, 68.25, 5])
  cyl(reduction, 8.18, 3, [0, 0, 0], yellow, 'z')
  cyl(reduction, 2.7, 4, [0, 0, 0], steel, 'z')
  for (let k = 0; k < 30; k++) {
    const a = (k * Math.PI) / 15
    box(reduction, [0.81, 1.11, 2.9], [8.48 * Math.sin(a), 8.48 * Math.cos(a), 0], yellow).rotation.z = -a
    if (!(k % 5)) cyl(reduction, 1.19, 3.2, [5.6 * Math.sin(a), 5.6 * Math.cos(a), 0], ink, 'z', 12)
  }
  const strand = new T.MeshStandardMaterial()
  const main = tube(
    feed,
    [
      [0, 40, 0],
      [0, 58, 0],
      [0, 78, -3],
      [l.dual ? 1.25 : 0, 92, -4],
    ],
    0.875,
    strand
  )
  let aux: T.Mesh | undefined
  const second = l.dual ? new T.MeshStandardMaterial() : undefined
  if (second) {
    const channel = part(
      head,
      'core-guide-aux',
      '副喷嘴料道',
      '右侧导管将副料直接送至热端。',
      [nozzleGap / 2, 0, 0],
      [38, 39, 0]
    )
    tube(
      channel,
      [
        [0, 39, 0],
        [0, 59, 0],
        [-1.25, 92, -4],
      ],
      2.2,
      new T.MeshStandardMaterial({ transparent: true, opacity: 0.44, depthWrite: false })
    )
    aux = tube(
      channel,
      [
        [0, 39, 0],
        [0, 59, 0],
        [-1.25, 92, -4],
      ],
      0.875,
      second
    )
    for (const y of [50, 72]) box(channel, [9, 6, 9], [0, y, -1.5], gray, 0.83)
  }
  for (const dx of l.dual ? [-9, 9] : [0]) {
    cyl(head, 5.7, 8, [dx, 86, -4], black)
    cyl(head, 4.5, 4, [dx, 90, -4], gray)
    cyl(head, 3.35, 1, [dx, 92, -4], steel)
  }
  return (f: Frame, colors: string[], inside: boolean) => {
    cap.visible = !inside
    const n = coreSlot(f, l, 0)
    main.visible = n >= 0
    if (aux && second) {
      const slot = coreSlot(f, l, 1)
      aux.visible = slot >= 0
      second.color.set(colors[slot] ?? '#e4dfd7')
    }
    const angle = (f.lengths[n] ?? 0) / 4.87
    gears[0].rotation.z = -angle
    gears[1].rotation.z = angle + Math.PI / 18
    reduction.rotation.z = angle * 0.6
    strand.color.set(colors[n] ?? '#d9dfe2')
  }
}

function mechanisms(head: T.Group, l: Layout) {
  const lever = part(
    head,
    'core-cutter',
    '切料拨杆与刀片',
    '挡块推压拨杆，刀片横向切过热端上方的料道。',
    [0, 0, 0],
    [-57, 11, 0]
  )
  const blade = group(lever)
  box(blade, [20, 1.25, 7.45], [-15.5, 42, 0], alloy, 0.28)
  const arm = group(lever, l.dual ? [0, 55, -25] : [-23, 65, 2])
  if (l.dual) {
    box(arm, [11, 11, 5], [0, 0, -2], black, 0.8)
    cyl(arm, 2.5, 11, [0, 0, -1], steel, 'x')
    box(arm, [3, 14, 4], [0, -6, 0], gray, 0.68)
    box(arm, [6, 2, 32], [0, -13, 13], gray, 0.3)
  } else {
    fastener(arm, [0, 0, 3], 'z', 2)
    box(arm, [5.7, 26, 6.2], [-4, -11, 0], gray, 1.2).rotation.z = -0.32
    cyl(arm, 3.65, 9, [-8, -18, -2], alloy, 'z')
    box(arm, [16, 3, 6], [0, -22, -2], coat, 0.77)
  }
  const crank = group(head, [0, 31, -25])
  if (l.dual) {
    const selector = part(
      crank,
      'core-switch',
      '换嘴机构',
      '后方拨块推动连杆。升降量采用切片配置的 7 mm 间隙，连杆形状为推定。',
      [0, 0, 0],
      [47, 0, -37]
    )
    box(selector, [27, 5, 5], [0, 0, 0], gray, 0.7)
    for (const x of [-10, 10]) cyl(selector, 2, 16, [x, 0, 7], steel, 'z')
    cyl(selector, 4, 8, [0, 0, -2], black, 'z')
  }
  return (f: Frame, side: number) => {
    crank.rotation.z = 0.34 * (1 - 2 * side)
    arm.rotation.z = l.dual ? 0 : 0.159 * f.cut
    if (l.dual) arm.position.z = -25 + f.cut * 4.4
    blade.position.x = l.dual ? (f.attached ? 1 : -1) * 10.25 + f.cut * 8 : f.cut * 8
  }
}

function shroud(head: T.Group, l: Layout) {
  const shell = part(
    head,
    'core-head-cover',
    '工具头前盖与部件风扇',
    '前部离心风机经两侧出风口冷却新铺设的材料。',
    [0, 0, 0],
    [0, 0, 81]
  )
  const finish = l.second ? coat : mat(0xb9babc, 0.16, 0.51)
  const r = l.second ? 20.5 : 15.75,
    y = l.second ? 47 : 45
  const hole = new T.Path(
    Array.from({ length: 81 }, (_, k) => {
      const a = (k * Math.PI) / 40
      return new T.Vector2((r + 0.38) * Math.sin(a), y - 51 + (r + 0.38) * Math.cos(a))
    })
  )
  slab(shell, 54, 68, 8, 6, 1.55, [0, 51, 24], finish, false, [hole])
  mesh(
    shell,
    new T.CylinderGeometry(r, r, 7.52, 72, 1, true).rotateX(Math.PI / 2),
    new T.MeshStandardMaterial({ color: 0x16181a, side: T.DoubleSide }),
    [0, y, 23.67]
  )
  box(shell, [49, 44, 3], [0, y, 18.65], ink, 1.35)
  const ring = mesh(shell, new T.TorusGeometry(r + 0.27, 1.03, 8, 64), l.second ? black : gray, [0, y, 27.08])
  ring.castShadow = false
  const rotor = group(shell, [0, y, 22.5])
  for (let j = 0; j < 44; j++) {
    const a = (j * Math.PI) / 22
    box(rotor, [0.88, r * 0.38, 6.45], [r * 0.77 * Math.sin(a), r * 0.77 * Math.cos(a), 0], carbon, 0.25).rotation.z =
      -a - 0.26
  }
  cyl(rotor, r * 0.7, 6.95, [0, 0, 0], black, 'z', 60)
  cyl(rotor, r * 0.66, 1.8, [0, 0, 3.72], carbon, 'z', 60)
  if (!l.second) label(shell, 'Bambu Lab', [0, 73, 28.1], 26, 5.3, '#292a2e')
  if (l.second) cyl(rotor, 0.8, 0.22, [r * 0.4, 0, 4.65], ink, 'z')
  for (const s of sides) {
    box(shell, [4.4, 68, 24], [s * 24.8, 51, 11.3], finish, 1.86)
    box(shell, [14, 11, 26], [s * 19.5, 16, 10.5], black, 2.2)
    box(shell, [11, 8, 18], [s * 19.8, 10.9, 4.7], coat, 1.1).rotation.z = -s * 0.38
    box(shell, [9, 2.5, 14], [s * 18.3, 7, 4.7], ink, 0.73).rotation.z = -s * 0.38
    if (l.second)
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 4; j++) box(shell, [0.42, 1.5, 1.5], [s * 27, 48 + j * 3.1, 5 + i * 3.1], ink)
  }
  box(shell, [53, 9, 16], [0, 17.5, 19.8], black, 1.59)
  box(shell, [51, 6, 9], [0, 20, 23.5], finish, 1.1)
  return (f: Frame, inside: boolean) => {
    shell.visible = !inside
    rotor.rotation.z = f.time * 53 * f.fan
  }
}

function accessories(head: T.Group, l: Layout) {
  const sink = part(
    head,
    'core-head-cooling',
    '热端散热风扇',
    '侧风扇吹过喉管上方的散热鳍片。',
    [22, 29, 0],
    [52, 0, 0]
  )
  box(sink, [7, 23, 23], [0, 0, 0], black, 1.76)
  const rotor = group(sink, [4.3, 0, 0])
  cyl(rotor, 4.5, 2, [0, 0, 0], coat, 'x')
  for (let k = 0; k < 7; k++) {
    const a = (2 * k * Math.PI) / 7
    box(rotor, [1.1, 5.7, 2.3], [0, 7 * Math.sin(a), 7 * Math.cos(a)], gray, 0.55).rotation.x = -a + 0.98
  }
  for (const s of sides) for (const a of sides) fastener(sink, [3.7, s * 9, a * 9], 'x', 1.34)
  if (l.lidar || l.dual) {
    const optics = part(
      head,
      'core-head-optics',
      l.dual ? '热端监测相机' : '微型激光雷达',
      l.dual ? '从侧方观察热端及喷嘴附近的挤出情况。' : '传感器窗口面向打印表面，用于首层及流量校验。',
      [29, 16, -6],
      [67, 0, 0]
    )
    box(optics, [18, 11, 28], [0, 0, 0], black, 2)
    box(optics, [16, 2, 25], [0, -5.5, 0], gray, 0.65)
    for (const z of l.dual ? [4] : [-7, 7]) {
      cyl(optics, 3.88, 2, [0, -6.5, z], ink)
      cyl(optics, 2.71, 2, [0, -6.65, z], mat('#354668', 0.45, 0.14))
    }
    if (l.lidar) label(optics, 'LiDAR', [0, 0.7, 14.3], 12.4, 3.9, '#c1c3c4')
  }
  return (f: Frame) => {
    const temperature = l.dual ? Math.max(f.headTemps?.[0] ?? f.nozzle, f.headTemps?.[1] ?? f.nozzle) : f.nozzle
    rotor.rotation.x = f.time * (temperature >= 53 ? 46 : 0)
  }
}

export function printTool(root: T.Group, l: Layout) {
  const b = bridge(root, l),
    wireRoute = feedHarness(root, l)
  const h = part(
    b.carriage,
    'core-head',
    l.dual ? '双喷嘴工具头' : '工具头',
    '工具头随横梁移动，沿双导杆横向运行。',
    [0, 0, 0],
    [0, 0, 86]
  )
  box(h, [48, 76, 9], [0, 50, -12.2], black, 2.4)
  for (const y of [28, 76]) {
    box(h, [46, 16, 11], [0, y, -19], coat, 1.8)
    for (const s of sides) cyl(h, 6.84, 13, [15 * s, y, -20], alloy, 'x')
  }
  box(h, [52, 5, 41], [0, 84, 2], black, 2.18)
  for (const s of sides) fastener(h, [s * 20, 86.5, 9], 'y', 2.2)
  const tools = Array.from({ length: l.dual ? 2 : 1 }, (_, i) => hotEnd(h, l, i))
  const feed = extruder(h, l),
    levers = mechanisms(h, l),
    shell = shroud(h, l),
    fan = accessories(h, l)
  return (f: Frame, colors: string[], lens: string) => {
    const side = activeSide(l.dual, f)
    const x = f.x + (l.dual ? (0.5 - side) * nozzleGap : 0),
      z = -f.y
    b.move(x, z)
    wireRoute(x, z, f, colors)
    const inside = lens === 'tip' || lens === 'cut' || lens === 'switcher'
    for (const lift of tools) lift(side)
    feed(f, colors, inside)
    levers(f, side)
    shell(f, inside)
    fan(f)
  }
}
