import * as T from 'three'
import type { Frame } from '../sim/motion'
import { box, cyl, part, group, mat, fastener, label } from './kit'
import { contour, slab, steel, rail, edge, shade, rubber, plateMaterial } from './chassis-detail'

const alloy = mat('#68717b', 0.52, 0.35),
  ink = mat('#24282e', 0.16, 0.41),
  brass = mat('#c78d4a', 0.64, 0.3)
const signs = [-1, 1],
  tau = 2 * Math.PI
const bedY = 340

function axes(body: T.Group) {
  const occluders: T.Group[] = []
  const lamp = new T.MeshStandardMaterial({ color: 0xe1f0ff, emissive: 0xc8dfff, emissiveIntensity: 1.35 })
  const motors = signs.map((s) => {
    const side = s === 1 ? 'right' : 'left',
      title = s === 1 ? '右' : '左'
    const sideBeam = part(
      body,
      'p3-drive-beam-' + side,
      title + '上纵梁',
      '纵梁位于 Y 导杆外侧，内缘嵌入照明灯带。',
      [s * 191, 391, -12],
      [s * 98, 50, 0]
    )
    occluders.push(sideBeam)
    for (const dy of [-32, 31]) box(sideBeam, [16, 12, 437], [0, dy, 0], edge, 0.75)
    for (let i = 0; i < 8; i++) {
      const z = 54 * i - 187
      box(sideBeam, [11, 65, 10], [0, 1, z], ink, 0.82).rotation.x = (i % 2 ? 1 : -1) * 0.63
      fastener(sideBeam, [-s * 8, -32, z], 'x', 2.3, s > 0)
    }
    const light = part(
      sideBeam,
      'p3-body-led-' + side,
      title + '侧 LED 灯条',
      '舱内漫射灯安装在纵梁上缘。',
      [-s * 3, 55, -15],
      [0, 35, 21]
    )
    box(light, [17, 25, 355], [0, 0, 0], ink, 1.5)
    box(light, [2.5, 11, 336], [-s * 9, 0, 0], lamp, 0.84)
    for (const z of [-171, 171]) fastener(light, [-s * 9.7, 0, z], 'x', 1.69, s > 0)
    const rod = part(
      body,
      'p3-drive-y-' + side,
      title + '侧 Y 向导杆',
      '活动横梁端座在光杆上滑动。',
      [166 * s, 391, -25],
      [s * 67, 41, -42]
    )
    cyl(rod, 6, 452, [0, 0, 0], steel, 'z')
    for (const end of signs) {
      const z = end === 1 ? 225 : -227
      box(rod, [24, 29, 8], [s * 4, 0, z], edge, 1.31)
      cyl(rod, 8, 9, [0, 0, z], rail, 'z')
      for (const h of [-9, 9]) fastener(rod, [s * 11, h, z + end * 4.6], 'z', 2.35, end < 0)
    }
    const drive = part(
      body,
      'p3-drive-xy-' + side,
      'CoreXY 电机 ' + (s > 0 ? 'B' : 'A'),
      '两台电机的合成转角确定工具头的 X、Y 位移。',
      [133 * s, 391 + 15.5 * s, -242],
      [s * 49, 54, -111]
    )
    box(drive, [34, 29, 30], [0, -25, 0], ink, 1.91)
    for (const y of [-40, -10]) box(drive, [35, 4, 30], [0, y, 0], alloy, 0.96)
    for (const x of [-12, 12]) for (const z of [-10, 10]) fastener(drive, [x, -7.9, z], 'y', 2.36)
    cyl(drive, 3.25, 19, [0, -4, 0], rail)
    const hubs = [
      [0, 0],
      [46, 0],
      [46, 429],
    ].map(([x, z]) => {
      const axle = group(drive, [s * x, 0, z])
      cyl(axle, 8.3, 8, [0, 0, 0], rubber)
      for (const y of [-4.4, 4.4]) cyl(axle, 9.3, 1, [0, y, 0], steel)
      cyl(axle, 3.1, 12, [0, 0, 0], alloy)
      for (const j of [-5.9, 5.9]) cyl(axle, 1.27, 10, [j, 0, 0], ink, 'y', 11)
      return axle
    })
    const runs = signs.map((sign) => {
      box(drive, [46, 7.7, 1.3], [s * 23, 0, sign * 8.1], rubber)
      box(drive, [1.3, 7.7, 429], [s * (46 + sign * 8.1), 0, 214.5], rubber)
      const toothed = group(drive, [s * (46 + sign * 7.38), 0, 0])
      const belt = new T.InstancedMesh(new T.BoxGeometry(0.44, 7.5, 1.12), shade, 214)
      const mat4 = new T.Matrix4()
      for (let i = 0; i < 214; i++) belt.setMatrixAt(i, mat4.makeTranslation(0, 0, 1 + i * 2))
      toothed.add(belt)
      return toothed
    })
    return (x: number, y: number) => {
      const d = x + s * y
      for (const rotor of hubs) rotor.rotation.y = d / 8.3
      for (const [j, teeth] of runs.entries()) teeth.position.z = signs[j] * (d % 2)
    }
  })
  return { occluders, move: (x: number, y: number) => motors.forEach((m) => m(x, y)) }
}

function plate(parent: T.Group) {
  const carriage = group(parent, [0, bedY, 0])
  const bed = part(carriage, 'p3-bed-main', '热床承力框', '双前支点与后侧中央支点同步下降。', [0, 0, 0], [0, -42, 0])
  slab(bed, 266, 265, 9, 10, 0.8, [0, -17.5, 0], ink, true, [contour(239, 234, 8)])
  for (const s of signs) {
    box(bed, [13, 7, 292], [0, -17, 0], ink, 0.9).rotation.y = s * 0.78
    for (const z of [-119, 119]) fastener(bed, [120 * s, -22, z], 'y', 2.4, true)
  }
  const heated = part(
    bed,
    'p3-bed-heater',
    '铝合金加热板',
    '上方为磁吸层，下方保温层带四角定位孔。',
    [0, 0, 0],
    [0, -27, 0]
  )
  slab(heated, 259.4, 260.6, 5.5, 7, 0.77, [0, -5.3, 0], alloy)
  slab(heated, 254, 254, 4.6, 7, 0.7, [0, -10.5, 0], shade)
  const magnet = part(
    bed,
    'p3-bed-magnet',
    '磁吸层',
    '印刷表面下方的吸附层用于固定弹性钢板。',
    [0, -1.63, 0],
    [0, 29, 0]
  )
  slab(magnet, 257.2, 257.3, 1.91, 5.5, 0.24, [0, 0, 0], rubber)
  const surface = part(
    bed,
    'p3-bed-plate',
    '纹理 PEI 打印板',
    '有效区域 256 × 256 mm，表面高度跟随当前打印层。',
    [0, 0, 0],
    [0, 65, 78]
  )
  const paint = typeof document === 'undefined' ? mat('#ac8c67', 0.41, 0.55) : plateMaterial()
  paint.color.multiply(new T.Color('#768ba8'))
  paint.metalness = 0.58
  paint.roughness = 0.39
  const sheet = slab(surface, 256, 256, 0.68, 5, 0.13, [0, -0.34, 0], paint)
  const { uv, position } = sheet.geometry.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + position.getX(i) / 256, 0.5 - position.getZ(i) / 256)
  for (const s of signs) {
    slab(surface, 88, 11.5, 0.62, 4.5, 0.1, [0, -0.36, s * 132.5], mat('#474441', 0.47, 0.46))
    for (let j = 0; j < 7; j++) {
      const x = 109 * s - 6.3 + 2.1 * j
      box(bed, [1.35, 1.5, 6.5], [x, -0.95, 131.5], j % 2 ? steel : rubber, 0.18)
    }
    box(bed, [16, 6, 9], [113 * s, -3.2, -131], ink, 0.6)
  }
  const wipe = part(bed, 'p3-bed-wipe', '后部精擦片', '随热床升降的喷嘴精擦位置。', [16, 0, -165], [32, 16, -54])
  box(wipe, [26, 9, 41], [1, -11, 19], ink, 0.78)
  box(wipe, [26, 7, 11], [1, -5, 0], alloy, 0.73)
  box(wipe, [24, 1.8, 9], [0, -0.6, 0], steel, 0.62)
  for (const x of [-10, 10]) cyl(wipe, 1.28, 0.44, [x, 0.21, 0], rubber)
  box(bed, [242, 16, 6], [0, -12, 135], edge, 0.82)
  if (typeof document !== 'undefined') {
    label(bed, '⚠  HOT SURFACE    |    MAX BUILD VOLUME    256 × 256 × 260 mm³', [1, -12, 138.18], 186, 5.6, '#141c23')
    label(surface, 'TEXTURED PEI', [0, -0.027, 134], 38, 3.4, '#3a302b').rotation.x = -Math.PI / 2
  }
  return { bed, carriage }
}

function helix() {
  // Broad trapezoidal flanks wrap an 8 mm lead. A single indexed
  // geometry is shared by the three separately animated screws.
  const rows = 150 * 4,
    slices = 14
  const pos: number[] = [],
    indices: number[] = []
  for (let i = 0; i <= rows; i++) {
    const r = [3.22, 3.97, 3.97, 3.22][i % 4]
    for (let j = 0; j <= slices; j++) {
      const a = (j * tau) / slices
      pos.push(Math.sin(a) * r, i * 0.5 + (j * 8) / slices, Math.cos(a) * r)
      if (i && j) {
        const n = i * (slices + 1) + j
        indices.push(n - slices - 2, n - slices - 1, n - 1, n - 1, n - slices - 1, n)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function vertical(body: T.Group) {
  const { bed, carriage } = plate(body)
  const thread = helix()
  const low = part(
    body,
    'p3-drive-sync',
    '底部联动带',
    '底板下方一条连续同步带连接三根丝杆。',
    [0, 16, 0],
    [0, -220, 0]
  )
  const stations = [
    [-147, 149],
    [0, -178],
    [147, 149],
    [0, 196],
  ]
  const motor = part(low, 'p3-drive-z-motor', 'Z 轴电机', '升降电机与带轮安装在底部托盘内。', [0, 0, 196], [0, -48, 74])
  box(motor, [40, 15, 40], [0, 6, 0], edge, 1.57)
  for (const y of [-1, 12]) box(motor, [41, 2, 41], [0, y, 0], alloy, 0.76)
  const turning: T.Group[] = []
  for (const [i, [x, z]] of stations.entries()) {
    const hub = group(low, [x, 0, z])
    turning.push(hub)
    cyl(hub, 8, 7, [0, 0, 0], edge)
    for (const s of signs) cyl(hub, 8.81, 1, [0, s * 3.7, 0], steel)
    cyl(hub, 3.55, 11, [0, 0, 0], alloy)
    cyl(hub, 1.22, 9.5, [5, 0, 0], rubber)
    const [xx, zz] = stations[(i + 1) % 4]
    const a = Math.atan2(zz - z, xx - x)
    box(
      low,
      [Math.hypot(xx - x, zz - z), 6, 1.5],
      [(xx + x) / 2 + 8 * Math.sin(a), 0, (zz + z) / 2 - 8 * Math.cos(a)],
      rubber
    ).rotation.y = -a
    if (i === 3) continue
    const side = Math.sign(x),
      dx = (side || -1) * 16
    const name = ['左前', '后侧', '右前'][i]
    const column = part(
      body,
      'p3-drive-z-' + i,
      name + '升降导向组',
      '平行导杆约束横向偏移。丝杆转动时，滑座驱动床架。',
      [x, 0, z],
      [side * 83, 0, side ? 91 : -86]
    )
    const shaft = group(column, [0, 31, 0])
    const screw = new T.Mesh(thread, steel)
    screw.castShadow = true
    shaft.add(screw)
    turning.push(shaft)
    cyl(column, 5.4, 306, [dx, 187, 0], rail)
    cyl(column, 3.32, 22, [0, 25, 0], steel)
    for (const y of [34, 340.5]) {
      box(column, [39, 8, 20], [dx / 2, y, 0], ink, 0.91)
      for (const q of [0, dx]) cyl(column, 7, 9, [q, y, 0], steel)
      fastener(column, [dx / 2, y, 10.1], 'z', 2.24)
    }
    const nut = part(
      bed,
      'p3-bed-bearing-' + i,
      name + '滑座',
      '丝杆螺母、导杆轴套和连接热床的支架。',
      [x, -15, z],
      [side * 57, 0, side ? 65 : -54]
    )
    box(nut, [43, 15, 21], [dx / 2, 0, 0], edge, 1.7)
    cyl(nut, 7.3, 19, [0, 0, 0], brass)
    cyl(nut, 8.4, 20, [dx, 0, 0], alloy)
    if (side) {
      box(nut, [19, 11, 44], [-5 * side, 0, -18], ink, 0.8)
      box(nut, [42, 11, 16], [-20 * side, 0, -31], ink, 0.77)
    } else {
      box(nut, [38, 13, 51], [dx / 2, 0, 28], ink, 0.88)
    }
    for (const q of [-6, 22]) fastener(nut, [q * Math.sign(dx), 0, 10.6], 'z', 2.25)
  }
  return (z: number) => {
    carriage.position.y = bedY - z
    for (const spindle of turning) spindle.rotation.y = (z * tau) / 8
  }
}
export function p3Drive(body: T.Group) {
  const rail = axes(body),
    lift = vertical(body)
  return {
    occluders: rail.occluders,
    update(f: Frame) {
      rail.move(f.x, f.y)
      lift(f.z)
    },
  }
}
