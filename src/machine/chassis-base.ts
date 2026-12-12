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
  box(board, [79, 2, 143], [0, 0, 0], 0x295848)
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
  const belt = part(base, 'z-belt', 'Z 轴同步带', '从底部绕过驱动轮和两端带轮，传递抬升扭矩。', [0, 9, 0], [0, 17, -85])
  for (const x of [-150, 150]) cyl(belt, 9.2, 8, [x, 0, -76], brass)
  box(belt, [300, 6, 1.4], [0, 0, -67], rubber)
  box(belt, [254, 6, 1.4], [-25, 0, -104], rubber).rotation.y = 0.155
  box(belt, [65, 6, 1.4], [125, 0, -104], rubber).rotation.y = -0.67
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
  for (const x of [-45, 0, 45]) box(hatch, [2, 4, 302], [x, -3.5, 0], frame, 0.46)
  for (const z of [-150, 157]) box(hatch, [105, 4, 2], [0, -3.5, z], frame, 0.46)
  for (const x of [-74, 74]) box(cover, [7, 3, 364], [x, 45.5, 25], edge, 0.65)
  for (const side of [-1, 1]) {
    for (const z of [-144, -35]) {
      cyl(cover, 5.4, 32, [side * 113, 29, z], frame)
      cyl(cover, 2.7, 33, [side * 113, 29, z], edge)
    }
    vents(cover, [side * 151.16, 31, 109], 20, 7, 3.45).rotation.y = (side * Math.PI) / 2
    for (const z of [-144, -35]) {
      cyl(cover, 4.6, 0.4, [side * 113, 50.95, z], edge)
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
  for (const s of [-1, 1]) label(panel, s === 1 ? 'I' : 'O', [-120, 5 * s, -5], 4, 4, '#ffffff').rotation.y = Math.PI
  for (const x of [-103, -98, -93]) box(panel, [1.8, 5, 1], [x, x === -98 ? 4 : -2, -2.4], rail)
  cyl(panel, 8, 6, [-70, 0, -2], rubber, 'z')
  const tag = part(panel, 'cable-tag', '热床线束标识', '黄色标记随热床后部线束一起露出。', [-70, 0, -23], [-22, 0, -15])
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
    '两条导轨承托热床滑架，中央同步带牵引热床前后移动。',
    [0, 35, 21],
    [0, 26, 4]
  )
  for (const x of [-66, 66]) {
    box(y, [11, 10, 362], [x, 3, 0], edge, 1.5)
    cyl(y, 3.85, 358, [x, 8, 0], steel, 'z')
    for (const z of [-164, -80, 0, 80, 164]) fastener(y, [x, 11, z], 'y', 2.1)
  }
  const belt = part(
    y,
    'y-belt',
    'Y 轴同步带',
    '路径长度决定两只带轮的旋转角度。热床向前移动时，回程段向后移动。',
    [0, 5, 0],
    [0, 24, 0]
  )
  const drive = part(
    y,
    'y-motor',
    'Y 轴步进电机',
    '后部电机驱动带轮，将旋转转换为热床的直线运动。',
    [0, -2, -169],
    [0, 7, -55]
  )
  box(drive, [42, 30, 42], [0, -10, 0], edge, 3)
  box(drive, [42, 4, 42], [0, 7, 0], rail, 2)
  for (const x of [-15, 15]) for (const z of [-15, 15]) fastener(drive, [x, 9, z], 'y', 2)
  return driveLoop(belt, 'y', -169, 175, 10)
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
  slab(base, 286, 394, 12, 12, 4.8, [0, 9, 25], edge)
  slab(base, 295, 401, 3, 11, 1, [0, 12, 25], trim)
  for (const side of [-1, 1]) {
    for (const z of [-150, 200]) {
      const foot = group(base, [side * 123, 2, z])
      foot.rotation.y = Math.sign(z) * side * 0.64
      slab(foot, 14, 32, 4, 6.5, 1.2, [0, 0, 0], rubber)
    }
    vents(base, [side * 103, 2.88, 141], 14, 9, 4).rotation.x = Math.PI / 2
    for (const z of [-158, -104, -44, 105, 203]) cyl(base, 2.6, 2, [side * 133, 3, z], shade)
  }
  slab(base, 379, 40, 2, 10, 0.7, [0, 2, -76], rail)
  for (const side of [-1, 1]) {
    slab(base, 14, 31, 2, 6, 0.6, [side * 165, 1, -76], rubber)
    for (const x of [66, 120, 181]) for (const z of [-89, -63]) cyl(base, 2.2, 1, [x * side, 1, z], edge)
  }
  makeElectrics(base)
  const moveY = makeYDrive(base)
  const io = makeCover(base)
  const display = makeDisplay(base)
  return { display, io, moveY }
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
  slab(carriage, 197, 138, 8, 13, 2, [0, -18, 0], trim)
  for (const x of [-66, 66]) {
    box(carriage, [5, 12, 66], [x, -26, 0], edge, 1.3)
    for (const z of [-45, 45]) {
      cyl(carriage, 7, 10, [x, -14, z], steel)
      fastener(carriage, [x, -9, z], 'y', 2.5)
    }
  }
  const heat = part(carriage, 'heater', '加热底板', '铝合金承托面和加热层提供均匀的热床温度。', [0, 0, 0], [0, 26, 0])
  slab(heat, 259, 259, 11, 9, 1.6, [0, -8, 0], frame)
  slab(heat, 255, 255, 1.5, 8, 0.5, [0, -2.1, 0], edge)
  for (const x of [-116, 116]) for (const z of [-116, 116]) cyl(heat, 3.5, 1, [x, -13.55, z], steel)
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
  for (let i = -7; i <= 7; i++)
    for (let j = -1; j <= 1; j++) box(wiper, [1.95, 1.55, 1.88], [i * 2.23, 0.48, j * 2.07], rubber, 0.48)
  slab(heat, 41, 11, 6, 2, 0.7, [84, -2, -134], shell)
  label(heat, '⚠   ALIGN PLATE HERE', [84, 1.1, -134], 35, 3.5, '#54565c').rotation.x = -Math.PI / 2
  box(heat, [13, 9, 9], [-18, -8, -130], rubber, 1.3)
  return { bed, heat }
}
