import * as T from 'three'
import type { Frame } from '../sim/motion'
import { box, cyl, fastener, group, mat, part, tube } from './kit'
import { edge, shade, steel, rail, trim, slab, rubber, vents } from './chassis-detail'

const anthracite = mat(0x373b40, 0.29, 0.41),
  gold = mat(0xe0b664, 0.54, 0.29),
  amber = mat(0xffae26)
function makeRearPanel(body: T.Group) {
  const cover = part(
    body,
    'h3-body-rear',
    '背部检修盖板',
    '背部可见张紧调整孔、电源接口、排废出口和两组散热孔。',
    [0, 300, -262],
    [0, 20, -251]
  )
  const exit = new T.Path()
  exit.moveTo(49, -83)
  exit.lineTo(104, -83)
  exit.lineTo(104, 45)
  exit.lineTo(49, 45)
  exit.closePath()
  slab(cover, 400, 570, 5, 5, 0.65, [0, 0, 0], anthracite, false, [exit])
  for (const s of [-1, 1]) {
    for (const y of [-266, -121, 8, 144, 271]) fastener(cover, [s * 191, y, -2.52], 'z', 2.5, true)
    for (const y of [-258, 274]) fastener(cover, [s * 69, y, -2.52], 'z', 2.5, true)
    const holes = group(cover, [s * 165, 148 - s * 30, -2.52])
    box(holes, [4, 15, 0.56], [0, 0, 0], shade, 0.25)
    for (const y of [-14, 14]) cyl(holes, 2.9, 0.52, [0, y, 0], shade, 'z')
    vents(cover, [s * 111, -153, -2.64], 26, s > 0 ? 15 : 9, 3.9).rotation.y = Math.PI
    slab(cover, 54, 16, 3, 6, 0.65, [s * 180, 49, -3.5], edge, false)
    for (const x of [-16, 16]) cyl(cover, 1.9, 1, [s * 180 + x, 49, -5], shade, 'z')
  }
  const io = part(
    cover,
    'h3-body-link',
    '后部通信面板',
    '并排的两组连接口位于排废通道旁。',
    [-86, -23, -4],
    [0, 0, -53]
  )
  slab(io, 69, 105, 4, 5, 0.7, [0, 0, 0], rubber, false)
  for (const s of [-1, 1]) {
    box(io, [16, 17, 3], [s * 14, 0, -2], shade, 0.6)
    for (let j = -1; j <= 1; j++)
      for (const y of [-2, 2]) cyl(io, 0.66, 1, [s * 14 + j * 4, y, -3.6], gold, 'z', 8)
    for (const y of [-44, 44]) fastener(io, [s * 27, y, -2], 'z', 2.25, true)
  }
  const input = part(cover, 'h3-body-ac', '电源入口', '左下侧开关和电源插座。', [169, -236, -3], [0, 0, -62])
  slab(input, 31, 60, 4, 4, 0.85, [0, 0, 0], rubber, false)
  box(input, [24, 26, 4], [0, -10, -3], shade, 2.7)
  for (const x of [-7, 0, 7]) box(input, [2, 7, 1], [x, x === 0 ? -14 : -7, -5.35], steel)
  box(input, [19, 14, 4], [0, 17, -3], edge, 0.85).rotation.x = 0.14
  box(input, [8, 1, 1], [0, 19, -5.2], mat(0x88cf9c))
  return cover
}

function internals(body: T.Group) {
  const control = part(
    body,
    'h3-body-mainboard',
    '运动控制板',
    '位于后挡板下的电路板。芯片、端子和走线为分区示意。',
    [152, 258, -237],
    [146, -15, -150]
  )
  box(control, [85, 203, 2], [0, 0, 0], mat(0x192422), 0.35)
  for (const x of [-35, 35]) for (const y of [-95, 95]) fastener(control, [x, y, -1], 'z', 2.3, true)
  for (let i = 0; i < 7; i++) {
    box(control, [14, 18, 10], [-29, -67 + 23 * i, -6], i % 2 ? edge : rail, 0.8)
    for (let j = -2; j <= 2; j++) box(control, [2, 1, 3], [-29, -67 + 23 * i + j * 2.6, -11], gold)
  }
  for (const y of [-55, 0, 55]) {
    box(control, [35, 33, 6], [8, y, -4], shade, 0.7)
    for (let i = -5; i <= 5; i++) box(control, [1.3, 31, 7], [8 + i * 3, y, -9], steel)
  }
  const psu = part(
    body,
    'h3-body-psu',
    '后置电源与风扇',
    '电源散热风扇对准后壳下方的进风孔。内部结构简化。',
    [101, 102, -235],
    [52, -45, -122]
  )
  box(psu, [145, 92, 31], [0, 0, 0], steel, 2)
  vents(psu, [42, 0, -15.7], 10, 17, 4).rotation.y = Math.PI
  const fan = group(psu, [-16, 0, -17])
  cyl(fan, 37, 5, [0, 0, 0], shade, 'z')
  cyl(fan, 12, 8, [0, 0, 0], rubber, 'z')
  for (let j = 0; j < 9; j++) {
    const a = (j * Math.PI * 2) / 9
    box(fan, [25, 11, 3], [22 * Math.cos(a), 22 * Math.sin(a), -2.6], edge, 1).rotation.z = a + 0.48
  }
  const ap = part(
    body,
    'h3-body-ap',
    '主控与通信板',
    '位于后部连接面板内侧。元件按功能分区展示。',
    [-111, 208, -237],
    [-95, -45, -138]
  )
  box(ap, [139, 101, 2], [0, 0, 0], mat(0x24362f), 0.55)
  box(ap, [62, 58, 10], [22, 0, -6], alloySilver, 0.66)
  for (let j = 0; j < 16; j++) box(ap, [56, 1, 5], [22, j * 3.3 - 25, -13], trim)
  for (const y of [-30, 0, 30]) box(ap, [23, 16, 9], [-39, y, -5.5], shade, 0.6)
  for (const x of [-60, 60]) for (const y of [-43, 43]) fastener(ap, [x, y, -1], 'z', 2.15, true)
  for (let i = 0; i < 3; i++) {
    const y = 120 + i * 5
    tube(
      control,
      [
        [7, -92 + i * 3, -7],
        [6, -107 + i * 2, -12],
        [-44, -y, -13],
        [-78, -103, -10],
      ],
      1.75,
      [0x254881, 0x16181c, 0x96843f][i]
    )
  }
  return [control, ap, psu]
}
const alloySilver = mat(0xb2b6be, 0.67, 0.47)
function rearAir(body: T.Group) {
  const back = part(
    body,
    'h3-body-rear-air',
    '后部冷热切换风道',
    '左侧纵向栅格引导气流，中央下凹区容纳后丝杆和光杆。',
    [0, 203, -209],
    [0, 36, -74]
  )
  for (const s of [-1, 1]) {
    box(back, [164, 348, 7], [s * 116, 0, 17.5], anthracite, 3)
    for (const y of [-169, 169]) box(back, [163, 9, 32], [s * 116, y, 4], anthracite, 2)
    for (const x of [38, 193]) box(back, [9, 343, 32], [s * x, 0, 4], anthracite, 2)
    box(back, [184, 27, 49], [s * 109, 162, 11], anthracite, 4)
  }
  box(back, [75, 348, 4], [0, 0, -11], shade, 0.8)
  box(back, [79, 12, 28], [0, 165, 4], anthracite, 0.75)
  box(back, [95, 179, 5], [-102, 47, 22], rubber, 2.3)
  box(back, [89, 172, 3], [-102, 47, 24], shade, 0.86)
  for (let j = -9; j <= 9; j++) box(back, [1.36, 172, 2], [-102 + j * 4.67, 47, 26], edge, 0.42)
  for (const y of [7, 43, 79]) box(back, [88, 1.45, 1.6], [-102, y, 27], edge)
  const filter = part(
    back,
    'h3-body-filter',
    '后置过滤组件',
    '风道后的滤芯和折叠滤材，供观察过滤层次。厚度和褶距为近似。',
    [-102, 47, 2],
    [-76, 42, -79]
  )
  for (const s of [-1, 1]) {
    box(filter, [9, 184, 23], [s * 51, 0, 0], rubber, 1)
    box(filter, [106, 8, 23], [0, s * 89, 0], rubber, 1)
  }
  box(filter, [92, 172, 7], [0, 0, 6], shade)
  for (let i = 0; i < 48; i++)
    box(filter, [1.6, 173, 10], [i * 1.905 - 45, 0, -5], rail).rotation.y = (i % 2 === 0 ? 1 : -1) * 0.113
  const core = part(
    back,
    'h3-body-recirculation',
    '后置循环风机与加热器',
    '风机和加热器位于后部风道内，通过风门切换外排与循环。内部结构为示意。',
    [102, 26, 2],
    [66, -23, -67]
  )
  box(core, [116, 121, 3], [0, 0, 9], rubber, 1)
  cyl(core, 54, 5, [0, 0, 5], shade, 'z')
  cyl(core, 17, 18, [0, 0, -1], edge, 'z')
  for (let i = 0; i < 11; i++) {
    const a = (i * Math.PI * 2) / 11
    box(core, [35, 14, 5], [34 * Math.cos(a), 34 * Math.sin(a), -4], alloySilver, 1).rotation.z = a + 0.43
  }
  for (const x of [-48, 48]) {
    box(core, [6, 42, 20], [x, -88, 0], edge)
    for (const y of [-50, 50]) fastener(core, [x, y, 6], 'z', 2.5, true)
  }
  for (let i = -15; i <= 15; i++) box(core, [1.27, 39, 17], [i * 2.76, -88, 0], steel)
  const cross = part(
    back,
    'h3-body-brace',
    '后上横梁',
    '冲压加强筋位于两台 CoreXY 电机之间。',
    [0, 238, -35],
    [0, 49, -40]
  )
  box(cross, [280, 127, 14], [0, 0, 0], rubber, 2.1)
  box(cross, [192, 93, 6], [0, -1, 9], anthracite, 2)
  box(cross, [406, 76, 14], [0, 98, 0], rubber, 1.8)
  box(cross, [71, 8, 18], [0, 98, 13], edge, 0.8)
  for (const y of [-39, 39]) box(cross, [169, 5, 4], [0, y, 14], edge, 0.8)
  for (const s of [-1, 1]) {
    box(cross, [5, 81, 5], [s * 16, 0, 14], edge, 0.85)
    box(cross, [94, 7, 5], [s * 52, 0, 14], edge, 0.85).rotation.z = 0.89 * s
  }
  return back
}

function chute(body: T.Group) {
  const assembly = part(
    body,
    'h3-body-purge',
    '后部清料组件',
    '右后方清洗口和弹性擦片与背部排废通道相连。',
    [76, 385, -181],
    [102, 12, -129]
  )
  const casing = new T.Path()
  casing.moveTo(-1, -29)
  casing.lineTo(17, -29)
  casing.lineTo(17, -10)
  casing.lineTo(-1, -10)
  casing.closePath()
  slab(assembly, 44, 63, 7, 3, 0.6, [0, -7, -17], edge, true, [casing])
  for (const s of [-1, 1]) box(assembly, [3, 11, 63], [s * 21, -4, -17], rubber, 0.7)
  box(assembly, [35, 1, 40], [0, -2, -25], anthracite, 0.4)
  const brush = part(
    assembly,
    'h3-body-wipe',
    '硅胶粗擦垫',
    '粗擦垫紧邻接料托，喷嘴靠近时凸点随接触压缩。',
    [-8, -5, 8],
    [-31, 14, 4]
  )
  box(brush, [15, 7, 8], [0, 0, 0], amber, 0.6)
  const pad = group(brush, [0, 3.5, 0])
  for (let i = 0; i < 4; i++) box(pad, [2.4, 2.3, 6], [-5.25 + 3.5 * i, 1.13, 0], rubber, 0.45)
  const lever = part(
    assembly,
    'h3-body-lever',
    '清料推杆',
    '推杆受压使前方接料托下翻，动作幅度由工具头贴近清洗位的深度估算。',
    [8, -3, -32],
    [14, 28, -22]
  )
  const rocker = group(lever)
  box(rocker, [4, 10, 5], [0, 3, 0], amber, 0.7)
  cyl(rocker, 4.8, 2, [0, 1, 0], rubber)
  const receiver = part(
    assembly,
    'h3-body-trap',
    '翻转接料托',
    '残料从接料托落入机背排料口。',
    [8, -4, -7],
    [30, 10, 25]
  )
  cyl(receiver, 1.5, 17, [0, 0, 0], rail, 'x')
  const flap = group(receiver)
  box(flap, [16, 1.3, 18], [0, 0, 9], shade, 0.44)
  for (const s of [-1, 1]) box(flap, [1.35, 3, 17], [s * 7.5, 1, 8.5], rubber, 0.45)
  const outlet = part(
    assembly,
    'h3-body-chute',
    '废料滑道',
    '后部衔接矩形出口的倾斜滑道。截面和坡度按机内可用空间估算。',
    [0, -108, -61],
    [0, -15, -97]
  )
  for (const s of [-1, 1]) box(outlet, [3, 131, 37], [s * 24, 4, 0], rubber, 0.8)
  box(outlet, [48, 145, 4], [0, 4, 10], shade, 0.8).rotation.x = 0.17
  box(outlet, [51, 4, 48], [0, -58, -6], edge, 0.75)
  box(outlet, [51, 4, 49], [0, 66, -6], rubber, 0.75)
  return (f: Frame) => {
    const press = T.MathUtils.smoothstep(f.y, 179, 186) * T.MathUtils.smoothstep(8 - Math.abs(f.x - 84), 0, 6)
    rocker.rotation.z = press * 0.46
    flap.rotation.x = press * 1.24
    pad.scale.y =
      1 -
      0.38 *
        T.MathUtils.smoothstep(9 - Math.abs(f.x - 68), 0, 3) *
        T.MathUtils.smoothstep(4 - Math.abs(f.y - 173), 0, 2)
  }
}
export function h3Backplane(body: T.Group) {
  const occluders = [makeRearPanel(body), rearAir(body), ...internals(body)]
  const update = chute(body)
  return { occluders, update }
}
