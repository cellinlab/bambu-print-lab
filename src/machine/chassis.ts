import * as THREE from 'three'
import { box, cyl, group, label, mat, part } from './kit'
import { makeBase, makeBed } from './chassis-base'
import {
  driveLoop,
  fastener,
  edge,
  frame,
  glass,
  loom,
  rail,
  rubber,
  shade,
  shell,
  slab,
  steel,
  trim,
  vents,
} from './chassis-detail'

const amber = mat(0xc69756, 0.74, 0.31)

function leadScrew(g: THREE.Group) {
  const rotating = group(g)
  // Approximate four-start lead screw. Sweep a trapezoid with 8 mm lead over
  // 2 mm pitch. Shared vertices and indexed quads keep the detailed helices compact.
  const xyz: number[] = [],
    triangles: number[] = []
  const steps = 15,
    pitch = 2,
    lead = 8,
    turns = 180
  const section = [
    [0, 3.24],
    [0.43, 4],
    [1.01, 4],
    [1.44, 3.24],
  ]
  for (let k = 0; k < turns * 4; k++) {
    const [dy, r] = section[k % 4]
    for (let i = 0; i <= steps; i++) {
      const a = (2 * Math.PI * i) / steps
      xyz.push(Math.sin(a) * r, -184 + Math.floor(k / 4) * pitch + dy + (lead * i) / steps, Math.cos(a) * r)
      if (!k || !i) continue
      const d = k * (steps + 1) + i,
        b = d - steps - 1
      triangles.push(b - 1, b, d - 1, d - 1, b, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  const thread = new THREE.Mesh(geo, rail)
  thread.receiveShadow = thread.castShadow = true
  rotating.add(thread)
  for (const y of [-184, 184]) {
    cyl(g, 6, 4, [0, y, 0], steel)
    cyl(g, 5, 5, [0, y, 0], edge)
  }
  return rotating
}

function extrusion(g: THREE.Group, side: number) {
  // C-profile, open to the inside. Unlike overlapping boxes the sides have no seams.
  const s = new THREE.Shape()
  s.moveTo(-22.5, 6.75)
  s.lineTo(-11.8, 6.75)
  s.lineTo(-11.8, -6.75)
  s.lineTo(-22.5, -6.75)
  s.lineTo(-22.5, -11.5)
  s.quadraticCurveTo(-22.5, -17.5, -16.5, -17.5)
  s.lineTo(15, -17.5)
  s.quadraticCurveTo(22.5, -17.5, 22.5, -10)
  s.lineTo(22.5, 10)
  s.quadraticCurveTo(22.5, 17.5, 15, 17.5)
  s.lineTo(-16.5, 17.5)
  s.quadraticCurveTo(-22.5, 17.5, -22.5, 11.5)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 356,
    curveSegments: 12,
    bevelSize: 0.32,
    bevelThickness: 0.32,
    bevelSegments: 2,
  })
  geo.rotateX(-Math.PI / 2)
  if (side < 0) geo.rotateY(Math.PI)
  const mesh = new THREE.Mesh(geo, frame)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.position.y = 53.6
  g.add(mesh)
  box(g, [1, 355, 12.8], [-side * 12.15, 232, 0], edge)
  for (const z of [-6.3, 6.3]) box(g, [8, 355, 0.8], [-side * 17.8, 232, z], steel, 0.23)
}

function makeGantry(root: THREE.Group) {
  const gantry = part(
    root,
    'gantry',
    '龙门框架',
    '铝型材立柱与顶梁保持框架刚度，左右立柱内各有一根 Z 轴丝杆。',
    [0, 0, 0],
    [0, 0, -109]
  )
  box(gantry, [283, 14, 37], [0, 10, -76], trim, 2.4)
  const rods: THREE.Group[] = []
  for (const s of [-1, 1]) {
    const side = s === -1 ? 'left' : 'right'
    const name = s === -1 ? '左' : '右'
    const tower = part(
      gantry,
      'tower-' + side,
      name + '侧 Z 轴立柱',
      '哑光铝型材配合内侧丝杆和直线导向结构支撑 X 轴。',
      [s * 166, 0, -76],
      [s * 61, 0, 0]
    )
    slab(tower, 47, 43, 53, 9, 2.7, [0, 27.5, 0], trim)
    for (const z of [-8, 8]) {
      box(tower, [1, 30, 2.8], [s * 23.25, 26, z], edge, 0.46)
      box(tower, [0.55, 28, 1.6], [s * 23.6, 26, z], shade, 0.2)
    }
    extrusion(tower, s)
    for (const y of [121, 196]) cyl(tower, 1.35, 0.55, [-s * 12, y, -17.82], edge, 'z', 12)
    const rod = part(
      tower,
      'lead-' + side,
      name + '侧 Z 轴丝杆',
      '带轮驱动旋转，丝杆螺母使横梁滑座沿 Z 轴升降。螺纹尺寸为近似。',
      [-s * 16.7, 231, 0],
      [-s * 28, 0, 30]
    )
    rods.push(leadScrew(rod))
    const cap = part(
      tower,
      'cap-' + side,
      name + '上角盖',
      '封闭立柱上方并衔接顶部横梁。',
      [0, 419.5, 0],
      [s * 17, 50, 0]
    )
    slab(cap, 46.3, 36, 21, 7.8, 2.5, [0, 0, 0], trim)
  }
  const bridge = part(
    gantry,
    'bridge',
    '顶部连接梁',
    '连接两根立柱，顶部两端有内六角紧固件。',
    [0, 419.4, -76],
    [0, 64, -8]
  )
  box(bridge, [287, 20.2, 35], [0, 0, 0], frame, 4)
  for (const s of [-1, 1]) {
    box(bridge, [0.65, 19.6, 34.5], [143.3 * s, 0, 0], edge, 0.26)
    for (const z of [-8, 8]) fastener(bridge, [s * 136, 10, z], 'y', 2.1)
  }
  return rods
}

function makeRail(beam: THREE.Group) {
  const x = part(
    beam,
    'x-rail',
    'X 轴横梁',
    '滑轨与同步带沿水平方向布置，整根横梁由两侧 Z 轴滑座共同抬升。',
    [0, 48, -43],
    [0, 55, 51]
  )
  box(x, [393, 26, 18], [0, 0, -3], frame, 1.8)
  for (const s of [-1, 1]) {
    box(x, [391, 2, 5], [0, s * 10.5, 5.4], shell, 0.7)
    box(x, [391, 1.3, 4], [0, s * 8.5, 5.3], rail, 0.5)
    const slider = part(
      x,
      'x-carriage-' + (s < 0 ? 'left' : 'right'),
      (s < 0 ? '左' : '右') + '侧横梁滑座',
      '与立柱导槽和丝杆螺母配合，保持升降过程中横梁的方向。',
      [s * 134, 0, -26],
      [s * 18, 0, -49]
    )
    box(slider, [18, 27, 32], [0, 0, 0], rail, 1.6)
    box(slider, [23, 27, 3], [s * 4, 0, -13], rail, 0.9)
    box(slider, [12, 23, 14], [s * 10, 0, -7], trim, 0.9)
    cyl(slider, 6.7, 25, [s * 15, 0, -7], amber)
    for (const y of [-8, 8]) {
      cyl(slider, 2.35, 1, [-s * 3, y, -16], shade, 'z')
      fastener(slider, [-s * 3, y, -16.2], 'z', 1.85, true)
    }
  }
  const guide = part(
    x,
    'x-guide',
    'X 轴直线导轨',
    '钢制导轨固定在横梁前侧，为工具头滑座提供直线导向。',
    [0, 0, 9],
    [0, 0, 27]
  )
  box(guide, [387, 12.4, 5.9], [0, 0, 0], rail, 0.66)
  for (const y of [-5.9, 5.9]) box(guide, [386, 1, 1.2], [0, y, 2.1], steel, 0.36)
  for (let j = -8; j <= 8; j++) {
    const px = j * 22.8
    fastener(guide, [px, 0, 2.94], 'z', 2.95, false, 5.45, true)
  }
  const belt = part(x, 'x-belt', 'X 轴同步带', '右端电机和左端惰轮之间的同步带牵引工具头滑座。', [0, 0, -2], [0, 36, 0])
  const moveX = driveLoop(belt, 'x', -199, 201, 12.5)
  const cap = part(x, 'x-left', '惰轮端盖', '横梁左端盖板与下方的甩料器支座相连。', [-206, 0, 0], [-32, 0, 0])
  box(cap, [19, 28, 24], [0, 0, 0], trim, 2.8)
  box(cap, [11, 16, 5], [8, 0, 10], steel, 0.95)
  fastener(cap, [8, 0, 12.4], 'z', 2.8)
  return { x, moveX }
}

function makeCamera(beam: THREE.Group) {
  const right = part(
    beam,
    'x-motor',
    'X 轴电机',
    '右端电机驱动同步带，外壳内侧安装摄像头。',
    [205, 49, -54],
    [100, 55, 36]
  )
  box(right, [39, 39, 34], [0, 0, 5], edge, 2)
  for (const z of [-14, 22]) {
    box(right, [41, 41, 5], [0, 0, z], rail, 2.8)
    for (const dx of [-15, 15])
      for (const dy of [-15, 15]) fastener(right, [dx, dy, z + Math.sign(z) * 2.5], 'z', 2.35, z < 0)
  }
  cyl(right, 12, 10, [0, 0, 25], trim, 'z')
  cyl(right, 3, 15, [0, 0, 30], steel, 'z')
  const cover = part(
    right,
    'x-motor-shell',
    '电机护罩',
    '顶部留有散热孔、线缆入口及切料触发臂。',
    [0, 0, 0],
    [57, 0, 0]
  )
  box(cover, [43, 54, 93], [0, 0, 0], shell, 4.3)
  slab(cover, 41.6, 52.6, 1.2, 4, 0.38, [0, 0, 46.42], shell, false)
  label(cover, 'Bambu', [-10.5, 13, 47.12], 16.6, 4.2, '#444851')
  label(cover, 'Lab', [-14.4, 10, 47.12], 8.3, 4.2, '#444851')
  label(cover, 'A1', [10.2, 12.5, 47.12], 16.5, 9.8, '#444851')
  label(cover, 'Caution', [-13, -16, 47.12], 11, 2.3, '#56595e')
  label(cover, 'Keep Hands Clear', [-7, -18.5, 47.12], 23.5, 2.3, '#56595e')
  vents(cover, [0, 27.15, -22], 8, 10, 3.5).rotation.x = -Math.PI / 2
  cyl(cover, 7.2, 4, [22, 9, -30], trim, 'x')
  fastener(cover, [24, 9, -30], 'x', 4.8)
  const trigger = part(
    cover,
    'cut-stop',
    '切料触发臂',
    '工具头移动到换料位置时，右侧拨杆受压触发切料。',
    [-11, 29, 31],
    [0, 47, 19]
  )
  box(trigger, [12, 28, 14], [-8, 5, 8], trim, 1.8).rotation.z = 0.61
  box(trigger, [12, 7, 27], [-12, 8, 17], shell, 2.4)
  cyl(trigger, 5, 20, [-15, 8, 29], shell, 'x')
  cyl(trigger, 4.8, 1.5, [-5, 8, 29], edge, 'x')
  const camera = part(
    right,
    'camera',
    '监控摄像头',
    '位于横梁右端下方，随横梁上升，镜头朝向成型区。',
    [-8, -26, 28],
    [-4, -46, 41]
  )
  const pivot = group(camera)
  pivot.rotation.z = 0.48
  box(pivot, [25, 11, 24], [0, 0, 0], trim, 2.5)
  cyl(pivot, 6.7, 4, [-12, -1, 0], edge, 'x')
  cyl(pivot, 4.8, 4, [-13, -1, 0], glass, 'x')
  cyl(pivot, 2.6, 1, [-15, -1, 0], mat(0x294f68, 0.61, 0.14), 'x')
  return cover
}

function makeWiper(x: THREE.Group) {
  const wiper = part(
    x,
    'wiper',
    '甩料器',
    '喷嘴到达横梁左端排出残料，摆臂扫过喷嘴下方，将冷却的废料甩向左侧。',
    [-176.2, -48, 43],
    [-91, 2, 3]
  )
  box(wiper, [13, 6, 18], [-30, 32, -43], trim, 1.4)
  box(wiper, [12, 42, 9], [-30, 12, -34], trim, 1.4).rotation.x = -0.49
  box(wiper, [14, 14, 26], [-30, -6, -23], trim, 4.9)
  box(wiper, [35, 14, 23], [-6, -6, -23], trim, 1.3)
  box(wiper, [29, 10, 2], [-4, -6, -11.5], edge, 0.5)
  box(wiper, [20, 1.2, 2], [0, 1.1, -17], edge, 0.4)
  cyl(wiper, 3.5, 9, [-18, 4, -28], trim)
  fastener(wiper, [-21, -4, -10], 'z', 1.9)
  const flap = part(
    wiper,
    'wiper-flap',
    '弹簧刮片与集料托',
    '承接清洗时产生的卷曲残料，随甩料动作转动。',
    [-13, -4, -12],
    [0, 0, 45]
  )
  const pivot = group(flap)
  box(pivot, [24, 1.1, 21], [12, -0.46, 11.5], edge, 0.45)
  box(pivot, [24, 9.6, 1.6], [12, -2, 22.6], rubber, 0.62)
  box(pivot, [1.4, 9, 22], [0.45, -0.5, 11], rubber, 0.45)
  label(pivot, '⚠', [4, -2, 23.5], 6, 6, '#d8d9da')
  label(pivot, 'KEEP CLEAR OF', [15.5, -0.6, 23.5], 15, 2.3, '#d8d9da')
  label(pivot, 'MOVING PARTS', [15.5, -3.2, 23.5], 15, 2.3, '#d8d9da')
  cyl(pivot, 1.65, 12, [0.5, 0, 1], steel)
  fastener(pivot, [0.5, 6, 1], 'y', 1.75)
  return pivot
}

export function createChassis(root: THREE.Group) {
  const { display, io, moveY } = makeBase(root)
  const { bed, heat } = makeBed(root)
  const rods = makeGantry(root)
  const beam = group(root, [0, 76, 0])
  const { x, moveX } = makeRail(beam)
  const pivot = makeWiper(x)
  const cover = makeCamera(beam)
  const cable = part(
    root,
    'harness',
    '活动线束',
    '热床加热线与机架右侧编织线束随运动弯曲。弯曲形状按两端位置近似。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const rear = loom(
    cable,
    [
      [-70, 29, -181],
      [-70, 27, -213],
      [-60, 27, -254],
      [1, 29, -267],
      [33, 33, -217],
      [-12, 58, -152],
      [-18, 68, -130],
    ],
    3.8,
    387
  )
  const right = loom(
    cable,
    [
      [130, 11, -10],
      [193, 13, -12],
      [226, 42, -15],
      [216, 87, -46],
      [212, 107, -51],
      [207, 130, -59],
    ],
    4.65,
    453
  )
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3()
  const last = new THREE.Vector3(Infinity, Infinity, Infinity)
  function update(
    _time: number,
    nozzle: number,
    bedTemp: number,
    progress: number,
    wipe: number,
    printZ: number,
    printX = 0
  ) {
    display(nozzle, bedTemp, progress)
    moveX(printX)
    moveY(bed.position.z)
    for (const rod of rods) rod.rotation.y = (-printZ * Math.PI) / 4
    pivot.rotation.y = -wipe * 1.19
    // Include the explosion offsets so cables stay attached when assemblies separate.
    const explode = x.position.z + 43
    if (last.x !== bed.position.z || last.z !== explode) {
      heat.getWorldPosition(a)
      root.worldToLocal(a)
      io.getWorldPosition(b)
      root.worldToLocal(b)
      rear((extra) => {
        const bend = Math.min(a.z - 176, b.z - 37) - extra
        return [
          [-70, b.y, b.z - 3],
          [-70, b.y, b.z - 30],
          [-59, b.y - 3, bend - 10],
          [1, b.y + 5, bend - 30],
          [26, b.y + 30, bend + 10],
          [-13, a.y - 13, a.z - 164],
          [-18, a.y - 8, a.z - 130],
        ]
      })
    }
    if (last.y !== beam.position.y || last.z !== explode) {
      cover.getWorldPosition(c)
      root.worldToLocal(c)
      right((extra) => [
        [123, 11, -10],
        [188, 12, -10],
        [226, 22, -14 - extra * 0.71],
        [235, 27 + c.y * 0.16, -45 - extra],
        [c.x + 10, c.y - 59, c.z - 12 - extra * 0.28],
        [c.x + 3, c.y - 25, c.z - 9],
      ])
    }
    last.set(bed.position.z, beam.position.y, explode)
  }
  update(0, 22, 22, 0, 0, 0)
  return { beam, bed, update }
}
