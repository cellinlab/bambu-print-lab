import * as T from 'three'
import type { Frame } from '../sim/motion'
import { box, cyl, part, fastener, group, mat } from './kit'
import { contour, slab, shade, rail, steel, rubber, edge, vents } from './chassis-detail'

const signs = [-1, 1],
  tau = Math.PI * 2
const charcoal = mat(0x25292d, 0.12, 0.56),
  dark = mat(0x15191f, 0.12, 0.44),
  brass = mat(0xb8904a, 0.57, 0.32)
const gold = mat(0xffaf30, 0.19, 0.42),
  mid = mat(0x363b41, 0.17, 0.46)

function rearCover(body: T.Group) {
  const panel = part(
    body,
    'p3-body-back',
    '后盖与接口',
    '后盖保留加强压筋、上下安装孔、双总线接口与电源插座。',
    [0, 0, -255],
    [0, 0, -186]
  )
  const outline = new T.Shape()
  outline.moveTo(-170, 10).lineTo(170, 10).lineTo(170, 538).lineTo(-170, 538).closePath()
  const exit = new T.Path()
  for (const [x, y, a] of [
    [86, 305, 0],
    [53, 305, 1],
    [53, 205, 2],
    [86, 205, 3],
  ])
    exit.absarc(x, y, 6, (a * Math.PI) / 2, ((a + 1) * Math.PI) / 2, false)
  outline.holes.push(exit)
  const sheet = new T.Mesh(new T.ExtrudeGeometry(outline, { depth: 4, bevelEnabled: false }), charcoal)
  sheet.position.z = -3
  sheet.castShadow = sheet.receiveShadow = true
  panel.add(sheet)
  for (const s of signs) {
    box(panel, [4, 525, 9], [s * 152, 274, 1], rubber)
    for (const y of [34, 188, 347, 517]) for (const x of [145, 161]) fastener(panel, [s * x, y, -3], 'z', 2.27, true)
    box(panel, [12, 34, 2], [s * 127, 423, -3.9], dark, 1.2)
    for (const y of [-12, 12]) fastener(panel, [s * 127, 423 + y, -5.2], 'z', 2.1, true)
    const tab = group(panel, [s * 132, 334 - s * 22, -4])
    slab(tab, 45, 20, 3, 7, 0.5, [0, 0, 0], edge, false)
    for (const x of [-11, 0, 11]) fastener(tab, [x, 0, -1.54], 'z', 2.24, true)
    const grille = group(panel, [s * 94, 139, -3.13])
    grille.rotation.y = Math.PI
    if (typeof document !== 'undefined') vents(grille, [0, 0, 0], 24, 10, 3.35)
    else box(grille, [79, 32, 1], [0, 0, 0], shade)
  }
  slab(panel, 222, 122, 4, 10, 0.7, [0, 417, -4], mid, false, [contour(205, 105, 6)])
  box(panel, [8, 139, 4], [0, 417, -4], mid, 0.74).rotation.z = 0.72
  box(panel, [30, 45, 5], [117, 67, -5.4], rubber, 1.87)
  box(panel, [23, 17, 5], [117, 77, -8.25], dark, 0.8)
  for (const [x, y] of [
    [-6, 0],
    [0, -4],
    [6, 0],
  ])
    box(panel, [1.15, 4, 2], [117 + x, 77 + y, -10.85], steel)
  box(panel, [20, 11, 5], [117, 58, -8], mat(0x9d261a), 0.6).rotation.x = 0.27
  const contacts = part(
    panel,
    'p3-body-bus',
    '双六针总线接口',
    '机背两组连接器，AMS 3P 的连接线由此进入机身。',
    [-89.5, 272, 0],
    [0, 44, -92]
  )
  slab(contacts, 60, 79, 4, 4, 0.6, [0, 0, -4.34], mat(0x14181c, 0.14, 0.59), false)
  for (const s of signs) {
    cyl(contacts, 9.6, 8, [s * 14.5, 0, -10], rubber, 'z')
    cyl(contacts, 6.8, 8.3, [s * 14.5, 0, -10], dark, 'z')
    for (let i = 0; i < 6; i++)
      cyl(
        contacts,
        1,
        1,
        [s * 14.5 + 3.85 * Math.sin((tau * i) / 6), 3.85 * Math.cos((tau * i) / 6), -14],
        brass,
        'z',
        8
      )
  }
  box(panel, [23, 9, 14], [157, 535, 25], rubber, 1)
  box(panel, [17, 1.8, 9], [157, 539.1, 25], steel, 0.5)
  box(panel, [14, 1.91, 5.6], [157, 539.12, 25], dark, 0.34)
  return panel
}

function bladeWheel(parent: T.Group, r: number, n: number, depth: number) {
  const wheel = group(parent)
  cyl(wheel, r * 0.98, 3, [0, 0, -depth * 0.5], edge, 'z', 48)
  cyl(wheel, r * 0.31, depth, [0, 0, 0], rubber, 'z')
  cyl(wheel, r * 0.24, depth + 0.5, [0, 0, 0], steel, 'z')
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n
    box(wheel, [r * 0.37, 2.1, depth], [Math.cos(a) * r * 0.77, Math.sin(a) * r * 0.77, 0], charcoal, 0.51).rotation.z =
      a + 0.59
  }
  return wheel
}

function airSystem(body: T.Group) {
  const rear = part(
    body,
    'p3-body-recirculation',
    '后部自适应气流组件',
    '后侧风道连接滤芯与循环风扇。风门按冷却信号示意调节。',
    [-68, 184, -221],
    [-44, 32, -114]
  )
  box(rear, [145, 294, 37], [0, 0, 0], dark, 3)
  box(rear, [148, 297, 7], [0, 0, 21], mid, 1.55)
  const cover = part(
    rear,
    'p3-body-filter',
    'H11 与活性炭滤芯',
    '折叠滤材位于防护格栅后方。实际褶距、滤芯厚度按空间估算。',
    [0, 46, 23],
    [0, 46, 114]
  )
  slab(cover, 117, 156, 13, 9, 0.83, [0, 0, 6], edge, false, [contour(106, 145, 6)])
  box(cover, [109, 146, 4], [0, 0, 2], rubber)
  for (let i = 0; i < 46; i++)
    box(cover, [1.42, 145, 6], [i * 2.24 - 50.4, 0, 6], rail).rotation.y = i % 2 ? 0.17 : -0.17
  for (let x = -49; x <= 49; x += 4.9) box(cover, [1.55, 144, 2], [x, 0, 12.8], dark, 0.46)
  for (let h = -51; h <= 51; h += 34) box(cover, [109, 1.9, 2], [0, h, 12.36], dark, 0.53)
  const duct = part(
    body,
    'p3-body-duct',
    '右侧辅助冷却风道',
    '右侧离心风机将空气引到靠近打印面的上部狭缝。',
    [174, 182, -6],
    [124, -4, -13]
  )
  const intake = group(duct)
  intake.rotation.y = -Math.PI / 2
  const hole = new T.Path()
  hole.absarc(-36, -42, 54, 0, tau, false)
  slab(intake, 258, 285, 7, 15, 1, [0, 0, 20], charcoal, false, [hole])
  box(intake, [255, 282, 6], [0, 0, -20], dark, 3)
  for (const s of signs) {
    box(intake, [8, 267, 38], [122 * s, 0, 0], mid, 1.44)
    box(intake, [232, 7, 38], [0, 137 * s, 0], edge, 0.7)
    for (const v of signs) fastener(intake, [s * 110, v * 126, 23.56], 'z', 2.68)
  }
  box(intake, [236, 16, 31], [0, 132, 20], mid, 1.34)
  box(intake, [224, 9, 12], [0, 133, 32], rubber, 1)
  for (let i = -13; i <= 13; i++) box(intake, [2.24, 8, 10], [i * 8, 133, 34], edge, 0.6)
  const rotor = part(
    intake,
    'p3-body-fan',
    '侧风机叶轮',
    '闭环辅助风扇由独立转子和进气罩组成。转速随当前冷却信号变化。',
    [-36, -42, 0],
    [37, -52, 0]
  )
  const sideFan = bladeWheel(rotor, 58, 32, 22)
  for (let x = -47; x <= 47; x += 6.7) {
    const h = 2 * Math.sqrt(54 * 54 - x * x)
    box(intake, [1.63, h, 2], [-36 + x, -42, 23.2], edge, 0.5)
  }
  const exhaust = part(
    body,
    'p3-body-exhaust',
    '后置排风扇',
    '后腔排风扇和活动风门，可单独拆出观察。',
    [105, 105, -225],
    [75, -37, -111]
  )
  box(exhaust, [92, 92, 5], [0, 0, -18], edge, 3)
  const cut = new T.Path()
  cut.absarc(0, 0, 39, 0, tau, false)
  slab(exhaust, 92, 92, 5, 6, 0.64, [0, 0, 14], rubber, false, [cut])
  const fan = bladeWheel(exhaust, 40, 15, 20)
  const damper = group(exhaust, [0, 0, 21])
  for (let i = -2; i <= 2; i++) box(damper, [80, 1.4, 10], [0, i * 15, 0], mid, 0.4).rotation.x = 0.71
  const cam = part(
    body,
    'p3-body-camera',
    '实况相机与遮挡片',
    '相机位于前框左侧，朝向热床和喷嘴的工作区域。',
    [-147, 369, 230],
    [-47, 12, 81]
  )
  box(cam, [35, 18, 19], [0, 0, 0], rubber, 1.9)
  const lens = group(cam, [6, -4, -10])
  lens.rotation.set(-0.32, -0.58, 0)
  cyl(lens, 7.5, 9, [0, 0, 0], edge, 'z')
  cyl(lens, 5.75, 2, [0, 0, -4.5], steel, 'z')
  cyl(lens, 5, 2, [0, 0, -5.6], mat('#1b2d40', 0.58, 0.11), 'z')
  box(lens, [9, 14, 2], [-10, 0, -6.8], dark, 0.86)
  return {
    occluders: [duct, cam, rear, exhaust],
    update(f: Frame) {
      sideFan.rotation.z = f.time * f.fan * 70
      fan.rotation.z = f.time * f.fan * 53
      damper.rotation.x = f.fan * 0.48
    },
  }
}

function purge(body: T.Group) {
  const socket = part(
    body,
    'p3-body-purge',
    '清料口',
    '承接喷嘴余料的翻板和硅胶擦块。翻板开度按喷嘴靠近程度估计。',
    [84, 340, -181],
    [102, 0, -121]
  )
  const opening = new T.Path()
  opening.moveTo(-10, -10).lineTo(10, -10).lineTo(10, 11).lineTo(-10, 11).closePath()
  slab(socket, 30, 35, 6, 4, 0.54, [0, -7, 0], edge, true, [opening])
  const brush = part(
    socket,
    'p3-body-wipe',
    '弹性粗擦垫',
    '喷嘴沿擦垫顶部往复，凸点在接触时压缩。',
    [-16, -5, 8],
    [-40, 18, 15]
  )
  box(brush, [16, 6, 9], [0, 0, 0], gold, 0.72)
  const pad = group(brush, [0, 3, 0])
  for (let j = 0; j < 5; j++) box(pad, [2.2, 2.6, 7.8], [-6 + j * 3, 1.3, 0], rubber, 0.42)
  const lid = part(socket, 'p3-body-trap', '接料托', '接料托绕后侧销轴翻转。', [0, -4, -8], [34, -15, 49])
  cyl(lid, 1.7, 25, [0, 0, 0], steel, 'x')
  const flap = group(lid)
  box(flap, [17.5, 1.32, 17], [0, 0, 8.5], shade, 0.46)
  for (const s of signs) box(flap, [1.4, 3, 17], [s * 8.1, 1.3, 8.5], rubber, 0.41)
  const lever = group(socket, [0, -6, -5.25])
  box(lever, [6, 11, 5], [0, 3, 0], gold, 1)
  cyl(lever, 4.3, 2, [0, 8, 0], rubber)
  const chute = part(
    socket,
    'p3-body-chute',
    '后部排废滑道',
    '接料托下方的滑道斜向机背排废口。',
    [-14, -91, -52],
    [3, -38, -94]
  )
  for (const s of signs) box(chute, [4, 135, 46], [s * 23, 0, 0], rubber, 0.81)
  box(chute, [51, 135, 4], [0, 0, 16], dark, 0.46).rotation.x = 0.17
  box(chute, [43, 4, 48], [0, -41, 1], mid, 0.76).rotation.x = -0.32
  box(chute, [50, 4, 41], [0, 65, 0], rubber, 0.82)
  box(chute, [23, 3, 51], [13, 70, 31], edge, 0.64).rotation.x = -0.53
  for (const s of signs) box(chute, [3, 17, 52], [13 + 12 * s, 78, 31], mid, 0.82).rotation.x = -0.5
  return (f: Frame) => {
    const press = T.MathUtils.smoothstep(f.y, 179, 186) * T.MathUtils.smoothstep(8 - Math.abs(f.x - 84), 0, 6)
    flap.rotation.x = press * 1.24
    lever.rotation.x = -press * 0.64
    pad.scale.y =
      1 -
      0.36 *
        T.MathUtils.smoothstep(9 - Math.abs(f.x - 68), 0, 3) *
        T.MathUtils.smoothstep(4 - Math.abs(f.y - 173), 0, 2)
  }
}

export function p3Back(body: T.Group) {
  const rear = rearCover(body)
  const air = airSystem(body)
  const clean = purge(body)
  return {
    occluders: [rear, ...air.occluders],
    update(f: Frame) {
      air.update(f)
      clean(f)
    },
  }
}
