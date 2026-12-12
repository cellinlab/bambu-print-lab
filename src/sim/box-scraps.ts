import { Euler, MathUtils, Vector3 } from 'three'
import type { Profile } from './profiles'

const g = 9810
type Run = {
  start: Vector3
  end: Vector3
  length: number
  elapsed: number
  span: number
  v: number
  acceleration: number
}

// Follow the flap's local rotation, then the inside of the fixed waste chute.
// Geometry follows core-series-drive.ts and h2-series.ts. The friction and
// retained speeds at bends are estimates, not firmware or measured dynamics.
export function rearTrack(m: Profile, hold: number, halfHeight: number) {
  const h = m.bedY,
    x = m.waste[0],
    z = -m.waste[1]
  const hingeZ = z - (m.h2 ? 10 : 18)
  const arm = m.h2 ? 10 : 11
  const edge = m.h2 ? 20 : 18
  const open = hold * 0.71
  const detach = hold * 0.36
  const runs: Run[] = []
  function flap(time: number, point: Vector3) {
    const ratio = MathUtils.clamp(time / hold, 0, 1)
    const theta = 1.18 * MathUtils.smoothstep(ratio, 0.12, 0.71)
    const slide = MathUtils.clamp((ratio - 0.48) / (0.71 - 0.48), 0, 1)
    const travel = arm + (edge - arm) * slide * slide
    const normal = 1 + halfHeight
    point.set(
      x,
      h - 8 + normal * Math.cos(theta) - travel * Math.sin(theta),
      hingeZ + normal * Math.sin(theta) + travel * Math.cos(theta)
    )
    return theta
  }
  let t = open,
    point = new Vector3()
  flap(t, point)
  function segment(end: Vector3, v: number, loss = 0) {
    const length = end.distanceTo(point)
    const dy = point.y - end.y
    const horizontal = Math.hypot(point.x - end.x, point.z - end.z)
    const acceleration = (g * (dy - loss * horizontal)) / length
    const speed = Math.sqrt(Math.max(0, v * v + 2 * length * acceleration))
    const span = (2 * length) / (speed + v)
    runs.push({ start: point, end, length, elapsed: t, span, v, acceleration })
    t += span
    point = end
    return speed
  }
  const v0 = (2 * (edge - arm)) / (0.23 * hold)
  // The back half of the coil stays on the flap for another six mm.
  // Preserve its tangent until even the last ring has passed the edge.
  const along = 6
  const velocity = segment(point.clone().add(new Vector3(0, -along * Math.sin(1.18), along * Math.cos(1.18))), v0, 0.12)
  const startY = point.y
  let forward: number, down: number
  const slope = 0.65
  let tilt = 0
  if (m.h2) {
    // The diagonal crosses the rear wall at X=-88 after clearing the screw.
    const at = (dx: number, dy: number, dz: number) => new Vector3(x + dx, h + dy, z + dz)
    const a = segment(at(0, -36, 0), velocity)
    const b = segment(at(0, -53, -30), a * 0.38, 0.13)
    const c = segment(at(-5, -64, -43), b * 0.91, 0.17)
    const d = segment(at(-88, -137, -46), c * 0.65, 0.22)
    const atLip = segment(at(-108, -155, -53), d * 0.88, 0.2)
    // Drop through the outlet before redirecting towards the rear panel.
    const e = segment(at(-108, -159, -55), atLip * 0.96, 0.2)
    forward = e * 0.55
    down = e * 0.28
  } else {
    // P/X: near-vertical drop onto a plate tilted 0.65 rad towards the back.
    tilt = -slope
    const mid = m.cabinet * 0.5 - 34,
      offset = (halfHeight + 2) / Math.cos(slope)
    const ramp = (u: number) => new Vector3(x, mid + (u + 19) * Math.tan(slope) + offset, z + u)
    const impact = segment(ramp(-14), velocity)
    const speed = segment(ramp(-48), impact * Math.sin(slope) * 0.75, 0.21)
    forward = speed * Math.cos(slope)
    down = speed * Math.sin(slope)
  }
  const lip = point
  const rear = m.h2 ? -266 : m.id === 'p2s' || m.id === 'x2d' ? -212 : -204
  const clear = (lip.z - rear) / forward
  const height = lip.y - down * clear - (g * clear ** 2) / 2
  const duration = t + clear
  function sample(elapsed: number, out: Vector3, rotation: Euler) {
    if (elapsed <= open) {
      const angle = flap(elapsed, out)
      rotation.set(angle, 0, 0)
      return
    }
    for (const run of runs) {
      if (elapsed > run.elapsed + run.span) continue
      const dt = Math.max(0, elapsed - run.elapsed)
      out.lerpVectors(run.start, run.end, (run.v * dt + 0.5 * run.acceleration * dt ** 2) / run.length)
      // Allow the coil to tumble away from the flap as it enters the channel.
      const u = (startY - out.y) / (startY - lip.y)
      if (m.h2) {
        const fall = MathUtils.smoothstep(startY - out.y, 0, 8)
        const straighten = MathUtils.smoothstep(h - out.y, 55, 92)
        rotation.set(1.18 - 1.62 * fall + 0.44 * straighten, 0, 0)
      } else rotation.set(1.18 + (tilt - 1.18) * MathUtils.smoothstep(u, 0, 0.73), 0, 0)
      return
    }
    const dt = Math.min(clear, Math.max(0, elapsed - t))
    out.set(lip.x, lip.y - down * dt - (g * dt * dt) / 2, lip.z - forward * dt)
    rotation.set(tilt, 0, 0)
  }
  return { sample, detach, tilt, duration, x: lip.x, z: rear, height, forward, vertical: -(down + g * clear) }
}
