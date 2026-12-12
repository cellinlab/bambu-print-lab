import * as T from 'three'
import { box, cyl, fastener, group, label, mat, part, tube, type V } from './kit'
import { contour, slab, vents } from './chassis-detail'
import { black, rubber, gray, graphite, silver, orange, white, wire, glass, mesh, joinPlastics } from './h3-ams-parts'
import { filamentGeometry, flangeMaterial } from './ams'
import { flex, spur } from './head'
import type { Frame } from '../sim/motion'
import { feedFraction, movingStock } from './core-series-feed'

// AMS (368 × 283 × 224) and AMS 2 Pro (372 × 280 × 226).
// The hinged dome, mounting rails and neck share the rear hinge axis.
const sides = [-1, 1] as const
const warm = mat(0xf2a633, 0.41, 0.32)
const ceramic = mat(0xf5f6f9, 0.12, 0.18)
const holder = mat(0x65696f, 0.24, 0.4)
const frost = glass(0.36, '#9fa8b0')
const pitch = 84,
  axisZ = -14,
  spoolRadius = 99.8
type Drive = (
  length: number,
  active: boolean,
  colour: string,
  exploded: number,
  time: number,
  frame?: Frame,
  inside?: boolean
) => void

function cover(unit: T.Group, prefix: string, pro: boolean, w: number, depth: number) {
  const radius = pro ? 109 : 107
  const half = w / 2 - 8,
    hinge = axisZ - radius
  const lid = part(
    unit,
    prefix + 'lid',
    '翻转密封盖',
    '弧形透明盖、侧面端板、密封条与前端的开盖手柄。',
    [0, 117, hinge],
    [0, 236, -118]
  )
  const smoke = glass(pro ? 0.19 : 0.25, '#424a55')
  const lip = glass(0.59, '#272a30')
  const roof = new T.CylinderGeometry(radius, radius, 2 * half, 80, 1, true, 0, Math.PI)
  roof.rotateZ(Math.PI / 2)
  mesh(lid, roof, smoke, [0, 0, radius]).renderOrder = 7
  for (const s of sides) {
    const panel = new T.CircleGeometry(radius, 64, 0, Math.PI)
    panel.rotateY(Math.PI / 2)
    mesh(lid, panel, smoke, [s * half, 0, radius]).renderOrder = 7
    const border = new T.TorusGeometry(radius - 1.35, 1.35, 7, 64, Math.PI)
    border.rotateY(Math.PI / 2)
    mesh(lid, border, lip, [s * half, 0, radius]).renderOrder = 8
    box(lid, [6, 3, radius * 2], [s * half, -1, radius], lip, 1)
    cyl(lid, 4, 25, [s * (half - 32), 0, 0], graphite, 'x')
    cyl(lid, 2.6, 40, [s * (half - 32), 0, 0], silver, 'x')
  }
  for (const z of [0, 2 * radius]) box(lid, [w - 16, 3.8, 3.6], [0, 0, z], lip, 0.7)
  slab(lid, w - 11, depth / 2 - hinge - 2 * radius, 4, 5, 0.8, [0, 0, (2 * radius + depth / 2 - hinge) / 2], lip)
  const lift = part(
    lid,
    prefix + 'pull',
    '开盖手柄',
    '手柄下沿压住前框，顶面带有标记。',
    [0, 1.4, depth / 2 - hinge - 17],
    [0, 29, 13]
  )
  cyl(lift, 14.5, 4, [0, 1.5, 0], silver)
  cyl(lift, 13.5, 1, [0, 3.7, 0], white)
  for (const [x, z, d] of [
    [-3, -4.5, 4],
    [-3, 2.8, 8],
    [3, -2.1, 9],
    [3, 5, 3],
  ])
    box(lift, [5, 0.3, d], [x, 4.3, z], black)
  return lid
}

function casework(unit: T.Group, prefix: string, pro: boolean, w: number, d: number) {
  const half = w / 2,
    front = d / 2
  const lower = part(
    unit,
    prefix + 'base',
    '进料箱底座',
    '四组送料器、托辊、集线器与密封支撑边框的安装基体。',
    [0, 0, 0],
    [0, -21, 0]
  )
  slab(lower, w - 12, d - 11, 10, 16, 2, [0, 8, 0], black)
  const acrylic = glass(pro ? 0.26 : 0.36, '#1e242b')
  const side = mat(pro ? 0x38393d : 0x45464a, 0.22, 0.36)
  const panel = slab(lower, w - 38, 99, 3, 3, 0.6, [0, 62, front - 1.6], acrylic, false)
  panel.renderOrder = 6
  panel.castShadow = false
  box(lower, [w - 30, 100, 5], [0, 63, -front + 3], graphite, 1.6)
  const rim = part(
    lower,
    prefix + 'rim',
    '密封边框',
    '后侧固定转轴，前缘两端布置卡扣和橡胶密封圈。',
    [0, 111, 0],
    [0, 49, 0]
  )
  slab(rim, w, d, 9, 16, 1.4, [0, 0, 0], graphite, true, [contour(w - 31, d - 31, 7)])
  slab(rim, w - 10, d - 10, 2, 14, 0.5, [0, 4, 0], rubber, true, [contour(w - 21, d - 21, 9)])
  for (const sign of sides) {
    const x = sign * (half - 9)
    slab(lower, 18, d - 1, 101, 8.9, 1.4, [x, 60, 0], side)
    for (let i = -2; i <= 2; i++) box(lower, [1, 89, 1], [x + sign * 8.8, 61, i * 47], graphite, 0.35)
    for (const k of sides) {
      cyl(lower, 10, 4, [sign * (half - 32), 2, k * (front - 34)], rubber)
      box(lower, [19, 95, 12], [sign * (half - 19), 60, k * (front - 8)], graphite, 4)
      fastener(rim, [sign * (half - 9), 4.7, k * (front - 32)], 'y', 2.4)
    }
    const clasp = part(
      rim,
      prefix + 'latch-' + sign,
      (sign < 0 ? '左' : '右') + '侧锁扣',
      '固定透明盖的前角。',
      [sign * (half - 18), 7, front - 20],
      [16 * sign, 28, 24]
    )
    slab(clasp, 12, 27, 4, 5, 0.8, [0, 0, 0], black)
    slab(clasp, 10, 20, 2.5, 4, 0.55, [0, 2, 0], gray)
    for (let k = -2; k <= 2; k++) box(clasp, [7, 0.4, 0.7], [0, 3.4, k * 2], holder)
  }
  label(rim, 'Bambu', [69, -10.3, front + 0.3], 24, 6.5, '#f5f5f5').renderOrder = 10
  label(rim, 'Lab', [63.5, -14.6, front + 0.32], 13, 6.5, '#f5f5f5').renderOrder = 10
  label(rim, pro ? 'A M S  2' : 'A M S', [112, -12.6, front + 0.34], 59, 15, '#f6f7fa').renderOrder = 10
  if (pro) label(rim, 'PRO', [150, -13, front + 0.32], 14, 6.7, '#f6f7fa', '#545860').renderOrder = 10
  const bay = part(
    lower,
    prefix + 'carrier',
    '托架与分隔片',
    '前后两排滚轮支承料盘外圈，槽间隔片限制左右窜动。',
    [0, 0, 0],
    [0, 28, 39]
  )
  // Four open troughs leave room for the rim below the roller axis.
  for (const z of [-94, 66]) box(bay, [w - 38, 5, 29], [0, 27, z], black, 2)
  for (let j = -2; j <= 2; j++) {
    const x = j * pitch
    const shape = new T.Shape()
    shape.moveTo(-103, 0)
    shape.lineTo(-90, 48)
    shape.quadraticCurveTo(-70, 83, -20, 83)
    shape.lineTo(18, 83)
    shape.quadraticCurveTo(77, 83, 91, 44)
    shape.lineTo(105, 0)
    shape.closePath()
    const geo = new T.ExtrudeGeometry(shape, {
      depth: 4,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.7,
      bevelThickness: 0.7,
    })
    geo.rotateY(Math.PI / 2)
    mesh(bay, geo, graphite, [x - 2, 29, axisZ])
    if (j !== 0) box(bay, [6, 31, 3], [x, 83, -25], black, 1.4)
  }
  for (const s of sides) {
    const pocket = part(
      lower,
      prefix + 'desiccant-' + s,
      (s < 0 ? '左' : '右') + '侧干燥剂仓',
      '带孔盖板允许箱内空气在干燥剂包周围流动。',
      [s * 84, 54, -121],
      [s * 45, 12, -79]
    )
    slab(pocket, 129, 65, 14, 5, 0.85, [0, 0, 0], black, false)
    for (const dx of [-31, 31]) box(pocket, [58, 46, 8], [dx, 0, 6], white, 3)
    const guard = part(
      pocket,
      prefix + 'vent-' + s,
      '透气孔盖',
      '打开盖板可见内侧的干燥剂包。',
      [0, 0, 10],
      [0, 32, 23]
    )
    slab(guard, 130, 66, 3, 5, 0.7, [0, 0, 0], graphite, false)
    for (const dx of [-32, 32]) vents(guard, [dx, 0, 1.61], 13, 10, 4)
  }
  if (pro) {
    const dryer = part(
      lower,
      prefix + 'dryer',
      '加热与空气循环组件',
      'AMS 2 Pro 的干燥组件与排气通道。内部布置按结构示意。',
      [0, 49, -120],
      [0, 45, -122]
    )
    box(dryer, [35, 71, 30], [0, 0, 0], gray, 3)
    cyl(dryer, 15, 8, [0, 12, 15], black, 'z')
    cyl(dryer, 5.5, 10, [0, 12, 15], silver, 'z')
    for (let j = 0; j < 9; j++) {
      const t = (j * Math.PI * 2) / 9
      box(dryer, [10, 2.6, 2.2], [Math.cos(t) * 9, 12 + Math.sin(t) * 9, 20], holder, 0.8).rotation.z = t + 0.35
    }
    for (let k = -5; k <= 5; k++) box(dryer, [1.5, 21, 4], [k * 2.5, -18, 16], silver, 0.6)
  }
  return cover(unit, prefix, pro, w, d)
}

function windingKit() {
  return {
    sheet: flangeMaterial(),
    wrap: filamentGeometry(),
    flange: new T.RingGeometry(27.5, 99.2, 80),
    rim: new T.TorusGeometry(spoolRadius - 1.25, 1.25, 8, 72),
    lip: new T.TorusGeometry(28.8, 1.4, 7, 64),
    bore: new T.LatheGeometry(
      [
        [27.5, -33],
        [36, -33],
        [36, 33],
        [27.5, 33],
        [27.5, -33],
      ].map(([x, y]) => new T.Vector2(x, y)),
      48
    ),
  }
}
type Kit = ReturnType<typeof windingKit>

function reel(parent: T.Group, slot: number, p: V, offset: V, kit: Kit, outside = false) {
  const base = part(
    parent,
    'box-spool-' + (slot + 1),
    (outside ? '外挂料盘 ' : '料盘 ') + (slot + 1),
    '料盘绕中心轴转动，盘径和转角由送丝长度计算。',
    p,
    offset
  )
  const rotor = group(base)
  const tint = new T.MeshStandardMaterial({ roughness: 0.53, metalness: 0.04 })
  const body = mesh(rotor, kit.wrap, tint)
  mesh(rotor, kit.bore, white).rotation.z = Math.PI / 2
  for (const s of sides) {
    const flange = mesh(rotor, kit.flange, kit.sheet, [32.6 * s, 0, 0])
    flange.rotation.y = (s * Math.PI) / 2
    flange.renderOrder = 2
    for (const ring of [kit.rim, kit.lip]) mesh(rotor, ring, white, [32.6 * s, 0, 0]).rotation.y = Math.PI / 2
    const mark = group(rotor, [s * 33, 0, 0])
    mark.rotation.y = (s * Math.PI) / 2
    slab(mark, 28, 9, 0.48, 1.3, 0.12, [0, 44, 0], white, false)
    label(mark, 'Bambu Lab', [0, 44, 0.3], 23, 4, '#36383f').renderOrder = 3
  }
  function update(length: number, color: string) {
    const r = Math.sqrt(Math.max(36 ** 2, 87 ** 2 - (length * 0.875 ** 2) / (61.25 * 0.86)))
    const angle = (length * 2) / (87 + r)
    rotor.rotation.x = outside ? -angle : angle
    body.scale.set(1, r / 87, r / 87)
    tint.color.set(color)
    return { angle, r }
  }
  return { base, tint, update }
}

function feeder(parent: T.Group, slot: number, pro: boolean, x: number) {
  const n = slot + 1
  const drive = part(
    parent,
    'box-feeder-' + n,
    n + ' 号一级送料器',
    '入口导丝，送料齿轮和驱动电机控制本槽的送丝与退丝。',
    [x, 0, 104],
    [0, 15, 100]
  )
  const motor = part(drive, 'box-motor-' + n, n + ' 号送料电机', '电机驱动一级进料机构。', [0, 38, 0], [0, -38, 39])
  cyl(motor, 16.3, 43, [0, 0, 0], holder)
  for (const k of sides) cyl(motor, 15.8, 3.5, [0, k * 21, 0], gray)
  cyl(motor, 4.3, 9, [0, 24, 0], silver)
  slab(drive, 39, 33, 8, 4, 0.8, [0, 61, 0], black)
  box(drive, [31, 25, 18], [0, 74, -4], graphite, 2)
  const gears = sides.map((s) => {
    const g = group(drive, [s * 6.4, 76, 9])
    spur(g, 18, 6.4, 4, 0, warm)
    cyl(g, 4.6, 6, [0, 0, 0], orange, 'z')
    cyl(g, 1.8, 7, [0, 0, 0], silver, 'z')
    box(g, [1.7, 1.2, 2], [0, 3.4, 3], black, 0.44)
    return g
  })
  for (const dx of [-15, 15]) {
    box(drive, [4, 23, 14], [dx, 74, 10], black, 1.1)
    fastener(drive, [dx, 65, 17], 'z', 1.45)
  }
  const window = part(drive, 'box-window-' + n, '透明齿轮罩 ' + n, '可透过小窗观察送料轮。', [0, 75, 17], [0, 0, 32])
  slab(window, 34, 23, 1.9, 3, 0.4, [0, 0, 0], glass(0.26, '#594f44'), false).renderOrder = 5
  for (const s of sides) cyl(drive, 3.4, 4, [s * 11, 88, 2], warm, 'z')
  box(drive, [26, 5, 16], [0, 88, -4], gray, 1.6)
  const mouth = group(drive, [0, 93, -4])
  cyl(mouth, 7, 4, [0, -1, 0], pro ? ceramic : gray)
  cyl(mouth, 2.2, 0.5, [0, 1.2, 0], rubber)
  const led = new T.MeshStandardMaterial({ color: 0xe9edf3, emissive: 0xc6ecff, emissiveIntensity: 0.15 })
  box(drive, [10, 2.5, 4], [0, 89, 5.8], led, 1.1)
  label(drive, String(n), [0, 61, 16.67], 6, 6, '#f3f5f6').renderOrder = 7
  return { mouth, gears, led }
}

function channel(parent: T.Group, slot: number, pro: boolean, kit: Kit): Drive {
  const n = slot + 1,
    x = ((slot % 4) - 1.5) * pitch
  const { mouth, gears, led } = feeder(parent, slot, pro, x)
  const roller = part(
    parent,
    'box-rollers-' + n,
    n + ' 号托辊',
    '前后托辊支承盘缘，盘缘与滚轮以相反角速度转动。',
    [x, 0, axisZ],
    [0, -21, 12]
  )
  const wheels = sides.map((s) => {
    const node = group(roller, [0, 117 - Math.sqrt((spoolRadius + 10) ** 2 - 80 ** 2), s * 80])
    cyl(node, 6.5, 80, [0, 0, 0], silver, 'x')
    for (const k of sides) {
      cyl(node, 10, 13, [k * 31, 0, 0], rubber, 'x')
      cyl(node, 7.9, 1.55, [k * 24, 0, 0], gray, 'x')
      box(node, [12, 0.96, 0.88], [k * 31, 0, 9.84], holder, 0.33)
    }
    return node
  })
  const roll = reel(parent, slot, [x, 117, axisZ], [x * 0.36, 131, 0], kit)
  const line = flex(parent, 0.875, roll.tint, 16)
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    d = new T.Vector3()
  const pipe = part(
    parent,
    'box-intake-' + n,
    n + ' 号内部导管',
    '料丝沿箱底导管进入四合一出口。',
    [0, 0, 0],
    [0, -35, -12]
  )
  const route: V[] = [
    [x, 79, 87],
    [x, 56, 82],
    [x, 18, 60],
    [x, 18, 17],
    [x * 0.72, 18, -40],
    [x * 0.103, 19, pro ? -85 : -86.5],
  ]
  tube(pipe, route, 2.2, frost)
  tube(pipe, route, 0.875, roll.tint)
  return (length, on, color, exploded, time) => {
    const { angle, r } = roll.update(length, color)
    for (const wheel of wheels) wheel.rotation.x = (-angle * spoolRadius) / 10
    gears[0].rotation.z = -length / 6.4
    gears[1].rotation.z = length / 6.4 + Math.PI / 18
    led.emissiveIntensity = on ? 1.4 + 0.48 * Math.cos(5 * time) : 0.15
    line.mesh.visible = exploded < 0.45
    if (!line.mesh.visible) return
    // Upper tangent from the changing wind radius to the ceramic throat.
    roll.base.worldToLocal(mouth.getWorldPosition(d))
    const span = Math.hypot(d.y, d.z)
    const t = Math.atan2(d.z, d.y) - Math.acos(Math.min(1, r / span))
    a.set(26 * Math.sin(0.083 * angle), r * Math.cos(t), r * Math.sin(t))
    b.copy(a).lerp(d, 0.33)
    roll.base.localToWorld(a)
    parent.worldToLocal(a)
    roll.base.localToWorld(b)
    parent.worldToLocal(b)
    roll.base.localToWorld(d)
    parent.worldToLocal(d)
    c.copy(d)
    c.y += 15
    line.set(a, b, c, d)
  }
}

function collector(unit: T.Group, prefix: string, d: number) {
  const hub = part(
    unit,
    prefix + 'hub',
    '四合一集线器',
    '四路导管汇合。出口背面有接头和总线接口。',
    [0, 29, -d / 2],
    [0, -8, -73]
  )
  box(hub, [42, 26, 48], [0, 0, 33], graphite, 5)
  slab(hub, 54, 27, 4, 6, 0.75, [0, 2, -2], black, false)
  for (const s of sides) {
    box(hub, [12, 10, 5], [s * 15, -1, -5], rubber, 1.6)
    for (let k = 0; k < 6; k++)
      cyl(hub, 0.74, 1, [s * 15 + ((k % 3) - 1) * 3, Math.floor(k / 3) * 3 - 2, -7.52], warm, 'z', 8)
  }
  cyl(hub, 6, 12, [0, 16, -5], black, 'z')
  cyl(hub, 4.5, 3, [0, 16, -11], white, 'z')
  for (const x of [-13, -4, 4, 13]) cyl(hub, 3.7, 12, [x, -10, 55], white, 'z')
  return hub
}

function sleeved(parent: T.Group, points: V[], tint: T.Material) {
  tube(parent, points, 2.05, frost).renderOrder = 4
  return tube(parent, points, 0.875, tint)
}

function buffer(parent: T.Group, second: boolean, top: number, tint: T.Material) {
  const bridge = part(
    parent,
    'box-buffer',
    '耗材缓冲器',
    second
      ? '一条供料通道。两侧弹簧支承橙色滑块，后盖及检测板可在爆炸图查看。'
      : '一级送料器与打印头之间的缓冲环节。弹簧伸缩示意短时送料差。',
    [18, top - 106, second ? -218 : -209],
    [0, -32, -71]
  )
  slab(bridge, 115, 46, 6, 6, 1.4, [0, 0, 8.5], graphite, false)
  slab(bridge, 115, 46, 17, 6, 0.7, [0, 0, -3], graphite, false, [contour(105, 37, 4)])
  const rear = group(bridge, [0, 0, -1.5])
  rear.rotation.y = Math.PI
  const cap = part(rear, 'box-buffer-cap', '缓冲器后盖', '后盖固定检测板，保护送料通道。', [0, 0, 11.6], [0, 0, 58])
  const window = contour(second ? 33 : 76, 10, 3.6)
  for (const curve of window.curves) {
    if (curve instanceof T.EllipseCurve) curve.aY += 6
    if (curve instanceof T.LineCurve) {
      curve.v1.y += 6
      curve.v2.y += 6
    }
  }
  slab(cap, 107, 38, 3, 4, 0.6, [0, 0, 0], holder, false, [window])
  const board = part(
    rear,
    'box-buffer-sensor',
    '缓冲器检测板',
    '检测板与滑块相邻，接线和传感器布局为示意。',
    [0, -8, 7.7],
    [0, -24, 27]
  )
  box(board, [55, 14, 1.3], [0, 0, 0], black, 0.45)
  box(board, [18, 4.2, 2], [0, 2, 1.4], ceramic, 0.48)
  for (let k = 0; k < 12; k++) box(board, [0.45, 2, 0.55], [1.34 * (k - 5.5), 2, 2.55], warm)
  for (const x of [-19, 18]) {
    box(board, [6.7, 6.8, 1.2], [x, 0, 1.22], rubber, 0.3)
    for (let n = -2; n <= 2; n++) for (const s of sides) box(board, [1, 0.36, 0.42], [x + s * 3.65, n, 1.14], silver)
  }
  const slider = group(rear, [0, 6, 0])
  slider.name = 'box-buffer-carriage'
  const tintSlider = second ? orange : white
  box(slider, [38, 10.3, 6.9], [0, 0, 0], tintSlider, 1.72)
  box(slider, [30, 5.6, 1.1], [0, 0, 3.47], second ? warm : gray, 0.34)
  for (const x of [-7, 7]) box(slider, [9, 1.4, 0.8], [x, 0, 4], black, 0.24).rotation.z = -0.26
  for (const y of [-0.5, 12.5]) box(rear, [80, 1.7, 8], [0, y, 0], graphite, 0.3)
  const springs = (second ? sides : [1]).map((sign) => {
    const anchor = group(rear, [sign * 43, 6, 0])
    anchor.rotation.y = sign > 0 ? Math.PI : 0
    const turns = 8
    const points: V[] = Array.from({ length: turns * 12 + 1 }, (_, k) => [
      (24 * k) / (turns * 12),
      4.2 * Math.cos((k * Math.PI) / 6),
      4.2 * Math.sin((k * Math.PI) / 6),
    ])
    tube(anchor, points, 0.55, silver)
    return { anchor, sign }
  })
  const advance = movingStock(
    tube(
      bridge,
      [
        [67, 6, 0],
        [0, 6, 0],
        [-67, 6, 0],
      ],
      0.875,
      tint
    ),
    false,
    1
  )
  for (const s of sides) {
    cyl(rear, 5.6, 13, [s * 49.5, 6, 0], black, 'x')
    cyl(slider, 3.1, 4, [s * 20.5, 0, 0], tintSlider, 'x')
    for (const y of [-13, 13]) cyl(rear, 3.1, 16, [s * 46, y, 1.6], graphite, 'z')
  }
  for (const s of sides) {
    cyl(bridge, 5.9, 13, [s * 59, 6, 0], black, 'x')
    cyl(bridge, 3.8, 3, [s * 66, 6, 0], white, 'x')
    for (const y of [-13, 13]) fastener(cap, [s * 46, y, 1.55], 'z', 2.05)
  }
  return (f: Frame | undefined, t: number) => {
    advance(t)
    const pulse = f && f.slot < 4 && (f.phase === 'load' || f.phase === 'unload')
    const delta =
      !f || f.slot >= 4
        ? 0
        : pulse
        ? (f.phase === 'load' ? 1 : -1) * Math.sin(Math.PI * f.ratio) * 6
        : 2 * Math.tanh((f.feed ?? 0) / 5) * Math.sin((f.lengths[f.slot] ?? 0) / 7)
    slider.position.x = delta
    for (const { anchor, sign } of springs) anchor.scale.x = (24 - delta * sign) / 24
  }
}

function externalReel(root: T.Group, h2: boolean, kit: Kit): Drive {
  const sign = h2 ? -1 : 1,
    x = h2 ? -297 : 247,
    y = h2 ? 387 : 315,
    z = h2 ? -132 : -77
  const post = part(
    root,
    'box-external',
    '外挂料盘支架',
    '安装在机身侧后部，单独通向右喷嘴。',
    [x, y, z],
    [105 * sign, -12, -44]
  )
  const shaft = group(post, [-sign * 47, 0, 0])
  const finish = h2 ? gray : graphite
  cyl(shaft, 23, 18, [0, 0, 0], finish, 'x')
  cyl(shaft, 15, 88, [42 * sign, 0, 0], finish, 'x')
  cyl(shaft, 20, 4, [86 * sign, 0, 0], silver, 'x')
  box(shaft, [11, 30, 141], [0, 0, -63], finish, 5)
  box(shaft, [85, 30, 14], [-38 * sign, 0, -138], finish, 5)
  for (const y of [-8, 8]) fastener(shaft, [-64 * sign, y, -145], 'z', 3, true)
  for (const h of [-6, 6]) box(shaft, [0.9, 2.2, 94], [sign * 5.6, h, -68], black, 0.43)
  const roll = reel(post, 4, [0, 0, 0], [92 * sign, 0, 0], kit, true)
  const mouth = group(post, [0, 103, -79])
  box(mouth, [10, 55, 12], [-46 * sign, -23, -14], finish, 4).rotation.x = 0.29
  box(mouth, [9, 60, 14], [-46 * sign, -74, -29], finish, 4).rotation.x = 0.27
  box(mouth, [53, 11, 12], [-22 * sign, 0, 0], finish, 4)
  cyl(mouth, 6.9, 14, [0, 0, 0], rubber, 'z')
  cyl(mouth, 4.6, 3, [0, 0, 8], white, 'z')
  const strand = flex(post, 0.875, roll.tint, 18)
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(0, 103, -65)
  const line = part(
    root,
    'box-external-route',
    '外挂供料通道',
    h2 ? '接入机背上方的右喷嘴接口。' : '从侧架引向背面辅助挤出机，再进入右侧热端。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const start: V[] = [
    [x, y + 103, z - 84],
    [x, y + 103, z - 125],
  ]
  const remote: ReturnType<typeof movingStock>[] = []
  if (h2)
    sleeved(line, [...start, [-292, 527, -336], [-246, 574, -362], [-196, 594, -317], [-196, 594, -257]], roll.tint)
  else {
    const incoming = sleeved(
      line,
      [...start, [206, 358, -287], [98, 329, -301], [-95, 319, -281], [-132, 344, -234], [-132, 374, -220]],
      roll.tint
    )
    const through = tube(
      line,
      [
        [-132, 374, -220],
        [-132, 404, -220],
        [-132, 434, -220],
      ],
      0.875,
      roll.tint
    )
    const outgoing = sleeved(
      line,
      [
        [-132, 434, -220],
        [-132, 442, -215],
        [-132, 443, -192],
      ],
      roll.tint
    )
    remote.push(movingStock(incoming, true, 0), movingStock(through, true, 1), movingStock(outgoing, true, 2))
  }
  return (length, _on, color, exploded, _time, f, inside) => {
    if (!h2) {
      post.visible = !inside
      const t = feedFraction(f, f?.loadedByHead?.[1] ?? 4)
      for (const set of remote) set(t)
    }
    const { angle, r } = roll.update(length, color)
    const t = Math.atan2(-79, 103) + Math.acos(r / Math.hypot(103, 79))
    a.set(25 * Math.sin(angle * 0.083), r * Math.cos(t), r * Math.sin(t))
    b.copy(a).lerp(mouth.position, 0.45)
    strand.set(a, b, c, mouth.position)
    line.visible = strand.mesh.visible = (h2 || !inside) && exploded < 0.025
  }
}

function links(
  root: T.Group,
  unit: T.Group,
  prefix: string,
  d: number,
  h2: boolean,
  second: boolean,
  alternate: boolean,
  auxiliary: boolean
) {
  const rear = part(
    root,
    prefix + 'links',
    '总线与输料管',
    '总线连接机身和料箱。白色半透明 PTFE 管内可见选中耗材。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const tint = new T.MeshStandardMaterial({ color: 0xdddedf, roughness: 0.4 })
  const { x, y: top, z } = unit.position
  const out = z - d / 2
  let positionStock: ((frame: Frame | undefined, selected: number) => void) | undefined
  if (h2) {
    const targetY = alternate ? 552 : 594
    const points: V[] = auxiliary
      ? [
          [x, 45, out - 11],
          [x, 46, -239],
          [x + 28, 80, -326],
          [-351, 192, -381],
          [-281, 433, -378],
          [-227, 537, -341],
          [-196, targetY, -294],
          [-196, targetY, -257],
        ]
      : [
          [0, top + 45, out - 11],
          [0, top + 45, -316],
          [-56, top + 38, -398],
          [-155, targetY + 33, -396],
          [-196, targetY, -325],
          [-196, targetY, -257],
        ]
    sleeved(rear, points, tint)
    const bus: V[] = auxiliary
      ? [
          [x + 15, 28, out - 7],
          [x + 15, 28, -221],
          [-391, 19, -376],
          [-213, 35, -450],
          [-96, 277, -424],
          [-8, 568, -349],
          [-15, 654, out - 64],
          [-15, 654, -42 - d / 2 - 7],
        ]
      : [
          [15, top + 28, out - 6],
          [15, top + 28, -305],
          [17, 553, -341],
          [-34, 472, -347],
          [-78, 541, -310],
          [-78, 594, -257],
        ]
    tube(rear, bus, 3.1, wire)
  } else {
    const bz = second ? -218 : -209,
      y = top - 100
    const compress = buffer(root, second, top, tint)
    const incoming = sleeved(
      rear,
      [
        [0, top + 45, out - 11],
        [0, top + 45, -281],
        [84, top + 29, -321],
        [154, y + 48, -289],
        [131, y + 7, bz],
        [85, y, bz],
      ],
      tint
    )
    const outgoing = sleeved(
      rear,
      [
        [-49, y, bz],
        [-94, y + 1, bz - 6],
        [-113, y + 29, bz - 28],
        [-84, y + 64, bz - 35],
        [-80, second ? 452 : 431, bz - 16],
        [-80, second ? 452 : 431, second ? -192 : -186],
      ],
      tint
    )
    const supply = movingStock(incoming, false, 0)
    const deliver = movingStock(outgoing, false, 2)
    positionStock = (f, selected) => {
      const t = feedFraction(f, selected)
      supply(t)
      compress(f, t)
      deliver(t)
    }
    const port = second ? ([18, top - 48, -204] as V) : ([37, top - 134, -195] as V)
    cyl(rear, 6.7, 18, port, black, 'z')
    tube(
      rear,
      [[15, top + 28, out - 6], [15, top + 28, -249], [72, top - 68, -292], [53, port[1] - 32, -274], port],
      3.2,
      wire
    )
  }
  return { rear, tint, positionStock }
}

export function createBoxAMS(root: T.Group, id: string) {
  const h2 = id.startsWith('h2'),
    second = id === 'x2d' || id === 'p2s',
    pro = h2 || second
  const w = pro ? 372 : 368,
    d = pro ? 280 : 283
  const top = h2 ? 626 : second ? 478 : id === 'p1p' || id === 'p1s' ? 458 : 457
  const kit = windingKit()
  const drives: Drive[] = []
  const units = [0]
  if (id === 'h2c') units.push(1)
  const boxes = units.map((index) => {
    const aux = index === 1
    const prefix = 'box-' + (index + 1) + '-'
    const unit = part(
      root,
      prefix + 'ams',
      pro ? 'AMS 2 Pro' : 'AMS',
      aux ? '侧置四路供料箱，接左侧热端。' : '四个独立料槽共用一个 PTFE 出口。',
      aux ? [-465, 0, -35] : [0, top, h2 ? -42 : -29],
      aux ? [-68, 66, 0] : [0, h2 ? 224 : 184, 0]
    )
    if (id === 'p1p') {
      const feet = part(
        unit,
        prefix + 'feet',
        '料箱支撑条',
        '开放顶框采用两根横向支撑条承托四个橡胶脚。安装位置为示意。',
        [0, 0, 0],
        [0, -47, 0]
      )
      for (const sign of sides) {
        const dz = sign * (d / 2 - 34)
        box(feet, [365, 4.5, 25], [0, -2.25, dz], graphite, 1.6)
        for (const s of sides) fastener(feet, [s * 175, 0, dz], 'y', 2.18)
      }
    }
    const lid = casework(unit, prefix, pro, w, d)
    collector(unit, prefix, d)
    const path = links(root, unit, prefix, d, h2, second, id === 'h2d' || aux, aux)
    for (let i = 0; i < 4; ++i) drives.push(channel(unit, index * 4 + i, pro, kit))
    joinPlastics(unit)
    return { unit, lid, ...path }
  })
  if (id === 'h2d' || id === 'x2d') drives.push(externalReel(root, h2, kit))
  function update(f: Frame | undefined, colors: string[], exploded: number, lens: string) {
    const slot = f?.slot ?? 0
    const inside = ['model', 'bed', 'tip', 'tower', 'cut', 'waste', 'switcher', 'rack', 'bank'].includes(lens)
    for (const [i, assembly] of boxes.entries()) {
      assembly.unit.visible = !inside
      assembly.lid.rotation.x = lens === 'ams' || lens === 'loader' ? -1.42 : 0
      assembly.rear.visible = !inside && exploded < 0.025
      // An idle nozzle retains its spool. On H2C the top AMS feeds the
      // right channel, while the side-mounted unit feeds the left.
      const head = id === 'h2c' ? 1 - i : 0
      const selected = f?.loadedByHead?.[head] ?? slot
      const fed = selected >= 4 * i && selected < 4 * i + 4
      assembly.tint.visible = selected >= 0
      assembly.tint.color.set(fed ? colors[selected] ?? '#f2ece2' : '#aeb6be')
      assembly.positionStock?.(f, selected)
    }
    drives.forEach((drive, k) =>
      drive(f?.lengths[k] ?? 0, k === slot, colors[k] ?? '#e6e7e9', exploded, f?.time ?? 0, f, inside)
    )
  }
  update(undefined, [], 0, '')
  return { update }
}
