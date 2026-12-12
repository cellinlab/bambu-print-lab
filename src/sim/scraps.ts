import * as T from 'three'
import { mixFraction, ejectionTime, rackContact, releaseX, scraperX } from './flush'
import { C, N, phaseCode, type Frame, type Job, type Mark } from './motion'
import { profile, type Profile } from './profiles'
import { rearTrack } from './box-scraps'

// All lengths in mm. The A1's cup is fixed to the gantry, so unlike printed
// paths the waste never rides along with the bed. Its base is below the tip.
const bottom = -7.8,
  gravity = 9810,
  sides = 8
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const smooth = T.MathUtils.smoothstep
const tau = Math.PI * 2

/** Upper bound on sorted motion times. Marks fall between two packed rows. */
function after(data: Float64Array, t: number) {
  let lo = 0,
    hi = data.length / N
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (data[mid * N + C.time] <= t) lo = mid + 1
    else hi = mid
  }
  return lo * N
}

function pulse(job: Job, m: Mark, spec: Profile) {
  const { data } = job
  const start = after(data, m.time),
    end = after(data, m.end)
  const volumes = [0]
  let total = 0
  for (let i = start; i < end; i += N) {
    // Negative E pulls softened material back into the nozzle. It cannot
    // un-print a strand that is already touching the tray.
    total += Math.max(0, data[i + C.vol])
    volumes.push(total)
  }
  // Invert the first outward trapezoid. The initial clean uses a longer throw
  // than the later 10 mm passes and reaches the lip while still accelerating.
  const a = data[end + C.acc],
    peak = data[end + C.peak],
    u = data[end + C.start],
    v = data[end + C.end]
  const travel = data[end + C.x] - spec.waste[0]
  let offset = ejectionTime,
    speed = 175
  if (travel >= releaseX && a > 0 && peak > 0) {
    const accel = (peak * peak - u * u) / (2 * a),
      decel = (peak * peak - v * v) / (2 * a)
    if (releaseX <= accel) {
      speed = Math.sqrt(u * u + 2 * a * releaseX)
      offset = (speed - u) / a
    } else if (travel - releaseX <= decel) {
      speed = Math.sqrt(v * v + 2 * a * (travel - releaseX))
      offset = data[end + C.time] - m.end - (speed - v) / a
    } else {
      speed = peak
      offset = (peak - u) / a + (releaseX - accel) / peak
    }
  }
  const z = data[Math.max(0, end - N) + C.z]
  // The P2S jogs its front plate with the flap closed. Release starts
  // after all the jog strokes, at the same instant as the flap animation.
  let eject = end
  while (data[eject + C.phase] === phaseCode('jog')) eject += N
  const openAt = data[eject - N + C.time]
  const hold = spec.core ? data[eject + C.time] - openAt : 0
  return { m, start, total, volumes, hold, openAt, release: m.end + offset, speed, height: spec.bedY + (spec.a ? z : 0) }
}

function delivered(p: ReturnType<typeof pulse>, f: Frame) {
  const k = (f.index - p.start) / N
  if (k < 0) return 0
  if (k >= p.volumes.length - 1) return p.total
  return p.volumes[k] + (p.volumes[k + 1] - p.volumes[k]) * clamp(f.ratio)
}

// A volume-scaled strand buckles into alternating large and small loops.
// Resampling by arc length makes each new ring consume the same volume.
function wind(total: number, phase: number, ringStep: number, wasteX: number) {
  const size = Math.max(0.3, Math.min(1.26, Math.cbrt(total / 135)))
  const height = Math.min(6.85, 6.45 * size)
  const turns = Math.max(2, Math.min(48, Math.round(total / (6.05 * size))))
  const rings = turns * 26
  const points: T.Vector3[] = []
  for (let i = 0; i <= rings; i++) {
    const u = i / rings,
      a = u * tau * turns
    const k = Math.min(1, u * turns * 2.4, (1 - u) * turns * 1.65)
    const b = a + 0.52 * Math.sin(a * 1.34 + phase) + 0.46 * Math.cos(a * 0.38 - phase)
    const r = 2.34 + 1.07 * Math.sin(a * 0.316 + phase) + 0.48 * Math.sin(a * 0.88) + 0.3 * Math.sin(a * 0.154)
    const x = k * size * (Math.cos(b) * r + 0.85 * Math.sin(a * 0.178 + phase) + 0.69 * Math.cos(0.079 * a))
    const z = k * size * (Math.sin(b) * r * 1.13 + 0.58 * Math.cos(0.714 * a) + 1.16 * Math.cos(0.145 * a + phase))
    // The first ring sits on the bottom. The remaining layers wander
    // vertically and lift slightly over the low screw in the rear of the cup.
    const lift = 1 - smooth(Math.hypot(x - 2.25, z + 3.6), 1.4, 2.45)
    const waviness = 0.68 * Math.sin(a * 1.35) + 0.37 * Math.cos(a * 0.58 + phase) + 0.43 * Math.sin(a * 0.162)
    const y = Math.max(lift * 0.88, Math.min(height - 0.7, (height - 0.7) * u + waviness * k))
    points.push(new T.Vector3(x, y, z))
  }
  const line = new T.CatmullRomCurve3(points)
  line.arcLengthDivisions = rings * 3
  const length = line.getLength()
  // Account for the area of the octagonal cross section in the rendered mesh.
  const radius = Math.sqrt(total / (length * 0.5 * sides * Math.sin(tau / sides)))
  const geo = new T.TubeGeometry(line, rings, radius, sides, false)
  geo.computeBoundingBox()
  const centre = geo.boundingBox!.getCenter(new T.Vector3())
  const half = geo.boundingBox!.getSize(new T.Vector3()).multiplyScalar(0.5)
  geo.translate(-centre.x, -centre.y, -centre.z)
  const path = Array.from({ length: rings + 1 }, (_, i) => line.getPointAt(i / rings).sub(centre))
  const attr = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)
  geo.setAttribute('color', attr)
  // Only the partial mesh has a changing draw range. Completed coils share
  // immutable buffers with one another and can be submitted in one draw call.
  const growing = geo.clone()
  ;(growing.attributes.position as T.BufferAttribute).setUsage(T.DynamicDrawUsage)
  growing.setAttribute('color', attr)
  // Preserve fine detail on the live strand. In the distant pile reuse
  // a subset of the rings and sides, keeping the original normals.
  const coarse: number[] = []
  for (let i = 0; i < rings; i += ringStep)
    for (let j = 0; j < sides; j += 2) {
      const a = i * (sides + 1) + j,
        b = Math.min(i + ringStep, rings) * (sides + 1) + j
      coarse.push(a, b, a + 2, b, b + 2, a + 2)
    }
  geo.setIndex(coarse)
  const x = wasteX + Math.min(-1.08, 3.49 - half.x)
  // Coils are much smaller than a whole-machine shadow-map texel. Darken
  // creases according to nearby strand directions to resolve their contact.
  const shade = new Float32Array(attr.count).fill(1)
  const n = geo.attributes.normal
  for (let i = 1; i < rings; i++)
    for (let j = 0; j <= rings; j++) {
      if (Math.abs(i - j) <= 3) continue
      const ax = path[j].x - path[i].x,
        ay = path[j].y - path[i].y,
        az = path[j].z - path[i].z
      const dist = ax * ax + ay * ay + az * az
      if (dist >= 2.25 || dist < 1e-7) continue
      const factor = ((1 - dist / 2.25) * 0.17) / Math.sqrt(dist)
      for (let k = i * (sides + 1); k < (i + 1) * (sides + 1); k++) {
        const occlusion = Math.max(0, n.getX(k) * ax + n.getY(k) * ay + n.getZ(k) * az)
        shade[k] = Math.max(0.33, shade[k] - occlusion * factor)
      }
    }
  return { geo, growing, attr, rings, path, radius, half, x, wasteX, shade, partial: -1 }
}
type Coil = ReturnType<typeof wind>

// Interpolate the unfinished ring, including when seeking backwards. Restore
// its immutable neighbour before moving it so repeated seeks are lossless.
function grow(coil: Coil, progress: number, foot: T.Vector3) {
  const target = progress * coil.rings,
    ring = Math.floor(target),
    fraction = target - ring
  const pos = coil.growing.attributes.position as T.BufferAttribute,
    source = coil.geo.attributes.position as T.BufferAttribute
  const stride = sides + 1
  if (coil.partial >= 0) {
    for (let k = coil.partial * stride; k < (coil.partial + 1) * stride; k++) pos.copyAt(k, source, k)
    coil.partial = -1
    pos.needsUpdate = true
  }
  foot.copy(coil.path[ring])
  if (fraction > 0 && ring < coil.rings) {
    coil.partial = ring + 1
    foot.lerp(coil.path[ring + 1], fraction)
    for (let k = coil.partial * stride; k < (coil.partial + 1) * stride; k++) {
      const prev = k - stride,
        lerp = T.MathUtils.lerp
      pos.setXYZ(
        k,
        lerp(source.getX(prev), source.getX(k), fraction),
        lerp(source.getY(prev), source.getY(k), fraction),
        lerp(source.getZ(prev), source.getZ(k), fraction)
      )
    }
    pos.needsUpdate = true
  }
  coil.growing.setDrawRange(0, Math.ceil(target) * sides * 6)
}

function mix(from: T.Color, to: T.Color, volume: number, total: number, target: T.Color) {
  // The residual plug is replaced in the first flush. Later sub-flushes have
  // from === to. A dwell or a retraction never advances this transition.
  return target.copy(from).lerp(to, mixFraction(volume, total))
}

/** Short unsupported span from the nozzle to the most recently laid ring.
 * Before the first contact, only this descending strand is visible. */
function makeNeck(root: T.Group, material: T.MeshStandardMaterial) {
  const n = 18
  const geo = new T.TubeGeometry(new T.LineCurve3(new T.Vector3(), new T.Vector3(0, -1, 0)), n, 1, sides)
  const colour = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)
  const pos = geo.attributes.position as T.BufferAttribute,
    nor = geo.attributes.normal as T.BufferAttribute
  geo.setAttribute('color', colour)
  for (const attr of [pos, nor, colour]) attr.setUsage(T.DynamicDrawUsage)
  const mesh = new T.Mesh(geo, material)
  mesh.name = 'purge-neck'
  mesh.frustumCulled = false
  mesh.visible = false
  root.add(mesh)
  const curve = new T.CubicBezierCurve3(),
    point = new T.Vector3(),
    normal = point.clone(),
    tangent = point.clone()
  const u = point.clone(),
    v = point.clone(),
    field = new T.Color()
  function update(
    foot: T.Vector3,
    radius: number,
    amount: number,
    total: number,
    from: T.Color,
    to: T.Color,
    loosen: number
  ) {
    mesh.visible = true
    const stretch = smooth(Math.abs(foot.x), 2.5, 17)
    curve.v0.set(0, 0, 0)
    curve.v1.set(foot.x * 0.08, Math.max(-0.95, foot.y * 0.45) * (1 - stretch) - 0.04, 0)
    curve.v2.set(foot.x * 0.94, foot.y * 0.62 * (1 - stretch) - 0.04, foot.z * 0.72)
    curve.v3.copy(foot)
    u.set(0, 0, 1)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      curve.getPoint(t, point)
      curve.getTangent(t, tangent)
      v.crossVectors(tangent, u).normalize()
      u.crossVectors(v, tangent).normalize()
      const r = (0.2 + (radius - 0.2) * t) * (1 - 0.79 * stretch) * (1 - 0.55 * loosen * Math.sin(t * Math.PI))
      mix(from, to, Math.max(0, amount - t * 1.6), total, field)
      for (let j = 0; j <= sides; j++) {
        const angle = (tau * j) / sides,
          b = i * (sides + 1) + j
        normal.copy(u).multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle))
        pos.setXYZ(b, point.x + normal.x * r, point.y + normal.y * r, point.z + normal.z * r)
        nor.setXYZ(b, normal.x, normal.y, normal.z)
        colour.setXYZ(b, field.r, field.g, field.b)
      }
    }
    pos.needsUpdate = nor.needsUpdate = colour.needsUpdate = true
  }
  return { mesh, update }
}

// Approximate the footprint by a sphere for the neighbour test but calculate
// actual lowest height from the rotated strand, keeping the floor contact exact.
function lowPoint(geo: T.BufferGeometry, rotation: T.Euler) {
  const m = new T.Matrix4().makeRotationFromEuler(rotation).elements
  const p = geo.attributes.position
  let low = Infinity
  for (let i = 0; i < p.count; i++) low = Math.min(low, m[1] * p.getX(i) + m[5] * p.getY(i) + m[9] * p.getZ(i))
  return -low
}
const launchX = (coil: Coil, contact: number) => Math.min(coil.x, coil.wasteX + scraperX(contact) - 0.3 - coil.half.x)
const atLip = rackContact(releaseX, 0)
const fallTime = (speed: number, h: number) =>
  (speed + Math.sqrt(speed * speed + 2 * gravity * Math.max(0, h))) / gravity

type Contact = { x: number; y: number; z: number; r: number }
function makePile(spec: Profile) {
  const cells = new Map<string, Contact[]>()
  const cell = 14
  let bulk = 0
  const key = (x: number, z: number) => x + ',' + z
  return (p: ReturnType<typeof pulse>, coil: Coil) => {
    // Generate launch parameters once. Seeking never mutates random state.
    let seed = ((p.start + 117) * 214013) >>> 0
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    // In the pile solver the first axis points back towards the machine.
    // Rotate these coordinates for the rear chute after resolving contacts.
    const track = spec.core ? rearTrack(spec, p.hold, coil.half.y) : undefined
    const y0 = track?.height ?? p.height + bottom + coil.half.y,
      x0 = track?.z ?? launchX(coil, atLip)
    const rise = track?.vertical ?? 48 + random() * 87,
      speed = track?.forward ?? Math.max(220, p.speed * 1.83)
    const release = track ? p.openAt + track.duration : p.release
    const spin = new T.Euler((random() - 0.5) * 5.2, (random() - 0.5) * tau, Math.PI * (1.03 + random() * 1.9))
    const r = Math.min(6, 0.87 * Math.max(coil.half.x, coil.half.z))
    const floor = lowPoint(coil.geo, spin) + 0.04
    const flight = fallTime(rise, y0 - floor)
    // Approximate the footprint available after tumbling using a loose
    // conical heap with a 34° slope. Reject unsupported vertical spires.
    const slope = 0.67
    bulk += (4 * Math.PI * r ** 3) / (3 * 0.63)
    const summit = Math.cbrt((3 * bulk * slope * slope) / Math.PI)
    const centre = x0 - 1.24 * speed * flight
    let landing: Contact = { x: 0, y: Infinity, z: 0, r }
    for (let trial = 0; trial < 6 || !Number.isFinite(landing.y); trial++) {
      // Prefer the direct ballistic footprint, then try wider impact paths.
      const spread = trial === 0 ? 0 : (Math.min(1, trial / 5) * summit) / slope
      const angle = trial === 0 ? 0 : random() * tau
      const x =
        Math.min(x0 - 19, x0 - speed * flight * (0.71 + random() * 0.7) + Math.cos(angle) * spread) -
        Math.max(0, trial - 20) * cell
      const z = 0.65 + flight * (random() - 0.46) * 366 + Math.sin(angle) * spread
      const a = Math.floor(x / cell),
        b = Math.floor(z / cell)
      let y = floor
      for (let i = a - 1; i <= a + 1; i++)
        for (let j = b - 1; j <= b + 1; j++) {
          const nearby = cells.get(key(i, j))
          if (!nearby) continue
          for (const other of nearby) {
            const d = (r + other.r) ** 2 - (x - other.x) ** 2 - (z - other.z) ** 2
            if (d > 0) y = Math.max(y, other.y + Math.sqrt(d) * 0.83)
          }
        }
      const limit = Math.min(y0 - 12, floor + Math.max(r, summit - slope * Math.hypot(x - centre, z)))
      if (y === floor || (y <= limit && y < landing.y)) landing = { x, y, z, r }
      if (y === floor) break
    }
    const id = key(Math.floor(landing.x / cell), Math.floor(landing.z / cell))
    if (!cells.has(id)) cells.set(id, [])
    cells.get(id)!.push(landing)
    const duration = fallTime(rise, y0 - landing.y)
    const bounceSpeed = (duration * gravity - rise) * 0.115
    const rest = release + duration + (2 * bounceSpeed) / gravity
    const origin = new T.Vector3(track?.x ?? x0, y0, track?.z ?? 0.65)
    const target = track
      ? new T.Vector3(track.x + landing.z - 0.65, landing.y, landing.x)
      : new T.Vector3(landing.x, landing.y, landing.z)
    const matrix = new T.Matrix4().makeRotationFromEuler(spin).setPosition(target)
    return { origin, target, track, release, rise, spin, duration, bounceSpeed, rest, matrix }
  }
}

type Style = {
  coil: Coil
  from: number
  to: number
  total: number
  count: number
  pile?: T.InstancedMesh
}

// A small, soft contact shadow grounds the strand even when the scene's
// machine-wide shadow map cannot resolve a 0.6 mm filament. Clip it to the lip.
function makeShadow(root: T.Group) {
  const pixels = new Uint8Array(32 * 32 * 4)
  for (let j = 0; j < 32; j++)
    for (let i = 0; i < 32; i++) {
      const u = (i - 15.5) / 15.5,
        v = (j - 15.5) / 15.5
      pixels[(32 * j + i) * 4 + 3] = Math.round(138 * (1 - smooth(u * u + v * v, 0.08, 1)))
    }
  const texture = new T.DataTexture(pixels, 32, 32)
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  const mat = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
  const plane = new T.PlaneGeometry(1, 1)
  const mesh = new T.Mesh(plane, mat)
  mesh.name = 'purge-contact'
  mesh.rotation.x = -Math.PI / 2
  mesh.visible = false
  root.add(mesh)
  function set(center: T.Vector3, p: ReturnType<typeof pulse>, coil: Coil, progress: number) {
    const k = 0.5 + 0.75 * smooth(progress, 0, 0.4),
      r = k * coil.half.x
    const left = Math.max(coil.wasteX - 16.24, center.x - r),
      right = Math.min(coil.wasteX + 5.7, center.x + r)
    mesh.visible = right > left && progress > 0
    mesh.scale.set(Math.max(0, right - left), 2 * k * coil.half.z, 1)
    mesh.position.set((left + right) / 2, p.height + bottom + 0.04, 0.65)
    mat.opacity = smooth(progress, 0, 0.06)
    texture.offset.x = clamp((left - center.x + r) / (2 * r))
    texture.repeat.x = clamp((right - left) / (2 * r))
  }
  function dispose() {
    texture.dispose()
    mat.dispose()
    plane.dispose()
  }
  return { mesh, set, dispose }
}

export function scraps(job: Job) {
  const spec = profile(job.machine)
  const root = new T.Group()
  root.name = 'purge-waste'
  const styles = new Map<string, Style>()
  const pulses = job.marks
    .filter((m) => m.phase === 'purge')
    .map((m) => pulse(job, m, spec))
    .filter((p) => p.total > 0)
  const stack = makePile(spec)
  const drops = pulses.map((p) => {
    const id = [p.m.from, p.m.slot, p.total.toFixed(4)].join('/')
    if (!styles.has(id)) {
      const coil = wind(
        p.total,
        (p.m.slot + 5 * p.m.from + 1) * 1.87,
        Math.min(5, 3 + Math.floor(pulses.length / 500)),
        spec.waste[0]
      )
      styles.set(id, { coil, from: p.m.from, to: p.m.slot, total: p.total, count: 0 })
    }
    const style = styles.get(id)!
    const instance = style.count++
    return { p, style, instance, ...stack(p, style.coil) }
  })
  if (!drops.length)
    return {
      root,
      paint: (_colors: T.Color[]) => {},
      update: (_f: Frame) => {},
      dispose: () => root.removeFromParent(),
    }
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.54, metalness: 0.012 })
  styles.forEach((s) => {
    const mesh = (s.pile = new T.InstancedMesh(s.coil.geo, material, s.count))
    mesh.name = 'purge-pile'
    mesh.frustumCulled = true
    mesh.receiveShadow = mesh.castShadow = true
    mesh.count = 0
    root.add(mesh)
  })
  for (const d of drops) d.style.pile!.setMatrixAt(d.instance, d.matrix)
  for (const s of styles.values()) {
    const mesh = s.pile!
    mesh.count = s.count
    mesh.computeBoundingSphere()
    mesh.count = 0
  }
  const fresh = new T.Mesh(drops[0].style.coil.growing, material)
  fresh.name = 'purge-coil'
  fresh.frustumCulled = false
  fresh.castShadow = true
  fresh.visible = false
  root.add(fresh)
  const neck = makeNeck(root, material)
  const shadow = makeShadow(root)
  let palette: T.Color[] = []
  function paint(colors: T.Color[]) {
    palette = colors
    const c = new T.Color()
    styles.forEach(({ coil, from, to, total }) => {
      for (let i = 0; i <= coil.rings; i++) {
        mix(colors[from], colors[to], (total * i) / coil.rings, total, c)
        for (let j = 0; j <= sides; j++) {
          const k = i * (sides + 1) + j,
            gain = coil.shade[k]
          coil.attr.setXYZ(k, c.r * gain, c.g * gain, c.b * gain)
        }
      }
      coil.attr.needsUpdate = true
    })
  }

  let settled = 0
  const foot = new T.Vector3()
  function update(f: Frame) {
    // Instance matrices are immutable. A forward or reverse seek changes
    // only the visible prefix for each two-colour batch.
    while (settled < drops.length && f.time >= drops[settled].rest) drops[settled++].style.pile!.count++
    while (settled > 0 && f.time < drops[settled - 1].rest) drops[--settled].style.pile!.count--
    const drop = drops[settled]
    shadow.mesh.visible = neck.mesh.visible = fresh.visible = false
    if (!drop || f.time <= drop.p.m.time) return
    const { p, style, origin, target, track, release, spin, duration, rise, bounceSpeed } = drop
    const { coil } = style
    const amount = delivered(p, f)
    if (amount <= 0) return
    const stemVolume = Math.min(p.total * 0.22, 1.6)
    const progress = clamp((amount - stemVolume) / (p.total - stemVolume))
    grow(coil, progress, foot)
    fresh.geometry = coil.growing
    fresh.visible = progress > 0
    const dt = f.time - release
    if (dt < 0) {
      if (track) {
        const elapsed = Math.max(0, f.time - p.openAt)
        track.sample(elapsed, fresh.position, fresh.rotation)
        if (elapsed >= track.detach) return
        foot.applyEuler(fresh.rotation)
      } else {
        fresh.position.set(launchX(coil, f.wipe), origin.y, 0.65)
        fresh.rotation.set(0, 0, 0)
        shadow.set(fresh.position, p, coil, progress)
      }
      neck.mesh.position.set(f.x, p.height, track ? -f.y : 0)
      foot.add(fresh.position).sub(neck.mesh.position)
      if (amount < stemVolume) foot.multiplyScalar(amount / stemVolume)
      neck.update(
        foot,
        coil.radius,
        amount,
        p.total,
        palette[style.from],
        palette[style.to],
        smooth(f.time, p.m.end - 0.29, p.m.end)
      )
    } else {
      const t = Math.min(1, dt / duration)
      const bounce = Math.max(0, dt - duration)
      const y =
        dt < duration
          ? origin.y + rise * dt - 0.5 * gravity * dt * dt
          : target.y + bounceSpeed * bounce - 0.5 * gravity * bounce * bounce
      fresh.position.lerpVectors(origin, target, t).setY(y)
      fresh.rotation.set((track?.tilt ?? 0) * (1 - t) + spin.x * t, spin.y * t, spin.z * t)
    }
  }
  function dispose() {
    for (const s of styles.values()) {
      s.pile!.dispose()
      s.coil.geo.dispose()
      s.coil.growing.dispose()
    }
    neck.mesh.geometry.dispose()
    shadow.dispose()
    material.dispose()
    root.removeFromParent()
    root.clear()
  }
  return { root, update, paint, dispose }
}
