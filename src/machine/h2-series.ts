import * as T from 'three'
import type { Frame } from '../sim/motion'
import { profile } from '../sim/profiles'
import { box, cyl, fastener, group, mat, part } from './kit'
import { contour, plateMaterial, slab } from './chassis-detail'
import { energyChain } from './h3-chain'
import { joinPlastics } from './h3-ams-parts'
import {
  type H2,
  alloy,
  amber,
  bedY,
  brass,
  cabinet,
  charcoal,
  graphite,
  ink,
  paints,
  sides,
  silver,
  steel,
  tau,
} from './h2-cabinet'
import { printHead } from './h2-head'
import { stockPosition } from './h2-feed'

function thread() {
  const winding = Array.from({ length: 46 * 18 + 1 }, (_, i) => {
    const a = (tau * i) / 18
    return new T.Vector3(Math.cos(a) * 3.87, (i * 8) / 18, Math.sin(a) * 3.87)
  })
  return new T.TubeGeometry(new T.CatmullRomCurve3(winding), winding.length - 1, 0.53, 5)
}

function lift(root: T.Group, id: H2) {
  // Nozzle coordinates refer to the full plate, including single-tool edge strips.
  const width = profile(id).x
  const moving = group(root, [0, bedY, 0])
  const frame = part(
    moving,
    'h2-bed-main',
    'Z 轴热床支架',
    '前方两点、后方一点同步升降，打印平面相对于喷嘴逐层下降。',
    [0, 0, 0],
    [0, -32, 0]
  )
  const plate = part(
    frame,
    'h2-bed-plate',
    '纹理 PEI 弹簧钢板',
    '按该机型有效区域建模，板中心为打印坐标原点。',
    [0, 0, 0],
    [0, 72, 82]
  )
  const pei = typeof document !== 'undefined' ? plateMaterial() : mat('#b39768', 0.55, 0.44)
  const top = slab(plate, width, 320, 0.65, 5, 0.16, [0, -0.325, 0], pei)
  const { uv, position } = top.geometry.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + position.getX(i) / width, 0.5 - position.getZ(i) / 320)
  slab(plate, 99, 14, 0.65, 4, 0.14, [0, -0.36, 164], mat('#8e765a', 0.41, 0.57))
  const backing = part(frame, 'h2-bed-magnet', '磁性吸附层', '位于弹簧钢板与铝加热板之间。', [0, 0, 0], [0, 29, 29])
  slab(backing, width + 2, 322, 2.1, 5, 0.24, [0, -1.7, 0], ink)
  const heater = part(
    frame,
    'h2-bed-heater',
    '铝基加热板',
    '底面加热层与保温层通过角部螺钉定位。',
    [0, 0, 0],
    [0, 2, 0]
  )
  slab(heater, width + 3, 323, 6.2, 5, 0.6, [0, -5.9, 0], silver)
  slab(heater, width - 4, 316, 4, 6, 0.6, [0, -11, 0], graphite)
  slab(frame, width + 4, 326, 9, 7, 1.2, [0, -17.5, 0], charcoal, true, [contour(width - 32, 285, 9)])
  for (const s of sides) {
    for (const z of [-151, 151]) fastener(frame, [s * (width / 2 - 11), -22, z], 'y', 2.2, true)
    box(frame, [8, 9, 249], [s * 60, -17, 0], graphite, 0.7).rotation.y = s * 0.55
    box(frame, [8, 9, 249], [s * 60, -17, 0], graphite, 0.7).rotation.y = -s * 0.55
    box(frame, [15, 5.3, 14], [s * (width / 2 - 11), -3, -163], charcoal, 0.8)
    const marker = group(frame, [s * (width / 2 - 18), -0.2, 164])
    for (let k = 0; k < 7; k++) box(marker, [1 + (k % 3) * 0.36, 1.3, 7], [k * 2.2 - 6, 0, 0], k % 2 ? ink : alloy)
  }
  box(frame, [width + 3, 13, 10], [0, -12, 165], graphite, 1.2)
  box(frame, [47, 2.2, 1.8], [width / 2 - 34, -12, 170], new T.MeshBasicMaterial({ color: 0x72e3cb }), 0.3)
  const positions = [
    [-189, 191],
    [189, 191],
    [-39, -181],
  ]
  const screwThread = thread()
  const turns = positions.map(([x, z], i) => {
    const support = part(
      root,
      'h2-bed-z-' + i,
      ['左前', '右前', '后侧'][i] + ' Z 轴丝杆',
      '螺母随床架升降，平行导杆限制横向偏摆。',
      [x, 0, z],
      [(i === 0 ? -1 : i === 1 ? 1 : 0) * 79, 0, z > 0 ? 95 : -95]
    )
    const spindle = group(support)
    cyl(spindle, 3.9, 372, [0, 219, 0], steel)
    for (const s of sides) {
      const helix = new T.Mesh(screwThread, silver)
      helix.position.y = 34
      helix.rotation.y = (s * Math.PI) / 2
      spindle.add(helix)
    }
    const dx = i === 2 ? -17 : Math.sign(x) * 17
    cyl(support, 5.3, 365, [dx, 220, 0], steel)
    for (const y of [36, 399]) {
      box(support, [38, 10, 26], [dx / 2, y, 0], charcoal, 1.7)
      cyl(support, 7, 12, [0, y, 0], alloy)
      fastener(support, [dx, y + 5, 0], 'y', 2)
    }
    const nut = part(
      frame,
      'h2-bed-guide-' + i,
      '升降螺母座 ' + (i + 1),
      '铜螺母与直线轴承共同约束床架。',
      [x, -16, z],
      [dx * 1.6, -21, z > 0 ? 46 : -46]
    )
    box(nut, [39, 12, 21], [dx / 2, 0, 0], graphite, 1.7)
    box(nut, [24, 9, 43], [0, -1, z > 0 ? -20 : 20], charcoal, 1.5)
    if (i < 2) box(nut, [48, 9, 14], [-Math.sign(x) * 17, -1, -35], charcoal, 0.83)
    cyl(nut, 6.3, 20, [0, 0, 0], brass)
    cyl(nut, 8.7, 17, [dx, 0, 0], alloy)
    return spindle
  })
  return (z: number) => {
    moving.position.y = bedY - z
    for (const shaft of turns) shaft.rotation.y = (-z * tau) / 8
  }
}

function axes(root: T.Group, moving: T.Group) {
  const bridge = part(
    moving,
    'h2-xy-rail',
    'X 轴直线导轨',
    '水平铝梁前方为单条滚动导轨，双层同步带分列上下。',
    [0, 0, 0],
    [0, 44, -95]
  )
  box(bridge, [424, 50, 10], [0, 71, -45], graphite, 1.25)
  box(bridge, [424, 14, 9], [0, 71, -36.5], steel, 0.76)
  for (const s of sides) box(bridge, [423, 1.4, 1.1], [0, 71 + s * 5.6, -32.2], silver)
  for (let x = -198; x <= 198; x += 22) fastener(bridge, [x, 71, -32], 'z', 2.13, false, 7, true)
  const belt = part(
    moving,
    'h2-xy-belt',
    '双层同步带',
    '两组齿形带绕过左右滑座，通过工具头的上下夹持点。',
    [0, 0, 0],
    [0, 85, -81]
  )
  const teeth = group(belt)
  for (const h of [51, 91]) {
    box(belt, [420, 8, 1.4], [0, h, -31], ink)
    box(belt, [420, 8, 1.5], [0, h, -49], ink)
    for (let x = -209; x <= 209; x += 2) box(teeth, [0.91, 7.9, 0.49], [x, h, -30.08], charcoal)
  }
  const wheels = sides.map((s) => {
    const name = s === 1 ? 'right' : 'left'
    const rail = part(
      root,
      'h2-xy-y-' + name,
      (s === 1 ? '右' : '左') + '侧 Y 向导杆',
      '横梁端部轴套沿整根纵向导杆往复。',
      [211 * s, bedY + 71, -19],
      [s * 72, 51, -33]
    )
    cyl(rail, 5.85, 454, [0, 0, 0], steel, 'z')
    box(rail, [16, 69, 442], [19 * s, 0, 0], charcoal, 2)
    for (let j = 0; j < 8; j++)
      box(rail, [4, 49, 8], [s * 10, 0, -175 + 50 * j], graphite, 0.76).rotation.x = j % 2 ? 0.61 : -0.61
    for (const tip of sides) {
      box(rail, [20, 23, 12], [0, 0, tip === -1 ? -228 : 225], graphite, 1)
      fastener(rail, [s * 6, 6, tip === -1 ? -234 : 231], 'z', 1.5, tip < 0)
    }
    const saddle = part(
      moving,
      'h2-xy-block-' + name,
      (s === 1 ? '右' : '左') + '横梁端座',
      '端部导向轮、轴承和带夹。',
      [211 * s, 71, -40],
      [s * 60, 80, -85]
    )
    box(saddle, [17, 65, 25], [0, 0, 0], graphite, 1.2)
    cyl(saddle, 8.5, 27, [0, 0, 0], alloy, 'z')
    const hub = group(saddle)
    for (const h of [-20, 20]) {
      cyl(hub, 8.5, 9, [0, h, 0], ink)
      for (const d of [-5, 5]) cyl(hub, 9.3, 1, [0, h + d, 0], steel)
      cyl(hub, 1.3, 12, [4, h, 3], charcoal)
      fastener(saddle, [0, h, 13], 'z', 2.1)
    }
    const motor = part(
      root,
      'h2-xy-motor-' + name,
      'CoreXY 电机 ' + (s === 1 ? 'B' : 'A'),
      '左右电机转角按两轴位移之和与差计算。',
      [s * 227.5, bedY + 71 + s * 20, -204],
      [s * 70, 110, -117]
    )
    // The travelling beam reaches Z=-230 at the purge station.
    // Outboard motor shafts leave the rear traverse free.
    const shoulder = 42 - s * 20
    box(motor, [29, 32, 32], [0, shoulder + 16, 0], charcoal, 2.4)
    for (const y of [0, 32]) box(motor, [29, 3, 33], [0, shoulder + y, 0], silver, 1.2)
    for (const sign of sides) for (const dz of [-12, 12]) fastener(motor, [11 * sign, shoulder + 33.5, dz], 'y', 2.3)
    const spindle = group(motor)
    cyl(spindle, 8, 9, [0, 0, 0], ink)
    cyl(spindle, 3.3, shoulder + 6, [0, shoulder / 2 - 3, 0], steel)
    cyl(spindle, 1, 1, [5.8, -4.4, 0], silver)
    box(motor, [1.4, 8, 388], [-8 * s, 0, 194], ink)
    cyl(motor, 8.6, 10, [-16.5 * s, 0, 388], graphite)
    return { hub, spindle }
  })
  return (x: number, y: number) => {
    teeth.position.x = x % 2
    for (const [i, { hub, spindle }] of wheels.entries()) {
      const distance = x + sides[i] * y
      hub.rotation.y = distance / 8.5
      spindle.rotation.y = -distance / 8
    }
  }
}

function services(root: T.Group, id: H2) {
  const { waste, toggler } = profile(id)
  const climate = part(
    root,
    'h2-body-climate',
    '辅助冷却与后部滤网',
    '左壁辅助风道和后壁过滤器。机身左前部配有舱内观察镜头。',
    [0, 0, 0],
    [0, 0, -86]
  )
  box(climate, [157, 348, 28], [113, 211, -227], ink, 3)
  for (let i = 0; i < 28; i++) box(climate, [2.9, 338, 12], [40 + i * 5.4, 212, -210], graphite, 0.52)
  for (const y of [54, 149, 244, 339]) box(climate, [156, 2, 4], [113, y, -205], charcoal, 0.48)
  box(climate, [31, 286, 259], [-220, 219, 4], charcoal, 4)
  box(climate, [33, 19, 250], [-216, 353, 8], graphite, 1.28)
  for (let j = 0; j < 25; j++) box(climate, [1, 10, 6], [-199.3, 353, -106 + j * 9.35], ink, 0.33)
  const cam = group(climate, [-198, 394, 218])
  cam.rotation.y = 2.4
  box(cam, [23, 20, 20], [0, 0, 0], charcoal, 2)
  cyl(cam, 7.3, 8, [0, 0, 11], silver, 'z')
  cyl(cam, 5.1, 8.4, [0, 0, 11], mat('#1a2d48', 0.53, 0.12), 'z')
  const purge = part(
    root,
    'h2-waste-chute',
    '后置排废口',
    '刮下的废料从导槽排向机身后方。入口和偏转角按照片估算。',
    [waste[0], bedY, -waste[1]],
    [0, -15, -147]
  )
  const cover = group(purge)
  slab(cover, 46, 32, 11, 3, 0.67, [0, -9, 0], charcoal, true, [contour(37, 23, 2.1)])
  const flap = part(
    purge,
    'h2-waste-flap',
    '排废翻板',
    '从背面横轴向下打开。挤出时托住废料，清料时废料从翻板前缘滑入导槽。',
    [0, -8, -10],
    [42, 17, 0]
  )
  box(flap, [33, 2, 20], [0, 0, 10], alloy, 0.35)
  cyl(flap, 1.6, 38, [0, 0, 0], steel, 'x')
  const exitLip = group(purge)
  for (const s of sides) {
    box(cover, [3, 30, 33], [20 * s, -22, 0], graphite, 0.61)
    box(purge, [3.64, 11.12, 8.1], [21.2 * s, -8.26, -9.77], charcoal, 0.66)
    cyl(purge, 2.38, 5.47, [21.2 * s, -8, -10], silver, 'x')
    fastener(purge, [24 * s, -8, -10], 'x', 1.7, s < 0)
  }
  // External return spring and the crank share the flap's pivot axis.
  const rotor = group(flap, [24.9, 0, 0])
  box(rotor, [2.55, 3.68, 13.85], [0, 0, 5.31], alloy, 0.48)
  cyl(rotor, 2.56, 3, [0, 0, 11.7], graphite, 'x')
  const torsion = new T.Mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        Array.from(
          { length: 98 },
          (_, j) =>
            new T.Vector3(
              -25.1 + j * 0.063,
              -8 + 3.26 * Math.cos((tau * j) / 12),
              -10 + 3.26 * Math.sin((tau * j) / 12)
            )
        )
      ),
      147,
      0.31,
      7,
      false
    ),
    steel
  )
  purge.add(torsion)
  box(cover, [44, 34, 2], [0, -19, 15], charcoal, 0.6)
  box(purge, [44, 34, 2], [0, -19, -15], charcoal, 0.6)
  // Cant the first run towards the back before crossing the rear lead
  // screw. Each successive ring is the XZ section at a lower elevation.
  const channel = new T.BufferGeometry()
  const path = [
    [0, -36, 0, 16],
    [0, -53, -30, 14],
    [-5, -64, -43, 11],
    [-88, -137, -46, 11],
    [-108, -155, -53, 11],
  ]
  const vertices = path.flatMap(([x, y, z, r]) => [
    x - 20,
    y,
    z - r,
    x + 20,
    y,
    z - r,
    x + 20,
    y,
    z + r,
    x - 20,
    y,
    z + r,
  ])
  const indices = []
  for (let i = 0; i < path.length - 1; i++)
    for (let j = 0; j < 4; j++) {
      const a = i * 4 + j,
        b = i * 4 + ((j + 1) % 4)
      indices.push(a, a + 4, b, b, a + 4, b + 4)
    }
  channel.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  channel.setIndex(indices)
  const metal = graphite.clone()
  metal.side = T.DoubleSide
  const chute = channel.toNonIndexed()
  chute.computeVertexNormals()
  const sleeve = new T.Mesh(chute, metal)
  sleeve.castShadow = sleeve.receiveShadow = true
  exitLip.add(sleeve)
  // Fixed housings and inspection fasteners above the rear filter.
  box(climate, [401, 33, 20], [0, 414, -232], charcoal, 1.4)
  for (let x = -168; x <= 168; x += 56) {
    fastener(climate, [x, 414, -221.6], 'z', 2)
    for (const s of sides) box(climate, [22, 3, 1.1], [x + s * 13, 414, -221.7], graphite, 0.45).rotation.z = s * 0.8
  }
  for (const x of [-46, -15, 16]) {
    box(climate, [5, 315, 9], [x, 191, -211], charcoal, 0.8)
  }
  const brush = part(
    purge,
    'h2-waste-brush',
    '喷嘴清洁器',
    'V 形导入口与刮料片装在排废口前缘，右侧有橙色硅胶清洁垫。实际清洁路径取决于机型固件。',
    [0, 0, 17],
    [-49, 3, 18]
  )
  const pad = part(
    brush,
    'h2-waste-pad',
    '喷嘴擦拭垫',
    '软质橙色硅胶件以两个内侧卡耳固定，外侧为平面。',
    [15.72, -3.31, 0.9],
    [19, 11, 12]
  )
  box(pad, [14.1, 5.47, 9.48], [0, 0, 0], amber, 0.61)
  box(pad, [13.5, 5.82, 2.44], [0, -2.7, 4.33], amber, 0.62)
  for (const s of sides) box(pad, [3.3, 4.66, 4.5], [s * 3.33, -3.27, -0.71], amber, 0.42)
  box(brush, [52, 7, 11], [0, -10.47, 0.12], graphite, 0.69)
  box(brush, [16, 7.9, 9.5], [15.7, -9.3, 0.78], charcoal, 0.74)
  for (const x of [-19.6, 20.1]) {
    box(purge, [10.2, 8.4, 14.2], [x, -6.36, -16.3], graphite, 0.66)
    fastener(purge, [x, -2.1, -18.6], 'y', 1.72)
  }
  box(purge, [53, 14.26, 22.8], [0, -10.4, -26], charcoal, 1.34)
  const fingers: T.Group[][] = []
  const spacing = id === 'h2s' ? [0] : [0, -16]
  for (const x of spacing) {
    box(brush, [15.1, 4.54, 11.7], [x, -5.5, -0.64], charcoal, 0.62)
    box(brush, [13.59, 2.31, 10.13], [x, -3.52, 0.66], silver, 0.33)
    fastener(brush, [x, -2.18, 3.8], 'y', 1.6)
    fingers.push(
      sides.map((s) => {
        const lip = group(brush, [x + 4.25 * s, -3, -5])
        lip.name = 'h2-waste-lip-' + x + '-' + s
        box(lip, [2.55, 2.32, 8.4], [0, 0, 3.6], steel, 0.31)
        box(lip, [1.78, 3.6, 9.58], [0, 1.55, 3.99], ink, 0.6)
        for (let j = 0; j < 4; j++) box(lip, [1, 1.54, 0.81], [-s * 0.86, 2.5, 0.83 + 1.46 * j], charcoal, 0.25)
        return lip
      })
    )
  }
  // Keep the material on its mesh through lens changes so that the
  // application's traversal can always dispose every uploaded material.
  const clearCase = (body: T.Group) => {
    const local: T.MeshStandardMaterial[] = []
    body.traverse((m) => {
      if (m instanceof T.Mesh && m.material instanceof T.MeshStandardMaterial) {
        m.userData.dynamic = true
        m.material = m.material.clone()
        local.push(m.material)
      }
    })
    return (view: boolean) => {
      for (const surface of local) {
        if (surface.transparent === view) continue
        surface.transparent = view
        surface.opacity = view ? 0.13 : 1
        surface.depthWrite = !view
        surface.needsUpdate = true
      }
    }
  }
  const caseView = clearCase(cover)
  const chuteView = clearCase(exitLip)
  const triggers = part(
    root,
    'h2-tool-stops',
    '切料碰桩',
    '切料时工具头移动至侧壁，由固定碰桩推动切料臂。',
    [0, 0, 0],
    [0, 0, 105]
  )
  for (const s of id === 'h2s' ? [-1] : sides) {
    box(triggers, [41, 14, 16], [203 * s, bedY + 72, 149], charcoal, 1.3)
    cyl(triggers, 5, 17, [182 * s, bedY + 72, 149], steel)
    cyl(triggers, 6, 10, [182 * s, bedY + 72, 149], graphite)
  }
  if (id !== 'h2s') {
    const station = part(
      root,
      'h2-tool-toggle',
      '后侧切换位',
      '双喷嘴切换停靠点，联动挡料片和升降轨的位置按结构示意。',
      [toggler[0], bedY, -toggler[1]],
      [55, -20, -100]
    )
    box(station, [47, 16, 24], [0, -14, -6], graphite, 2)
    box(station, [47, 14, 35], [0, -15, -33], charcoal, 1.15)
    box(station, [40, 8, 7], [0, -6, 2], ink, 0.8)
    for (const s of sides) cyl(station, 3.2, 7, [12.5 * s, -5, 2], silver)
  }
  return (f: Frame, lens: string) => {
    caseView(lens === 'waste')
    chuteView(lens === 'waste')
    const contact =
      f.phase === 'eject' || f.phase === 'brush'
        ? 1 - T.MathUtils.smoothstep(Math.abs(waste[1] - 17 - f.y), 0.6, 5.7)
        : 0
    for (const [index, pair] of fingers.entries()) {
      const spread = contact * (1 - T.MathUtils.smoothstep(Math.abs(f.x - waste[0] - spacing[index]), 0.7, 4.7))
      for (const [j, lip] of pair.entries()) lip.rotation.y = -sides[j] * (0.44 - 0.157 * spread)
    }
    // The coil uses the same angle relative to this pivot in rearTrack.
    const lift =
      f.phase === 'eject' && f.speed === 0 ? T.MathUtils.smoothstep(f.ratio, 0.12, 0.71) : f.phase === 'purge' ? 0 : 1
    flap.rotation.x = 1.18 * lift
  }
}

// Shared PTFE and core topology. Only the Frenet-like frames and their
// rings change with XY, so repeated scrubbing never allocates GPU buffers.
function feedTube(node: T.Group) {
  const points = Array.from({ length: 9 }, () => new T.Vector3())
  const route = new T.CatmullRomCurve3(points)
  const tint = new T.MeshStandardMaterial({
    color: 0xf4f7fb,
    transparent: true,
    opacity: 0.49,
    depthWrite: false,
    roughness: 0.49,
  })
  const core = new T.MeshStandardMaterial({ color: 0xf8a32a, roughness: 0.65 })
  const rings = 64,
    facets = 9
  const surfaces = [2.09, 0.875].map((r, i) => {
    const geo = new T.BufferGeometry()
    const pos = new T.BufferAttribute(new Float32Array((rings + 1) * facets * 3), 3).setUsage(T.DynamicDrawUsage)
    const normals = new T.BufferAttribute(new Float32Array(pos.array.length), 3).setUsage(T.DynamicDrawUsage)
    const faces = []
    for (let a = 0; a < rings; a++)
      for (let b = 0; b < facets; b++) {
        const u = a * facets + b,
          v = a * facets + ((b + 1) % facets)
        faces.push(u, v, u + facets, u + facets, v, v + facets)
      }
    geo.setAttribute('position', pos)
    geo.setAttribute('normal', normals)
    geo.setIndex(faces)
    const strip = new T.Mesh(geo, i === 0 ? tint : core)
    strip.userData.dynamic = true
    strip.frustumCulled = false
    node.add(strip)
    return { r, pos, normals, geo }
  })
  const origin = new T.Vector3(),
    heading = new T.Vector3(),
    up = new T.Vector3(),
    bin = new T.Vector3(),
    v = new T.Vector3()
  const previous = new T.Vector3()
  const pathLengths = new Float64Array(rings + 1)
  return (end: T.Vector3, upper: boolean, color: string, fill: number) => {
    core.color.set(color)
    const y = upper ? 594 : 552,
      bufferY = upper ? 586 : 557,
      rise = upper ? 606 : 586
    points[0].set(-196, y, -257)
    points[1].set(-196, y, -233)
    points[2].set(-127, bufferY, -224)
    points[3].set(-12, bufferY, -224)
    points[7].set(
      upper ? Math.min(end.x + 12, 171) : end.x,
      upper ? 591 : 562,
      upper ? Math.max(-188, end.z + 8) : end.z + 14
    )
    points[8].copy(end)
    // The upper PTFE arches towards the right wall. The lower route
    // turns to the left of the descending branch of the upper route.
    // Both curves store surplus length forward of their rear anchors.
    let low = -20,
      high = 560
    for (let pass = 0; pass < 15; pass++) {
      const b = (low + high) / 2
      const far = -12 + 0.48 * (end.x + 12) + b
      const bend = Math.min(upper ? 187 : Math.min(145, end.x + 3), far)
      const excess = far - bend
      const reach = Math.min(196, -224 + 0.58 * (end.z + 224) + excess * 0.86)
      const sweep = Math.min(188, -224 + 0.9 * (end.z + 224) + excess * 0.98)
      points[4].set(
        upper ? Math.max(18, bend * 0.7) : Math.max(-207, bend * 0.98 - Math.max(0, -end.x - 80) * 0.001 * excess),
        rise,
        upper ? -204 + 0.12 * (end.z + 224) + excess * 0.08 : -193
      )
      // Carry the lower run almost to the front of its loop before it
      // returns. Pull back near the right wall to clear the upper coupling.
      const shoulder = sweep - 10 - 4 * Math.max(0, end.x - 55)
      points[5].set(bend, rise, upper ? reach : Math.max(reach, end.z + 33, shoulder))
      points[6].set(
        upper ? end.x * 0.84 + bend * 0.16 - 0.29 * excess : Math.max(-197, end.x * 0.84 + bend * 0.16 - 0.38 * excess),
        rise - 3,
        upper ? sweep : Math.max(sweep, end.z + 43)
      )
      previous.copy(points[0])
      let length = 0
      for (let j = 1; j <= rings; j++) {
        route.getPoint(j / rings, origin)
        length += origin.distanceTo(previous)
        if (pass === 14) pathLengths[j] = length
        previous.copy(origin)
      }
      if (length < (upper ? 853 : 900)) low = b
      else high = b
    }
    // The feed animation occupies a fraction of the PTFE's arc length.
    // Interpolate the leading ring when a seek ends between two rings.
    const filled = pathLengths[rings] * T.MathUtils.clamp(fill, 0, 1)
    let last = 0
    while (last < rings && pathLengths[last] < filled) last++
    const weight = last > 0 ? (filled - pathLengths[last - 1]) / (pathLengths[last] - pathLengths[last - 1] || 1) : 0
    surfaces[1].geo.setDrawRange(0, last * facets * 6)
    up.set(0, 1, 0)
    for (let i = 0; i <= rings; i++) {
      route.getPoint(i / rings, origin)
      route.getTangent(i / rings, heading)
      bin.crossVectors(heading, up).normalize()
      up.crossVectors(bin, heading).normalize()
      for (let j = 0; j < facets; j++) {
        const index = i * facets + j
        v.copy(up)
          .multiplyScalar(Math.cos((j * tau) / facets))
          .addScaledVector(bin, Math.sin((j * tau) / facets))
        for (const { r, pos, normals } of surfaces) {
          if (i === last && i > 0 && weight < 1 && pos === surfaces[1].pos) {
            pos.setXYZ(
              index,
              T.MathUtils.lerp(pos.getX(index - facets), origin.x + r * v.x, weight),
              T.MathUtils.lerp(pos.getY(index - facets), origin.y + r * v.y, weight),
              T.MathUtils.lerp(pos.getZ(index - facets), origin.z + r * v.z, weight)
            )
          } else pos.setXYZ(index, origin.x + r * v.x, origin.y + r * v.y, origin.z + r * v.z)
          normals.setXYZ(index, v.x, v.y, v.z)
        }
      }
    }
    for (const { pos, normals, geo } of surfaces) {
      pos.needsUpdate = normals.needsUpdate = true
      geo.boundingSphere = null
    }
  }
}

function hoses(root: T.Group, id: H2) {
  const feeds = (id === 'h2s' ? [1] : sides).map((s) => {
    const upper = s > 0
    const bufferY = upper ? 586 : 557
    const buffer = part(
      root,
      'h2-feed-' + (upper ? 'upper' : 'lower'),
      (upper ? '上' : '下') + '进料缓冲器',
      '后板入口、摆动缓冲块和随动 PTFE 导管。管内色芯对应当前通道。',
      [0, 0, 0],
      [0, upper ? 112 : 90, -72]
    )
    box(buffer, [88, 28, 24], [-58, bufferY, -229], graphite, 2)
    box(buffer, [71, 15, 2], [-59, bufferY, -216], ink, 0.83)
    const spring = group(buffer, [-59, bufferY, -214])
    box(spring, [36, 9, 5], [0, 0, 0], amber, 0.84)
    for (const dx of [-12, -5, 2, 9]) box(spring, [1, 7, 0.65], [dx, 0, 2.63], brass, 0.15).rotation.z = -0.5
    cyl(buffer, 4.3, 12, [-12, bufferY, -224], alloy, 'x')
    const socket = root.getObjectByName('h2-tool-feed-' + (upper && id !== 'h2s' ? 'right' : 'left'))
    if (!socket) throw Error('缺少进料口')
    const at = new T.Vector3()
    const draw = feedTube(buffer)
    return (f: Frame, colors: string[]) => {
      const right = upper && id !== 'h2s'
      const { live, slot, fill } = stockPosition(f, id, right)
      spring.position.x = -59 + Math.min(6, Math.max(-6, f.feed * 0.38)) * Number(live)
      socket.localToWorld(at.set(0, 112, 0))
      buffer.worldToLocal(at)
      draw(at, upper, colors[slot] ?? '#aeb6be', fill)
    }
  })
  return (f: Frame, colors: string[]) => {
    for (const feed of feeds) feed(f, colors)
  }
}

export function createH2Series(root: T.Group, id: H2) {
  const printer = group(root)
  const enclosure = cabinet(printer, id)
  const moveBed = lift(printer, id)
  const moving = group(printer, [0, bedY, 0]),
    carriage = group(moving)
  const gantry = group(printer)
  const setDrive = axes(gantry, moving)
  const head = printHead(printer, carriage, id)
  const feed = hoses(printer, id)
  const clear = services(printer, id)
  // The H2 harness also runs from the rear centre to a swivel on the
  // carriage. Reuse the fixed-pitch links and their two-end solver.
  const harness = group(printer, [0, bedY - 385 - 12, 0])
  const bend = energyChain(harness)
  const chain = harness.children[0]
  chain.name = chain.userData.part.id = 'h2-xy-chain'
  joinPlastics(printer, paints)
  return {
    bedY,
    update(f: Frame, colors: string[], exploded: number, lens: string) {
      enclosure(f, exploded, lens)
      moving.position.z = -f.y
      const t = f.phase === 'switch' ? T.MathUtils.clamp(f.switchRatio, 0, 1) : 1
      const right = id === 'h2s' ? 0 : f.attached === 1 ? t : 1 - t
      const compensation = id === 'h2s' ? 0 : (1 - right) * 5
      // Render in the active nozzle's reference plane. The real dual
      // machine compensates at the bed, so apply the inverse transform to
      // the guide system while leaving the deposited layers at 405 - z.
      moving.position.y = bedY + compensation
      gantry.position.y = compensation
      harness.position.y = bedY - 385 - 12 + compensation
      const x = head(f, colors, lens, right)
      setDrive(x, f.y)
      moveBed(f.z)
      bend(x, -f.y)
      feed(f, colors)
      clear(f, lens)
    },
  }
}
