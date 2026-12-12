import * as T from 'three'
import { box, cyl, fastener, group, label, mat, part, tube, type V } from './kit'
import { edge, rubber, shell, slab, steel, trim } from './chassis-detail'
import type { ALayout } from './a-series-layout'

// Underside views in BV15e411D7ir 00:40 (mini) and BV1bjEN6kEuz
// 28:55–29:09 (A2L). The layout is visual, not an electrical schematic.
const pcb = mat(0x282d32, 0.32, 0.55)
const shield = mat(0x565b61, 0.28, 0.48)
const fins = mat(0xc7c9ca, 0.74, 0.36)
const copper = mat(0xb06b2c, 0.47, 0.44)
const amber = mat(0xd6901e, 0.29, 0.36)
const plug = mat(0xe5e2d4)
const gauge = mat(0x474d54, 0.2, 0.66)

// A single perforated skin rather than a black decal over the heat sink.
// The local drawing plane is the XZ underside, viewed from below.
function grille(parent: T.Group, at: V, nx: number, nz: number, step: number, hex: boolean, color: T.Material) {
  const hx = ((nx + 0.75) * step) / 2
  const hz = ((nz + 0.75) * step) / 2
  const outline = new T.Shape()
  outline.moveTo(-hx, -hz)
  outline.lineTo(hx, -hz)
  outline.lineTo(hx, hz)
  outline.lineTo(-hx, hz)
  outline.closePath()
  const sides = hex ? 6 : 10
  const r = step * (hex ? 0.463 : 0.318)
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx - (j % 2); i++) {
      const hole = new T.Path()
      const x = (i + (j % 2) / 2 - (nx - 1) / 2) * step
      const z = (j - (nz - 1) / 2) * step
      for (let k = 0; k < sides; k++) {
        const a = (-(k + 0.5) * Math.PI * 2) / sides
        const u = x + r * Math.cos(a)
        const v = z + r * Math.sin(a)
        if (k === 0) hole.moveTo(u, v)
        else hole.lineTo(u, v)
      }
      hole.closePath()
      outline.holes.push(hole)
    }
  }
  const skin = new T.Mesh(new T.ExtrudeGeometry(outline, { depth: 0.53, bevelEnabled: false }), color)
  skin.position.fromArray(at)
  skin.rotation.x = Math.PI / 2
  skin.castShadow = skin.receiveShadow = true
  parent.add(skin)
}

function sink(parent: T.Group, p: V, width: number, depth: number, count: number) {
  const mount = group(parent, p)
  box(mount, [width, 2.1, depth], [0, 0, 0], fins, 0.44)
  for (let k = 0; k < count; k++) box(mount, [width, 7.2, 0.69], [0, -4.2, (depth - 1) * (k / (count - 1) - 0.5)], fins)
  for (const s of [-1, 1]) {
    cyl(mount, 1.6, 1.1, [s * (width / 2 - 3), -7.5, 0], edge)
    cyl(mount, 0.64, 1.36, [s * (width / 2 - 3), -7.5, 0], steel, 'y', 6)
  }
}

function supply(base: T.Group, mini: boolean) {
  const power = part(
    base,
    'power',
    '开关电源',
    mini ? '位于中央的散热孔板下方。多色线束从靠近机背的一端引出。' : '位于底座左前侧，蜂窝金属罩与一排端子朝向底盖。',
    mini ? [64, 25, 23] : [-124, 32, 137],
    [mini ? -26 : -65, -89, 47]
  )
  const w = mini ? 95 : 100
  const h = mini ? 31 : 35
  const d = mini ? 142 : 130
  box(power, [w, 2, d], [0, h / 2 - 1, 0], steel, 0.6)
  box(power, [w - 4, 1.8, d - 3], [0, h / 2 - 3, 0], pcb, 0.6)
  for (const s of [-1, 1]) {
    box(power, [1.2, h, d], [(s * (w - 1.2)) / 2, 0, 0], steel, 0.53)
    box(power, [w, h, 1.5], [0, 0, (s * (d - 1.5)) / 2], steel, 0.41)
    cyl(power, 11.2, 19.5, [-25, -0.8, 14 * s + 16], rubber)
    cyl(power, 10, 0.8, [-25, -10.6, 14 * s + 16], fins)
    box(power, [16.4, 16, 9], [s * 20, 0, -40], mat(0x858236), 0.65)
  }
  box(power, [39, 19, 36], [12, 1.7, 4], edge, 1.2)
  box(power, [33, 9, 31], [12, -6.3, 4], mat(0xddcf61), 1.6)
  for (const s of [-1, 1]) box(power, [2, 10, 28], [12 + s * 12, -6.4, 4], copper, 0.6)
  const p = mini ? 6.7 : 6.8
  const nx = mini ? 13 : 14
  const nz = mini ? 17 : 15
  const front = (d - (nz + 0.75) * p) / 2
  grille(power, [0, -h / 2, front], nx, nz, p, !mini, fins)
  box(power, [w, 0.8, 2 * front], [0, -h / 2 - 0.1, -d / 2 + front], fins, 0.16)
  box(power, [w - 6, 0.45, 4.4], [0, -h / 2 - 0.61, -d / 2 + 2 * front - 3], mini ? 0x2a8ebe : 0x469489)
  label(power, 'AC   /   DC       POWER SUPPLY', [0, -h / 2 - 0.77, -d / 2 + 6], 79, 5.8, '#535b60').rotation.x =
    Math.PI / 2
  const z = -d / 2 - 8
  box(power, [82, 19, 15], [0, 0, z], edge, 1.05)
  for (let k = 0; k < 7; k++) {
    const x = (k - 3) * 11
    box(power, [9.8, 1.5, 12], [x, -9.2, z], copper)
    cyl(power, 3.45, 1.74, [x, -10.8, z], steel)
    for (const a of [0, Math.PI / 2]) box(power, [4.1, 0.21, 0.78], [x, -11.7, z], edge).rotation.y = a
  }
  if (mini) box(power, [85, 9, 19], [0, -9.2, z], shell, 1.05)
}

function board(base: T.Group, mini: boolean) {
  const control = part(
    base,
    'control',
    '主控板',
    mini
      ? '纵向窄板位于电源与机身右侧接口之间。长条散热片朝向底盖。'
      : '右前部电路板，外侧散热罩为排线和信号端子留有开口。',
    mini ? [136, 32, 17] : [133, 41, 174],
    [68, -65, 24]
  )
  const w = mini ? 36 : 80,
    d = mini ? 146 : 103
  box(control, [w, 1.65, d], [0, 0, 0], pcb, 0.45)
  for (const s of [-1, 1])
    for (const r of [-1, 1]) fastener(control, [s * (w / 2 - 3.6), -1.1, r * (d / 2 - 4)], 'y', 1.72, true)
  for (const z of [-30, 0, 28]) {
    box(control, [17, 2, 17], [1, -1.8, z], rubber, 0.57)
    for (const s of [-1, 1]) {
      for (let i = -6; i <= 6; i++) box(control, [3.5, 0.62, 0.5], [1 + s * 9, -1.4, z + i * 1.13], fins)
      box(control, [4, 6, 12], [s * (w / 2 - 3.2), -3.5, z], plug, 0.49)
    }
  }
  if (mini) {
    sink(control, [7, -4, 0], 18, 69, 27)
    for (const z of [46, 56, 65]) box(control, [17, 7.9, 7], [1, -4.4, z], plug, 0.5)
    const inductor = group(control, [2, -8, -56])
    for (let k = -4; k <= 4; k++) cyl(inductor, 5.4, 1.54, [k * 1.85, 0, 0], copper, 'x')
    tube(
      control,
      [
        [-12, -6, -58],
        [-11, -8, -5],
        [-12, -6, 42],
        [-8, -5, 55],
      ],
      1.1,
      shell
    )
  } else {
    grille(control, [7, -14, 20], 12, 11, 5.1, false, shield)
    grille(control, [7, -14, -26], 12, 6, 5.1, false, shield)
    for (const s of [-1, 1]) box(control, [1.6, 14, 93], [s * 32 + 7, -7, 0], shield)
    box(control, [17, 0.5, 32], [19, -14.5, 48], amber)
    box(control, [20, 1.8, 6], [19, -14.8, 31], plug, 0.55)
    box(control, [54, 2, 32], [-38, -12.4, -10], steel, 0.8)
  }
}

function heatControl(base: T.Group) {
  const ac = part(
    base,
    'heat-board',
    '热床控制板',
    '紧邻电源，方形散热片、端子和环形电感按 A2L 拆机画面排布。仅示意器件外观。',
    [-125, 42, 19],
    [-72, -64, -47]
  )
  box(ac, [90, 1.65, 84], [0, 0, 0], pcb, 0.53)
  sink(ac, [5, -11, -9], 32, 31, 14)
  box(ac, [29, 9, 29], [5, -5.3, -9], edge, 0.9)
  const ring = new T.Mesh(new T.TorusGeometry(9.5, 4.4, 9, 27), rubber)
  ring.position.set(-29, -10.5, -15)
  ring.rotation.y = Math.PI / 2
  ac.add(ring)
  for (const x of [-28, 0, 30]) box(ac, [14, 6, 6.5], [x, -4, 36], plug, 0.54)
  for (const x of [-34, -21]) box(ac, [5.3, 12, 10.4], [x, -9, 31], mat(0x306f99), 1)
  box(ac, [18.5, 13, 13.5], [-30, -7.6, -35], amber, 1.3)
  const cover = part(ac, 'heat-shield', '热床板防护罩', '灰色多孔罩在散热片及端子处开窗。', [0, -18.6, 0], [0, -55, 0])
  for (const [x, z, nx, nz] of [
    [0, 19, 5, 6],
    [32, -8, 4, 5],
    [-25, 3, 6, 4],
    [-25, -14, 6, 4],
  ]) {
    grille(cover, [x, 0, z], nx, nz, 4.25, false, shield)
  }
  for (const s of [-1, 1]) {
    box(cover, [2, 17, 69], [s * 43, 8.5, -5], shield, 0.5)
    box(cover, [1.5, 15, 36], [5 + s * 17.6, 7.5, -9], shield, 0.52)
  }
  box(cover, [54, 1.15, 13], [11, 0, -33.5], shield, 0.3)
  box(cover, [2, 15, 53], [-3.5, 7, 28], shield, 0.41)
  box(cover, [26, 1.2, 12.8], [26, 0, 30], shield, 0.55)
}

export function electronics(base: T.Group, q: ALayout) {
  const mini = q.mini
  supply(base, mini)
  board(base, mini)
  if (!mini) heatControl(base)
  const cover = part(
    base,
    'bottom-cover',
    '底部检修盖',
    mini ? '分区覆盖中央的电源与右侧主板。' : '两片散热网与前侧脚垫朝下，横向金属加强件位于靠近立柱的一端。',
    mini ? [0, 3, 0] : [0, 7, 0],
    [0, -184, -35]
  )
  if (mini) {
    slab(cover, 80, 313, 3, 7, 1, [0, 0, 0], edge)
    slab(cover, 56, 228, 3, 6, 1, [61, 0, -11], edge)
    slab(cover, 74, 309, 3, 6, 1, [121, 0, -0.5], edge)
  } else {
    slab(cover, 350, 478, 6, 17, 1.5, [0, 0, -2], gauge)
    slab(cover, 377, 116, 5, 6, 0.8, [0, -1, -80], steel)
    for (const s of [-1, 1]) {
      box(cover, [7, 1.2, 100], [s * 95, -3, -80], trim, 0.48)
      for (const z of [-197, 210]) {
        cyl(cover, 14, 5, [154 * s, -4.5, z], rubber)
        cyl(cover, 15, 5, [154 * s, -1, z], trim)
      }
      for (let i = -7; i <= 7; ++i)
        for (let k = 0; k < 14; ++k) cyl(cover, 1.52, 0.65, [s * 108 + 5 * i, -3, 133 + 4.7 * k], edge, 'y', 7)
    }
  }
  const loom = part(
    base,
    'internal-harness',
    '机内线束与线卡',
    '电源线从接线排引出，控制线束贴着机壳筋板走线。线序为外观示意。',
    [0, 0, 0],
    [0, -46, 0]
  )
  const colors = mini ? [0x785036, 0x2576bd, 0xe8c935, 0x20232a, 0xb93940] : [0xe64165, 0x222328, 0x222328, 0xe6c234]
  for (let i = 0; i < colors.length; ++i) {
    const x = mini ? 43 + i * 11 : -142 + i * 11
    const route: V[] = mini
      ? [
          [x, 21, -62],
          [x, 20, -74],
          [x + 10, 13, -98],
          [100 + i * 4, 12, -143],
        ]
      : [
          [x, 20, 64],
          [x, 19, 53],
          [x + 4, 15, 45],
          [x + 4, 27, 39],
        ]
    tube(loom, route, 1.55, mat(colors[i]))
  }
  if (!mini) {
    tube(
      loom,
      [
        [-93, 34, 31],
        [-81, 23, 51],
        [0, 25, 54],
        [59, 22, 62],
        [85, 24, 121],
        [101, 27, 141],
      ],
      3.25,
      edge
    )
    for (const s of [-1, 1]) {
      tube(
        loom,
        [
          [99, 31, 122],
          [74, 23, 103],
          [67, 26, 6],
          [64 + s * 2.1, 28, -89],
        ],
        1.39,
        s < 0 ? edge : shell
      )
      box(loom, [5, 6, 13], [s * 46, 21, 54], shell, 0.7)
    }
  }
}
