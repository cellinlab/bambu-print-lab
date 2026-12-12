import * as THREE from 'three'
import { box, cyl, group, label, mat, part, tube } from './kit'
import {
  driveLoop,
  fastener,
  contour,
  edge,
  frame,
  makeDisplay,
  plateMaterial,
  rail,
  rubber,
  shade,
  shell,
  slab,
  steel,
  trim,
  vents,
} from './chassis-detail'

const brass = mat(0xcfaa6b, 0.7, 0.3)

function makeElectrics(base: THREE.Group) {
  const board = part(
    base,
    'controller',
    '运动控制板',
    '连接步进驱动、传感器和显示面板。元件布局为结构示意。',
    [101, 13, 88],
    [62, 5, 0]
  )
  box(board, [79, 2, 143], [0, 0, 0], 0x252935)
  for (const x of [-35, 35])
    for (const z of [-67, 67]) {
      cyl(board, 3.4, 2.2, [x, 0, z], brass)
      cyl(board, 2.8, 3.5, [x, -2.75, z], brass, 'y', 12)
      fastener(board, [x, 1, z], 'y', 2.3, false, 4.6)
    }
  for (let i = 0; i < 5; i++) {
    box(board, [11, 9, 17], [-31, 5, -51 + i * 23], shell, 0.8)
    for (let k = 0; k < 4; k++) cyl(board, 0.64, 5, [-31, 10, -56 + i * 23 + k * 3], brass, 'y', 6)
  }
  for (const z of [-45, -5, 35]) {
    box(board, [25, 3, 23], [0, 2, z], shade)
    for (let k = 0; k < 8; k++) box(board, [1.2, 6, 21], [-10 + k * 2.9, 6, z], steel)
    cyl(board, 6, 14, [25, 8, z], shade)
    cyl(board, 5, 1, [25, 15, z], rail)
  }
  const supply = part(
    base,
    'power',
    '电源模组',
    '位于底壳内，金属屏蔽罩带有散热孔。内部布局为示意。',
    [-101, 27, 63],
    [-60, 0, 0]
  )
  box(supply, [84, 30, 205], [0, 0, 0], rail, 2)
  vents(supply, [0, 15.15, 19], 15, 30, 4).rotation.x = -Math.PI / 2
  for (const x of [-34, 34]) for (const z of [-91, 91]) fastener(supply, [x, 15, z], 'y', 2.5)
  for (let k = 0; k < 5; k++) box(supply, [11, 10, 10], [-26 + 13 * k, 0, -104], k > 2 ? rubber : 0x629867)
  tube(
    base,
    [
      [-115, 25, -177],
      [-116, 25, -142],
      [-109, 25, -69],
      [-85, 25, -41],
    ],
    2.2,
    rubber
  )
  const motor = part(
    base,
    'z-motor',
    'Z 轴步进电机',
    '通过底部同步带联动左右丝杆，使横梁保持水平。',
    [101, 28, -117],
    [54, 0, -48]
  )
  box(motor, [42, 31, 42], [0, 0, 0], edge, 2)
  for (const y of [-13, 13]) box(motor, [42.3, 4, 42.3], [0, y, 0], rail, 1.8)
  for (const x of [-15, 15]) for (const z of [-15, 15]) fastener(motor, [x, 15, z], 'y', 2)
  cyl(motor, 7, 8, [0, -19, 0], brass)
  const belt = part(
    base,
    'z-belt',
    'Z 轴同步带',
    '单电机带动两根丝杆同步旋转。另一侧带背贴紧弹簧张紧轮。',
    [0, 10, -76],
    [0, 6, -105]
  )
  const takeup = part(
    belt,
    'z-tensioner',
    'Z 轴张紧器',
    '压缩弹簧推动滑块，张紧轮反向贴合带背。',
    [119, 0, -10],
    [-7, 0, -49]
  )
  box(takeup, [27, 10, 11], [-28, 0, 0], trim, 1)
  const helix = Array.from({ length: 65 }, (_, k): [number, number, number] => [
    -16 + k * 0.14,
    2.9 * Math.sin((k * Math.PI) / 4),
    2.9 * Math.cos((k * Math.PI) / 4),
  ])
  tube(takeup, helix, 0.53, steel)
  box(takeup, [15, 2, 13], [-2, -4.5, 0], rail, 0.75)
  fastener(takeup, [0, -5.5, 0], 'y', 2, true)
  // Signed radius chooses the loaded face. Tangency is solved in the base XZ plane.
  const path = [
    [-149.3, 0, 7.6],
    [149.3, 0, 7.6],
    [101, -41, 6.4],
    [119, -10, -6.3],
  ]
  const wheels = path.map(([px, pz, r], i) => {
    const hub = i === 3 ? group(takeup) : group(belt, [px, 0, pz])
    cyl(hub, Math.abs(r), 6.7, [0, 0, 0], edge)
    cyl(hub, Math.abs(r) * 0.82, 7.3, [0, 0, 0], steel)
    cyl(hub, 2, 7.8, [0, 0, 0], rubber)
    cyl(hub, 1, 7.8, [3.7, 0, 0], brass)
    const [nx, nz, nr] = path[(i + 1) % path.length],
      dx = nx - px,
      dz = nz - pz
    const a = Math.atan2(dz, dx) + Math.acos((r - nr) / Math.hypot(dx, dz))
    const x = dx + (nr - r) * Math.cos(a),
      z = dz + (nr - r) * Math.sin(a)
    box(
      belt,
      [Math.hypot(x, z), 6, 1.3],
      [px + r * Math.cos(a) + x * 0.5, 0, pz + r * Math.sin(a) + z * 0.5],
      rubber
    ).rotation.y = -Math.atan2(z, x)
    return { hub, r }
  })
  return (z: number) => {
    for (const { hub, r } of wheels) hub.rotation.y = (((-z * Math.PI) / 4) * 7.6) / r
  }
}

function makeCover(base: THREE.Group) {
  const cover = part(
    base,
    'housing',
    '底座上壳',
    '白色外壳覆盖驱动和供电系统，前方为 microSD 卡槽，两侧留散热孔。',
    [0, 0, 0],
    [0, 70, -203]
  )
  // An open-bottom shell and separate service cover with two real slots.
  const ring = contour(302, 410, 14)
  ring.holes = [contour(295, 403, 10.5)]
  const sides = new THREE.ExtrudeGeometry(ring, { depth: 33.94, bevelEnabled: false, curveSegments: 9 })
  sides.rotateX(-Math.PI / 2)
  const sideWalls = new THREE.Mesh(sides, shell)
  sideWalls.position.set(0, 13.5, 25)
  sideWalls.castShadow = sideWalls.receiveShadow = true
  cover.add(sideWalls)
  slab(cover, 302, 410, 7, 14, 3.4, [0, 47.5, 25], shell, true, [contour(148.35, 371.35, 6)])
  slab(cover, 302, 410, 3.3, 14, 1.6, [0, 13.51, 25], shell, true, [contour(295, 403, 10.5)])
  const hatch = part(
    cover,
    'y-cover',
    'Y 轴防尘盖',
    '中央检修盖为热床滑座预留两条纵向开口。',
    [0, 49.35, 25],
    [0, 50, -62]
  )
  const slots = [-66, 66].map((x) => {
    const path = new THREE.Path()
    path.absarc(x, 174, 3.8, 0, Math.PI, false)
    path.absarc(x, -174, 3.8, Math.PI, 2 * Math.PI, false)
    path.closePath()
    return path
  })
  slab(hatch, 147.7, 370.7, 3.3, 5, 0.58, [0, 0, 0], shell, true, slots)
  for (const x of [-45, 0, 45]) box(hatch, [2, 1, 302], [x, -2, 0], frame, 0.46)
  for (const z of [-150, 157]) box(hatch, [105, 1, 2], [0, -2, z], frame, 0.46)
  for (const x of [-74, 74]) box(cover, [7, 3, 364], [x, 45.5, 25], edge, 0.65)
  for (const side of [-1, 1]) {
    for (const z of [-144, -35]) {
      cyl(cover, 5.4, 32, [side * 113, 29, z], frame)
      cyl(cover, 2.7, 33, [side * 113, 29, z], edge)
    }
    vents(cover, [side * 151.16, 31, 109], 20, 7, 3.45).rotation.y = (side * Math.PI) / 2
    for (const z of [-144, -35]) {
      cyl(cover, 4.6, 0.4, [side * 113, 50.95, z], 0x55a376)
      fastener(cover, [side * 113, 51.07, z], 'y', 2.9)
    }
  }
  label(cover, '⚠    KEEP CLEAR OF MOVING PARTS', [0, 51.23, 220], 55, 3.4, '#74767a').rotation.x = -Math.PI / 2
  box(cover, [14, 2.5, 1], [108, 29, 230], shade, 0.42)
  label(cover, '▥', [108, 34, 230.3], 4, 5, '#4a4d51')
  const panel = part(
    cover,
    'io',
    '后部接口面板',
    '后部集成交流输入、开关及 AMS lite 通信接口。',
    [0, 29, -180],
    [0, 0, -42]
  )
  for (const x of [42, 80]) {
    box(panel, [13, 13, 2], [x, 0, 0], frame, 0.8)
    box(panel, [10, 9, 2], [x, 0, -0.9], rubber, 0.4)
    box(panel, [5, 3, 2], [x, -5, -0.9], rubber)
    for (let j = 0; j < 4; j++) cyl(panel, 0.6, 1.5, [x - 3 + 2 * j, 0, -1.54], brass, 'z', 6)
  }
  box(panel, [46, 29, 3], [-108, 0, 0], edge, 1.2)
  box(panel, [19, 23, 2], [-98, 0, -1.7], shade, 0.8)
  box(panel, [15, 21, 3], [-120, 0, -2], rubber, 1).rotation.x = -0.2
  for (const s of [-1, 1])
    label(panel, s === 1 ? 'I' : 'O', [-120, 5 * s, -5], 4, 4, '#ffffff').rotation.y = Math.PI
  for (const x of [-103, -98, -93]) box(panel, [1.8, 5, 1], [x, x === -98 ? 4 : -2, -2.4], rail)
  cyl(panel, 8, 6, [-70, 0, -2], rubber, 'z')
  const tag = part(
    panel,
    'cable-tag',
    '热床线束标识',
    '黄色标记随热床后部线束一起露出。',
    [-70, 0, -23],
    [-22, 0, -15]
  )
  cyl(tag, 4.4, 9.5, [0, 0, 0], 0xf5b628, 'z')
  slab(tag, 22, 9.5, 0.35, 1.8, 0.1, [-11, 0, 0], mat(0xf5b628))
  label(tag, '⚠   Avoid excessive', [-12.5, 0.33, -1.6], 15.7, 2.6, '#473c25').rotation.x = -Math.PI / 2
  label(tag, 'bending', [-12.5, 0.33, 1.6], 10, 2.6, '#473c25').rotation.x = -Math.PI / 2
  cyl(panel, 11, 18, [-43, 0, -8], shell, 'z')
  cyl(panel, 13, 2, [-43, 0, -1], frame, 'z')
  const cap = new THREE.Mesh(new THREE.SphereGeometry(11, 20, 14), shell)
  cap.position.set(-43, 0, -17)
  panel.add(cap)
  return panel
}

function makeYDrive(base: THREE.Group) {
  const y = part(
    base,
    'y-drive',
    'Y 轴驱动组件',
    '宽型材两侧的导轨承托热床滑架，中央同步带牵引热床前后移动。',
    [0, 35, 21],
    [0, 26, 4]
  )
  // One wide aluminium extrusion, with two hardened edges and a hollow belt return.
  for (const side of [-1, 1]) {
    box(y, [37, 15, 310], [side * 26, -6, 3], frame, 0.8)
    box(y, [17, 2, 308], [side * 21, 2.2, 3], rail, 0.56)
    cyl(y, 3.4, 312, [side * 45, -1, 3], steel, 'z')
    box(y, [1.6, 14, 310], [side * 7, -6, 3], steel)
    for (const z of [-141, -104, -74, 0, 74, 104, 146]) {
      cyl(y, 3.4, 0.36, [side * 33, 1.56, z], Math.abs(z) === 74 ? 0x64b77b : steel, 'y', 16)
      cyl(y, 2.12, 0.42, [side * 33, 1.61, z], shade, 'y', 16)
      if (Math.abs(z) > 130) fastener(y, [side * 33, 1.68, z], 'y', 2.03)
    }
    for (const z of [-129, -88, -61, 53, 109, 141]) cyl(y, 2.75, 1, [side * 56, -14, z], shade, 'y', 14)
  }
  box(y, [119, 3, 316], [0, -15.7, 3], rail, 0.6)
  const belt = part(
    y,
    'y-belt',
    'Y 轴同步带',
    '上下两段反向运行。上行带夹在滑架下方，回程带穿过型材中空槽。',
    [0, -6, 0],
    [0, 24, 0]
  )
  const drive = part(
    y,
    'y-motor',
    'Y 轴步进电机',
    '横置电机的输出轴朝向中间的同步带轮。',
    [-24, -6, -178],
    [0, 7, -55]
  )
  box(drive, [30, 35, 37], [0, 0, 0], edge, 2)
  for (const s of [-1, 1]) {
    box(drive, [5, 36, 38], [s * 16, 0, 0], rail, 1.8)
    for (const z of [-14, 14]) fastener(drive, [18.5, s * 14, z], 'x', 1.9)
  }
  cyl(drive, 2.6, 12, [22, 0, 0], steel, 'x')
  const idler = part(
    y,
    'y-idler',
    'Y 轴惰轮支架',
    '前端白色轮座固定在铝型材端面，两片侧壁夹住惰轮轴。',
    [0, -6, 168],
    [0, 8, 67]
  )
  box(idler, [51, 14, 4], [0, 0, -10], shell, 0.8)
  for (const s of [-1, 1]) {
    box(idler, [4, 17, 20], [s * 7.6, 0, 0], shell, 1)
    cyl(idler, 2.7, 3, [s * 9.7, 0, 0], steel, 'x')
    fastener(idler, [s * 16, 0, -7.8], 'z', 2.3)
  }
  return driveLoop(belt, 'y', -178, 168, 8)
}

export function makeBase(root: THREE.Group) {
  const base = part(
    root,
    'base',
    '底座与底板',
    '支撑 Y 轴导轨及龙门架。黑色底板装有防滑脚垫和金属加强件。',
    [0, 0, 0],
    [0, 0, 0]
  )
  slab(base, 286, 394, 4, 12, 1.9, [0, 5, 25], edge)
  slab(base, 90, 175, 1, 4, 0.25, [0, 2.66, 42], rail)
  for (const side of [-1, 1]) {
    for (const z of [-159, -101, -43, 105, 211]) fastener(base, [side * 132, 3, z], 'y', 2.23, true)
    for (const z of [96, 211]) fastener(base, [side * 49, 3, z], 'y', 2.23, true)
    for (const z of [-33, 0, 61, 99]) cyl(base, 2.48, 1, [side * 29, 2.24, z], shade)
    box(base, [1.7, 0.9, 164], [side * 38, 2.1, 42], steel)
  }
  const socket = part(
    base,
    'base-connector',
    '机架线束检修口',
    '底面线束压盖与连接排。',
    [92, 2.6, 12],
    [20, -32, 88]
  )
  box(socket, [41, 2, 102], [0, 0, 0], trim, 0.8)
  for (const x of [-12, 0, 12]) {
    box(socket, [8, 1.8, 14], [x, -1.1, 36], shell, 0.65)
    for (const dx of [-2, 0, 2]) box(socket, [1, 0.85, 7], [x + dx, -1.97, 36], brass)
  }
  box(socket, [29, 2, 73], [0, -1, -10], edge, 0.9)
  slab(base, 295, 401, 1, 11, 0.35, [0, 7, 25], trim)
  for (const side of [-1, 1]) {
    for (const z of [-150, 200]) {
      const foot = group(base, [side * 123, 2, z])
      foot.rotation.y = Math.sign(z) * side * 0.64
      slab(foot, 14, 32, 4, 6.5, 1.2, [0, 0, 0], rubber)
    }
    vents(base, [side * 103, 2.88, 141], 14, 9, 4).rotation.x = Math.PI / 2
  }
  slab(base, 379, 40, 2, 10, 0.7, [0, 2, -76], rail)
  for (const side of [-1, 1]) {
    slab(base, 14, 31, 2, 6, 0.6, [side * 165, 1, -76], rubber)
    for (const x of [66, 120, 181]) for (const z of [-89, -63]) cyl(base, 2.2, 1, [x * side, 1, z], edge)
  }
  const moveZ = makeElectrics(base)
  const moveY = makeYDrive(base)
  const io = makeCover(base)
  const display = makeDisplay(base)
  return { display, io, moveY, moveZ }
}

export function makeBed(root: THREE.Group) {
  const bed = group(root, [0, 76, 0])
  const carriage = part(
    bed,
    'bed',
    '热床滑架',
    '热床随 Y 轴移动，打印模型与打印板共用同一坐标系。',
    [0, 0, 0],
    [0, 32, 133]
  )
  // The drive is offset toward the front of the housing. Keep both axle
  // pairs on the steel edges from the rear home stop to the +134 mm brush.
  const stage = group(carriage, [0, 0, 22])
  const wheels: { node: THREE.Group; side: number }[] = []
  slab(stage, 141, 63, 2.3, 5, 0.45, [0, -34, 0], rail)
  for (const side of [-1, 1]) {
    box(stage, [29, 2.2, 62], [side * 54, -32.8, 0], edge, 0.8)
    for (const spin of [-1, 1]) {
      box(stage, [42, 2, 4], [26 * side, -32.8, 0], frame, 0.8).rotation.y = spin * 0.64
      if (side > 0) box(stage, [94, 2, 4], [0, -32.8, spin * 27], frame, 0.8)
      const wheel = part(
        stage,
        'y-wheel-' + (side < 0 ? 'l' : 'r') + (spin < 0 ? 'b' : 'f'),
        (side < 0 ? '左' : '右') + (spin < 0 ? '后' : '前') + '滑架滚轮',
        '滚轮沿导轨外侧滚动。转角根据热床位移和估计接触半径求得。',
        [56 * side, -42, spin * 21],
        [side * 31, -25, spin * 21]
      )
      const rotating = group(wheel)
      wheels.push({ node: rotating, side })
      cyl(rotating, 7.6, 9, [0, 0, 0], steel)
      for (const v of [-1, 1]) cyl(rotating, 8.5, 1.8, [0, v * 4.4, 0], rail)
      cyl(rotating, 6.4, 11, [0, 0, 0], rubber)
      cyl(rotating, 3.3, 12, [0, 0, 0], steel)
      cyl(rotating, 1, 1, [5, -5.6, 0], 0xad6156, 'y', 10)
      cyl(wheel, 2.3, 10, [0, 4, 0], steel)
      cyl(stage, 2.75, 1.1, [side * 56, -31.5, spin * 21], 0x733436)
    }
    box(stage, [4.5, 16, 57], [66 * side, -25, 0], steel, 0.8)
    box(stage, [10, 2, 83], [66 * side, -17.8, -11], rail, 0.7)
  }
  box(stage, [15, 5, 16], [0, -37, 0], shade, 0.55)
  const heat = part(
    carriage,
    'heater',
    '加热底板',
    '铝制表面有磁吸条与四处安装孔，背面通过金属框架连接滑架。',
    [0, 0, 0],
    [0, 26, 0]
  )
  const mount = part(
    heat,
    'bed-frame',
    '热床金属支架',
    '双横筋连接两侧纵梁，夹持热床背面的线束。',
    [0, -15.15, 0],
    [0, -10, 90]
  )
  for (const s of [-1, 1]) {
    box(mount, [14, 3.2, 186], [s * 71, 0, 0], rail, 0.72)
    box(mount, [131, 3.2, 8], [0, 0, s * 27], steel, 0.68)
    for (const z of [-86, 86]) fastener(mount, [s * 71, -1.6, z], 'y', 2.5, true)
  }
  tube(
    mount,
    [
      [-18, 0, -126],
      [-18, 0, -88],
      [0, 0, -60],
      [0, 0, 24],
      [1, 0, 68],
    ],
    2.55,
    rubber
  )
  box(mount, [18, 3.5, 13], [0, -1, 39], 0x366752, 0.6)
  box(mount, [11, 3.5, 6], [0, -2, 43], shell)
  slab(heat, 259, 259, 11, 9, 1.6, [0, -8, 0], shell)
  const ports: THREE.Path[] = []
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) {
      const px = 71 * s,
        pz = 27 * k
      const slot = new THREE.Path()
      slot.absarc(px, pz + 2.3, 4.3, 0, Math.PI, false)
      slot.absarc(px, pz - 2.3, 4.3, Math.PI, Math.PI * 2, false)
      slot.closePath()
      ports.push(slot)
      box(heat, [8.6, 0.3, 13], [px, -2.49, pz], edge, 0.14)
      fastener(heat, [px, -2.4, pz], 'y', 2.6, false, 16, true)
      cyl(heat, 4, 0.22, [px, -1.53, 85 * k], steel)
      cyl(heat, 1.4, 0.24, [px, -1.52, 85 * k], edge, 'y', 6)
    }
    for (const k of [-1, 0, 1]) {
      box(heat, [24, 0.22, 3], [69 * k, -1.54, s * 125], steel, 0.1)
      box(heat, [3, 0.22, 24], [71 * k, -1.54, s * 54], steel, 0.1)
    }
    for (const k of [-106, -54, 0, 54, 106]) box(heat, [3, 0.22, 24], [s * 125, -1.54, k], steel, 0.1)
  }
  for (const x of [-71, 0, 71]) box(heat, [3, 0.22, 24], [x, -1.54, 0], steel, 0.1)
  slab(heat, 258, 258, 1.3, 8, 0.15, [0, -2.15, 0], rail, true, ports)
  label(heat, 'CAUTION', [-37, -1.42, -39], 35, 5, '#36383c').rotation.x = -Math.PI / 2
  label(heat, 'HOT SURFACE', [-37, -1.42, -30], 35, 3, '#36383c').rotation.x = -Math.PI / 2
  label(heat, '⚠', [-37, -1.42, -16], 12, 11, '#36383c').rotation.x = -Math.PI / 2
  for (const x of [-116, 116]) for (const z of [-116, 116]) fastener(heat, [x, -13.55, z], 'y', 2.4, true)
  label(heat, '⚠   CAUTION   HOT SURFACE', [-65, -7, 129.7], 72, 4, '#56575a')
  const plate = part(
    heat,
    'plate',
    '纹理 PEI 打印板',
    '有效成型区域 256 × 256 mm，可拆卸弹簧钢板。后边缘中间的窄槽用于精擦。',
    [0, 0, 0],
    [0, 41, 0]
  )
  const surface = plateMaterial()
  const sheet = slab(plate, 258, 258, 1.4, 7, 0.18, [0, -0.7, 0], surface)
  const uv = sheet.geometry.attributes.uv,
    pos = sheet.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / 258, 0.5 - pos.getZ(i) / 258)
  const tab = (z: number, w: number) => {
    const shape = new THREE.Shape()
    const a = w / 2
    shape.moveTo(-a, 0)
    shape.lineTo(-a + 8, 8)
    shape.lineTo(a - 8, 8)
    shape.lineTo(a, 0)
    shape.closePath()
    if (z < 0) {
      const slot = new THREE.Path()
      slot.absarc(20.5, 2.1, 0.78, -Math.PI / 2, Math.PI / 2, false)
      slot.absarc(-20.5, 2.1, 0.78, Math.PI / 2, Math.PI * 1.5, false)
      slot.closePath()
      shape.holes.push(slot)
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: false })
    geo.rotateX(-Math.PI / 2)
    if (z > 0) geo.rotateY(Math.PI)
    const uv = geo.attributes.uv,
      pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / 258, 0.55 - pos.getZ(i) / 258)
    const mesh = new THREE.Mesh(geo, surface)
    mesh.position.set(z > 0 ? -33 : 0, -1.24, z)
    mesh.receiveShadow = mesh.castShadow = true
    plate.add(mesh)
  }
  tab(128.94, 149)
  tab(-128.94, 71)
  box(heat, [58, 3, 7], [0, -2.78, -131], steel, 0.5)
  label(plate, 'Bambu Lab   /   TEXTURED PEI', [-33, 0.08, 132.1], 64, 3.8, '#fff7e0').rotation.x = -Math.PI / 2
  const wiper = part(
    heat,
    'bed-wiper',
    '粗擦喷嘴胶条',
    '打印板后沿的弹性凸点用于清除喷嘴表面的残料。',
    [-85, 0, -134],
    [-42, 12, -17]
  )
  slab(wiper, 40, 12, 7, 2, 0.6, [0, -4, 0], shell)
  box(wiper, [35, 2, 7], [0, -1, 0], edge, 0.45)
  const tips = Array.from({ length: 15 }, (_, i) => {
    const tip = group(wiper, [(i - 7) * 2.23, 0, 0])
    for (let j = -1; j <= 1; j++) box(tip, [1.95, 1.35, 1.88], [0, 0.64, j * 2.07], rubber, 0.48)
    return tip
  })
  function moveBed(x: number, z: number) {
    for (const { node, side } of wheels) node.rotation.y = (-side * bed.position.z) / 7.6
    const press = Math.max(0, 1.315 - z) * THREE.MathUtils.clamp(4.1 - Math.abs(bed.position.z - 134), 0, 1)
    for (const tip of tips)
      tip.scale.y = Math.max(
        0.24,
        1 - (press / 1.315) * THREE.MathUtils.clamp(2.4 - Math.abs(x + 85 - tip.position.x), 0, 1)
      )
  }
  slab(heat, 41, 11, 6, 2, 0.7, [84, -2, -134], shell)
  label(heat, '⚠   ALIGN PLATE HERE', [84, 1.1, -134], 35, 3.5, '#54565c').rotation.x = -Math.PI / 2
  box(heat, [13, 9, 9], [-18, -8, -130], rubber, 1.3)
  return { bed, heat, moveBed }
}
