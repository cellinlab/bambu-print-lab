import * as THREE from 'three'

const tau = Math.PI * 2

/** A swept circular section with a transported frame. Keep GPU buffers when
 * the print head moves rather than rebuilding TubeGeometry on each tick. */
export function flex(parent: THREE.Object3D, radius: number, material: THREE.Material, n = 46) {
  const geo = new THREE.BufferGeometry()
  const sides = 9
  const pos = new THREE.BufferAttribute(new Float32Array((n + 1) * sides * 3), 3)
  const nor = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3)
  const indices: number[] = []
  const cs: number[] = [],
    sn: number[] = []
  for (let j = 0; j < sides; ++j) {
    cs.push(Math.cos((tau * j) / sides))
    sn.push(Math.sin((tau * j) / sides))
    for (let i = 0; i < n; ++i) {
      const a = sides * i + j,
        b = sides * i + ((j + 1) % sides)
      indices.push(a, b, b + sides, a, b + sides, a + sides)
    }
  }
  geo.setIndex(indices)
  geo.setAttribute('position', pos.setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('normal', nor.setUsage(THREE.DynamicDrawUsage))
  const mesh = new THREE.Mesh(geo, material)
  mesh.userData.dynamic = true
  mesh.frustumCulled = false
  parent.add(mesh)
  const bezier = new THREE.CubicBezierCurve3()
  const p = new THREE.Vector3(),
    t = new THREE.Vector3()
  const u = new THREE.Vector3(),
    v = new THREE.Vector3(),
    h = new THREE.Vector3()
  const last = new Float64Array(12).fill(Infinity)
  function set(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) {
    if (
      [a, b, c, d].every(
        (pt, i) =>
          Math.abs(pt.x - last[i * 3]) + Math.abs(pt.y - last[i * 3 + 1]) + Math.abs(pt.z - last[i * 3 + 2]) < 0.002,
      )
    )
      return
    ;[a, b, c, d].forEach((point, i) => point.toArray(last, i * 3))
    bezier.v0.copy(a)
    bezier.v1.copy(b)
    bezier.v2.copy(c)
    bezier.v3.copy(d)
    u.set(0, 0, 1)
    for (let i = 0; i <= n; ++i) {
      const f = i / n,
        s = 1 - f
      bezier.getPoint(f, p)
      t.set(0, 0, 0)
        .addScaledVector(h.subVectors(b, a), s * s)
        .addScaledVector(h.subVectors(c, b), 2 * f * s)
        .addScaledVector(h.subVectors(d, c), f * f)
        .normalize()
      v.crossVectors(t, u).normalize()
      u.crossVectors(v, t).normalize()
      for (let j = 0; j < sides; ++j) {
        const k = i * sides + j
        h.copy(u).multiplyScalar(cs[j]).addScaledVector(v, sn[j])
        nor.setXYZ(k, h.x, h.y, h.z)
        pos.setXYZ(k, p.x + radius * h.x, p.y + radius * h.y, p.z + radius * h.z)
      }
    }
    pos.needsUpdate = nor.needsUpdate = true
    geo.computeBoundingSphere()
  }
  return { mesh, set, bezier }
}
