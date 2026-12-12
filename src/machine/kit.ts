import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type V = [number, number, number]
export type Paint = string | number | T.Material
export type PartInfo = { id: string; title: string; desc: string; rest: T.Vector3; offset: T.Vector3; node: T.Group }

export function group(parent: T.Object3D, pos: V = [0, 0, 0]) {
  const obj = new T.Group()
  obj.position.fromArray(pos)
  parent.add(obj)
  return obj
}
export function part(parent: T.Object3D, id: string, title: string, desc: string, pos: V, explode: V) {
  const node = group(parent, pos)
  node.name = id
  node.userData.part = { id, title, desc, rest: node.position.clone(), offset: new T.Vector3(...explode) }
  return node
}
const materials = new Map<string, T.MeshStandardMaterial>()
export function mat(color: string | number, metalness = 0.05, roughness = 0.49) {
  const key = [color, metalness, roughness].join('/')
  if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({ color, metalness, roughness }))
  return materials.get(key)!
}
const geometries = new Map<string, T.BufferGeometry>()
function cached(key: string, build: () => T.BufferGeometry) {
  if (!geometries.has(key)) geometries.set(key, build())
  return geometries.get(key)!
}
function mesh(parent: T.Object3D, geo: T.BufferGeometry, pos: V, paint: Paint) {
  const m = new T.Mesh(geo, typeof paint === 'object' ? paint : mat(paint))
  m.position.fromArray(pos)
  m.castShadow = true
  m.receiveShadow = true
  parent.add(m)
  return m
}
export function box(parent: T.Object3D, size: V, pos: V, paint: Paint, radius = 0) {
  const geo = cached('b' + size + '/' + radius, () =>
    radius ? new RoundedBoxGeometry(...size, radius < 1 ? 1 : 3, radius) : new T.BoxGeometry(...size)
  )
  return mesh(parent, geo, pos, paint)
}
type Axis = 'x' | 'y' | 'z'
export function cyl(
  parent: T.Object3D,
  radius: number,
  height: number,
  pos: V,
  paint: Paint,
  axis: Axis = 'y',
  segments = 32
) {
  const geo = cached('c' + [radius, height, segments], () => new T.CylinderGeometry(radius, radius, height, segments))
  const m = mesh(parent, geo, pos, paint)
  if (axis === 'x') m.rotation.z = -Math.PI / 2
  if (axis === 'z') m.rotation.x = Math.PI / 2
  return m
}
export function tube(parent: T.Object3D, points: V[], radius: number, paint: Paint) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  return mesh(parent, new T.TubeGeometry(path, Math.max(12, points.length * 5), radius, 10, false), [0, 0, 0], paint)
}
// The socket head and the threaded stem use two draw calls, independent of
// the number of helical turns. Reuse buffers across identical sizes.
const socketHeads = new Map<string, T.BufferGeometry>()
const stems = new Map<string, T.BufferGeometry>()
const socketMetal = new T.MeshStandardMaterial({
  vertexColors: true,
  metalness: 0.62,
  roughness: 0.33,
})

function socketHead(r: number, railHead: boolean) {
  const key = r + '/' + railHead
  const cached = socketHeads.get(key)
  if (cached) return cached
  // The rail uses low-profile fasteners, with a darker counterbore.
  const h = railHead ? 0.175 : 0.17 * r
  const cap = railHead ? 2.1 : 0.82 * r
  const top = railHead ? 0.46 : 0.25 * r
  const shell = railHead ? mat(0x444851).color : mat(0xa1a5ab).color
  const face = railHead ? mat(0xa1a5ab).color : mat(0x444851).color
  const outer = new T.CylinderGeometry(r, r, h * 2, 36).rotateX(Math.PI / 2).toNonIndexed()
  const shape = new T.Shape()
  shape.absarc(0, 0, cap, 0, Math.PI * 2, false)
  const socket = new T.Path()
  for (let j = 0; j < 6; j++) {
    const angle = (Math.PI * j) / 3
    const x = 0.43 * r * Math.sin(angle),
      y = 0.43 * r * Math.cos(angle)
    if (j === 0) socket.moveTo(x, y)
    else socket.lineTo(x, y)
  }
  socket.closePath()
  shape.holes.push(socket)
  const rim = new T.ExtrudeGeometry(shape, {
    depth: top - h,
    curveSegments: 18,
    bevelEnabled: false,
  }).translate(0, 0, h)
  const recess = new T.CylinderGeometry(r * 0.43, r * 0.43, 0.025, 6).rotateX(Math.PI / 2).translate(0, 0, h + 0.012)
  const geos = [outer, rim, recess.toNonIndexed()]
  for (const [i, color] of [shell, face, mat(0x11151b).color].entries()) {
    const attr = new T.BufferAttribute(new Float32Array(geos[i].attributes.position.count * 3), 3)
    for (let k = 0; k < attr.count; k++) attr.setXYZ(k, color.r, color.g, color.b)
    geos[i].setAttribute('color', attr)
  }
  const geo = mergeGeometries(geos)!
  socketHeads.set(key, geo)
  return geo
}

function threadedStem(r: number, length: number) {
  const key = r + '/' + length
  const cached = stems.get(key)
  if (cached) return cached
  const taper = 0.16 * r
  const shaft = new T.CylinderGeometry(0.42 * r, 0.42 * r, length - taper, 24, 1, true)
    .rotateX(Math.PI / 2)
    .translate(0, 0, -(length - taper) / 2)
  const tip = new T.CylinderGeometry(0.42 * r, 0.3 * r, taper, 24)
    .rotateX(Math.PI / 2)
    .translate(0, 0, -length + taper / 2)
  const turns = Math.max(3, Math.floor((length * 2.2) / r))
  const path: T.Vector3[] = []
  const steps = 20 * turns
  for (let i = 0; i <= steps; i++) {
    const angle = (-2 * Math.PI * turns * i) / steps
    const z = -0.27 * length - ((0.73 * length - taper - 0.08 * r) * i) / steps
    path.push(new T.Vector3(0.421 * r * Math.cos(angle), 0.421 * r * Math.sin(angle), z))
  }
  const thread = new T.TubeGeometry(new T.CatmullRomCurve3(path), steps, 0.075 * r, 4)
  const geo = mergeGeometries([shaft, tip, thread])!
  stems.set(key, geo)
  return geo
}

export function fastener(
  parent: T.Object3D,
  p: V,
  axis: 'x' | 'y' | 'z',
  radius: number,
  reverse = false,
  length = radius * 3,
  railHead = false
) {
  const g = group(parent, p)
  const sign = reverse ? -1 : 1
  g.userData.fastener = { axis, sign, radius }
  if (axis === 'x') g.rotation.y = (sign * Math.PI) / 2
  if (axis === 'y') g.rotation.x = (-sign * Math.PI) / 2
  if (axis === 'z' && reverse) g.rotation.y = Math.PI
  const head = new T.Mesh(socketHead(radius, railHead), socketMetal)
  const stem = new T.Mesh(threadedStem(radius, length), mat(0xa1a5ab, 0.78, 0.29))
  stem.userData.shank = true
  head.castShadow = head.receiveShadow = true
  stem.castShadow = stem.receiveShadow = true
  g.add(head, stem)
  return g
}

export function screw(parent: T.Object3D, pos: V, axis: Axis = 'z', radius = 2.4) {
  return fastener(parent, pos, axis, radius, axis === 'x' && pos[0] < 0, 3.7 * radius)
}
export function label(
  parent: T.Object3D,
  text: string,
  pos: V,
  width: number,
  height: number,
  color = '#292c30',
  background?: string
) {
  const c = document.createElement('canvas')
  c.width = Math.max(128, Math.min(2048, Math.round((128 * width) / height)))
  c.height = 128
  const ctx = c.getContext('2d')!
  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, c.width, c.height)
  }
  ctx.font = 'bold 102px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, c.width / 2, 68, c.width * 0.99)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const m = mesh(
    parent,
    new T.PlaneGeometry(width, height),
    pos,
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })
  )
  m.castShadow = m.receiveShadow = false
  return m
}

// Only combine siblings that share a material. Part groups and animated meshes remain independent.
export function batch(root: T.Object3D) {
  root.traverse((parent) => {
    const sets = new Map<T.Material, T.Mesh[]>()
    for (const obj of parent.children) {
      if (
        !(obj instanceof T.Mesh) ||
        obj.userData.dynamic ||
        obj.userData.shank ||
        obj.children.length ||
        !obj.visible ||
        obj instanceof T.InstancedMesh ||
        Array.isArray(obj.material) ||
        obj.material.transparent
      )
        continue
      const set = sets.get(obj.material) ?? []
      set.push(obj)
      sets.set(obj.material, set)
    }
    sets.forEach((items, m) => {
      if (items.length < 3) return
      const geos = items.map((obj) => {
        obj.updateMatrix()
        const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone()
        geo.applyMatrix4(obj.matrix)
        return geo
      })
      if (geos.some((g) => Object.keys(g.attributes).sort().join() !== Object.keys(geos[0].attributes).sort().join()))
        return
      const merged = mergeGeometries(geos)
      if (merged) {
        parent.remove(...items)
        mesh(parent, merged, [0, 0, 0], m)
      }
      geos.forEach((g) => g.dispose())
    })
  })
}
