import * as T from 'three'
import { scraps } from './scraps'
import { C, N, phaseCode, width, type Frame, type Job } from './motion'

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
