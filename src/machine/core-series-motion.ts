import * as T from 'three'
import type { Frame } from '../sim/motion'
import { box, group, part, cyl, label, fastener } from './kit'
import { joinPlastics } from './h3-ams-parts'
import { flex } from './head'
import { chainPath, links } from './h3-chain'
import {
  coat,
  ink,
  black,
  carbon,
  gray,
  steel,
  alloy,
  wire,
  yellow,
  sides,
  coreSlot,
  type Layout,
} from './core-series-layout'
import { feedFraction, movingStock } from './core-series-feed'

export function bridge(parent: T.Group, l: Layout) {
  const base = part(
    parent,
    'core-xy',
    'CoreXY 运动系统',
    '左右后置电机通过两层同步带共同驱动横梁与小车。',
    [0, l.bedY, 0],
    [0, 72, 0]
  )
  const beam = group(base),
    carriage = group(beam)
  const rollers: Array<{ g: T.Group; sign: number }> = []
  const beltA = group(beam),
    beltB = group(beam)
  const xy = part(
    beam,
    'core-xy-bars',
    l.second ? '双金属导杆' : '双碳纤维导杆',
    l.second ? '工具头沿表面硬化的双光杆滑动。' : '横梁使用两根轻质碳纤维管。',
    [0, 0, 0],
    [0, 21, -53]
  )
  for (const y of [28, 76]) {
    cyl(xy, l.second ? 4.3 : 5.25, 337, [0, y, -20], l.second ? steel : carbon, 'x')
    if (!l.second) cyl(xy, 4.5, 338, [0, y, -20], ink, 'x')
  }
  for (const s of sides) {
    const motor = part(
      base,
      'core-motor-' + s,
      (s < 0 ? 'B' : 'A') + ' 轴步进电机',
      '后侧张紧座、驱动轮与双层转向轮。',
      [s * 149, -20, -166],
      [s * 67, 25, -82]
    )
    box(motor, [40, 39, 39], [0, -6, 0], black, 2)
    for (const dy of [-25, 13]) {
      box(motor, [41, 4, 40], [0, dy, 0], alloy, 1.3)
      for (const x of [-15, 15]) for (const z of [-14, 14]) fastener(motor, [x, dy + 2, z], 'y', 1.7)
    }
    cyl(motor, 3.2, 67, [0, 45, 0], steel)
    label(motor, '⚠', [0, -8, 19.9], 16, 15, '#ffc640')
    const guide = part(
      base,
      'core-y-' + s,
      (s < 0 ? '左' : '右') + '纵向导轨',
      '滑块沿导杆在舱内前后移动。',
      [s * 168, 53, 0],
      [s * 81, 0, 0]
    )
    box(guide, [12, 42, 355], [s * 13, 0, -4], coat, 1.4)
    cyl(guide, 5.4, 342, [0, 0, -4], steel, 'z')
    for (const z of [-171, 163]) box(guide, [19, 26, 11], [2 * s, 0, z], black, 1.7)
    const slide = part(
      beam,
      'core-slider-' + s,
      (s < 0 ? '左' : '右') + '横梁滑块',
      '直线轴承与两只惰轮。',
      [s * 168, 53, -20],
      [s * 49, 28, 0]
    )
    box(slide, [19, 70, 25], [0, 0, 0], black, 2)
    cyl(slide, 7.6, 26, [0, 0, 0], alloy, 'z')
    for (const dy of [-25, 23]) {
      box(slide, [20, 15, 28], [-s * 2, dy, 0], coat, 1.5)
      fastener(slide, [0, dy, 14], 'z', 2)
    }
    const y = s === -1 ? 43 : 62
    for (const [node, x, dy, z] of [
      [base, 149 * s, y, -166],
      [base, 168 * s, y, 160],
      [beam, 158 * s, y, -26],
    ] as const) {
      const wheel = group(node, [x, dy, z])
      rollers.push({ g: wheel, sign: s })
      cyl(wheel, 7.2, 8, [0, 0, 0], gray)
      for (const side of sides) cyl(wheel, 8.5, 1.3, [0, 4.5 * side, 0], alloy)
      cyl(wheel, 2.3, 13, [0, 0, 0], ink)
      cyl(wheel, 0.9, 1, [4, 5, 0], black)
    }
    for (const dz of [-7.2, 7.2]) {
      box(xy, [317, 6.5, 1.3], [0, y, -26 + dz], ink)
      box(guide, [1.3, 6.5, 327], [dz, y - 53, 0], black)
    }
    const teeth = s === -1 ? beltA : beltB
    for (let i = -78; i <= 78; i++) box(teeth, [1.08, 6.4, 0.7], [i * 2, y, -17.96], coat)
  }
  return {
    carriage,
    move(x: number, z: number) {
      beam.position.z = z
      carriage.position.x = x
      beltA.position.x = (x + z) % 2
      beltB.position.x = (x - z) % 2
      for (const { g, sign } of rollers) g.rotation.y = (x + z * sign) / 7.2
    },
  }
}

// Same open-link construction as the larger machine, remapped to the smaller
// chamber. Width and height clearances are independent. Endpoint locations
// are computed in the machine frame rather than accumulated frame to frame.
function wiring(parent: T.Group, l: Layout) {
  const carrier = part(
    parent,
    'core-cable',
    l.open ? '工具头活动线束' : '工具头线缆拖链',
    l.open ? '松弛线缆随平台上方的小车移动。' : '机后入线，从右侧回弯，按舱内净高缩放链路。',
    [0, 0, 0],
    [0, 92, -39]
  )
  const y = l.bedY + 96
  if (l.open) {
    const cord = flex(carrier, 2.15, wire)
    box(carrier, [14, 18, 17], [-86, y + 10, -182], black, 1.6)
    const a = new T.Vector3(-86, y + 10, -177),
      b = new T.Vector3(-74, y + 93, -112),
      c = b.clone(),
      d = b.clone()
    return (x: number, z: number) => {
      cord.set(a, b, c.set(x + 15, y + 93, z - 24), d.set(x, y - 5, z - 18))
      return undefined
    }
  }
  const ref = new T.Group()
  for (const s of sides) {
    box(ref, [1, 1.4, 7.4], [0.5, s * 4.7, 0], coat)
    box(ref, [0.56, 8.5, 1.2], [0.5, 0, s * 3.15], gray)
  }
  box(ref, [1.05, 3.5, 3.5], [0.5, 0, 0], l.second ? yellow : ink)
  joinPlastics(ref, new Set([coat, gray, ink, yellow]))
  const source = ref.children[0] as T.Mesh
  const chain = new T.InstancedMesh(source.geometry, source.material, links)
  chain.instanceMatrix.setUsage(T.DynamicDrawUsage)
  chain.frustumCulled = false
  carrier.add(chain)
  const curve = chainPath(),
    sx = 0.792,
    sy = l.second ? 0.313 : 0.25
  box(carrier, [111, 12, 10], [-54, y + 22 * sy, -171], black, 1.5)
  for (let k = 0; k < 11; k++) box(carrier, [6.2, 9.8, 12], [-104 + k * 10, y + 22 * sy, -171], gray, 0.45)
  const centre = Array.from({ length: links + 1 }, () => new T.Vector3())
  const tip = group(carrier)
  cyl(tip, 4, 9, [0, -4, 0], black)
  if (l.second) cyl(tip, 2.1, 7, [0, -8.5, 0], yellow)
  const a = new T.Vector3(),
    b = a.clone(),
    axis = a.clone(),
    up = a.clone(),
    side = a.clone()
  const m = new T.Matrix4(),
    normal = new T.Vector3(0, 1, 0)
  const mount = (p: T.Vector3, q: T.Vector3) => p.set(q.x * sx, y + (q.y - 508) * sy, q.z * sx)
  return (x: number, z: number) => {
    const path = curve(x / sx, (z - (l.dual ? 25 : 18)) / sx + 41)
    mount(a, path[0])
    centre[0].copy(a)
    for (let i = 0; i < links; i++) {
      mount(b, path[i + 1])
      centre[i + 1].copy(b)
      axis.subVectors(b, a)
      side.crossVectors(axis, normal).normalize()
      up.crossVectors(side, axis).normalize()
      m.makeBasis(axis, up, side).setPosition(a)
      chain.setMatrixAt(i, m)
      a.copy(b)
    }
    tip.position.copy(a)
    chain.instanceMatrix.needsUpdate = true
    chain.boundingSphere = null
    return centre
  }
}

// Bring the tubes in over the rear frame, then follow the moving chain.
// The last links remain unrestrained so the tube ends can turn down into
// the inlets. X2D's guided pair separates towards its two toolhead ports.
const samples = 80
const ring = Array.from({ length: 9 }, (_, k) => [Math.cos((2 * Math.PI * k) / 9), Math.sin((2 * Math.PI * k) / 9)])
function attachGuide(
  l: Layout,
  slot: number,
  tube: T.Group,
  guide: ReturnType<typeof flex>,
  stock: ReturnType<typeof flex>
) {
  const points = Array.from({ length: 8 + links + 1 }, () => new T.Vector3())
  const path = new T.CatmullRomCurve3(points)
  const clamps = [6, 14, 22, 29].map((k) => {
    const g = group(tube)
    cyl(g, 2.82, 3.9, [0, 0, 0], black, 'x', 14)
    if (!l.dual) box(g, [3.8, 7.5, 1.6], [0, -3.6, 0], black, 0.37)
    const tie = l.dual ? group(tube) : undefined
    if (tie) box(tie, [2.7, 1, 1.35], [0, -0.5, 0], black)
    return { g, k, tie }
  })
  const v = new T.Vector3(),
    u = v.clone(),
    n = v.clone(),
    p = v.clone(),
    t = v.clone()
  const up = new T.Vector3(0, 1, 0),
    basis = new T.Matrix4()
  const skins = [guide, stock].map(({ mesh }, i) => ({
    geo: mesh.geometry,
    pos: mesh.geometry.getAttribute('position'),
    nor: mesh.geometry.getAttribute('normal'),
    r: i ? 0.875 : 2.08,
  }))
  // Compensate the shorter distance through a vertical return with a
  // shallow, unclipped loop before the first clip. Use chord lengths while
  // solving, then smooth the route at the mesh sampling resolution.
  const bow = new Float64Array(15)
  for (let i = 0; i < 15; i++) bow[i] = Math.sin((Math.PI * i) / 14) ** 2
  function measure(offset: number) {
    let length = 0
    for (let k = 1; k < 15; k++) {
      const a = points[k],
        b = points[k - 1]
      length += Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z + offset * (bow[k] - bow[k - 1]))
    }
    return length
  }
  return (a: T.Vector3, d: T.Vector3, chain: T.Vector3[]) => {
    const smooth = T.MathUtils.smoothstep
    const sign = slot ? 1 : -1
    const nearWall = smooth(d.x - sign * 9, 118, 139)
    const folded = 1 - smooth(d.z, 53, 120)
    for (let k = 0; k <= links; k++) {
      const o = points[8 + k].copy(chain[k])
      if (l.dual) {
        // The return can become nearly vertical. A lateral offset from
        // tangent × up would reverse at that bend, crossing the two paths.
        // Keep the feed order in chassis coordinates and pass the main
        // line above the auxiliary one through the rear slack loop.
        const curl = smooth(k, 8, 17) * folded * (1 - smooth(k, 30, links))
        o.x += sign * (4.5 + 1.5 * smooth(k, 14, 26)) - 20 * curl - 6 * nearWall * smooth(k, 22, 31)
        o.z += 10 * curl
        const clearance = 11.9 + 8 * (1 - smooth(k, 6, 17))
        o.y = Math.min(465.5 + slot * 1.85, o.y + clearance) - sign * 3.65
      } else o.y += 8.35
      if (k > links - 5) {
        const q = (k - links + 5) / 5
        o.lerp(d, q * q * (3 - 2 * q))
        o.y += q * (1 - q) * (l.dual ? 20 : 36)
        if (l.dual) {
          // Clear the chain swivel immediately behind the two inlets.
          const bend = q * q * (1 - q)
          o.x -= 9 * nearWall * bend
          o.z += (5 + 20 * nearWall) * bend
        }
      }
    }
    for (let k = 0; k < 8; k++) {
      const q = k / 8
      points[k].lerpVectors(a, points[8], q)
      points[k].z += q * (1 - q) * 9
      points[k].y += q * (1 - q) * (l.dual ? 36 : 7)
    }
    let spare = slot ? 504 : 451
    for (let i = 15; i < points.length; i++) spare -= points[i].distanceTo(points[i - 1])
    let low = 0,
      high = 74
    for (let step = 0; step < 16; step++) {
      const q = (low + high) / 2
      if (measure(q) < spare) low = q
      else high = q
    }
    for (let k = 1; k < 14; k++) points[k].z += low * bow[k]
    // The rear glass support projects below the rest of the lid.
    if (l.dual)
      for (let k = 0; k < 14; k++) {
        const c = points[k]
        c.y = Math.min(c.y, 463 - slot * 7.3 + 8 * smooth(c.z, -173, -156))
      }
    for (const { g, k, tie } of clamps) {
      g.position.copy(points[8 + k])
      if (tie) {
        tie.position.copy(g.position)
        const span = t.subVectors(g.position, chain[k])
        tie.scale.y = span.length()
        tie.quaternion.setFromUnitVectors(up, span.normalize())
        t.subVectors(points[8 + k + 1], points[8 + k - 1]).normalize()
      } else t.subVectors(chain[k + 1], chain[k - 1]).normalize()
      v.crossVectors(t, up).normalize()
      u.crossVectors(v, t).normalize()
      g.quaternion.setFromRotationMatrix(basis.makeBasis(t, u, v))
    }
    u.copy(up)
    for (let k = 0; k <= samples; k++) {
      path.getPoint(k / samples, p)
      path.getTangent(k / samples, t)
      v.crossVectors(t, u).normalize()
      u.crossVectors(v, t).normalize()
      for (let j = 0; j < 9; j++) {
        const i = k * 9 + j
        n.copy(u).multiplyScalar(ring[j][0]).addScaledVector(v, ring[j][1])
        for (const skin of skins) {
          skin.nor.setXYZ(i, n.x, n.y, n.z)
          skin.pos.setXYZ(i, p.x + n.x * skin.r, p.y + n.y * skin.r, p.z + n.z * skin.r)
        }
      }
    }
    for (const skin of skins) {
      skin.pos.needsUpdate = skin.nor.needsUpdate = true
      skin.geo.computeBoundingSphere()
    }
  }
}

export function feedHarness(parent: T.Group, l: Layout) {
  const update = wiring(parent, l)
  if (l.dual) {
    const extruder = part(
      parent,
      'core-bowden',
      '背部辅助挤出机',
      '独立远程挤出机将副料推入右侧热端。',
      [-132, 404, -218],
      [-72, 50, -105]
    )
    box(extruder, [51, 63, 27], [0, 0, 0], coat, 3)
    box(extruder, [43, 57, 4], [0, 0, -14], black, 1.5)
    cyl(extruder, 13, 5, [0, 5, -16], gray, 'z')
    cyl(extruder, 4.4, 8, [0, 5, -16], steel, 'z')
    for (const s of sides) {
      cyl(extruder, 5.6, 7, [0, s * 31, 0], ink)
      for (const a of sides) fastener(extruder, [16 * s, 21 * a, -16], 'z', 2, true)
    }
  }
  const bundle = Array.from({ length: l.dual ? 2 : 1 }, (_, i) => {
    const tube = part(
      parent,
      'core-ptfe-' + i,
      i ? '副热端导料管' : '主热端导料管',
      '管内有色芯线对应当前通道。管路变形为两端约束的曲线。',
      [0, 0, 0],
      [0, 72 + 32 * i, 0]
    )
    const entry = i ? l.entryAux : l.entry
    const a = new T.Vector3(...entry),
      b = a.clone(),
      c = a.clone(),
      d = a.clone()
    cyl(tube, 6.25, 13, entry, black, 'z')
    cyl(tube, 4.3, 15, entry, alloy, 'z')
    const shell = flex(
      tube,
      2.08,
      new T.MeshStandardMaterial({
        color: '#dadce0',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        roughness: 0.23,
      }),
      samples
    )
    const stock = new T.MeshStandardMaterial({ color: '#f0efe8' })
    const core = flex(tube, 0.875, stock, samples)
    const advance = movingStock(core.mesh, !!i, 3, true)
    const draw = l.open ? undefined : attachGuide(l, i, tube, shell, core)
    return (x: number, z: number, f: Frame, colors: string[], chain?: T.Vector3[]) => {
      d.set(x + (l.dual ? (i ? 9 : -9) : 0), l.bedY + 92, z - 4)
      const room = 78
      b.set(a.x + 14, a.y + room * 0.54, a.z + 95 + i * 26)
      c.set(d.x + (i ? 48 : -57), d.y + room * 1.58, d.z + 29)
      if (chain && draw) draw(a, d, chain)
      else for (const route of [shell, core]) route.set(a, b, c, d)
      const loaded = coreSlot(f, l, i)
      advance(feedFraction(f, loaded))
      stock.color.set(colors[loaded] ?? '#f3f1e9')
    }
  })
  return (x: number, z: number, f: Frame, colors: string[]) => {
    const points = update(x, z)
    for (const line of bundle) line(x, z, f, colors, points)
  }
}
