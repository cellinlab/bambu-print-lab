import * as T from 'three'
import { scraps } from './scraps'
import { C, N, phaseCode, width, type Frame, type Job } from './motion'

// The long axis of each bead is the local Y axis of a cylinder. X is transverse
// in the plate plane, Z is normal to the bed. Only the unfinished bead changes.
const crossSection = new T.CylinderGeometry(1, 1, 1, 8, 1)
const plastic = new T.MeshStandardMaterial({ roughness: 0.63, metalness: 0.015 })
const transform = new T.Matrix4()
function bead(x: number, y: number, z: number, X: number, Y: number, h: number, w = width) {
  const l = Math.hypot(X - x, Y - y) || 0.00001
  const u = (X - x) / l,
    v = (Y - y) / l
  const r = w * 0.51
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
// Some priming paths specify E and Z directly, independent of the sliced bead.
function segment(job: Job, i: number, x: number, y: number, z: number) {
  const { data } = job
  const primer = data[i + C.phase] === phaseCode('prime')
  const h = primer ? z : job.height
  const w = primer ? data[i + C.vol] / data[i + C.length] / h + h * (1 - Math.PI / 4) : width
  return bead(data[i - N + C.x], data[i - N + C.y], z, x, y, h, w)
}
function strands(job: Job, indices: number[]) {
  const { data } = job
  const mesh = new T.InstancedMesh(crossSection, plastic, indices.length)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  mesh.raycast = () => {}
  indices.forEach((i, k) => mesh.setMatrixAt(k, segment(job, i, data[i + C.x], data[i + C.y], data[i + C.z])))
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
    extra: number[] = [],
    scaffold: number[] = []
  const { data } = job
  const prime = phaseCode('prime'),
    tower = phaseCode('tower')
  for (let i = N; i < data.length; i += N) {
    if (data[i + C.beads] === data[i - N + C.beads]) continue
    const aux = data[i + C.phase] === prime || data[i + C.phase] === tower
    ;(aux ? extra : data[i + C.role] ? scaffold : model).push(i)
  }
  const body = strands(job, model),
    auxiliary = strands(job, extra),
    supports = strands(job, scaffold)
  body.mesh.name = 'print-part'
  auxiliary.mesh.name = 'print-prime'
  supports.mesh.name = 'print-supports'
  const tip = new T.Mesh(crossSection, plastic.clone())
  tip.matrixAutoUpdate = false
  tip.name = 'print-active-bead'
  bed.add(body.mesh, auxiliary.mesh, tip, supports.mesh)
  let showSupports = true,
    tipEnabled = false,
    supportTip = false
  function setSupports(show: boolean) {
    showSupports = show
    supports.mesh.visible = show && body.mesh.visible
    tip.visible = tipEnabled && (show || !supportTip)
  }
  const bin = scraps(job)
  let palette: T.Color[] = [],
    key = ''
  function update(f: Frame, colors: string[], preview: boolean, explode: number, modelOnly = false) {
    if (key !== colors.join()) {
      key = colors.join()
      palette = colors.map((s) => new T.Color(s))
      body.paint(palette)
      auxiliary.paint(palette)
      supports.paint(palette)
      bin.paint(palette)
    }
    body.mesh.visible = explode < 0.001
    auxiliary.mesh.visible = explode < 0.001 && !preview && !modelOnly
    body.seek(preview ? Infinity : f.index)
    auxiliary.seek(f.index)
    supports.seek(preview ? Infinity : f.index)
    supportTip = !!data[f.index + C.role]
    tipEnabled = f.active && !preview && explode < 0.001 && (!modelOnly || ['skin', 'wall', 'infill'].includes(f.phase))
    setSupports(showSupports)
    // Refresh even a hidden support tip so a paused visibility toggle never
    // exposes a stale transform from an earlier layer.
    if (tipEnabled) {
      tip.matrix.copy(segment(job, f.index, f.x, f.y, f.z))
      tip.matrixWorldNeedsUpdate = true
      tip.material.color.copy(palette[f.slot])
    }
    bin.root.visible = explode < 0.001 && !preview && !modelOnly
    bin.update(f)
  }
  function dispose() {
    body.mesh.dispose()
    auxiliary.mesh.dispose()
    supports.mesh.dispose()
    bed.removeFromParent()
    tip.material.dispose()
    bin.dispose()
  }
  return { update, dispose, setSupports, group: bed, body: body.mesh, bin: bin.root }
}
