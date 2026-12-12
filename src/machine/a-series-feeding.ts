import * as T from 'three'
import { box, cyl, group, mat, part } from './kit'
import { flex } from './a-series-flex'
import { contour } from './chassis-detail'

// Distances from the end of the PTFE collet. The machine dimensions are
// estimates from the assembled tool. Standby filament is still in the guide.
const bladeY = 48.8
const mouthY = 146
const inside = mouthY - bladeY
const setback = 6.8
const clipDistance = 54
// Small fore/aft offsets for the staggered feeder pairs (mm). Controls
// are in the machine frame so rotating the AMS cannot swap guide lanes.
const fanOut = [-22, 31, 0, -38]
const approach = [-65, 64, 20, -45]
const sleeves: [number, number][] = [
  [-3.5, -3.5],
  [-3.5, 3.5],
  [3.5, 3.5],
  [3.5, -3.5],
]

function keeper(parent: T.Group) {
  const clasp = group(parent)
  clasp.name = 'ams-keeper'
  // BV1mp4y1d7Xe 00:59.80. White twin jaws, with a gap in the middle.
  const resin = mat(0xe1e1de)
  const outline = contour(13.6, 13.6, 3.25)
  for (const [x, z] of sleeves) {
    const bore = new T.Path()
    bore.absarc(x, z, 2.33, 0, 2 * Math.PI, true)
    outline.holes.push(bore)
  }
  const shape = new T.ExtrudeGeometry(outline, {
    depth: 6.1,
    bevelSegments: 2,
    bevelSize: 0.12,
    bevelThickness: 0.18,
    curveSegments: 8,
  })
  const keeper = new T.Mesh(shape, resin)
  keeper.rotation.x = Math.PI / 2
  keeper.position.y = 3.05
  keeper.castShadow = true
  clasp.add(keeper)
  for (const side of [-1, 1]) {
    box(clasp, [4.85, 5.89, 1.47], [side * 3.56, 0, 6.79], resin, 0.39)
    box(clasp, [1.44, 5.78, 4.15], [side * 6.75, 0, -3.22], resin, 0.52)
  }
  return clasp
}

function hubCore(inlet: T.Object3D, material: T.MeshStandardMaterial, slot: number) {
  const hub = inlet.parent!
  const head = hub.parent!
  const stages = [
    [hub, 146, 113],
    [hub, 113, 102],
    [head.getObjectByName('head-sensor') ?? hub, 102, 90],
    [head.getObjectByName('head-drive') ?? hub, 90, bladeY],
  ] as const
  const x = inlet.position.x,
    z = inlet.position.z
  const spans = stages.map(([parent, y0, y1], k) => {
    const start = new T.Vector3(k < 2 ? x : 0, y0, k < 2 ? z : 0)
    const end = new T.Vector3(k < 1 ? x : 0, y1, k < 1 ? z : 0)
    const radius = 0.875
    const filament = cyl(parent, radius, 1, [0, 0, 0], material, 'y', 12)
    filament.userData.dynamic = true
    filament.name = 'ams-core-' + slot + '-' + (k + 1)
    const dir = end.clone().sub(start)
    filament.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize())
    return (tipY: number, tailY: number) => {
      const first = T.MathUtils.clamp((y0 - tailY) / (y0 - y1), 0, 1)
      const fraction = Math.max(0, T.MathUtils.clamp((y0 - tipY) / (y0 - y1), 0, 1) - first)
      filament.visible = fraction > 0
      filament.scale.y = fraction * dir.length()
      filament.position.copy(start).addScaledVector(dir, first + fraction / 2)
    }
  })
  return (tipY: number, tailY: number) => {
    for (const span of spans) span(tipY, tailY)
  }
}

/**
 * A fixed bend through the four cable clip bores, then an independent free
 * arc to each roller box. All four channels use the same moving clip frame.
 * Retraction leaves the rest of the PTFE guide threaded.
 */
export function guide(ams: T.Group, inlet: T.Object3D, outlet: T.Object3D, i: number, target = i <= 2 ? 737 : 825) {
  const carrier = part(
    ams,
    'ams-tube-' + i,
    'PTFE 导管 ' + i,
    '导管从送料器穿过四孔线夹，接入工具头。退料时，线头先退出切料区，再停在管口上方。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const tint = new T.MeshStandardMaterial({ color: 0xd2d3d6, roughness: 0.35, metalness: 0.07 })
  const sleeve = new T.MeshStandardMaterial({
    color: 0xd6dade,
    roughness: 0.4,
    metalness: 0.03,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  })
  const outer = flex(carrier, 2.1, sleeve, 56),
    core = flex(carrier, 0.875, tint, 56)
  const bend = flex(carrier, 2.1, sleeve, 14),
    inner = flex(carrier, 0.875, tint, 14)
  outer.mesh.name = 'ams-free-' + i
  bend.mesh.name = 'ams-bend-' + i
  core.mesh.name = 'ams-guide-core-' + i
  inner.mesh.name = 'ams-bend-core-' + i
  const setInside = hubCore(inlet, tint, i)
  const [offset, lateral] = sleeves[i - 1]
  const clip = i === 2 ? keeper(inlet.parent as T.Group) : undefined
  const head = inlet.parent!,
    worldHead = new T.Vector3()
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    d = new T.Vector3()
  const start = new T.Vector3(),
    b0 = new T.Vector3(),
    c0 = new T.Vector3()
  const entry = new T.Vector3(),
    q = new T.Vector3(),
    r = new T.Vector3()
  const oldHead = new T.Vector3(Infinity),
    oldOutlet = new T.Vector3(Infinity)
  const inletTangent = new T.Vector3(),
    exitTangent = new T.Vector3()
  const frost = new T.Color(0xe2e1de)
  const tip = new T.Mesh(new T.SphereGeometry(0.87, 10, 6), tint)
  tip.name = 'ams-standby-' + i
  tip.userData.dynamic = true
  carrier.add(tip)
  const inv = new T.Quaternion(),
    lateralAxis = new T.Vector3()
  let oldGap = -1,
    oldExplode = -1

  let oldTail = Infinity
  // Clip a consumed strand from its AMS end. The PTFE itself stays put.
  const p1 = new T.Vector3(), p2 = new T.Vector3(), p3 = new T.Vector3()
  function prefix(path: typeof outer, wire: typeof core, length: number) {
    wire.mesh.visible = length > 1e-4
    if (!wire.mesh.visible) return
    const curve = path.bezier
    const { v0, v1, v2, v3 } = curve
    if (Number.isFinite(length)) {
      curve.updateArcLengths()
      if (length < curve.getLength()) {
        const t = curve.getUtoTmapping(length / curve.getLength(), length)
        p1.lerpVectors(v0, v1, t)
        p2.lerpVectors(p1, p3.lerpVectors(v1, v2, t), t)
        wire.set(v0, p1, p2, curve.getPoint(t, p3))
        return
      }
    }
    wire.set(v0, v1, v2, v3)
  }
  function trim(gap: number, remaining: number) {
    prefix(outer, core, remaining - inside - bend.bezier.getLength())
    oldTail = remaining
    // Forward traversal: first the last few millimetres of PTFE, then
    // the manifold, filament sensor, drive rollers, and cutter plane.
    const withdraw = (inside + setback) * gap
    const mm = Math.max(0, withdraw - inside)
    setInside(Math.min(mouthY, bladeY + withdraw), bladeY + remaining)
    let u = mm / (3 * start.distanceTo(b0))
    if (mm > 0) for (let k = 0; k < 3; k++) u *= mm / bend.bezier.getPoint(u, q).distanceTo(start)
    r.lerpVectors(c0, a, u)
    q.lerpVectors(b0, c0, u).lerp(r, u)
    bend.bezier.getPoint(u, entry)
    if (remaining < inside + bend.bezier.getLength()) prefix(bend, inner, remaining - inside)
    else {
      inner.mesh.visible = true
      inner.set(entry, q, r, a)
    }
    tip.position.copy(entry)
    tip.visible = mm > 0 && remaining > 0
    oldGap = gap
  }

  return (color: string, explode: number, gap: number, remaining = Infinity) => {
    tint.color.set(color)
    sleeve.color.copy(tint.color).lerp(frost, 0.75)
    head.getWorldPosition(worldHead)
    carrier.worldToLocal(outlet.getWorldPosition(d))
    if (oldHead.distanceToSquared(worldHead) + oldOutlet.distanceToSquared(d) < 1e-6 && oldExplode === explode) {
      if (gap !== oldGap || remaining !== oldTail) trim(gap, remaining)
      return
    }
    oldHead.copy(worldHead)
    oldOutlet.copy(d)
    oldExplode = explode
    carrier.getWorldQuaternion(inv).invert()
    // A circular bend with a shared centre. The two inner channels have
    // a marginally shorter fixed bend. Their residual lengths are solved
    // independently, so they stay parallel in the clip while the carriage moves.
    const angle = T.MathUtils.clamp((ams.position.x - worldHead.x) / 800, 0.12, 0.88)
    const radius = clipDistance / angle,
      cs = Math.cos(angle),
      sn = Math.sin(angle)
    const hk = (4 / 3) * (radius - offset) * Math.tan(angle / 4)
    const cx = radius * (1 - cs),
      cy = mouthY + radius * sn
    if (clip) {
      clip.position.set(cx, cy, 1)
      clip.rotation.z = -angle
    }
    start.copy(inlet.position)
    b0.copy(start)
    b0.y += hk
    a.set(cx + cs * offset, cy - sn * offset, 1 + lateral)
    c0.copy(a).addScaledVector(inletTangent.set(sn, cs, 0), -hk)
    for (const pt of [start, b0, c0, a]) carrier.worldToLocal(head.localToWorld(pt))
    bend.set(start, b0, c0, a)
    inletTangent.subVectors(a, c0).normalize()
    exitTangent.set(0, 1, 0).transformDirection(outlet.matrixWorld)
    exitTangent.x *= 0.32
    exitTangent.z *= 0.48
    exitTangent.normalize().applyQuaternion(inv)
    lateralAxis.set(0, 0, 1).applyQuaternion(inv)
    const available = target - (radius - offset) * angle + 80 * explode
    const curve = outer.bezier
    curve.v0.copy(a)
    curve.v3.copy(d)
    let lo = 24,
      hi = 875
    for (let j = 0; j < 15; j++) {
      const rise = (lo + hi) / 2
      b.copy(a).addScaledVector(inletTangent, rise)
      c.copy(d).addScaledVector(exitTangent, rise)
      b.addScaledVector(lateralAxis, fanOut[i - 1])
      c.addScaledVector(lateralAxis, approach[i - 1])
      c.y += (i - 2.5) * 11
      curve.v1.copy(b)
      curve.v2.copy(c)
      let length = 0
      q.copy(a)
      for (let k = 1; k <= 56; k++) {
        curve.getPoint(k / 56, r)
        length += r.distanceTo(q)
        q.copy(r)
      }
      if (length < available) lo = rise
      else hi = rise
    }
    outer.set(a, b, c, d)
    if (Number.isFinite(remaining)) bend.bezier.updateArcLengths()
    trim(gap, remaining)
  }
}
