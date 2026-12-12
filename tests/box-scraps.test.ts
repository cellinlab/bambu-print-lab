import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { h3Colors, plan, sample } from '../src/sim/motion'
import type { Path } from '../src/sim/models'
import { profile } from '../src/sim/profiles'
import { scraps } from '../src/sim/scraps'

// XZ cross-sections at successive drops, matching the folded H2 chute.
const sections = [
  [0, -36, 0, 16],
  [0, -53, -30, 14],
  [-5, -64, -43, 11],
  [-88, -137, -46, 11],
  [-108, -155, -53, 11],
]
const lerp = T.MathUtils.lerp
function clearanceH2({ x, y, z }: T.Vector3) {
  if (y >= -34) return 12 - Math.abs(z)
  for (let i = 0; i + 1 < sections.length; i++) {
    const a = sections[i],
      b = sections[i + 1]
    if (y > a[1] || y < b[1]) continue
    const t = (a[1] - y) / (a[1] - b[1])
    return Math.min(20 - Math.abs(x - lerp(a[0], b[0], t)), lerp(a[3], b[3], t) - Math.abs(z - lerp(a[2], b[2], t)))
  }
  return Infinity
}

// At the largest single flush in enclosedDrive, follow the actual vertices,
// including the side of the coil that leaves the flap last.
for (const machine of ['x1c', 'x2d', 'h2d'] as const) {
  test(machine + ' 150 mm³ flush clears the tray edge and internal chute', () => {
    const m = profile(machine)
    const stroke = (slot: number): Path => ({
      kind: 'wall',
      slot,
      points: [
        [-6, slot],
        [6, slot],
      ],
    })
    const job = plan([[stroke(0), stroke(1)]], 0.2, undefined, { machine, flush: 150 })
    const purge = job.marks.find((mark) => mark.purge?.volume === 150)!
    assert.ok(purge)
    const bin = scraps(job)
    const offset = new T.Vector3(m.waste[0], m.bedY, -m.waste[1])
    const fresh = bin.root.getObjectByName('purge-coil') as T.Mesh
    const height = m.bedY - m.cabinet / 2
    const p = new T.Vector3()
    let edge = Infinity,
      wall = Infinity,
      slope = Infinity
    try {
      bin.paint(h3Colors.map((c) => new T.Color(c)))
      for (let ms = 120; ms <= (m.h2 ? 600 : 440); ms += 5) {
        const frame = sample(job, purge.end + ms / 1000)
        bin.update(frame)
        assert.ok(fresh.visible)
        fresh.updateMatrix()
        const angle =
          frame.phase === 'eject' && frame.speed === 0 ? 1.18 * T.MathUtils.smoothstep(frame.ratio, 0.12, 0.71) : 1.18
        const c = Math.cos(angle),
          s = Math.sin(angle)
        const point = fresh.geometry.attributes.position
        for (let i = 0; i < point.count; i++) {
          p.fromBufferAttribute(point, i).applyMatrix4(fresh.matrix).sub(offset)
          const y = p.y + 8,
            z = p.z + (m.h2 ? 10 : 18)
          const travel = z * c - y * s
          if (ms < 330 && travel >= 0 && travel <= (m.h2 ? 20 : 18)) edge = Math.min(edge, Math.abs(y * c + z * s) - 1)
          if (m.h2) wall = Math.min(wall, clearanceH2(p))
          else {
            if (p.y <= -6 && p.y >= -height - 38) wall = Math.min(wall, 1 - p.z)
            const Y = p.y + height + 34,
              Z = p.z + 19
            if (Math.abs(Z * Math.cos(0.65) + Y * Math.sin(0.65)) < 27.5)
              slope = Math.min(slope, Y * Math.cos(0.65) - Z * Math.sin(0.65) - 2)
          }
        }
      }
      assert.ok(Math.abs(edge) < 0.0001, 'coil rests on top of the flap')
      assert.ok(Number.isFinite(wall) && wall > 0, 'coil stays inside the chute')
      if (!m.h2) assert.ok(Math.abs(slope) < 0.0001, 'coil rests on top of the slope')
    } finally {
      bin.dispose()
    }
  })
}
