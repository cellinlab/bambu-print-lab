import * as T from 'three'
import { box, group, cyl } from './kit'
import { flex } from './head'
import { work, front, stroke } from './h3-bridge'
import { graphite, rubber, wire } from './h3-ams-parts'
import { advancingCore, feedRoutes } from './h3-ams-feed'
import type { Frame } from '../sim/motion'

// The roof is an opening, not a row of sockets. The downstream assembly is
// continuous from the pneumatic fitting on the AMS to the top of a PrintTool.
// Distances follow the curved tube from the tool, in mm (replace-printtool).
const sections = 72
const sides = 9
const fixed = [60, 120, 180, 240]
const basis = Array.from({ length: sections + 1 }, (_, i) => {
  const t = i / sections
  const b = [1, 6, 15, 20, 15, 6, 1].map((n, j) => n * t ** j * (1 - t) ** (6 - j))
  // Lift/bow the shoulders of the curve without moving either end.
  // Profile of the small inward sweep observed during the 6 → 2 change.
  const sweep = T.MathUtils.smoothstep(t, 0.24, 0.52) * (1 - T.MathUtils.smoothstep(t, 0.52, 0.87))
  return { b, sweep, dy: 6 * b[3] + 42 * b[4], dz: 19 * b[3] + 111 * b[4] + 43 * b[5] }
})
const vectors = () => basis.map(() => new T.Vector3())

// A sextic Bézier with a vertical tool tangent and a horizontal AMS tangent.
// Solve the service loop anew for the requested pose, independent of frame
// order. The free span can draw extra length on long moves beyond the rack.
// This is a kinematic approximation; the slider and friction are not solved.
export class Umbilical {
  readonly positions = vectors()
  readonly cable = vectors()
  readonly core = vectors()
  readonly tangent = vectors()
  readonly across = vectors()
  readonly normal = vectors()
  readonly mm = new Float64Array(sections + 1)
  readonly fixed = fixed.map((distance) => ({ distance, center: new T.Vector3(), rotation: new T.Quaternion() }))
  private readonly controls = Array.from({ length: 7 }, () => new T.Vector3())
  private readonly seat = new T.Vector3(Infinity, 0, 0)
  private readonly basisMatrix = new T.Matrix4()
  private readonly dir = new T.Vector3()
  private readonly u = new T.Vector3()
  private readonly v = new T.Vector3()
  private exploded = -1
  readonly slot: number
  readonly rest: number
  constructor(slot: number, readonly p3 = false) {
    this.slot = slot
    const route = feedRoutes[slot]
    this.rest = p3 ? 272 : 294 + 0.003 * (route.mainX - route.endX) ** 2
  }

  private measure(bow: number) {
    let total = 0,
      last = this.positions[0]
    for (let i = 1; i <= sections; i++) {
      const current = this.positions[i],
        a = basis[i - 1],
        b = basis[i]
      const x = current.x - last.x,
        y = current.y - last.y + bow * (b.dy - a.dy),
        z = current.z - last.z + bow * (b.dz - a.dz)
      total += Math.sqrt(x * x + y * y + z * z)
      last = current
    }
    return total
  }

  update(socket: T.Vector3, explode = 0) {
    if (this.seat.equals(socket) && this.exploded === explode) return false
    this.seat.copy(socket)
    this.exploded = explode
    // Tool coordinates on P3C sit 45 mm below this shared assembly.
    const { mainX, endX, offset } = this.p3
      ? { mainX: (this.slot - 3) * 38, endX: (this.slot - 3) * 38, offset: [0, 60, 0] }
      : feedRoutes[this.slot]
    const topX = mainX + offset[0] * explode,
      topY = (this.p3 ? 675 : 689) + offset[1] * explode,
      topZ = (this.p3 ? 40 : 47) + offset[2] * explode
    const bypass = this.slot === 7
    const x = socket.x,
      y = socket.y,
      z = socket.z + (bypass ? 5.6 : 0)
    const dx = endX - x,
      run = Math.hypot(dx, front - socket.z)
    const turn = T.MathUtils.smoothstep(run, 0, 80)
    const reach = T.MathUtils.smoothstep(run, 45, 192)
    const stretch = T.MathUtils.smoothstep(run, 112, 270)
    // As the hanger descends, draw the shoulders in towards their
    // respective guides. This keeps adjacent loops clear on withdrawal.
    const dip = T.MathUtils.smoothstep(work + stroke + 97.5 - y, 0, stroke) * (1 - reach)
    const p = this.controls
    p[0].set(x, y, z)
    p[1].set(x, y + 37 + 14 * stretch, z)
    p[2].set(x + 0.127 * dx, y + 74 + 5 * stretch, z + 3 + 0.12 * (119 - z) * turn)
    p[3].set(x + 0.72 * dx, 631 - 51 * reach + explode * 23, z + (front - z) * 0.59 - 22 * turn)
    p[4].set(
      endX + 0.096 * dx + 0.35 * (mainX - endX) * dip + explode * offset[0] * 0.55,
      688 - 91 * reach + explode * 32,
      topZ + 91 - 62 * turn + 10 * reach
    )
    p[5].set(topX, topY, topZ + 72 + 4 * reach)
    p[6].set(topX, topY, topZ)
    for (let i = 0; i <= sections; i++) {
      const pt = this.positions[i].set(0, 0, 0),
        b = basis[i].b
      for (let j = 0; j < 7; j++) pt.addScaledVector(p[j], b[j])
      pt.x += (mainX - endX) * 0.33 * basis[i].sweep * dip
    }
    // Bracket the length root. Saturate smoothly at full reach.
    let lo = -0.19,
      hi = 1.3
    if (this.measure(lo) < this.rest) {
      for (let i = 0; i < 16; i++) {
        const at = (lo + hi) / 2
        if (this.measure(at) < this.rest) lo = at
        else hi = at
      }
    }
    for (let i = 0; i <= sections; i++) {
      const pt = this.positions[i]
      pt.y += lo * basis[i].dy
      pt.z += lo * basis[i].dz
      if (i) this.mm[i] = this.mm[i - 1] + pt.distanceTo(this.positions[i - 1])
    }
    // Carry an orthonormal frame around the bend. A world-X translation
    // would bury the cable inside the sleeve on transverse moves.
    for (let i = 0; i <= sections; i++) {
      const t = this.tangent[i],
        u = this.across[i],
        v = this.normal[i],
        pt = this.positions[i]
      if (i === 0) t.set(0, 1, 0)
      else if (i === sections) t.set(0, 0, -1)
      else t.subVectors(this.positions[i + 1], this.positions[i - 1]).normalize()
      const a = t.x / (1 + t.y)
      u.set(1 - a * t.x, -t.x, -a * t.z)
      v.crossVectors(u, t)
      const inlet = T.MathUtils.smoothstep(this.mm[i] - this.mm[sections], -46, 0)
      this.cable[i]
        .copy(pt)
        .addScaledVector(u, -4.1)
        .addScaledVector(v, this.p3 ? 0 : 10 * inlet)
      this.core[i].copy(pt)
      if (bypass) this.core[i].addScaledVector(v, -5.6 - 4.9 * inlet)
    }
    let edge = 1
    for (const clip of this.fixed) {
      while (edge < sections && this.mm[edge] < clip.distance) edge++
      const f = (clip.distance - this.mm[edge - 1]) / (this.mm[edge] - this.mm[edge - 1])
      clip.center.lerpVectors(this.positions[edge - 1], this.positions[edge], f)
      this.dir.lerpVectors(this.tangent[edge - 1], this.tangent[edge], f).normalize()
      this.u.lerpVectors(this.across[edge - 1], this.across[edge], f)
      this.v.crossVectors(this.u, this.dir).normalize()
      this.u.crossVectors(this.dir, this.v)
      clip.rotation.setFromRotationMatrix(this.basisMatrix.makeBasis(this.u, this.dir, this.v))
    }
    return true
  }
}

const angles = Array.from({ length: sides }, (_, i) => [
  Math.cos((i * Math.PI * 2) / sides),
  Math.sin((i * Math.PI * 2) / sides),
])
function span(parent: T.Group, radius: number, material: T.Material, reverse = false) {
  const { mesh } = flex(parent, radius, material, sections)
  const pos = mesh.geometry.getAttribute('position') as T.BufferAttribute
  const nor = mesh.geometry.getAttribute('normal') as T.BufferAttribute
  const n = new T.Vector3()
  function draw(points: T.Vector3[], spine: Umbilical) {
    for (let i = 0; i <= sections; i++) {
      const center = points[i]
      for (let j = 0; j < sides; j++) {
        const [a, b] = angles[j]
        const k = (reverse ? sections - i : i) * sides + j
        n.copy(spine.across[i])
          .multiplyScalar(a)
          .addScaledVector(spine.normal[i], reverse ? b : -b)
        nor.setXYZ(k, n.x, n.y, n.z)
        pos.setXYZ(k, center.x + n.x * radius, center.y + n.y * radius, center.z + n.z * radius)
      }
    }
    pos.needsUpdate = nor.needsUpdate = true
    mesh.geometry.computeBoundingSphere()
  }
  return { mesh, draw }
}

export function createUmbilical(parent: T.Group, slot: number, material: T.MeshStandardMaterial, p3 = false) {
  const route = feedRoutes[slot]
  const spine = new Umbilical(slot, p3)
  const bypass = slot === 7
  const sleeve = new T.MeshStandardMaterial({
    color: '#a8becf',
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    roughness: 0.35,
  })
  const ptfe = span(parent, 2, sleeve)
  const filament = span(parent, bypass ? 1.425 : 0.875, material, true)
  const cable = span(parent, 1.3, wire)
  const fill = advancingCore(filament.mesh, slot, route.roof, route.tool)
  ptfe.mesh.renderOrder = 2
  // Three rubber rings and one hard snap tab. The extra #8 guide lies on
  // the back of the empty tube; the bare 2.85 mm strand occupies that guide.
  const clips = spine.fixed.map(({ distance }) => {
    const g = group(parent)
    if (distance === 120) {
      box(g, [8.7, 3.7, 5.4], [-1.95, 0, 0], graphite, 1.1)
      box(g, [2.15, 3.65, 4], [-4.4, 0, 3.7], rubber, 0.54)
    } else {
      const ring = cyl(g, 2.65, 2.9, [-1.75, 0, 0], rubber, 'y', 18)
      ring.scale.x = 1.72
    }
    if (bypass) box(g, [4.35, 2.6, 5.75], [0, 0, -4.42], rubber, 0.86)
    return g
  })
  return (socket: T.Vector3, f: Frame, mm: number, explode: number) => {
    if (spine.update(socket, explode)) {
      ptfe.draw(spine.positions, spine)
      cable.draw(spine.cable, spine)
      filament.draw(spine.core, spine)
      clips.forEach((g, i) => {
        g.position.copy(spine.fixed[i].center)
        g.quaternion.copy(spine.fixed[i].rotation)
      })
    }
    fill(f, mm)
  }
}
