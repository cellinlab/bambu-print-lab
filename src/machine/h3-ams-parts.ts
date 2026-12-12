import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mat, type V } from './kit'

// All positions are in mm in the printer frame. See docs/h3-ams.md.
export const black = mat('#222429', 0.12, 0.46)
export const rubber = mat('#15171c', 0.03, 0.68)
export const graphite = mat('#383b40', 0.23, 0.37)
export const gray = mat('#595e65', 0.35, 0.4)
export const silver = mat('#adb6bf', 0.71, 0.28)
export const orange = mat('#ff871e', 0.07, 0.34)
export const white = mat('#ebeef2', 0.14, 0.34)
export const wire = mat('#22252a')

// Collapse rigid mouldings into one vertex-coloured mesh per parent. Moving
// hinges, metallic trim, screws, filament and status LEDs remain independent.
export function joinPlastics(
  assembly: T.Object3D,
  plastics: Set<T.MeshStandardMaterial> = new Set([black, rubber, graphite, gray, orange, white])
) {
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.43, metalness: 0.1 })
  assembly.traverse((node) => {
    const items = node.children.filter(
      (m): m is T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> =>
        m instanceof T.Mesh &&
        !(m instanceof T.InstancedMesh) &&
        m.visible &&
        plastics.has(m.material) &&
        !m.userData.dynamic &&
        !m.userData.shank &&
        !m.children.length
    )
    if (items.length < 2) return
    const chunks = items.map((item) => {
      const geom = item.geometry.index ? item.geometry.toNonIndexed() : item.geometry.clone()
      item.updateMatrix()
      geom.applyMatrix4(item.matrix)
      for (const attr of Object.keys(geom.attributes)) if (attr !== 'position' && attr !== 'normal') geom.deleteAttribute(attr)
      if (!geom.attributes.normal) geom.computeVertexNormals()
      const colors = new Float32Array(geom.attributes.position.count * 3)
      for (let j = 0; j < colors.length; j += 3) item.material.color.toArray(colors, j)
      geom.setAttribute('color', new T.BufferAttribute(colors, 3))
      return geom
    })
    const merged = mergeGeometries(chunks)
    if (merged) {
      node.remove(...items)
      mesh(node, merged, paint)
    }
    chunks.forEach((geom) => geom.dispose())
  })
}

export function glass(opacity: number, color = '#212b39') {
  return new T.MeshPhysicalMaterial({
    color,
    transparent: true,
    opacity,
    roughness: 0.13,
    envMapIntensity: 1.65,
    metalness: 0.13,
    clearcoat: 0.8,
    clearcoatRoughness: 0.11,
    depthWrite: false,
    side: T.DoubleSide,
  })
}

export function mesh(parent: T.Object3D, geometry: T.BufferGeometry, m: T.Material, pos: V = [0, 0, 0]) {
  const obj = new T.Mesh(geometry, m)
  obj.position.set(...pos)
  obj.castShadow = !m.transparent
  obj.receiveShadow = true
  parent.add(obj)
  return obj
}

export function row(slot: number) {
  const front = slot % 2 === 0
  return { x: (Math.floor(slot / 2) - 2) * 82, s: front ? 1 : -1, id: String(slot + 1), front }
}
