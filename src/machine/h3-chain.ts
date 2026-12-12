import * as T from 'three'
import { box, cyl, group, mat, part, screw, tube } from './kit'
import { joinPlastics } from './h3-ams-parts'

// The side windows, return bend and upright swivel are visible at 07:12–07:15
// of BV1E14M6ZEMh. Link count, pitch, heights and bend clearance are estimates.
export const links = 36,
  pitch = 12.25
const length = links * pitch
const clip = (v: number) => Math.min(1, Math.max(0, v))
const vectors = (n: number) => Array.from({ length: n }, () => new T.Vector3())

// Interpolate between an open bow and a folded return near the right/rear
// walls. Precompute the weights of the folded Bezier's repeated control points.
// The two runs separate vertically as room for a flat loop disappears.
const steps = 90
const profile = Array.from({ length: steps + 1 }, (_, i) => {
  const t = i / steps,
    w = 1 - t
  const b = [1, 10, 45, 120, 210, 252, 210, 120, 45, 10, 1].map((c, j) => c * t ** j * w ** (10 - j))
  const run = b[2] + b[3],
    high = b[4] + b[5],
    low = b[6] + b[7]
  return {
    along: t * t * (3 - 2 * t),
    bow: 4 * t * w,
    shoulder: 12.2 * t ** 4 * w,
    wall: 1 - b[0] - 0.05 * b[1] - b[10],
    end: b[10],
    rise: run + high,
    fall: low + b[8],
    return: low + b[8] + b[9] + b[10],
    turn: high + low,
    finish: b[8] + b[9] + b[10],
  }
})

// Solve all link constraints simultaneously with both swivel centres pinned.
// Adjacent constraints share one joint, so J Jᵀ is tridiagonal. Projection
// after each smoothing pass avoids stretching the short chords at the bend.
function rigidLinks() {
  const dir = vectors(links)
  const diag = new Float64Array(links),
    off = diag.slice(),
    rhs = diag.slice()
  const prev = new T.Vector3(),
    saved = prev.clone()
  return (joints: T.Vector3[]) => {
    for (let pass = 0; pass < 28; pass++) {
      if (pass < 22) {
        prev.copy(joints[0])
        for (let i = 1; i < links; i++) {
          saved.copy(joints[i])
          joints[i]
            .multiplyScalar(0.56)
            .addScaledVector(prev, 0.22)
            .addScaledVector(joints[i + 1], 0.22)
          joints[i].x = Math.min(200, joints[i].x)
          prev.copy(saved)
        }
      }
      for (let i = 0; i < links; i++) {
        const axis = dir[i].subVectors(joints[i + 1], joints[i])
        const d = axis.length()
        axis.divideScalar(d)
        diag[i] = i === 0 || i === links - 1 ? 1 : 2
        rhs[i] = pitch - d
        if (i) {
          off[i] = -axis.dot(dir[i - 1])
          const k = off[i] / diag[i - 1]
          diag[i] -= k * off[i]
          rhs[i] -= k * rhs[i - 1]
        }
      }
      rhs[links - 1] /= diag[links - 1]
      for (let i = links - 2; i >= 0; i--) {
        rhs[i] = (rhs[i] - off[i + 1] * rhs[i + 1]) / diag[i]
        joints[i + 1].addScaledVector(dir[i], rhs[i]).addScaledVector(dir[i + 1], -rhs[i + 1])
      }
    }
  }
}

// The output array is reused. It depends on XY only, including during a seek.
export function chainPath(limit = 193) {
  const path = vectors(steps + 1),
    distance = new Float64Array(steps + 1)
  const joints = vectors(links + 1)
  const project = rigidLinks()
  return (x: number, z: number) => {
    const span = z - 41 + 215
    const rear = clip((216 - span) / 153)
    const side = clip((x - 40) / 115)
    // At the centre of the plate the run arrives at the swivel on a
    // shallow forward arc, visible in the overhead view at 07:10.
    const sweep = Math.exp(-((z / 81) ** 2)) * (1 - side)
    let lo = x * 0.5,
      hi = 400
    for (let it = 0; it < 17; it++) {
      const width = (lo + hi) * 0.5
      const wall = width < limit ? width : limit + 5 * Math.tanh((width - limit) / 5)
      const excess = width - wall
      const fold = clip(rear + excess / 44 + side * 0.18)
      const reach = Math.max(0, span) + fold * 65 + excess * 1.17
      for (let i = 0; i <= steps; i++) {
        const b = profile[i]
        const bow = Math.min(limit + 3, x * b.along + (wall - x * 0.5) * b.bow)
        path[i].set(
          bow * (1 - fold) + fold * (wall * b.wall + x * b.end),
          530 - 22 * b.return + fold * (45 * b.rise - 17 * b.fall) + 6 * sweep * b.shoulder,
          -215 + (1 - fold) * span * b.along + fold * (reach * b.turn + span * b.finish) + 31 * sweep * b.shoulder
        )
        if (i) distance[i] = distance[i - 1] + path[i].distanceTo(path[i - 1])
      }
      if (distance[steps] < length) lo = width
      else hi = width
    }
    joints[0].copy(path[0])
    joints[links].copy(path[steps])
    for (let i = 1, j = 1; i < links; i++) {
      const s = (distance[steps] * i) / links
      while (distance[j] < s) j++
      joints[i].lerpVectors(path[j - 1], path[j], (s - distance[j - 1]) / (distance[j] - distance[j - 1]))
    }
    project(joints)
    return joints
  }
}

const polymer = mat('#626c76'),
  rib = mat('#79848f'),
  cable = mat('#15181c'),
  pin = mat('#22262d')
const clipSteel = mat('#a2a7aa', 0.48, 0.39)
const paints = new Set([polymer, rib, cable, pin, clipSteel])

// One instanced open-sided link. The overlapping bosses sit on alternating
// faces. Both sides leave a window through which the centre cable is visible.
function chainLinks(body: T.Group) {
  const template = new T.Group()
  const mid = pitch * 0.5
  for (const s of [-1, 1]) {
    box(template, [pitch - 2.8, 1.8, 8.6], [mid, s * 5.45, 0], polymer)
    for (const x of [0, pitch]) {
      const y = s * (x ? 5.93 : 4.97)
      cyl(template, 4.24, 0.92, [x, y, 0], polymer, 'y', 14)
      box(template, [4.4, 0.93, 8.48], [x ? x - 2.2 : 2.2, y, 0], polymer)
    }
    cyl(template, 1.78, 1.24, [0, s * 5.87, 0], pin, 'y', 12)
    cyl(template, 1.22, 0.31, [0, s * 6.4, 0], rib, 'y', 12)
    box(template, [6.25, 9.56, 1.3], [mid, 0, s * 3.65], rib)
    box(template, [5.3, 0.6, 0.48], [mid, 3.72, s * 4.22], polymer)
  }
  cyl(template, 2.22, pitch + 0.58, [mid, 0, 0], cable, 'x', 10)
  joinPlastics(template, paints)
  const source = template.children[0] as T.Mesh
  const chain = new T.InstancedMesh(source.geometry, source.material, links)
  chain.castShadow = chain.receiveShadow = true
  chain.frustumCulled = false
  chain.instanceMatrix.setUsage(T.DynamicDrawUsage)
  body.add(chain)
  return chain
}

export function energyChain(root: T.Group, limit = 193) {
  const body = part(
    root,
    'h3-xy-chain',
    '随动拖链',
    '后梁线缆穿过开窗链节，在小车顶端转向下方。随位置变化保持每节销轴间距。',
    [0, 0, 0],
    [0, 115, -18]
  )
  const mount = group(body, [0, 530, -215])
  box(mount, [32, 32, 8], [0, 0, -18], polymer, 3)
  box(mount, [24, 23, 12], [0, 0, -11], pin, 2)
  box(mount, [14, 11, 17], [-5.5, 0, -5], rib, 1.3)
  cyl(mount, 3, 11, [0, 0, 0], cable)
  for (const sign of [-1, 1]) screw(mount, [12.2 * sign, 0, -13.8], 'z', 1.5)
  tube(
    mount,
    [
      [-6, 0, -10],
      [-6, 0, -4],
      [-3, 0, 0],
      [1, 0, 0],
    ],
    2.3,
    cable
  )
  joinPlastics(mount, paints)

  // The harness rises from the existing z=-48 socket. A short angled
  // strain relief brings the swivel inboard of the rear brace at the chute.
  const neck = group(body)
  tube(
    neck,
    [
      [0, -18, -7],
      [0, -15, -6],
      [0, -10, -2],
      [0, -6, 0],
    ],
    3.12,
    polymer
  )
  cyl(neck, 4.02, 1.9, [0, -17.85, -7], pin)
  joinPlastics(neck, paints)
  const swivel = group(body)
  cyl(swivel, 3.48, 6.2, [0, -7.4, 0], polymer)
  cyl(swivel, 3.7, 1.3, [0, -9.4, 0], rib)
  tube(
    swivel,
    [
      [0, -10, 0],
      [0, -5, 0],
      [1.4, -1.6, 0],
      [4.9, 0, 0],
    ],
    2.26,
    cable
  )
  for (const s of [-1, 1]) {
    box(swivel, [4.1, 12.6, 1.17], [0, -2.5, 4.75 * s], clipSteel, 0.48)
    cyl(swivel, 1.4, 0.4, [0, 2, 5.4 * s], pin, 'z', 10)
    cyl(swivel, 1.72, 1.53, [0, s * 5.82, 0], rib, 'y', 14)
  }
  const arc = Array.from({ length: 11 }, (_, i): [number, number, number] => [
    0,
    -8.8 - 4.75 * Math.sin((i * Math.PI) / 10),
    4.75 * Math.cos((i * Math.PI) / 10),
  ])
  tube(swivel, arc, 0.74, clipSteel)
  joinPlastics(swivel, paints)

  const chain = chainLinks(body)
  const route = chainPath(limit)
  const dir = new T.Vector3(),
    normal = dir.clone(),
    axis = dir.clone(),
    vertical = new T.Vector3(0, 1, 0)
  const matrix = new T.Matrix4()
  const tangent = vectors(links),
    normals = vectors(links),
    step = new T.Quaternion()
  let lastX = Infinity,
    lastZ = Infinity
  return (x: number, z: number) => {
    if (x === lastX && z === lastZ) return
    lastX = x
    lastZ = z
    const p = route(x, z)
    // Parallel transport avoids a 180° flip at near-vertical tangents.
    // Share the end swivel's remaining roll across the intervening links.
    for (let i = 0; i < links; i++) {
      const t = tangent[i].subVectors(p[i + 1], p[i]).normalize()
      const up = normals[i]
      if (i === 0) up.copy(vertical).addScaledVector(t, -t.y).normalize()
      else up.copy(normals[i - 1]).applyQuaternion(step.setFromUnitVectors(tangent[i - 1], t))
    }
    dir.copy(tangent[links - 1])
    axis.crossVectors(dir, vertical).normalize()
    normal.crossVectors(axis, dir)
    const roll = Math.atan2(normals[links - 1].dot(axis), normals[links - 1].dot(normal))
    for (let i = 0; i < links; i++) {
      normal.copy(normals[i]).applyAxisAngle(tangent[i], (-roll * i) / (links - 1))
      axis.crossVectors(tangent[i], normal)
      matrix.makeBasis(tangent[i], normal, axis).setPosition(p[i])
      chain.setMatrixAt(i, matrix)
    }
    neck.position.copy(p[links])
    swivel.position.copy(p[links])
    swivel.rotation.y = Math.atan2(dir.z, -dir.x)
    chain.instanceMatrix.needsUpdate = true
    chain.boundingSphere = null
  }
}
