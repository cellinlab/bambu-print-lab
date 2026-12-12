import * as T from 'three'
import { C, N, phaseCode, wasteX, width, type Frame, type Job } from './motion'

// The long axis of each bead is the local Y axis of a cylinder. X is transverse
// in the plate plane, Z is normal to the bed. Only the unfinished bead changes.
const crossSection = new T.CylinderGeometry(1, 1, 1, 8, 1)
const plastic = new T.MeshStandardMaterial({ roughness: 0.63, metalness: 0.015 })
const transform = new T.Matrix4()
function bead(x: number, y: number, z: number, X: number, Y: number, h: number) {
  const l = Math.hypot(X - x, Y - y) || 0.00001
  const u = (X - x) / l,
    v = (Y - y) / l
  const r = width * 0.51
  return transform.set(
    v * r,
    u * (l + 0.09),
    0,
    (x + X) / 2,
    0,
    0,
    h * 0.53,
    z - h / 2,
    u * r,
    -v * (l + 0.09),
    0,
    -(y + Y) / 2,
    0,
    0,
    0,
    1
  )
}
function countBefore(indices: number[], value: number) {
  let lo = 0,
    hi = indices.length
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (indices[m] < value) lo = m + 1
    else hi = m
  }
  return lo
}
function strands(job: Job, indices: number[]) {
  const { data, height } = job
  const mesh = new T.InstancedMesh(crossSection, plastic, indices.length)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  mesh.raycast = () => {}
  indices.forEach((i, k) =>
    mesh.setMatrixAt(k, bead(data[i - N + C.x], data[i - N + C.y], data[i + C.z], data[i + C.x], data[i + C.y], height))
  )
  function paint(colors: T.Color[]) {
    indices.forEach((i, k) => mesh.setColorAt(k, colors[data[i + C.slot]]))
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  function seek(i: number) {
    mesh.count = countBefore(indices, i)
  }
  return { mesh, paint, seek }
}

export function deposits(parent: T.Object3D, job: Job) {
  const bed = new T.Group()
  parent.add(bed)
  const model: number[] = [],
    extra: number[] = []
  const { data } = job
  const prime = phaseCode('prime'),
    tower = phaseCode('tower')
  for (let i = N; i < data.length; i += N) {
    if (data[i + C.beads] === data[i - N + C.beads]) continue
    const aux = data[i + C.phase] === prime || data[i + C.phase] === tower
    ;(aux ? extra : model).push(i)
  }
  const body = strands(job, model),
    supports = strands(job, extra)
  const tip = new T.Mesh(crossSection, plastic.clone())
  tip.matrixAutoUpdate = false
  bed.add(body.mesh, supports.mesh, tip)
  const bin = scraps(job)
  let palette: T.Color[] = [],
    key = ''
  function update(f: Frame, colors: string[], preview: boolean, explode: number, modelOnly = false) {
    if (key !== colors.join()) {
      key = colors.join()
      palette = colors.map((s) => new T.Color(s))
      body.paint(palette)
      supports.paint(palette)
      bin.paint(palette)
    }
    body.mesh.visible = explode < 0.001
    supports.mesh.visible = explode < 0.001 && !preview && !modelOnly
    body.seek(preview ? Infinity : f.index)
    supports.seek(f.index)
    tip.visible =
      f.active && !preview && explode < 0.001 && (!modelOnly || ['skin', 'wall', 'infill'].includes(f.phase))
    if (tip.visible) {
      const j = f.index - N
      tip.matrix.copy(bead(data[j + C.x], data[j + C.y], f.z, f.x, f.y, job.height))
      tip.matrixWorldNeedsUpdate = true
      tip.material.color.copy(palette[f.slot])
    }
    bin.root.visible = explode < 0.001 && !preview && !modelOnly
    bin.update(f)
  }
  function dispose() {
    body.mesh.dispose()
    supports.mesh.dispose()
    bed.removeFromParent()
    tip.material.dispose()
    bin.dispose()
  }
  return { update, dispose, group: bed, body: body.mesh, bin: bin.root }
}

// A tangled strand accumulates on the lever. Approximate effective diameter
// from volume instead of throwing equal-size coils for every purge.
function scraps(job: Job) {
  const root = new T.Group()
  const waste = job.marks.filter((m) => m.phase === 'purge')
  const points: T.Vector3[] = []
  for (let i = 0; i <= 130; i++) {
    const u = i / 130,
      a = u * Math.PI * 17 + Math.sin(u * 25) * 0.8
    const close = Math.min(1, u * 18, (1 - u) * 14)
    const r = (3.1 + 1.28 * Math.sin(a * 0.27) + 0.56 * Math.sin(a * 2.2)) * close
    points.push(
      new T.Vector3(
        Math.cos(a) * r + Math.sin(1.37 * a) * close,
        (u - 1) * 4.4 + (0.71 * Math.cos(a * 1.67) + 0.3 * Math.sin(a * 0.36)) * close,
        Math.sin(a) * r + 0.85 * Math.cos(0.6 * a) * close
      )
    )
  }
  const path = new T.CatmullRomCurve3(points)
  const baseVolume = 160,
    segments = 168
  const prototype = new T.TubeGeometry(path, segments, Math.sqrt(baseVolume / Math.PI / path.getLength()), 6, false)
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.52 })
  const types = new Map<number, { mesh: T.InstancedMesh; from: number; to: number }>()
  const fresh = new T.Mesh(prototype, material)
  fresh.castShadow = true
  root.add(fresh)
  const temp = new T.Object3D()
  // Deterministic scatter. Test the footprint against prior contacts, then solve
  // vertical free fall to that level. No rigid-body solver runs during seeking.
  let seed = 12035
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
  const spread = () => random() + random() + random() - 1.5
  const contacts: T.Vector3[] = []
  const drops = waste.map((m) => {
    const endIndex = countBeforeTime(job.data, m.end)
    const h = 76 + job.data[endIndex + C.z]
    const start = job.data[countBeforeTime(job.data, m.time) + C.a + m.slot]
    const len = job.data[endIndex + C.a + m.slot] - start
    const scale = Math.cbrt((len * Math.PI * 0.875 ** 2) / baseVolume)
    const landing = new T.Vector3(Math.min(-222, -266 + spread() * 46), 4.6 * scale, 16 + spread() * 64)
    for (const prev of contacts) {
      const d = Math.hypot(landing.x - prev.x, landing.z - prev.z)
      if (d < 7.5) landing.y = Math.max(landing.y, prev.y + Math.sqrt(7.5 ** 2 - d * d) * 0.72)
    }
    contacts.push(landing)
    const duration = (75 + Math.sqrt(75 * 75 + 2 * 9810 * (h - landing.y))) / 9810
    const spin = new T.Vector3(14 + random() * 11, random() * 21 - 10, 25 + random() * 20)
    const key = m.from * 4 + m.slot
    if (!types.has(key)) {
      const geo = prototype.clone()
      geo.setAttribute('color', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3))
      const mesh = new T.InstancedMesh(geo, material, waste.length)
      mesh.frustumCulled = false
      mesh.castShadow = mesh.receiveShadow = true
      root.add(mesh)
      types.set(key, { mesh, from: m.from, to: m.slot })
    }
    return { m, h, duration, landing, start, len, scale, spin, target: types.get(key)!.mesh }
  })
  function paint(colors: T.Color[]) {
    const c = new T.Color()
    types.forEach(({ mesh, from, to }) => {
      const attr = mesh.geometry.attributes.color
      for (let i = 0; i < attr.count; i++) {
        c.copy(colors[from]).lerp(colors[to], T.MathUtils.smoothstep(i / attr.count, 0.04, 0.68))
        attr.setXYZ(i, c.r, c.g, c.b)
      }
      attr.needsUpdate = true
    })
  }
  let settled = -1
  function update(f: Frame) {
    let k = 0
    while (k < drops.length && f.time > drops[k].m.end + 0.13 + drops[k].duration) k++
    if (settled !== k) {
      settled = k
      types.forEach(({ mesh }) => (mesh.count = 0))
      for (let j = 0; j < k; j++) {
        const { landing, target, scale, spin, duration } = drops[j]
        temp.position.copy(landing)
        temp.scale.setScalar(scale)
        temp.rotation.set(spin.x * duration, spin.y * duration, spin.z * duration)
        temp.updateMatrix()
        target.setMatrixAt(target.count++, temp.matrix)
      }
      types.forEach(({ mesh }) => (mesh.instanceMatrix.needsUpdate = true))
    }
    const drop = drops[k]
    fresh.visible = !!drop && f.time >= drop.m.time
    if (!fresh.visible) return
    const { m, h, duration, landing, start, len, scale, spin, target } = drop
    const amount = T.MathUtils.clamp((f.lengths[m.slot] - start) / len, 0, 1)
    prototype.setAttribute('color', target.geometry.attributes.color)
    prototype.setDrawRange(0, Math.round(segments * amount) * 36)
    const dt = Math.max(0, f.time - m.end - 0.13),
      t = dt / duration
    fresh.scale.setScalar(scale)
    fresh.position.set(
      wasteX + (landing.x - wasteX) * t,
      h + dt * 75 - dt * dt * 4905 + scale * 4.4 * (1 - amount),
      landing.z * t
    )
    fresh.rotation.set(dt * spin.x, dt * spin.y, dt * spin.z)
  }
  const dispose = () => {
    types.forEach(({ mesh }) => {
      mesh.dispose()
      mesh.geometry.dispose()
    })
    material.dispose()
    prototype.dispose()
    root.removeFromParent()
  }
  return { root, update, paint, dispose }
}
function countBeforeTime(data: Float64Array, t: number) {
  let l = 0,
    r = data.length / N - 1
  while (l < r) {
    const mid = (l + r) >> 1
    if (data[mid * N] < t) l = mid + 1
    else r = mid
  }
  return l * N
}
