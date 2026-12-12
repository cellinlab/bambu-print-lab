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
export const frame = mat('#a3b3c1', 0.36, 0.39),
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
export function makeBridge(beam: T.Group, half = 195) {
  const shaft = part(
    beam,
    'h3-xy-rods',
    'X 轴双光杆',
    '上下两根光杆约束工具头姿态，两侧滑块沿机身纵向移动。',
    [0, 0, 0],
    [0, 75, -32]
  )
  for (const y of [24, 79]) cyl(shaft, 4.4, 2 * half + 2, [0, y, -34], chrome, 'x')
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
    box(belts, [2 * half + 4, 7.7, 1.4], [0, y, -34], dark)
    box(belts, [2 * half + 4, 7.7, 1], [0, y, -51], inset)
    for (let x = -half - 1; x <= half + 1; x += 2) box(teeth, [1.08, 7.6, 0.67], [x, y, -33.04], graphite)
  }
  for (const s of sides) {
    const end = part(
      beam,
      'h3-xy-end-' + (s < 0 ? 'left' : 'right'),
      (s < 0 ? '左' : '右') + '端直线滑块',
      '直线轴套包住 Y 轴光杆。两层惰轮分隔同步带。',
      [half * s, 51, -34],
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

export { energyChain } from './h3-chain'
