import * as THREE from 'three'
import { box, cyl, group, label, mat, part, screw, tube } from './kit'
import { guide } from './a-series-feeding'
import { flex, spur } from './head'
import type { Frame } from '../sim/motion'

const shell = mat('#edeff1', 0.04, 0.43)
const stem = mat('#494d54', 0.14, 0.48)
const graphite = mat('#272933', 0.16, 0.56)
const steel = mat('#a9b4bd', 0.78, 0.31)
const orange = mat('#ffba24', 0.15, 0.39)
const tau = 2 * Math.PI
const slope = Math.atan2(59, 98)
const span = Math.hypot(59, 98)

/** Extrude a profile drawn in the YZ plane along X. */
function profile(
  parent: THREE.Group,
  shape: THREE.Shape,
  width: number,
  x: number,
  bevel: number,
  material: THREE.Material,
) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - 2 * bevel,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 18,
  })
  geo.translate(0, 0, -width / 2 + bevel)
  geo.rotateY(-Math.PI / 2)
  const mesh = new THREE.Mesh(geo, material)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.position.x = x
  parent.add(mesh)
  return mesh
}

function createStand(ams: THREE.Group, axis: THREE.Group) {
  const base = part(
    ams,
    'ams-base',
    'AMS lite 底座',
    '前叉支脚与倾斜立柱承托供料器。底面的胶垫提供摩擦力。',
    [0, 0, 0],
    [0, 0, -50],
  )
  const leg = new THREE.Shape()
  leg.moveTo(-99, 6)
  leg.lineTo(-30, 122)
  leg.lineTo(-9, 104)
  leg.lineTo(-52, 26)
  leg.quadraticCurveTo(-57, 15, -38, 14)
  leg.lineTo(-35, 6)
  leg.closePath()
  profile(base, leg, 35, 0, 4.5, stem)
  for (const side of [-1, 1]) {
    const p = group(base, [side * 6, 0, -83])
    p.rotation.y = side * 0.4
    const foot = new THREE.Shape()
    foot.moveTo(-9, 5.5)
    foot.lineTo(221, 5.5)
    foot.quadraticCurveTo(228, 6, 220, 12)
    foot.lineTo(35, 21)
    foot.quadraticCurveTo(9, 27, -9, 5.5)
    profile(p, foot, 21, 0, 3.4, stem)
    for (const z of [2, 214]) cyl(p, 9, 2.4, [0, 1.2, z], graphite, 'y')
    label(base, 'Bambu Lab   AMS lite', [17.66 * side, 66, -50], 91, 8.4, '#b6bac0').rotation.set(
      slope,
      (side * Math.PI) / 2,
      (side * Math.PI) / 2,
      'XYZ',
    )
  }
  // Trussed saddle between the leg and the white enclosure.
  const saddle = group(base, [0, 180, 0])
  saddle.rotation.x = slope
  for (const side of [-1, 1]) {
    const x = side * 12
    box(saddle, [7, 6, 130], [x, -80, 0], stem, 2.1)
    box(saddle, [7, 6, 76], [x, -52, 0], stem, 2.1)
    for (let i = 0; i < 6; i++) {
      const z = 20 * (i - 2.5)
      box(saddle, [6, 33, 6], [x, -66, z], stem, 1.8).rotation.x = (i % 2 ? 1 : -1) * 0.64
    }
    for (const z of [-31, 31]) screw(saddle, [side * 15.7, -54, z], 'x', 2.4)
  }
  const spine = part(
    axis,
    'ams-spine',
    'AMS lite 主体',
    '前低后高的双轴布局可容纳四卷材料，线盘卡座与送料器分别固定在两侧。',
    [0, 0, 0],
    [0, 34, 0],
  )
  const panel = new THREE.Shape()
  panel.moveTo(-span, 54)
  panel.lineTo(span, 54)
  panel.absarc(span, 0, 54, Math.PI / 2, -Math.PI / 2, true)
  panel.lineTo(77, -54)
  panel.quadraticCurveTo(65, -54, 58, -49)
  panel.lineTo(42, -42)
  panel.lineTo(-42, -42)
  panel.lineTo(-58, -49)
  panel.quadraticCurveTo(-65, -54, -77, -54)
  panel.lineTo(-span, -54)
  panel.absarc(-span, 0, 54, -Math.PI / 2, Math.PI / 2, true)
  panel.closePath()
  profile(spine, panel, 34, 0, 6, shell)
  for (const z of [-95, 95])
    label(spine, z > 0 ? '2 | 3' : '1 | 4', [0, 60.25, z], 24, 8, '#585d61').rotation.x = -Math.PI / 2
  for (const s of [-1, 1]) {
    for (const z of [-span, span]) {
      cyl(spine, 32, 3, [s * 18, 0, z], shell, 'x', 48)
      cyl(spine, 27.5, 1, [s * 19.6, 0, z], graphite, 'x', 48)
      cyl(spine, 8.5, 75, [s * 55, 0, z], steel, 'x')
      for (const y of [-42, 42]) screw(spine, [s * 17.2, y, z * 0.78], 'x', 2)
    }
  }
  cyl(spine, 16, 75, [0, 86, 0], shell)
  cyl(spine, 13, 1.3, [0, 124, 0], '#d9dde1')
  cyl(spine, 9.5, 66, [0, 104, 0], shell, 'x')
  for (const s of [-1, 1]) box(spine, [5, 0.7, 10], [s * 3, 124.9, 0], '#b9bfc4', 0.3)
  return spine
}

function charger(assembly: THREE.Group, sign: number, i: number) {
  const socket = part(
    assembly,
    'ams-holder-' + i,
    '旋转料架 ' + i,
    '三片弹簧卡爪支撑线盘内圈，转轴随线盘一起转动。',
    [0, 0, 0],
    [sign * 54, 0, 0],
  )
  const hub = group(socket)
  cyl(hub, 25.5, 5, [sign * 22, 0, 0], shell, 'x')
  cyl(hub, 17, 78, [sign * 60, 0, 0], shell, 'x')
  cyl(hub, 15, 7, [sign * 99, 0, 0], mat('#c5c8cd'), 'x')
  cyl(hub, 13.3, 2, [sign * 103, 0, 0], stem, 'x')
  cyl(hub, 10.5, 1, [sign * 104, 0, 0], mat('#41454d'), 'x')
  for (let k = 0; k < 3; k++) {
    const angle = (k * tau) / 3 + Math.PI / 2
    const pad = group(hub)
    pad.rotation.x = angle
    box(pad, [61, 5.3, 14], [sign * 54, 24.5, 0], shell, 2.1).rotation.z = -sign * 0.04
    box(pad, [19, 5.2, 14], [sign * 91, 19, 0], shell, 2.2).rotation.z = -sign * 0.48
    box(pad, [17, 6, 8], [sign * 36, 20, 0], graphite, 1.4)
    box(pad, [9.5, 1.2, 8], [sign * 34, 27, 0], stem, 0.54)
    box(pad, [13, 5, 8], [sign * 72, 19, 0], steel, 1.3)
  }
  return hub
}

/** Repeated holes, bevel highlights and two reference scales on the side flanges.
 * Map the relief once so each new reel costs only a pair of disc meshes. */
export function flangeMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const g = canvas.getContext('2d')!
  g.fillStyle = '#fafbfa'
  g.fillRect(0, 0, 1024, 1024)
  g.translate(512, 512)
  for (let row = -28; row <= 28; row++) {
    for (let col = -26; col <= 26; col++) {
      const x = col * 19 + (row % 2) * 9.5,
        y = row * 17,
        r = Math.hypot(x, y)
      if (r > 494 || r < 215 || (Math.abs(x) < 19 && y > 0)) continue
      g.fillStyle = '#b3b7bd'
      g.beginPath()
      g.arc(x, y, 5.75, 0, tau)
      g.fill()
      g.globalCompositeOperation = 'destination-out'
      g.beginPath()
      g.arc(x, y + 1.2, 4.55, 0, tau)
      g.fill()
      g.globalCompositeOperation = 'source-over'
    }
  }
  g.fillStyle = '#6f7780'
  g.font = 'bold 12px Arial'
  for (let j = 0; j < 5; j++) {
    g.fillRect(-13, 245 + j * 53, 26, 1.55)
    g.fillText((j * 200 + 200).toString(), -12, 260 + j * 53)
  }
  g.font = 'bold 19px Arial'
  g.fillText('Bambu Lab', -52, -174)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return new THREE.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.5,
    color: 0xeff0f1,
    metalness: 0.12,
    roughness: 0.34,
    transparent: true,
    depthWrite: false,
    opacity: 0.92,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
  })
}

function rings(parent: THREE.Group, x: number, r: number, thickness: number, m: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, thickness, 7, 72), m)
  mesh.position.x = x
  mesh.rotation.y = Math.PI / 2
  parent.add(mesh)
}

export function filamentGeometry() {
  const profile: THREE.Vector2[] = []
  // 35 separate ridges describe the wound 1.75 mm strand, rather than
  // relying on a painted gradient. Side coils sit under perforated flanges.
  profile.push(new THREE.Vector2(36, -31))
  for (let i = 0; i < 35; i++) {
    const y = (i - 17) * 1.75
    profile.push(
      new THREE.Vector2(86.05, y - 0.875),
      new THREE.Vector2(86.78, y - 0.58),
      new THREE.Vector2(87, y),
      new THREE.Vector2(86.78, y + 0.58),
    )
  }
  profile.push(new THREE.Vector2(86.05, 30.625), new THREE.Vector2(36, 31))
  return new THREE.LatheGeometry(profile, 80).rotateZ(-Math.PI / 2)
}

function reel(assembly: THREE.Group, sign: number, i: number, flange: THREE.Material, wind: THREE.BufferGeometry) {
  const roll = part(
    assembly,
    'ams-spool-' + i,
    '料盘 ' + i + ' · PLA',
    '可复用线盘，外径约 200 mm。转动方向和放卷量根据模拟耗材长度计算。',
    [sign * 57.5, 0, 0],
    [135 * sign, 0, 0],
  )
  const rotor = group(roll)
  rotor.name = 'ams-reel-' + i
  const tint = new THREE.MeshStandardMaterial({ color: 0x64c99a, roughness: 0.47, metalness: 0.04 })
  const reelBody = new THREE.Mesh(wind, tint)
  reelBody.userData.dynamic = true
  reelBody.castShadow = reelBody.receiveShadow = true
  rotor.add(reelBody)
  // Central bobbin has a real bore so the three gripper arms stay visible when removed.
  const tubeProfile = [
    new THREE.Vector2(27.6, -33),
    new THREE.Vector2(36, -33),
    new THREE.Vector2(36, 33),
    new THREE.Vector2(27.6, 33),
    new THREE.Vector2(27.6, -33),
  ]
  const barrel = new THREE.Mesh(new THREE.LatheGeometry(tubeProfile, 56), shell)
  barrel.rotation.z = Math.PI / 2
  rotor.add(barrel)
  for (const s of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.RingGeometry(28, 99.1, 96), flange)
    face.position.x = s * 32.6
    face.rotation.y = (s * Math.PI) / 2
    rotor.add(face)
    rings(rotor, s * 32.6, 98.6, 1.22, shell)
    rings(rotor, s * 32.7, 39, 1.25, shell)
    rings(rotor, s * 32.7, 28.8, 1.23, mat('#cbced3'))
  }
  return { rotor, tint, reelBody }
}

function feeder(axis: THREE.Group, i: number, x: number, z: number, motorZ: number) {
  const sign = Math.sign(x)
  const shellPart = part(
    axis,
    'ams-feeder-' + i,
    '送料器 ' + i,
    '独立电机和压轮将线料送入 PTFE 管。黄色部件为释放按钮和管接头。',
    [x, 0, z],
    [sign * 56, 86, Math.sign(z) * 42],
  )
  const chamber = new THREE.MeshStandardMaterial({
    color: 0x494950,
    metalness: 0.12,
    roughness: 0.33,
    transparent: true,
    opacity: 0.67,
  })
  cyl(shellPart, 17.2, 40, [0, 91, 0], chamber, 'y')
  cyl(shellPart, 17.1, 3, [0, 111, 0], stem)
  cyl(shellPart, 17.2, 3, [0, 71, 0], graphite)
  const drive = part(
    shellPart,
    'ams-drive-' + i,
    '双轮送料组 ' + i,
    '金属滚花轮夹持线料，两端的齿轮保持同步。',
    [0, 90, 0],
    [sign * 33, -8, 0],
  )
  const rollers = [-1, 1].map((s) => {
    const roller = group(drive, [s * 7.9, 0, 0])
    roller.name = 'ams-roller-' + i + (s < 0 ? '-left' : '-right')
    cyl(roller, 6.75, 6.4, [0, 0, 0], steel, 'z', 28)
    for (let k = 0; k < 20; k++) {
      const a = (k * tau) / 20
      box(roller, [0.54, 0.7, 4.4], [6.73 * Math.cos(a), 6.73 * Math.sin(a), 0], steel).rotation.z = a
    }
    for (const end of [-1, 1]) spur(roller, 18, 7.9, 3.4, end * 5.6, orange)
    cyl(roller, 2.9, 17.8, [0, 0, 0], graphite, 'z')
    screw(shellPart, [s * 11.2, 113, 0], 'y', 1.4)
    return roller
  })
  const front = Math.sign(z)
  const axisZ = motorZ - z
  const motor = part(
    shellPart,
    'ams-motor-' + i,
    '送料马达与测速盘 ' + i,
    '马达尾轴上的码盘随轴旋转，旁边的传感器检测转速。',
    [0, 0, axisZ],
    [0, 22, -front * 51],
  )
  cyl(motor, 18.1, 47, [0, 120.5, 0], stem)
  cyl(motor, 17.9, 27, [0, 84, 0], mat('#85888a', 0.47, 0.42))
  box(shellPart, [30, 32, 10], [0, 89, axisZ / 2], stem, 2)
  const sensor = part(
    motor,
    'ams-encoder-' + i,
    '送料马达测速板 ' + i,
    '黑色开槽圆盘与传感器配合。槽数为示意。',
    [0, 145, 0],
    [0, 28, 0],
  )
  cyl(sensor, 16.4, 1, [0, 0, 0], '#215549')
  const disk = group(sensor, [0, 1, 0])
  cyl(disk, 6.4, 1.25, [0, 0, 0], graphite)
  for (let k = 0; k < 12; k++) {
    const a = (k * tau) / 12
    box(disk, [3.4, 1, 1.2], [7.3 * Math.cos(a), 0, 7.3 * Math.sin(a)], graphite).rotation.y = -a
  }
  box(sensor, [4.5, 2.4, 4], [11, 1, 0], graphite)
  const cap = part(
    sensor,
    'ams-cap-' + i,
    '送料器指示灯 ' + i,
    '正常装料时白灯常亮，自动进退料时白灯呼吸。',
    [0, 3, 0],
    [0, 22, 0],
  )
  cyl(cap, 15.7, 2.9, [0, 0, 0], '#686a70')
  for (const angle of [0, tau / 3, (2 * tau) / 3]) {
    const notch = box(cap, [1.9, 0.5, 2.46], [14.65 * Math.sin(angle), 1.26, 14.65 * Math.cos(angle)], graphite, 0.21)
    notch.rotation.y = angle
  }
  label(cap, i.toString(), [0, 1.6, 0], 15, 17, '#c5c5c8').rotation.x = -Math.PI / 2
  const led = new THREE.MeshStandardMaterial({ color: 0xe6e8e8, emissive: 0xffffff })
  cyl(cap, 2.45, 0.7, [0, 1.6, 11 * front], led, 'y', 3).rotation.y = front > 0 ? 0 : Math.PI
  cyl(shellPart, 7.9, 2.9, [0, 113.9, 0], orange)
  cyl(shellPart, 5.9, 6.2, [0, 118, 0], orange, 'y', 6)
  cyl(shellPart, 4.1, 5.6, [0, 121.2, 0], graphite)
  const funnel = part(
    shellPart,
    'ams-funnel-' + i,
    '进料口与释放键 ' + i,
    '黄色释放键带有复位弹簧，进料组件内设有检测耗材状态的电路板。',
    [0, 0, 0],
    [0, -24, front * 45],
  )
  cyl(funnel, 3.4, 13, [0, 106, front * 16], orange, 'z')
  cyl(funnel, 8.8, 3.6, [0, 106, front * 23], orange, 'z')
  cyl(funnel, 5.2, 4.3, [0, 69, 0], graphite)
  box(funnel, [9, 31, 5], [0, 86, front * 10.3], orange, 1.2)
  box(funnel, [11, 23, 1.4], [0, 85, front * 14], '#254536', 0.6)
  for (let k = -1; k < 2; k++) box(funnel, [4, 2.2, 1], [0, 85 + k * 6, front * 15.1], graphite)
  tube(
    funnel,
    Array.from({ length: 61 }, (_, k) => [
      4.25 * Math.cos((k * tau) / 12),
      106 + 4.25 * Math.sin((k * tau) / 12),
      front * (11 + 0.16 * k),
    ]),
    0.43,
    steel,
  )
  const outlet = group(shellPart, [0, 123, 0])
  const tail = cyl(shellPart, 0.875, 56, [0, 95, 0], new THREE.MeshStandardMaterial(), 'y', 12)
  tail.userData.dynamic = true
  return { outlet, led, rollers, disk, tail }
}

function busCable(root: THREE.Group, ams: THREE.Group) {
  const bus = part(
    ams,
    'ams-bus',
    'AMS lite 连接线',
    '连接主机背部四针接口，由主机提供电力和通信。',
    [0, 0, 0],
    [0, 0, 0],
  )
  const tip = group(bus)
  const anchor = root.getObjectByName('ams-link')
  const io = root.getObjectByName('io')
  const spine = ams.getObjectByName('ams-spine')!
  const top = group(spine, [0, -45, -135])
  tip.rotation.y = -ams.rotation.y + (anchor?.rotation.y ?? 0)
  cyl(tip, 6.2, 16, [0, 0, -7], graphite, 'z')
  for (let i = 0; i < 4; i++) cyl(tip, 4.6, 1.5, [0, 0, -17 - i * 2.5], stem, 'z')
  const high = flex(bus, 3.1, graphite, 24)
  const low = flex(bus, 3.1, graphite, 30)
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3(),
    d = new THREE.Vector3()
  const e = new THREE.Vector3(),
    f = new THREE.Vector3(),
    g = new THREE.Vector3()
  return () => {
    if (anchor) bus.worldToLocal(anchor.getWorldPosition(tip.position))
    else if (io) bus.worldToLocal(io.localToWorld(tip.position.set(80, 0, -2)))
    else bus.worldToLocal(root.localToWorld(tip.position.set(80, 29, -182)))
    bus.worldToLocal(top.getWorldPosition(a))
    b.copy(a).add(new THREE.Vector3(0, -98, -42))
    c.set(0, 7, -185)
    d.set(-54, 4, -184)
    high.set(a, b, c, d)
    g.copy(tip.position).add(new THREE.Vector3(0, 0, -25).applyQuaternion(tip.quaternion))
    e.copy(d).add(new THREE.Vector3(-80, 0, 2))
    f.copy(g).add(new THREE.Vector3(47, -12, -113).applyQuaternion(tip.quaternion))
    low.set(d, e, f, g)
  }
}

export function createAMS(
  root: THREE.Group,
  ports: THREE.Object3D[],
  fit?: { x: number; yaw: number; tubes: readonly [number, number] },
) {
  const ams = group(root, [fit?.x ?? 425, 0, -25])
  ams.rotation.y = ((fit?.yaw ?? 35) * Math.PI) / 180
  const axis = group(ams, [0, 180, 0])
  axis.rotation.x = slope
  createStand(ams, axis)
  const moveCable = busCable(root, ams)
  const flange = flangeMaterial(),
    wind = filamentGeometry()
  for (const s of [-1, 1]) {
    const bridge = part(
      axis,
      'ams-bridge-' + (s > 0 ? 'r' : 'l'),
      (s > 0 ? '右' : '左') + '侧送料器支架',
      '将同侧的两组送料器固定在主轴两侧。',
      [s * 54, 121, 0],
      [s * 17, 54, 0],
    )
    bridge.rotation.y = -s * 0.51
    box(bridge, [39, 45, 36], [0, 0, 0], stem, 2.7)
  }
  const channels = ports.map((port, k) => {
    const i = k + 1
    const side = k < 2 ? -1 : 1,
      front = k === 1 || k === 2 ? 1 : -1
    const center = front * span
    const assembly = group(axis, [0, 0, center])
    const holder = charger(assembly, side, i)
    const { rotor, tint, reelBody } = reel(assembly, side, i, flange, wind)
    const x = side * (front > 0 ? 37 : 71),
      z = front * 28
    const { outlet, led, rollers, disk, tail } = feeder(axis, i, x, z, -front * 10)
    const pipe = guide(ams, port, outlet, i, fit?.tubes[k < 2 ? 0 : 1])
    const strand = flex(axis, 0.875, tint, 12)
    const a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      c = new THREE.Vector3(),
      d = new THREE.Vector3()
    function update(length: number, active: boolean, color: string, explode: number, gap: number, time: number, remaining = Infinity) {
      // A volume balance gives roll radius; integrating 1/r against length
      // keeps angle deterministic while scrubbing forwards and backwards.
      const inFeeder = (fit?.tubes[k < 2 ? 0 : 1] ?? 737) + 97.2
      const onReel = Math.max(0, remaining - inFeeder - 164)
      const backup = Number.isFinite(remaining)
      const ratio = 0.875 ** 2 / (61.25 * 0.86)
      const r = backup ? Math.sqrt(36 ** 2 + onReel * ratio) : Math.sqrt(Math.max(36 ** 2, 87 ** 2 - length * ratio))
      const turn = front * (backup ? (-2 * onReel) / (36 + r) : (length * 2) / (87 + r))
      rotor.visible = onReel > 0 || explode > 0
      reelBody.visible = onReel > 0
      tail.scale.y = THREE.MathUtils.clamp((remaining - inFeeder) / 56, 0, 1)
      tail.position.y = 123 - 28 * tail.scale.y
      tail.visible = tail.scale.y > 0
      if (remaining < inFeeder + 28) length -= inFeeder + 28 - remaining
      rotor.rotation.x = holder.rotation.x = turn
      reelBody.scale.set(1, r / 87, r / 87)
      tint.color.set(color)
      ;(tail.material as THREE.MeshStandardMaterial).color.copy(tint.color)
      rollers[0].rotation.z = length / 7
      rollers[1].rotation.z = -length / 7 + Math.PI / 18
      disk.rotation.y = length / 7
      led.emissiveIntensity = active ? 0.28 + 0.85 * (1 - Math.cos(time * 4.9)) : 0.7
      const axial = side * 57.5 + 24 * Math.sin(turn * 0.086)
      a.set(axial, 0, center - front * r)
      d.set(x, 68, z)
      b.copy(a).setY(24)
      c.copy(d).setY(50)
      // Once the reel runs out, the last exposed length still feeds into
      // the roller housing. Trim from the reel end before emptying the pipe.
      const free = THREE.MathUtils.clamp((remaining - inFeeder - 56) / 108, 0, 1)
      strand.mesh.visible = free > 0
      const sides = 9
      strand.mesh.geometry.setDrawRange(Math.floor((1 - free) * 12) * sides * 6, explode < 0.015 ? Infinity : 0)
      if (explode < 0.015 && free > 0) strand.set(a, b, c, d)
      pipe(color, explode, gap, remaining)
    }
    return update
  })
  function update(
    _time: number,
    lengths: number[],
    slot: number,
    colors: string[],
    explode: number,
    frame?: Pick<Frame, 'phase' | 'ratio' | 'detached'> & { tail?: Frame['tail'] },
  ) {
    moveCable()
    const gap =
      frame?.phase === 'load' ? 1 - frame.ratio : frame?.phase === 'unload' ? frame.ratio : frame?.detached ? 1 : 0
    channels.forEach((channel, k) =>
      channel(
        lengths[k] ?? 0,
        slot === k && (frame?.phase === 'load' || frame?.phase === 'unload'),
        colors[k] ?? '#efeff0',
        explode,
        k === slot ? gap : 1,
        _time,
        frame?.tail?.slot === k ? frame.tail.remaining : Infinity,
      ),
    )
  }
  return { ams, update }
}
