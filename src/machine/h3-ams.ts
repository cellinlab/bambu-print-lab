import * as T from 'three'
import type { Frame as AMSFrame } from '../sim/motion'
import { box, cyl, group, label, mat, part, screw } from './kit'
import { flex, spur } from './head'
import { flangeMaterial, filamentGeometry } from './ams'
import { joinPlastics, row, glass, mesh, black, gray, graphite, silver, orange, white, rubber } from './h3-ams-parts'
import { advancingCore, feedRoutes, loadedDistance, tubes } from './h3-ams-feed'
export { joinPlastics } from './h3-ams-parts'

const tau = Math.PI * 2
const signs = [-1, 1]

// Loft rounded rims, keeping the transparent walls hollow. The upper shell
// has a much smaller crown radius across the printer than along its depth.
type Ring = [y: number, halfWidth: number, halfDepth: number, radius: number]
function skin(parent: T.Group, rings: Ring[], paint: T.Material, cap = false) {
  const positions: number[] = [],
    indices: number[] = []
  const n = 12,
    count = 4 * (n + 1)
  for (const [y, x, z, r] of rings) {
    for (let k = 0; k < 4; k++)
      for (let j = 0; j <= n; j++) {
        const a = (tau * (k + j / n)) / 4
        positions.push((k === 1 || k === 2 ? -1 : 1) * (x - r) + Math.cos(a) * r, y, (k >= 2 ? -1 : 1) * (z - r) + Math.sin(a) * r)
      }
  }
  for (let k = 0; k < rings.length - 1; k++)
    for (let j = 0; j < count; j++) {
      const i = count * k + j,
        next = count * k + ((j + 1) % count)
      indices.push(i, i + count, next, next, i + count, next + count)
    }
  if (cap) {
    const i = (rings.length - 1) * count
    for (let j = 1; j < count - 1; j++) indices.push(i, i + j + 1, i + j)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return mesh(parent, geo, paint)
}

function upperCover(ams: T.Group) {
  const hinge = part(
    ams,
    'h3-ams-lid',
    'AMS 3H 烟灰透明上盖',
    '盖体绕后方铰链打开，左右支撑杆从侧壁槽中升出。',
    [0, 818, -259],
    [0, 226, -234]
  )
  const cover = group(hinge, [0, -818, 259])
  const rings: Ring[] = [
    [819, 245, 263, 29],
    [833, 245, 262, 29],
  ]
  for (let k = 1; k <= 21; k++) {
    const a = (k * Math.PI) / 42
    rings.push([833 + 183 * Math.sin(a), 245 - 37 * (1 - Math.cos(a) ** 0.58), 262 - 130 * (1 - Math.cos(a)), 29 - 9 * Math.sin(a)])
  }
  skin(cover, rings, glass(0.49), true).renderOrder = 10
  const rim = group(cover)
  skin(
    rim,
    [
      [817, 244, 262, 29],
      [819, 245, 263, 29],
      [823, 245, 263, 29],
    ],
    graphite
  )
  const grip = part(cover, 'h3-ams-handle', '开盖把手', '深灰色握持面沿前唇中央向外突出。', [0, 823, 264], [0, 10, 86])
  box(grip, [218, 23, 12], [0, 0, 0], graphite, 5.8)
  box(grip, [194, 4, 8], [0, -9, 1], black, 2)
  for (const s of signs) {
    for (let j = 0; j < 3; j++)
      cyl(j === 1 ? ams : hinge, 6.3, 31, j === 1 ? [s * 173, 818, -259] : [s * 173 + (j - 1) * 32, 0, 0], black, 'x')
    cyl(hinge, 3, 100, [s * 173, 0, 0], silver, 'x')
    box(cover, [27, 27, 49], [s * 230, 837, -124], black, 4)
    for (const z of [-136, -112]) screw(cover, [s * 243.5, 836, z], 'x', 2.2)
    for (const z of [-140, -126, -112]) box(cover, [4, 39, 1.8], [s * 231, 865, z], graphite, 0.7)
  }
  // The post slides through a slot in the tray while its upper pin tracks
  // the rotating cover. Keep the two attachment points on the same axis.
  const posts = signs.map((s) => {
    const post = part(
      ams,
      'h3-ams-strut-' + (s > 0 ? 'r' : 'l'),
      (s > 0 ? '右' : '左') + '侧上盖支撑杆',
      '黄色支撑杆的上销轴跟随上盖运动，下端在槽内滑动。',
      [s * 221, 837, -124],
      [s * 63, 62, -22]
    )
    const pivot = group(post)
    cyl(pivot, 3.8, 23, [0, 0, 0], silver, 'x')
    for (const side of signs) box(pivot, [5, 146, 4], [0, -71, side * 9], orange, 1)
    for (const y of [-4, -42, -84, -117, -139]) box(pivot, [5, 8, 18], [0, y, 0], orange, 1.2)
    box(ams, [29, 7, 82], [s * 221, 814, -145], graphite, 3)
    box(ams, [9, 2, 56], [s * 221, 818, -143], rubber, 1)
    return pivot
  })
  return (open: number, inspect: boolean) => {
    cover.visible = !inspect
    const a = 0.89 * open
    hinge.rotation.x = -a
    for (const pivot of posts) {
      const dy = 19 * Math.cos(a) + 135 * Math.sin(a)
      const dz = 135 * Math.cos(a) - 19 * Math.sin(a)
      pivot.position.set(0, dy - 19, dz - 135)
      pivot.rotation.x = Math.atan2(dz - 112, dy + 8)
    }
  }
}

function enclosure(ams: T.Group) {
  const frame = part(ams, 'h3-ams-support', 'AMS 3H 支撑框架', '支撑储料仓、PTFE 管架和上腔室冷却风扇。', [0, 0, 0], [0, 45, 0])
  const shroud = part(
    frame,
    'h3-ams-window',
    '上腔室观察窗',
    '通过前侧深色透窗可以观察九套导管和 PrintTool 线缆。',
    [0, 0, 0],
    [0, 0, 282]
  )
  const waist: Ring[] = [
    [587, 246, 264.5, 30],
    [613, 244, 262, 30],
    [719, 235, 253, 30],
    [732, 235, 253, 30],
    [746, 237, 255, 30],
    [775, 244, 262, 30],
    [795, 243.5, 261.5, 30],
    [806, 243.5, 261.5, 29],
  ]
  skin(shroud, waist, glass(0.48, '#172332')).renderOrder = 8
  skin(
    frame,
    [
      [587, 246, 264, 30],
      [591, 246, 264, 30],
    ],
    black
  )
  for (const s of signs) {
    const side = part(
      frame,
      'h3-ams-side-' + (s > 0 ? 'r' : 'l'),
      (s > 0 ? '右' : '左') + '侧支撑板',
      '两侧的板件及加强筋支承上方料仓。',
      [0, 0, 0],
      [s * 141, 0, 0]
    )
    box(side, [12, 172, 427], [s * 224, 675, 0], black, 4)
    for (const z of [-210, 210]) box(side, [20, 174, 18], [s * 217, 675, z], graphite, 4)
    for (let i = 0; i < 8; i++) {
      box(side, [7, 92, 4], [s * 216, 709, (i - 3.5) * 51], graphite, 1).rotation.x = i % 2 ? 0.565 : -0.565
    }
    for (const z of [-198, 198]) screw(side, [s * 226, 601, z], 'y', 2.75)
    box(side, [15, 37, 173], [s * 238, 802, -145], graphite, 6)
  }
  const back = part(frame, 'h3-ams-back', '后板与腔室冷却风扇', '后板上的风扇向打印腔内送风。', [0, 0, 0], [0, 6, -178])
  box(back, [437, 168, 9], [0, 674, -239], black, 3)
  box(back, [116, 116, 24], [0, 673, -235], graphite, 6)
  cyl(back, 52, 26, [0, 673, -235], rubber, 'z', 48)
  for (const s of signs) {
    for (let j = -5; j <= 5; j++)
      box(back, [Math.sqrt(52 ** 2 - (j * 9) ** 2) * 2, 2.4, 4], [0, 673 + j * 9, -235 + s * 14], graphite, 0.8)
    for (const y of [-49, 49]) screw(back, [49 * s, 673 + y, -247], 'z', 2.3)
  }
  box(back, [54, 36, 9], [-171, 778, -264], black, 4)
  for (const x of [-185, -160]) {
    cyl(back, 8.6, 4, [x, 778, -269], rubber, 'z')
    cyl(back, 5.6, 4, [x, 778, -270], graphite, 'z')
  }
  const tray = part(
    ams,
    'h3-ams-tray',
    'AMS 3H 九位料仓',
    '前排为 1、3、5、7、9，后排为 2、4、6、8。后排右侧装有双位烘干罩。',
    [0, 0, 0],
    [0, 133, 0]
  )
  box(tray, [451, 14, 488], [0, 767, 0], black, 6)
  skin(
    tray,
    [
      [756, 224, 247, 26],
      [763, 232, 252, 28],
      [801, 244, 263, 29],
      [806, 245, 263, 29],
    ],
    black
  )
  skin(
    tray,
    [
      [806, 245, 263, 29],
      [811, 245, 263, 29],
      [817, 244, 262, 29],
      [817, 236, 254, 24],
      [813, 236, 254, 24],
    ],
    gray
  )
  skin(
    tray,
    [
      [816, 236, 254, 24],
      [819, 236, 254, 24],
      [819, 233, 251, 23],
    ],
    rubber
  )
  for (const s of signs) {
    box(tray, [439, 42, 8], [0, 792, s * 244], black, 3)
    box(tray, [16, 43, 453], [s * 219, 792, 0], black, 4)
  }
  label(tray, 'A M S   3 H', [161, 780, 261.3], 83, 14, '#b3b6bb').rotation.x = -0.24
  return tray
}

function dryers(tray: T.Group) {
  const dryer = part(
    tray,
    'h3-ams-dryer',
    '6、8 号位烘干组件',
    '独立风道、加热组件和温湿度传感器。仅这两格可主动烘干，标称最高 85 °C。',
    [41, 0, -137],
    [88, 25, -116]
  )
  box(dryer, [168, 16, 175], [0, 766, 0], graphite, 4)
  box(dryer, [6, 79, 173], [0, 819, 0], black, 2)
  for (const x of [-41, 41]) {
    box(dryer, [65, 2.8, 56], [x, 777, -6], gray, 0.8)
    for (let j = 0; j < 11; j++)
      for (let k = 0; k < 7; k++) cyl(dryer, 1.25, 0.6, [x + 5.1 * (j - 5), 778.5, -6 + 5.6 * (k - 3)], rubber, 'y', 7)
    box(dryer, [23, 10, 16], [x - 22, 780, 44], graphite, 3)
    for (let k = -4; k <= 4; k++) box(dryer, [1, 2, 10], [x - 22 + 2.6 * k, 785, 44], rubber)
    box(dryer, [64, 22, 12], [x, 760, -98], silver, 3)
  }
  for (const [x, z] of [
    [-55, -31],
    [-85, 259],
  ]) {
    box(dryer, [10, 4, 10], [x, 777, z], rubber, 1.2)
    cyl(dryer, 2.8, 1, [x, 779, z], gray)
  }
  // The magnetic two-slot hood lifts out independently of the main lid.
  const hood = part(
    tray,
    'h3-ams-dry-cover',
    '磁吸烘干罩',
    '覆盖后排 6、8 号位。罩顶带有放置干燥剂的网格盒。',
    [41, 887, -141],
    [64, 235, -129]
  )
  const shade = glass(0.52, '#171f2b')
  const path = new T.Shape()
  path.moveTo(-111, -56)
  path.lineTo(-111, 0)
  path.absarc(0, 0, 111, Math.PI, 0, true)
  path.lineTo(111, -56)
  path.lineTo(108, -56)
  path.lineTo(108, 0)
  path.absarc(0, 0, 108, 0, Math.PI, false)
  path.lineTo(-108, -56)
  path.closePath()
  const body = mesh(hood, new T.ExtrudeGeometry(path, { depth: 168, bevelEnabled: false, curveSegments: 36 }), shade, [-84, 0, 0])
  body.rotation.y = Math.PI / 2
  body.renderOrder = 5
  for (const s of signs) {
    const end = new T.Shape()
    end.moveTo(-111, -56)
    end.lineTo(-111, 0)
    end.absarc(0, 0, 111, Math.PI, 0, true)
    end.lineTo(111, -56)
    end.closePath()
    mesh(hood, new T.ShapeGeometry(end, 36), shade, [s * 84, 0, 0]).rotation.y = Math.PI / 2
    box(hood, [164, 7, 6], [0, -56, s * 109], graphite, 2)
    for (const x of [-74, 74]) cyl(hood, 3, 2, [x, -60, s * 109], silver)
  }
  box(hood, [146, 8, 46], [0, 114, -4], graphite, 3)
  for (let i = -15; i <= 15; i++) box(hood, [2.3, 1, 35], [i * 4.3, 118, -4], black, 0.5)
  box(hood, [76, 12, 9], [0, 28, 106], graphite, 3)
  for (const [i, x] of [
    [1, -203],
    [2, 189],
  ]) {
    const pocket = part(
      tray,
      'h3-ams-desiccant-' + i,
      '干燥剂盒 ' + i,
      '侧边槽放置干燥剂，帮助未加热仓维持较低湿度。',
      [x, 805, -145],
      [x * 0.48, 121, -126]
    )
    box(pocket, [18, 50, 103], [0, 0, 0], graphite, 3)
    box(pocket, [13, 9, 88], [0, 25, 0], '#dbd4bf', 3)
    for (let j = -5; j <= 5; j++) box(pocket, [18, 3, 2], [0, 31, j * 8], black, 0.5)
  }
}

function readerRings(tray: T.Group) {
  const cover = glass(0.63, '#272a32')
  const copper = mat('#a86936', 0.64, 0.36)
  const bezel = new T.TorusGeometry(87, 4.8, 8, 64)
  const coil = new T.TorusGeometry(87, 1.15, 6, 64)
  const divider = new T.RingGeometry(79, 90, 64)
  // Four coils separate the front reels. The third rear coil sits along the
  // right edge of the drying chamber, not between the two dryer slots.
  for (const s of signs) {
    const xs = s > 0 ? [-123, -41, 41, 123] : [-123, -41, 130]
    xs.forEach((x, j) => {
      const n = (s > 0 ? 4 : 1) + j
      const reader = part(
        tray,
        'h3-ams-rfid-' + n,
        'RFID 感应线圈 ' + n,
        '线圈嵌入透明隔环。整机前排四个，后排三个。',
        [x, 879, 137 * s],
        [x * 0.49, 55, s * 86]
      )
      for (const [geo, m] of [
        [bezel, cover],
        [coil, copper],
        [divider, cover],
      ] as const)
        mesh(reader, geo, m).rotation.y = Math.PI / 2
      for (const z of [-58, 58]) {
        box(reader, [6, 43, 18], [0, -78, z], graphite, 2)
        screw(reader, [0, -56, z], 'y', 1.5)
      }
    })
  }
}

function spoolGeometry() {
  const flange = flangeMaterial()
  flange.transparent = false
  flange.depthWrite = true
  const drum = filamentGeometry()
  const flexible = new T.LatheGeometry(
    Array.from({ length: 21 }, (_, j) => {
      const y = (j - 10) * 2.85
      return [new T.Vector2(85.7, y - 1.425), new T.Vector2(86.69, y - 0.96), new T.Vector2(87, y), new T.Vector2(86.69, y + 0.96)]
    }).flat(),
    72
  ).rotateZ(-Math.PI / 2)
  const side = new T.RingGeometry(27.4, 99, 72)
  const core = new T.LatheGeometry(
    [
      [27.3, -33],
      [36, -33],
      [36, 33],
      [27.3, 33],
      [27.3, -33],
    ].map(([x, y]) => new T.Vector2(x, y)),
    48
  )
  const rim = new T.TorusGeometry(98.7, 1.3, 7, 72)
  const inner = new T.TorusGeometry(28, 1.15, 7, 48)
  return { flange, drum, flexible, side, core, rim, inner }
}

function spool(tray: T.Group, k: number, geom: ReturnType<typeof spoolGeometry>, tint: T.MeshStandardMaterial) {
  const { s, x, id, front } = row(k)
  const bypass = k === 7
  const reel = part(
    tray,
    'h3-ams-spool-' + id,
    '料盘 ' + id + (bypass ? ' · TPU 2.85 mm' : ''),
    (front ? '前' : '后') + '排，靠两根被动托辊支撑。' + (bypass ? '默认经陶瓷旁路直接进料。' : '耗材从上方进入中部的橙色进料口。'),
    [x, 886, s * 137],
    [x * 0.63, 107, s * 196]
  )
  const rotor = group(reel)
  const body = mesh(rotor, bypass ? geom.flexible : geom.drum, tint)
  body.userData.dynamic = true
  mesh(rotor, geom.core, white).rotation.z = Math.PI / 2
  const supports = part(
    tray,
    'h3-ams-rollers-' + id,
    '承托滚轴 ' + id,
    '托辊与料盘外缘接触，料盘放线时两根滚轴被动转动。',
    [x, 800, s * 137],
    [x * 0.39, -24, s * 66]
  )
  const rollers = signs.map((side) => {
    for (const [geo, m] of [
      [geom.side, geom.flange],
      [geom.rim, white],
      [geom.inner, white],
    ] as const)
      mesh(rotor, geo, m, [side * 32.5, 0, 0]).rotation.y = (side * Math.PI) / 2
    const roller = group(supports, [0, 0, 68 * side])
    cyl(roller, 9.65, 74, [0, 0, 0], graphite, 'x')
    cyl(roller, 4.2, 79, [0, 0, 0], silver, 'x')
    for (const a of signs) {
      cyl(roller, 9.75, 9, [a * 31, 0, 0], rubber, 'x')
      box(supports, [5, 30, 17], [a * 38, -11, side * 68], black, 2)
    }
    box(roller, [63, 0.25, 1], [0, 9.62, 0], gray)
    return roller
  })
  const strand = flex(reel, bypass ? 1.425 : 0.875, tint, 15)
  const show = advancingCore(strand.mesh, k, 0, feedRoutes[k].mouth)
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    d = new T.Vector3()
  const q = k === 7 ? 1.425 : 0.875
  return (f: AMSFrame, mm: number, explode: number, lift: number) => {
    const length = mm + (f.lengths[k] ?? 0)
    const radius = Math.sqrt(Math.max(36 ** 2, 87 ** 2 - (length * q * q) / (61.25 * 0.86)))
    // Slot 8 leaves the underside of the reel through its ceramic bypass.
    // Its rotation and the tangent side both reverse relative to auto-feed.
    const direction = bypass ? -1 : 1
    const theta = (-s * direction * length * 2) / (87 + radius)
    rotor.rotation.x = theta
    body.scale.set(1, radius / 87, radius / 87)
    for (const roller of rollers) roller.rotation.x = (-theta * 100) / 9.65
    if (explode > 0.02) {
      show(f, 0)
      return
    }
    // Exit at the tangent to the actual winding radius so the free strand
    // never cuts straight through the top layer of filament.
    const dy = bypass ? -107 : 38.75 + lift,
      dz = bypass ? -40 : -96
    const d2 = dy * dy + dz * dz,
      offset = direction * Math.sqrt(d2 - radius * radius)
    a.set(
      Math.sin((theta * q) / 59.5) * 21,
      (radius * (radius * dy - offset * dz)) / d2,
      (s * radius * (radius * dz + offset * dy)) / d2
    )
    d.set(0, dy, s * dz)
    b.lerpVectors(a, d, 0.42)
    if (bypass) c.lerpVectors(a, d, 0.83)
    else {
      c.copy(d)
      c.y += 11
      c.z += s * 11
    }
    strand.set(a, b, c, d)
    show(f, mm)
  }
}

// The five forward rocker arms bear on the stepped orange cam. At neutral
// they line up. Opposite sides of each ramp move alternating arms up/down.
function camHeight(x: number) {
  return T.MathUtils.clamp(-0.39 * (x - Math.round(x / 82) * 82) * Math.cos(Math.PI * Math.round(x / 82)), -8, 8)
}

function selectorBar(rod: T.Group) {
  const track = new T.Shape()
  const points = [-205, -185, -164, -143, -103, -82, -61, -21, 0, 21, 61, 82, 103, 143, 164, 185, 205]
  track.moveTo(-205, camHeight(-205) + 17)
  for (const x of points.slice(1)) track.lineTo(x, camHeight(x) + 17)
  for (const x of points.reverse()) track.lineTo(x, camHeight(x) + 8)
  track.closePath()
  mesh(rod, new T.ExtrudeGeometry(track, { depth: 14, bevelEnabled: false }), orange, [0, 0, -7])
  for (const x of [-199, 199]) box(rod, [11, 4, 16], [x, camHeight(x) + 15, 0], orange, 1)
  for (let x = -192; x <= 192; x += 8) box(rod, [1.3, 7, 1.5], [x, camHeight(x) + 12.5, 7], orange)
  box(rod, [136, 6, 12], [29, 13, -11], orange, 0.8)
  for (let j = 0; j < 41; j++) box(rod, [1.4, 3, 6], [j * 3 - 31, 17, -14], orange)
}
function loader(tray: T.Group, lifts: number[]) {
  const frame = part(
    tray,
    'h3-ams-loader',
    '九路自动进料器',
    '一台选料电机横移选料杆，另一台电机驱动送料。预装完成后主挤出机接管牵引。',
    [0, 887, 0],
    [0, 114, 0]
  )
  box(frame, [464, 64, 43], [0, -72, 0], black, 5)
  box(frame, [465, 10, 74], [0, -38, 0], graphite, 3)
  const hood = part(
    frame,
    'h3-ams-loader-cover',
    '自动进料器防尘罩',
    '半透明护罩与顶部编号条。后排入口对应偶数，前排入口对应奇数。',
    [0, 0, 0],
    [0, 118, 0]
  )
  box(hood, [475, 81, 62], [0, 4, 0], glass(0.59, '#131923'), 8).renderOrder = 3
  box(hood, [475, 4.6, 30], [0, 44, 0], graphite, 2.1)
  for (let j = 0; j < 6; j++) {
    box(hood, [j === 0 || j === 5 ? 43 : 53, 1, 18], [(j - 2.5) * 82, 46.3, 0], black, 0.4)
  }
  const board = part(
    frame,
    'h3-ams-indicator',
    '进料指示灯板',
    '灯板横跨五对进料口。白光透过编号条旁的窗口显示各路装料状态。',
    [0, 39.8, 0],
    [0, 56, 12]
  )
  box(board, [347, 1.2, 10], [0, 0, 0], graphite, 0.5)
  for (const x of [-132, -52, 52, 132]) screw(board, [x, 0.6, 0], 'y', 1.55)
  for (const x of [-125, -45, 45, 125]) {
    box(frame, [28, 35, 49], [x, -15, 0], black, 2)
    box(frame, [20, 4, 4], [x, -23, 26], graphite, 0.8)
    box(frame, [3, 38, 22], [x + 10, 16, 0], black, 0.9)
  }
  const selector = part(
    frame,
    'h3-ams-selector',
    '选料杆与选料电机',
    '橙色选料杆横移，依次与各进料口机构对正。选料时的行程按拆机画面估算。',
    [0, 0, 0],
    [47, 54, -75]
  )
  const rod = group(selector)
  selectorBar(rod)
  const selectMotor = group(selector, [35, 29, 4])
  cyl(selectMotor, 11.1, 30, [0, 0, -3], graphite, 'z')
  cyl(selectMotor, 10.8, 2, [0, 0, 12], black, 'z')
  const cog = group(selectMotor, [0, 0, -18])
  spur(cog, 26, 12, 4, 0, orange)
  cyl(cog, 4, 5, [0, 0, 0], silver, 'z')
  for (const x of [-7, 7]) screw(selectMotor, [x, 0, 14], 'z', 1.4)
  box(selector, [24, 14, 3], [-126, 17, 10], '#295650', 1)
  box(selector, [9, 7, 5], [-125, 17, 14], black, 1)
  const drive = part(
    frame,
    'h3-ams-feed-motor',
    '送料电机与贯穿传动轴',
    '双排共用送料电机。打印工具切换时不用将每一路耗材退回线盘。',
    [-47, -13, 0],
    [-68, -25, 69]
  )
  cyl(drive, 17, 47, [0, 0, 0], gray, 'z')
  cyl(drive, 16.9, 3, [0, 0, 24], black, 'z')
  cyl(drive, 3.4, 411, [47, 7, 0], silver, 'x')
  for (const x of [-14, 14]) screw(drive, [x, 0, 26], 'z', 1.8)
  const spring = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      Array.from({ length: 51 }, (_, i) => new T.Vector3(3.4 * Math.cos((i * tau) / 10), 0.28 * i, 3.4 * Math.sin((i * tau) / 10)))
    ),
    70,
    0.53,
    6
  )
  const ports = Array.from({ length: 9 }, (_, k) => {
    const { x, s, id } = row(k)
    const port = part(
      frame,
      'h3-ams-funnel-' + id,
      '进料口 ' + id,
      '进料喇叭口、弹簧摇臂与压轮。已装料的灯位显示白光，当前打印通道呼吸闪烁。',
      [x, 0, 0],
      [x * 0.42, 29, 94 * s]
    )
    box(port, [29, 41, 17], [0, -13, s * 19], black, 4)
    box(port, [25, 31, 3], [0, -10, s * 29], rubber, 1.4)
    for (const side of signs) box(port, [3, 29, 10], [side * 11, -5, s * 21], black, 0.9)
    const flared = group(port, [0, 27, s * 31])
    flared.rotation.x = s * 0.76
    cyl(flared, 5.5, 28, [0, 0, 0], orange)
    cyl(flared, 6.4, 5, [0, 12, 0], orange)
    cyl(flared, 3.8, 0.55, [0, 14.57, 0], mat('#923d0f'))
    cyl(flared, 1.98, 0.5, [0, 14.7, 0], rubber)
    box(flared, [12, 18, 3.3], [0, 3, -s * 4], orange, 1)
    box(flared, [10, 16, 8], [0, -12, s * 3], orange, 0.9)
    cyl(flared, 2.3, 14, [0, -16, 0], silver, 'x', 14)
    const preload = mesh(port, spring, mat('#685f59', 0.61, 0.37), [0, 19, 18 * s])
    preload.userData.dynamic = true
    box(port, [14, 4, 15], [0, 34, 17 * s], graphite, 1)
    screw(port, [0, 36.1, 17 * s], 'y', 1.6)
    const roller = group(port, [0, -7, 10 * s])
    cyl(roller, 7, 16, [0, 0, 0], silver, 'x')
    box(roller, [14, 0.2, 1.3], [0, 6.99, 0], graphite)
    for (const dx of [-10, 10]) cyl(roller, 8, 3, [dx, 0, 0], orange, 'x', 16)
    const led = new T.MeshStandardMaterial({ color: '#eaf1fa', emissive: 0xeaf4ff })
    box(board, [3.2, 1.5, 2.1], [x, 1.3, s * 3.8], led, 0.3)
    box(hood, [3.3, 0.8, 5.1], [x, 46.45, s * 6.5], led, 0.4)
    label(hood, id, [x - s * 9.2, 46.64, s * 6.5], 7.8, 9.1, '#f1f2f4').rotation.x = -Math.PI / 2
    return { roller, s, led, flared, preload, x }
  })
  return (f: AMSFrame, inspect:boolean) => {
    hood.visible=!inspect
    const load = f.phase === 'load' && f.slot !== 7
    // Millimetres estimated from 04:09–04:28, other positions interpolated.
    const offsets = [32, -32, -16, 16, 24, -24, -8, 0, 8]
    const phase = f.preload?.[f.slot] ?? f.ratio
    const travel = load
      ? (offsets[f.slot] ?? 0) * T.MathUtils.smoothstep(phase, 0.058, 0.105) * (1 - T.MathUtils.smoothstep(phase, 0.94, 1))
      : 0
    rod.position.x = travel
    cog.rotation.z = travel / 12
    ports.forEach(({ roller, s, led, flared, preload, x }, k) => {
      const lift = s * camHeight(x - travel)
      flared.position.y = 27 + lift
      preload.scale.y = (14 - lift) / 14
      preload.position.y = 19 + lift
      const pushed = loadedDistance(f, k)
      const contact = feedRoutes[k].mouth + 49
      roller.rotation.x = k === 7 ? 0 : (s * Math.max(0, pushed - contact + (f.lengths[k] ?? 0))) / 7
      const filled = pushed >= (k === 7 ? feedRoutes[k].total : contact)
      const active = f.phase === 'load' ? k === f.slot : k === f.attached
      led.color.setHex(filled ? 0xeaf1fa : 0x303335)
      led.emissiveIntensity = !filled ? 0 : active ? 0.34 + 0.92 * (1 - Math.cos(f.time * 4.4)) : 0.65
      lifts[k] = lift
    })
  }
}

function guideFrame(ams: T.Group) {
  const support = part(
    ams,
    'h3-ams-guide',
    'PTFE 导管主支架',
    '支架上方有五组入口。中间一对分向左右两边，管线再由后侧折回中央九个滑块。',
    [0, 0, 0],
    [0, 32, -85]
  )
  const bridge = part(
    support,
    'h3-ams-crossbar',
    '五组导管接头',
    '从左到右依次为 1/2、3/4、5/6、7/8、9。5 和 6 使用 V 形接头。',
    [0, 741, 0],
    [0, 45, -63]
  )
  box(bridge, [443, 28, 52], [0, 0, 0], graphite, 4)
  box(bridge, [430, 14, 39], [0, 9, 0], black, 2)
  for (let j = -2; j <= 2; j++) {
    box(bridge, [21, 22, 32], [82 * j, 8, 0], graphite, 3)
    for (const s of signs) if (j !== 2 || s > 0) cyl(bridge, 4.6, 3, [82 * j, 19, 6 * s], rubber)
  }
  for (const j of [-2, -1, 1, 2]) screw(bridge, [j * 101, 16, 0], 'y', 2.4)
  for (const s of signs) {
    const bracket = part(
      support,
      s < 0 ? 'h3-ams-guide-l' : 'h3-ams-guide-r',
      s < 0 ? '左侧五路导管支架' : '右侧四路导管支架',
      '侧边定位卡扣保持导管分层并防止悬垂。',
      [s * 166, 687, -147],
      [s * 99, 0, -84]
    )
    box(bracket, [51, 61, 18], [s * 22, 0, 0], black, 4)
    for (let j = 0; j < (s < 0 ? 5 : 4); j++) {
      const holder = group(bracket, [-s * (j * 2 - 4), -23 + j * 11, 0])
      box(holder, [23, 9, 20], [s * 7, 0, 0], graphite, 2)
      cyl(holder, 3.4, 22, [0, 0, 0], gray, 'z')
      cyl(holder, 2.6, 23, [0, 0, 0], rubber, 'z')
      label(holder, String(s < 0 ? j + 1 : 9 - j), [s * 8, 0, 10.25], 5.2, 6.3, '#dddfe4')
    }
    for (const y of [-21, 21]) screw(bracket, [s * 34, y, 10], 'z', 2.3)
    box(support, [154, 24, 14], [s * 150, 707, -32], black, 3.6).rotation.z = s * 0.16
    for (const z of [-43, -19]) screw(support, [s * 208, 726, z], 'y', 2.4)
  }
  box(support, [164, 7, 134], [0, 674, -14], black, 2)
  for (const s of signs) box(support, [167, 8, 8], [0, 709, -17 + s * 58], graphite, 1.2)
  const fan = part(
    support,
    'h3-ams-tool-fan',
    '打印工具冷却风扇',
    '离心风扇装在导管主支架下方，风道向前吹向停放的打印工具。',
    [0, 659, -10],
    [0, -58, -54]
  )
  box(fan, [79, 19, 82], [0, 0, 0], graphite, 5)
  box(fan, [50, 17, 28], [0, -1, 48], black, 2)
  cyl(fan, 29, 2, [0, -10, 0], rubber)
  const rotor = group(fan, [0, -11.2, 0])
  cyl(rotor, 13, 2, [0, 0, 0], gray)
  for (let j = 0; j < 27; j++) {
    const a = (j * tau) / 27
    box(rotor, [11, 2, 1.3], [21 * Math.cos(a), 0, 21 * Math.sin(a)], graphite).rotation.y = 0.25 - a
  }
  for (const s of signs) screw(fan, [s * 33, -10, s * 32], 'y', 2)
  return { support, rotor }
}

export function createH3AMS(root: T.Group) {
  const ams = group(root)
  const tray = enclosure(ams)
  const cover = upperCover(tray)
  const { support, rotor } = guideFrame(ams)
  const lifts = new Array<number>(9).fill(0)
  const feed = loader(tray, lifts)
  readerRings(tray)
  dryers(tray)
  const geometry = spoolGeometry()
  const stations = Array.from({ length: 9 }, (_, k) => {
    const tint = new T.MeshStandardMaterial({ roughness: 0.43, metalness: 0.06 })
    const { x, s, id } = row(k)
    if (k % 2 === 0 || k === 5 || k === 7) {
      const bypass = part(
        tray,
        'h3-ams-bypass-' + id,
        '旁路入口 ' + id,
        '柔性材料可绕过常规送料路径。默认 8 号位使用陶瓷旁路。',
        [x, 777, s * 97],
        [x * 0.32, 18, s * 41]
      )
      cyl(bypass, 5.8, 6, [0, 0, 0], k === 7 ? white : gray)
      cyl(bypass, 2.1, 1, [0, 3, 0], rubber)
      if (k !== 7) box(bypass, [13, 2, 5], [3, 4, 0], gray, 0.9)
    }
    const route = tubes(support, k, tint)
    const wind = spool(tray, k, geometry, tint)
    return (f: AMSFrame, color: string, explode: number) => {
      const mm = loadedDistance(f, k)
      if (color) tint.color.set(color)
      wind(f, mm, explode, lifts[k])
      route(f, mm, k === 7 ? 0 : lifts[k])
    }
  })
  joinPlastics(ams)
  function update(f: AMSFrame, colors: string[], explode: number, open = 0, inspect = false) {
    cover(open, inspect)
    feed(f,inspect)
    rotor.rotation.y = f.time * f.fan * 85
    for (let k = 0; k < 9; k++) stations[k](f, colors[k], explode)
  }
  return { update }
}
