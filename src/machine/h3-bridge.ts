import * as T from 'three'
import { box, cyl, group, mat, part, screw } from './kit'
import { dockX as home } from '../sim/motion'
export { home }
// Millimetres, Y up, +Z out through the door. Each cartridge's local origin is
// its actual orifice. The seat and the carriage use the *same* reference point.
export const work = 385,
  front = 193,
  stroke = 66
export const sides = [-1, 1]
export const dark = mat('#222529'),
  inset = mat('#101319'),
  graphite = mat('#404347')
export const frame = mat('#b2b2b0', 0.36, 0.39),
  satin = mat('#8e9396', 0.52, 0.34)
export const steel = mat('#ccd3d9', 0.72, 0.24),
  chrome = mat('#d7e2ed', 0.86, 0.17)
export const gold = mat('#e4af55', 0.67, 0.29),
  orange = mat('#f8a72f')
export const tau = Math.PI * 2,
  clamp = (value: number) => Math.min(1, Math.max(value, 0))

export function extrude(parent: T.Group, face: T.Shape, depth: number, bevel: number, paint: T.Material) {
  const geo = new T.ExtrudeGeometry(face, {
    depth,
    bevelEnabled: !!bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 6,
  })
  const mesh = new T.Mesh(geo, paint)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

export function cap(parent: T.Group, x: number, y: number, z: number, sign: number, radius = 1.18) {
  cyl(parent, radius, 0.45, [x, y, z], satin, 'z', 12)
  cyl(parent, radius * 0.53, 0.2, [x, y, z + sign * 0.22], inset, 'z', 6)
}

export function screwPair(parent: T.Group, x: number, y: number, z: number, r = 1.45) {
  for (const s of sides) screw(parent, [s * x, y, z], 'z', r)
}

// CoreXY bridge ends move on the two side rods. X rods pass through the
// carriage; the two toothed runs are on different levels.
export function makeBridge(beam: T.Group) {
  const shaft = part(
    beam,
    'h3-xy-rods',
    'X 轴双光杆',
    '上下两根光杆约束工具头姿态，两侧滑块沿机身纵向移动。',
    [0, 0, 0],
    [0, 75, -32]
  )
  for (const y of [24, 79]) cyl(shaft, 4.4, 392, [0, y, -34], chrome, 'x')
  const belts = part(
    beam,
    'h3-xy-belts',
    'CoreXY 双层同步带',
    '同步带分层经过桥架的转向轮，配合两侧驱动实现平面运动。',
    [0, 0, 0],
    [0, 28, -58]
  )
  const teeth = group(belts)
  for (const y of [35.5, 66.5]) {
    box(belts, [394, 7.7, 1.4], [0, y, -34], dark)
    box(belts, [394, 7.7, 1], [0, y, -51], inset)
    for (let x = -196; x <= 196; x += 2) box(teeth, [1.08, 7.6, 0.67], [x, y, -33.04], graphite)
  }
  for (const s of sides) {
    const end = part(
      beam,
      'h3-xy-end-' + (s < 0 ? 'left' : 'right'),
      (s < 0 ? '左' : '右') + '端直线滑块',
      '直线轴套包住 Y 轴光杆。两层惰轮分隔同步带。',
      [195 * s, 51, -34],
      [61 * s, 75, -32]
    )
    box(end, [18, 86, 17], [s * 3.5, 0, 8], graphite, 3)
    box(end, [18, 12, 38], [s * 3.5, 0, -2], graphite, 1.7)
    cyl(end, 8.3, 48, [0, 0, -2], dark, 'z')
    cyl(end, 7, 49, [0, 0, -2], satin, 'z')
    for (const y of [-27, 28]) {
      box(end, [18, 16, 34], [s * 3.5, y, -4], graphite, 2.5)
      cyl(end, 6.9, 18, [s * 3.5, y, 0], dark, 'x')
      screw(end, [s * 4, y, 16.5], 'z', 1.8)
    }
    for (const y of [-15.5, 15.5]) {
      cyl(end, 7.9, 9, [s * 2.5, y, -8.5], satin)
      for (const t of sides) cyl(end, 8.8, 1.1, [s * 2.5, y + t * 4.5, -8.5], steel)
      cyl(end, 3.2, 15, [s * 2.5, y, -8.5], dark)
    }
  }
  return (x: number) => {
    teeth.position.x = x % 2
  }
}

// The rear anchor stays fixed. Fit a right-hand return curve to each XY
// position, keeping its arc length, then sample at the actual link pitch.
export function energyChain(root: T.Group) {
  const body = part(
    root,
    'h3-xy-chain',
    '随动拖链',
    '从机背向右绕回工具头，随位置变化保持链长。',
    [0, 0, 0],
    [0, 115, -18]
  )
  const count = 37,
    length = 438,
    steps = 72
  box(body, [27, 18, 19], [0, 517, -240], dark, 1.6)
  box(body, [19, 12, 8], [0, 517, -230], graphite, 0.86)
  screwPair(body, 10, 517, -230.5)
  const plates = new T.InstancedMesh(new T.BoxGeometry((length / count) * 0.99, 8.2, 9.8), dark, count)
  const pivots = new T.InstancedMesh(new T.CylinderGeometry(3.28, 3.28, 9.6, 12), graphite, count)
  const pins = new T.InstancedMesh(new T.CylinderGeometry(0.98, 0.98, 10.1, 8), satin, count)
  for (const mesh of [plates, pivots, pins]) {
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    body.add(mesh)
  }
  const path = Array.from({ length: steps + 1 }, () => new T.Vector3())
  const distance = new Float64Array(steps + 1)
  let lastX = Infinity,
    lastZ = Infinity
  function trace(bow: number, slack: number) {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        u = t * t * (3 - 2 * t),
        v = 4 * t * (1 - t)
      path[i].set(lastX * u + bow * v, path[i].y, -231 + (lastZ + 183) * u + 4.83 * slack * t * t * t * t * t * v)
      if (i) distance[i] = distance[i - 1] + path[i].distanceTo(path[i - 1])
    }
    return distance[steps]
  }
  const a = new T.Vector3(),
    b = a.clone(),
    tangent = a.clone(),
    up = a.clone(),
    axis = a.clone(),
    vertical = new T.Vector3(0, 1, 0)
  const m = new T.Matrix4()
  return (x: number, z: number) => {
    if (Math.abs(x - lastX) + Math.abs(z - lastZ) < 0.001) return
    lastX = x
    lastZ = z
    // As the carriage nears the rear or right wall the return run rises,
    // separating it from the outgoing run before they would intersect.
    const lift = 58 * clamp((158 - z) / 75) * (0.27 + 0.73 * clamp(Math.max((x - 36) / 108, (-68 - z) / 110)))
    let width = Infinity
    path[0].y = 517
    path[steps].y = 490
    for (let i = 1; i < steps; i++) {
      const t = i / steps
      const hold = clamp(0.5 + (0.5 + (0.27 * x) / 165 - t) / 0.49)
      path[i].y = 517 - 27 * t + lift * (1 - Math.exp(-9 * t)) * hold * hold * (3 - 2 * hold)
      width = Math.min(width, (187 - x * t * t * (3 - 2 * t)) / (4 * t * (1 - t)))
    }
    let lo = 0,
      hi = width + 235
    for (let i = 0; i < 14; i++) {
      const r = (lo + hi) / 2
      if (trace(Math.min(width, r), Math.max(0, r - width)) < length) lo = r
      else hi = r
    }
    a.copy(path[0])
    let seg = 1
    for (let i = 0; i < count; i++) {
      const s = (distance[steps] * (i + 1)) / count
      while (seg < steps && distance[seg] < s) ++seg
      b.lerpVectors(path[seg - 1], path[seg], (s - distance[seg - 1]) / (distance[seg] - distance[seg - 1]))
      tangent.subVectors(b, a).normalize()
      axis.crossVectors(tangent, vertical).normalize()
      up.crossVectors(axis, tangent)
      m.makeBasis(tangent, up, axis).setPosition(a)
      pivots.setMatrixAt(i, m)
      pins.setMatrixAt(i, m)
      m.setPosition(a.lerp(b, 0.5))
      plates.setMatrixAt(i, m)
      a.copy(b)
    }
    for (const mesh of [plates, pivots, pins]) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.boundingSphere = null
    }
  }
}
