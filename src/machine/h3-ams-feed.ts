import * as T from 'three'
import { firstLoadMM, type Frame as AMSFrame } from '../sim/motion'
import { box, cyl, group, part, tube, type V } from './kit'
import { row, mesh, black, gray, graphite, silver, orange, rubber, wire } from './h3-ams-parts'

// Feed length is measured along the neutral, docked path. It represents
// stock already present in the printer, separate from the planner's E.
function feedRoute(k: number) {
  const { x, s } = row(k),
    side = k < 5 ? -1 : 1,
    j = side < 0 ? k : 8 - k
  const mainX = (k - 4) * 17.2,
    endX = (k - 4) * 38,
    bypass = k === 7
  const sx = side * (170 - j * 2),
    sy = 664 + j * 11,
    ex = x + (k === 4 || k === 5 ? side * 7.8 : 0)
  const incoming: V[] = [
    [ex, 718, s * 6],
    [ex + side * 13, 695, -22],
    [sx - side * 16, sy, -102],
    [sx, sy, -147],
    [sx - side * 21, sy, -185],
    [side * (77 - j * 6), 681 + j * 5, -204],
    [mainX, 688, -148],
    [mainX, 688, -70],
  ]
  const out: V[] = [
    [mainX, 689, 47],
    [mainX + (endX - mainX) * 0.21, 685, 73],
    [mainX + (endX - mainX) * 0.62, 658, 103],
    [endX - (endX - mainX) * 0.13, 615, 122],
    [endX, 580, 126],
  ]
  const spline = (points: V[]) => new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  const route = new T.CurvePath<T.Vector3>()
  if (bypass) {
    route.add(
      spline([
        [82, 779, -97],
        [79, 728, -92],
        [98, 677, -62],
        [120, 650, 13],
        [128, 619, 88],
        [endX + 7, 597, 114],
        [endX, 580, 120],
      ])
    )
  } else {
    route.add(
      spline([
        [x, 924.75, s * 41],
        [x, 912, s * 28],
        [x, 891, s * 17],
        [x, 876, s * 17],
        [x, 825, s * 8],
        [x, 748, s * 6],
        incoming[0],
      ])
    )
    route.add(spline(incoming))
    route.add(new T.LineCurve3(new T.Vector3(...incoming.at(-1)!), new T.Vector3(...out[0])))
    route.add(spline(out))
  }
  route.arcLengthDivisions = 1000
  // The lower flexible span deforms as the tool moves. Use its parked
  // length so neither moving the rack nor scrubbing the job unwinds a spool.
  const exitZ = bypass ? 120 : 126,
    lift = 31.5 * 0.4 + 67 * 0.14
  const lower = new T.CubicBezierCurve3(
    new T.Vector3(endX, 580, exitZ),
    new T.Vector3(endX, 580 - lift, exitZ),
    new T.Vector3(endX, 548.5 + lift, 193),
    new T.Vector3(endX, 548.5, 193)
  )
  const mouth = Math.sqrt((bypass ? 107 ** 2 + 40 ** 2 : 38.75 ** 2 + 96 ** 2) - 87 ** 2)
  const roof = mouth + route.getLength()
  const tool = roof + lower.getLength()
  return { mainX, endX, incoming, out, route, mouth, roof, tool, total: firstLoadMM[k] }
}

export const feedRoutes = Array.from({ length: 9 }, (_, k) => feedRoute(k))
export function loadedDistance(f: AMSFrame, k: number) {
  return feedRoutes[k].total * T.MathUtils.clamp(f.preload?.[k] ?? 1, 0, 1)
}

// Clip a tube at its actual leading edge, including the fractional last
// segment. Reuse buffers and restore the previous end when seeking backwards.
export function advancingCore(strand: T.Mesh, slot: number, start: number, end: number) {
  strand.userData.dynamic = true
  strand.userData.feedSpan = [slot, start, end]
  const geo = strand.geometry,
    index = geo.index!,
    pos = geo.getAttribute('position') as T.BufferAttribute
  const staticTube = geo instanceof T.TubeGeometry
  const sides = staticTube ? geo.parameters.radialSegments : 9
  const stride = staticTube ? sides + 1 : sides
  const steps = pos.count / stride - 1
  if (!staticTube) {
    // flex() groups triangles around the circumference first.
    const source = index.array.slice()
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < sides; j++) {
        const from = (j * steps + i) * 6
        index.array.set(source.subarray(from, from + 6), (i * sides + j) * 6)
      }
    index.needsUpdate = true
  }
  const parent = strand.parent!
  const overlay = group(parent)
  overlay.visible = false
  const color = new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0.89 })
  const through = mesh(overlay, geo, color)
  through.frustumCulled = false
  through.renderOrder = 24
  // Give the teaching overlay a contrasting hairline, so dark feedstock
  // remains legible on the black housing without recolouring the filament.
  const edge = color.clone()
  edge.opacity = 0.68
  edge.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.82;')
  }
  const contour = mesh(overlay, geo, edge)
  contour.frustumCulled = false
  contour.renderOrder = 23
  const marker = group(overlay)
  for (const r of [4.7, 3.08]) {
    const m = new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
    const dot = mesh(marker, new T.SphereGeometry(r, 12, 8), m)
    dot.renderOrder = r > 4 ? 25 : 26
  }
  const dot = marker.children[1] as T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>
  const saved = new Float32Array(stride * 3)
  const delta = new T.Vector3(),
    head = new T.Vector3()
  const lengths = new Float32Array(steps + 1)
  // The first centimetres of filament move with the selector throat.
  const inlet = staticTube && pos.getY(0) > 910 ? Array.from({ length: stride * 12 }, (_, i) => pos.getY(i)) : []
  let previous = -1,
    version = -1,
    last = -1,
    lastLift = 0
  return (f: AMSFrame, mm: number, lift = 0) => {
    const fraction = T.MathUtils.clamp((mm - start) / (end - start), 0, 1)
    const reveal = f.phase === 'load' && f.slot === slot && mm > 0 && mm < feedRoutes[slot].total
    overlay.visible = reveal && fraction > 0
    if (overlay.visible) {
      color.color.copy((strand.material as T.MeshStandardMaterial).color)
      dot.material.color.copy(color.color)
      const { r, g, b } = color.color
      edge.color.setHex(r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.53 ? 0x182035 : 0xf7fafc)
      ;(marker.children[0] as T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>).material.color.copy(edge.color)
    }
    marker.visible = fraction > 0 && fraction < 1
    if (last === fraction && version === pos.version && lastLift === lift) return
    const buf = pos.array
    if (previous >= 0 && version === pos.version) {
      buf.set(saved, previous)
      pos.needsUpdate = true
    }
    if (lift !== lastLift && inlet.length) {
      inlet.forEach((y, i) => pos.setY(i, y + lift * T.MathUtils.smoothstep(y, 893, 921)))
      pos.needsUpdate = true
    }
    lastLift = lift
    previous = -1
    last = fraction
    if (fraction === 0 || fraction === 1) {
      marker.position.fromBufferAttribute(pos, 0)
      geo.setDrawRange(0, fraction ? index.count : 0)
      version = pos.version
      return
    }
    // TubeGeometry uses arc-length sampling. Flexible spans are sampled
    // by spline parameter, so map the leading edge through their ring centres.
    let u = fraction * steps
    if (!staticTube) {
      let length = 0
      for (let i = 0; i <= steps; i++) {
        head.set(0, 0, 0)
        for (let j = 0; j < sides; j++) head.add(marker.position.fromBufferAttribute(pos, i * stride + j))
        head.multiplyScalar(1 / sides)
        if (i > 0) length += head.distanceTo(delta)
        lengths[i] = length
        delta.copy(head)
      }
      const target = fraction * length
      let edge = 1
      while (edge < steps && lengths[edge] < target) edge++
      u = edge - 1 + (target - lengths[edge - 1]) / Math.max(0.00001, lengths[edge] - lengths[edge - 1])
    }
    const ring = Math.min(steps, Math.max(1, Math.ceil(u)))
    previous = ring * stride * 3
    saved.set(buf.subarray(previous, previous + stride * 3))
    for (let i = 0; i < stride * 3; i++) {
      const from = buf[previous - stride * 3 + i]
      buf[previous + i] = from + (saved[i] - from) * (u - ring + 1)
    }
    marker.position.set(0, 0, 0)
    for (let i = 0; i < sides; i++) marker.position.add(delta.fromBufferAttribute(pos, ring * stride + i))
    marker.position.multiplyScalar(1 / sides)
    pos.needsUpdate = true
    version = pos.version
    geo.setDrawRange(0, ring * 6 * sides)
  }
}

export function tubes(support: T.Group, k: number, tint: T.MeshStandardMaterial) {
  const { x, s, id } = row(k)
  const side = k < 5 ? -1 : 1
  const bypass = k === 7
  const { mainX, endX, incoming, out, route, mouth, roof } = feedRoutes[k]
  const guide = part(
    support,
    'h3-ams-channel-' + id,
    '导管与线缆 ' + id,
    bypass
      ? '默认 2.85 mm TPU 从仓底旁路垂下。常规送丝管保留在固定夹中。'
      : '白色 PTFE 引导管先经侧支架折返，再由主支架下方引向对应的打印工具。黑色线缆沿管外侧走线。',
    [0, 0, 0],
    [(k - 4) * 27, 0, 97 + (k % 2) * 56]
  )
  const connector = group(guide, [x, 727, s * 6])
  if (k === 4 || k === 5) connector.rotation.z = side * 0.71
  cyl(connector, 5.3, 20, [0, 0, 0], black)
  cyl(connector, 5.7, 3, [0, -10, 0], gray)
  const whitePTFE = new T.MeshStandardMaterial({
    color: '#c2d0d6',
    transparent: true,
    opacity: 0.69,
    depthWrite: false,
    metalness: 0.09,
    roughness: 0.37,
  })
  tube(guide, incoming, 2.05, whitePTFE).renderOrder = 2
  box(guide, [15.8, 20, 111], [mainX, 689, -12], black, 2.3)
  box(guide, [13, 6, 109], [mainX, 701, -12], gray, 1.5)
  box(guide, [8, 2, 96], [mainX, 705, -12], graphite, 0.8)
  for (const edge of [-5.7, 5.7]) box(guide, [1.1, 1.2, 88], [mainX + edge, 704, -12], silver)
  cyl(guide, 7.3, 4, [mainX, 689, 44], orange, 'z')
  cyl(guide, 5.8, 4, [mainX, 689, 45], rubber, 'z')
  cyl(guide, 3.5, 5, [mainX, 689, 46], gray, 'z')
  tube(
    guide,
    [
      [mainX, 751, -21],
      [mainX + side * 5, 722, -82],
      [mainX + side * 12, 714, -118],
      [mainX + 4, 717, -82],
      [mainX + 4, 705, -35],
      [mainX + 4, 705, 27],
      [mainX + 4.1, 689, 48],
    ],
    1.3,
    wire
  )
  const clear = new T.MeshStandardMaterial({
    color: '#888e95',
    transparent: true,
    opacity: 0.49,
    roughness: 0.39,
    depthWrite: false,
  })
  tube(guide, out, 2, clear).renderOrder = 2
  tube(
    guide,
    out.map(([x, y, z]) => [x + 4.1, y, z]),
    1.3,
    wire
  )
  const core = mesh(guide, new T.TubeGeometry(route, bypass ? 90 : 230, bypass ? 1.425 : 0.875, 9, false), tint)
  const fill = advancingCore(core, k, mouth, roof)
  for (const i of [1, 3]) {
    const [cx, cy, cz] = out[i]
    const loop = box(guide, [9.5, 4.8, 5.5], [cx + 1.8, cy, cz], graphite, 1.4)
    loop.rotation.x = i === 1 ? -1.06 : -0.15
    loop.rotation.z = (k - 4) * 0.14
  }
  cyl(guide, 2.47, 3.6, [endX, 582, 126], gray)
  return fill
}
