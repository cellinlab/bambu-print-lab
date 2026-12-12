import * as T from 'three'
import { box, cyl, group, part, fastener, label, mat, type V } from './kit'
import { canvas, slab, steel, rail, frame, trim, shade, edge, glass, rubber } from './chassis-detail'

const alloy = mat(0x52585f, 0.47, 0.4),
  enamel = mat(0x33373c, 0.29, 0.41)
const lightbar = new T.MeshStandardMaterial({ color: 0xe2efff, emissive: 0xc4e0ff, emissiveIntensity: 1.55 })
const status = new T.MeshStandardMaterial({ color: 0xa7befc, emissive: 0x769dff, emissiveIntensity: 1.7 })

function climate(duct: T.Group, s: number) {
  const blower = part(
    duct,
    'h3-body-blower-' + (s < 0 ? 'l' : 'r'),
    (s < 0 ? '左' : '右') + '侧辅助风机',
    '蜗壳、叶轮与上行导流道按可用空间估算。旋转状态参考当前冷却信号。',
    [s * 6, -38, 25],
    [s * 45, -44, 4]
  )
  const scroll = group(blower)
  scroll.rotation.y = (s * Math.PI) / 2
  cyl(scroll, 74, 4, [0, 0, -15], rubber, 'z', 48)
  box(scroll, [32, 132, 32], [61, 64, -1], rubber, 2.4)
  box(scroll, [18, 122, 31], [46, 69, 2], enamel, 0.9)
  const ring = new T.Path()
  ring.absarc(0, 0, 56, 0, Math.PI * 2, false)
  slab(scroll, 149, 149, 3, 60, 0.68, [0, 0, 12], enamel, false, [ring])
  const wheel = group(scroll)
  cyl(wheel, 62, 3, [0, 0, -10], edge, 'z', 48)
  cyl(wheel, 20, 20, [0, 0, 0], rubber, 'z')
  cyl(wheel, 13, 2, [0, 0, 10], steel, 'z')
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16
    box(wheel, [25, 2.75, 18], [47 * Math.cos(a), 47 * Math.sin(a), 0], alloy, 0.5).rotation.z = a + 0.58
  }
  for (const x of [-59, 59]) for (const y of [-59, 59]) fastener(scroll, [x, y, 13.5], 'z', 2.4)
  if (s > 0) {
    const heater = part(
      duct,
      'h3-body-right-heater',
      '右侧加热与风门组件',
      '右风道通过风门在辅助冷却和加热内循环之间切换。金属片与风门形状为示意。',
      [6, 95, 0],
      [73, 54, -24]
    )
    for (const y of [-15, 15]) box(heater, [27, 3, 135], [0, y, 0], edge, 1)
    for (let i = -22; i <= 22; i++) box(heater, [25, 29, 1.27], [0, 0, i * 2.84], steel)
    cyl(heater, 2, 144, [0, -28, 0], steel, 'z')
    box(heater, [2, 26, 139], [0, -28, 0], rubber, 0.7).rotation.z = 0.74
  }
  return (time: number, signal: number) => {
    wheel.rotation.z = signal > 0 ? s * time * 68 : 0
  }
}

export function h3Chamber(body: T.Group) {
  const fans: ((time: number, signal: number) => void)[] = []

  const enclosures: T.Group[] = []
  const turns: ((x: number, y: number) => void)[] = []
  const { ctx, tex } = canvas(32, 16)
  ctx.fillStyle = '#191b21'
  ctx.fillRect(0, 0, 32, 16)
  ctx.fillStyle = '#383b40'
  ctx.fillRect(0, 0, 14, 16)
  ctx.fillStyle = '#0c1016'
  ctx.fillRect(20, 0, 6, 16)
  tex.wrapS = T.RepeatWrapping
  tex.repeat.x = 216

  for (const s of [-1, 1]) {
    const id = s < 0 ? 'l' : 'r',
      title = s < 0 ? '左' : '右'
    const support = part(
      body,
      'h3-drive-side-' + id,
      title + '侧纵梁',
      '上部开孔加强梁，内侧安装舱内照明。',
      [s * 224, 462, 0],
      [s * 108, 72, -28]
    )
    box(support, [16, 54, 467], [0, 44, -8], rubber, 2)
    for (const y of [-72, -49, 4, 16]) box(support, [14, 9, 445], [0, y, -7], enamel, 0.72)
    for (let i = 0; i < 7; i++) {
      const z = -190 + 61 * i
      box(support, [13, 62, 12], [0, -20, z], alloy, 0.75).rotation.x = (i % 2 ? 1 : -1) * 0.64
      fastener(support, [-s * 8, -49, z], 'x', 2.25, s > 0)
    }
    const lamp = part(
      support,
      'h3-body-led-' + id,
      title + '侧 LED 灯条',
      '半透明扩散罩覆盖纵梁内侧灯带。',
      [-s * 10, 48, 0],
      [-s * 50, 25, 10]
    )
    box(lamp, [5, 24, 264], [0, 0, 0], shade, 1.8)
    box(lamp, [3, 15, 251], [-s * 3, 0, 0], lightbar, 0.87)
    const y = part(
      body,
      'h3-drive-y-' + id,
      title + '侧 Y 导杆',
      '横梁的滑块沿两侧光杆同步前后移动。',
      [s * 195, 436, -21],
      [s * 74, 8, -46]
    )
    cyl(y, 6, 438, [0, 0, 0], steel, 'z')
    for (const end of [-1, 1]) {
      box(y, [31, 32, 13], [s * 6, 0, end * 220], alloy, 1.2)
      cyl(y, 8, 14, [0, 0, end * 220], rail, 'z')
      for (const dy of [-10, 10]) fastener(y, [s * 14, dy, end * 227], 'z', 2.05, end < 0)
    }
    const xy = part(
      body,
      'h3-drive-xy-' + id,
      'CoreXY 电机 ' + (s < 0 ? 'A' : 'B'),
      '后上方的两台步进电机配合纵向带路，共同驱动工具头平面运动。',
      [s * 162, 436 + 15.5 * s, -242],
      [s * 39, 59, -130]
    )
    const motor = group(xy, [0, -26, 0])
    box(motor, [35, 34, 33], [0, 0, 0], edge, 2.2)
    for (const dy of [-16, 16]) box(motor, [36, 4, 34], [0, dy, 0], steel, 1.8)
    for (const dx of [-13, 13]) for (const dz of [-12, 12]) fastener(motor, [dx, 18, dz], 'y', 2.35)
    box(xy, [43, 3, 34], [0, -8, 0], alloy, 0.7)
    for (const dx of [-20, 20]) box(xy, [4, 53, 34], [dx, -26, 0], alloy, 0.7)
    cyl(xy, 3, 18, [0, -2, 0], rail)
    const hubs: T.Group[] = []
    for (const [dx, z] of [
      [0, 0],
      [39, 0],
      [39, 432],
    ]) {
      const hub = group(xy, [s * dx, 0, z])
      hubs.push(hub)
      cyl(hub, 8, 8, [0, 0, 0], edge)
      for (const dy of [-4.5, 4.5]) cyl(hub, 9, 1, [0, dy, 0], steel)
      cyl(hub, 3, 11, [0, 0, 0], rail)
      for (const dx of [-5, 5]) cyl(hub, 1.16, 10.5, [dx, 0, 0], shade, 'y', 10)
    }
    for (const sign of [-1, 1]) {
      box(xy, [39, 7, 1.5], [s * 19.5, 0, sign * 8], shade)
      const map = tex.clone()
      const surface = new T.MeshStandardMaterial({ map, roughness: 0.75 })
      box(xy, [432, 7, 1.5], [s * 39 + sign * 8, 0, 216], surface).rotation.y = -Math.PI / 2
      turns.push((x, y) => {
        map.offset.x = ((sign * (x + s * y)) / 2) % 1
      })
    }
    turns.push((x, y) => {
      for (const hub of hubs) hub.rotation.y = (x + s * y) / 8
    })
    const duct = part(
      body,
      'h3-body-duct-' + id,
      title + '侧' + (s < 0 ? '辅助冷却风道' : '冷热切换风道'),
      s < 0 ? '左侧辅助冷却单元面向打印区域送风。' : '右侧风道内的风机和加热器通过风门切换气流方向。',
      [s * 216, 207, -12],
      [s * 106, 0, -15]
    )
    box(duct, [5, 348, 336], [-s * 14.5, 0, 0], enamel, 1.9)
    for (const edge of [-1, 1]) {
      box(duct, [38, 11, 329], [s * 2, edge * 168.5, 0], enamel, 1.9)
      box(duct, [38, 347, 7], [s * 2, 0, edge * 164.5], enamel, 2.5)
    }
    fans.push(climate(duct, s))
    box(duct, [14, 286, 294], [-s * 17, -17, -2], enamel, 4.5)
    box(duct, [22, 50, 293], [-s * 10, 144, -2], enamel, 4.5).rotation.z = -s * 0.26
    box(duct, [14, 18, 296], [-s * 15, 164, 0], shade, 3.2)
    box(duct, [9, 8, 287], [-s * 19, 164, 0], rubber, 1.6)
    for (const dy of [-117, 104]) for (const dz of [-111, 111]) fastener(duct, [-s * 24, dy, dz], 'x', 2.75, s > 0)
    box(duct, [25, 125, 2], [-s * 1, -107, 168], shade, 0.65)
    for (let i = -3; i <= 3; i++) box(duct, [1.25, 121, 1.9], [-s + i * 3.4, -107, 169], alloy)
    if (s > 0) {
      box(duct, [1, 41, 109], [-25, -130, -67], shade)
      for (let i = 0; i < 22; i++) box(duct, [1.6, 40, 1.45], [-26, -130, -119 + 5 * i], alloy)
    }
    enclosures.push(duct, support)
  }
  const cam = part(
    body,
    'h3-body-camera',
    '舱内监控相机',
    '靠近前框的固定相机，朝向打印区域。',
    [185, 406, 220],
    [45, -45, 72]
  )
  box(cam, [45, 21, 20], [0, 0, 0], rubber, 3)
  const pivot = group(cam, [-13, -4, -10])
  pivot.rotation.y = 0.56
  pivot.rotation.x = -0.49
  cyl(pivot, 8, 8, [0, 0, 0], shade, 'z')
  cyl(pivot, 6, 2, [0, 0, -4], steel, 'z')
  cyl(pivot, 5, 2, [0, 0, -5], glass, 'z')
  cyl(pivot, 3, 1, [0, 0, -6], mat(0x254869, 0.55, 0.11), 'z')
  return {
    enclosures,
    move: (x: number, y: number, time: number, signal: number) => {
      for (const spin of fans) spin(time, signal)
      for (const turn of turns) turn(x, y)
    },
  }
}

function makeSurface() {
  const { ctx, tex } = canvas(1320, 1280)
  let seed = 31707
  const pixels = ctx.createImageData(1320, 1280)
  for (let n = 0; n < pixels.data.length; n += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const u = seed / 4294967296
    const v = 55 + 115 * u + 99 * u ** 12
    pixels.data[n] = v + 11
    pixels.data[n + 1] = v * 0.88 + 8
    pixels.data[n + 2] = v * 0.78 + 5
    pixels.data[n + 3] = 255
  }
  ctx.putImageData(pixels, 0, 0)
  ctx.strokeStyle = 'rgba(255,251,239,.46)'
  ctx.lineWidth = 2.4
  const icons = [
    [
      [512, 440],
      [640, 440],
      [640, 612],
      [512, 685],
    ],
    [
      [664, 440],
      [792, 440],
      [792, 591],
      [664, 524],
    ],
    [
      [512, 712],
      [640, 640],
      [640, 838],
      [512, 838],
    ],
    [
      [664, 551],
      [792, 618],
      [792, 838],
      [664, 838],
    ],
  ]
  for (const poly of icons) {
    ctx.beginPath()
    poly.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
    ctx.stroke()
  }
  ctx.fillStyle = '#e8dfca'
  ctx.translate(33, 851)
  ctx.rotate(-Math.PI / 2)
  ctx.font = 'bold 24px Arial'
  ctx.fillText('Bambu Textured PEI Plate', 0, 0)
  return new T.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.18, metalness: 0.44, roughness: 0.55 })
}

function makePlatform(body: T.Group) {
  const carriage = group(body, [0, 385, 0])
  const bed = part(
    carriage,
    'h3-bed-frame',
    '热床升降架',
    '前部两端和后部中点连接三组升降滑块，前端装有蓝色指示灯带。',
    [0, 0, 0],
    [0, -42, 184]
  )
  slab(bed, 348, 327, 15, 8, 1.6, [0, -14.7, 0], frame)
  box(bed, [331, 12, 8], [0, -18, 163], alloy, 0.75)
  for (let i = -3; i <= 3; i++) {
    box(bed, [40, 6, 1.3], [i * 45, -15, 167], shade, 0.6)
    box(bed, [8, 10, 1.45], [i * 45 + 20, -15, 167.2], frame, 0.5).rotation.z = (i % 2 ? 1 : -1) * 0.53
  }
  box(bed, [302, 9, 6], [0, -21, 168], rubber, 2.1)
  box(bed, [297, 5, 2.5], [0, -21, 171], status, 0.8)
  for (const s of [-1, 1]) {
    box(bed, [33, 19, 85], [s * 166, -11, 121], frame, 2)
    box(bed, [22, 10, 52], [s * 178, -13, 150], trim, 1.3)
  }
  box(bed, [72, 20, 32], [0, -12, -171], alloy, 2.1)
  const heat = part(
    bed,
    'h3-bed-heater',
    '磁吸热床',
    '黑色磁吸面配合后部限位耳定位打印板。窄钢片供喷嘴精擦。',
    [0, -4.25, 0],
    [0, 37, -11]
  )
  slab(heat, 333, 323, 5.5, 6, 0.85, [0, 0, 0], rubber)
  label(heat, 'Bambu Lab', [0, 2.86, -128], 60, 7, '#c8c8ca').rotation.x = -Math.PI / 2
  label(heat, '⚠  CAUTION  HOT SURFACE', [0, 2.86, 119], 88, 4, '#c8c8ca').rotation.x = -Math.PI / 2
  for (const x of [-137, 137]) {
    for (const z of [-125, 125]) fastener(heat, [x, 2, z], 'y', 2.7, false, 8, true)
    box(heat, [43, 6, 6], [x, 2, -163.5], frame, 0.85)
    box(heat, [37, 3, 3], [x, 4, -163.5], rubber, 0.4)
  }
  for (const x of [-25, 16]) {
    box(heat, [35, 4, 10], [x, 1.9, -165], steel, 0.75)
    for (const dx of [-12, 12]) cyl(heat, 1.35, 0.5, [x + dx, 4, -165], shade)
  }
  const plate = part(
    heat,
    'h3-bed-plate',
    'H3C 纹理 PEI 打印板',
    '有效幅面 330 × 320 mm。前方双提耳便于从磁吸层揭下弹簧钢板。',
    [0, 4.25, 0],
    [0, 56, 16]
  )
  const surface = makeSurface()
  const sheet = slab(plate, 330, 320, 1.5, 4, 0.13, [0, -0.75, 0], surface)
  const { position, uv } = sheet.geometry.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, 0.5 + position.getX(i) / 330, 0.5 - position.getZ(i) / 320)
  for (const s of [-1, 1]) {
    const lip = group(plate, [s * 101, -0.87, 165])
    const tab = new T.Shape()
    tab.moveTo(-51, -5)
    tab.lineTo(51, -5)
    tab.lineTo(51, 5)
    tab.lineTo(-40, 5)
    tab.closePath()
    const tabGeo = new T.ExtrudeGeometry(tab, { depth: 1.15, bevelEnabled: false })
    tabGeo.rotateX(Math.PI / 2)
    if (s < 0) tabGeo.rotateZ(Math.PI)
    const material = mat(0x85755b, 0.48, 0.5)

    const flange = new T.Mesh(tabGeo, material)
    flange.position.y = s > 0 ? 0.65 : -0.5
    lip.add(flange)
    label(
      lip,
      s < 0 ? '⚠   HOT SURFACE' : 'H3C     TEXTURED PEI',
      [0, 0.73, 0],
      55,
      3.6,
      '#544e46',
      '#d8d6d1'
    ).rotation.x = -Math.PI / 2
    for (const dx of [-8, 9]) box(lip, [14, 0.25, 5.4], [s * (40 + dx * 0.65), 0.66, 0], shade, 0.12)
  }
  return { bed, carriage }
}

function threadGeometry() {
  // Use one indexed mesh for all three screws; flanks continue over the turn seam.
  const p: number[] = [],
    idx: number[] = []
  for (let row = 0; row < 704; row++) {
    const r = [3.12, 3.94, 3.94, 3.12][row % 4]
    for (let j = 0; j <= 12; j++) {
      const a = (j * Math.PI) / 6
      p.push(Math.sin(a) * r, row * 0.5 + (8 * j) / 12, Math.cos(a) * r)
      const d = p.length / 3 - 1
      if (j && row) idx.push(d - 14, d - 13, d - 1, d - 1, d - 13, d)
    }
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geom.setIndex(idx)
  geom.computeVertexNormals()
  return geom
}

export function h3Lift(body: T.Group) {
  const { bed, carriage } = makePlatform(body)
  const thread = threadGeometry()
  const moving: T.Group[] = []
  const drive = part(
    body,
    'h3-drive-sync',
    'Z 轴联动带与电机',
    '底部同一台步进电机通过同步带联动三根丝杆。轮位及包角为结构示意。',
    [0, 16, 0],
    [0, -204, 0]
  )
  const points = [
    [-190, 166],
    [0, -195],
    [190, 166],
    [0, 218],
  ]
  const motor = part(
    drive,
    'h3-drive-z-motor',
    'Z 轴步进电机',
    '通过底部带轮把转矩传到三处升降机构。',
    [0, 3, 218],
    [0, 0, 74]
  )
  box(motor, [42, 20, 42], [0, 0, 0], edge, 2.2)
  for (const y of [-8, 8]) box(motor, [43, 4, 43], [0, y, 0], steel, 1.9)
  cyl(motor, 3.5, 12, [0, -4, 0], rail)
  points.forEach(([x, z], i) => {
    const hub = group(drive, [x, 0, z])
    cyl(hub, 8, 7, [0, 0, 0], alloy)
    cyl(hub, 7, 8, [0, 0, 0], steel)
    cyl(hub, 1.7, 8.2, [4, 0, 0], shade)
    moving.push(hub)
    const [xx, zz] = points[(i + 1) % points.length]
    const a = Math.atan2(zz - z, xx - x)
    box(
      drive,
      [Math.hypot(xx - x, zz - z), 6, 1.4],
      [(xx + x) / 2 + 8 * Math.sin(a), 0, (zz + z) / 2 - 8 * Math.cos(a)],
      rubber
    ).rotation.y = -a
    if (i === 3) return
    const side = Math.sign(x)
    const dir = side || 1
    const name = ['左前', '后中', '右前'][i]
    const offset: V = [side * 72, 0, side ? 85 : -89]
    const column = part(
      body,
      'h3-drive-z-' + i,
      name + '升降机构',
      '梯形丝杆承受轴向载荷，平行光杆约束滑座旋转。',
      [x, 0, z],
      offset
    )
    const shaft = group(column, [0, 30, 0])
    shaft.add(new T.Mesh(thread, steel))
    moving.push(shaft)
    cyl(column, 3.2, 17, [0, 24, 0], steel)
    cyl(column, 5.5, 359, [17 * dir, 210, 0], rail)
    for (const y of [29, 390]) {
      box(column, [39, 12, 19], [dir * 8, y, 0], enamel, 1.7)
      for (const dx of [0, 17]) cyl(column, 7, 13.5, [dir * dx, y, 0], steel)
      fastener(column, [dir * 7, y, 9.6], 'z', 2.3)
    }
    const block = part(
      bed,
      'h3-bed-bearing-' + i,
      name + '滑座',
      '螺母与直线轴套固定在同一块支座上。',
      [x, -13, z],
      [side * 65, 0, side ? 51 : -43]
    )
    box(block, [43, 18, 21], [dir * 7, 0, 0], alloy, 1.9)
    cyl(block, 7, 20, [0, 0, 0], mat(0xb79558, 0.68, 0.32))
    cyl(block, 8, 21, [dir * 17, 0, 0], steel)
    for (const dx of [-6, 21]) fastener(block, [dir * dx, 0, 10.5], 'z', 2)
  })
  return (z: number) => {
    carriage.position.y = 385 - z
    for (const obj of moving) obj.rotation.y = (z * Math.PI) / 4
  }
}
