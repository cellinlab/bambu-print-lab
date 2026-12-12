import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Umbilical, createUmbilical } from '../src/machine/h3-umbilical'
import { feedRoutes } from '../src/machine/h3-ams-feed'
import { type Frame } from '../src/sim/motion'

const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
function near(a: T.Vector3, b: T.Vector3, tolerance = 1e-6) {
  assert.ok(a.distanceTo(b) < tolerance, a.toArray() + ' vs ' + b.toArray())
}

test('H3C hose follows both fittings, the adjacent cable and the #8 bypass through the rack stroke', () => {
  for (const [slot, r] of feedRoutes.entries()) {
    const span = new Umbilical(slot)
    const bypass = slot === 7
    const old = span.positions.map((p) => p.clone())
    for (let step = 0; step <= 660; step++) {
      const socket = v(r.endX, 548.5 - step / 10, 193)
      span.update(socket)
      near(span.positions[0], v(r.endX, socket.y, bypass ? 198.6 : 193))
      near(span.core[0], socket)
      near(span.positions.at(-1)!, v(r.mainX, 689, 47))
      near(span.core.at(-1)!, r.route.getPoint(1))
      near(span.cable.at(-1)!, v(r.mainX - 4.1, 699, 47))
      // A change of attachment at the seat keeps the same geometric inputs.
      assert.equal(span.update(socket), false)
      assert.ok(Math.abs(span.mm.at(-1)! - span.rest) < 0.002)
      for (let i = 0; i < span.positions.length; i++) {
        const p = span.positions[i]
        if (step > 0) assert.ok(p.distanceTo(old[i]) < 0.14)
        old[i].copy(p)
        assert.ok(p.distanceTo(span.cable[i]) > 4.09)
        if (bypass) assert.ok(p.distanceTo(span.core[i]) > 5.59)
        else near(p, span.core[i])
      }
      for (const [j, clip] of span.fixed.entries()) {
        const at = 60 * (j + 1)
        const index = span.mm.findIndex((m) => m >= at)
        const s = span.mm[index - 1] + clip.center.distanceTo(span.positions[index - 1])
        assert.ok(Math.abs(at - s) < 1e-7)
        assert.ok(Math.abs(clip.rotation.length() - 1) < 1e-7)
      }
    }
  }
})

test('H3C free span clears its neighbours during insertion, handoff and withdrawal', () => {
  const lowered = feedRoutes.map((r, k) => {
    const span = new Umbilical(k)
    span.update(v(r.endX, 482.5, 193))
    return span
  })
  for (const [k, r] of feedRoutes.entries()) {
    const active = new Umbilical(k)
    for (let dz = 0; dz <= 90; dz += 2) {
      active.update(v(r.endX, 482.5, 193 - dz))
      assert.ok(Math.abs(active.mm.at(-1)! - active.rest) < 0.002)
      for (const adjacent of [lowered[k - 1], lowered[k + 1]]) {
        if (!adjacent) continue
        for (const p of active.positions)
          for (const q of adjacent.positions) {
            if (Math.abs(p.y - q.y) > 12) continue
            assert.ok(p.distanceToSquared(q) > 100)
          }
      }
    }
  }
})

test('H3C upper bends clear the fan and keep a finite radius at remote bed positions', () => {
  const a = new T.Vector3(),
    b = new T.Vector3()
  for (const [slot] of feedRoutes.entries()) {
    const span = new Umbilical(slot)
    for (const x of [-165, -110, -42, 0, 42, 110, 165])
      for (const z of [-185, -110, -45, 0, 54, 135, 175]) {
        span.update(v(x, 482.5, z))
        const points = span.positions
        for (let i = 1; i < points.length - 1; i++) {
          const p = points[i],
            start = points[i - 1],
            end = points[i + 1]
          const area2 = a.subVectors(p, start).cross(b.subVectors(end, start)).length()
          const product = p.distanceTo(start) * p.distanceTo(end) * start.distanceTo(end)
          assert.ok(product > 2 * 17 * area2)
          if (p.y >= 648 && p.y <= 675 && Math.abs(p.x) < 25) assert.ok(p.z > 64)
          if (p.y >= 575 && p.y <= 590) assert.ok(Math.abs(p.x) < 205 && Math.abs(p.z) < 216)
        }
      }
  }
})

test('H3C seek restores the feed mesh, including a partially loaded final ring', () => {
  const parent = new T.Group()
  const slot = 7,
    r = feedRoutes[slot]
  const update = createUmbilical(parent, slot, new T.MeshStandardMaterial())
  const mesh = parent.children.find((p) => p.userData.feedSpan) as T.Mesh
  const frame = { slot, phase: 'load' } as Frame
  const parked = v(r.endX, 548.5, 193)
  const half = (r.roof + r.tool) / 2
  update(parked, frame, half, 0)
  const before = mesh.geometry.getAttribute('position').array.slice()
  const count = mesh.geometry.drawRange.count
  assert.ok(count > 0 && count < mesh.geometry.index!.count)
  update(v(-158, 482.5, -172), frame, r.total, 0)
  update(parked, frame, 0, 0)
  assert.equal(mesh.geometry.drawRange.count, 0)
  update(parked, frame, half, 0)
  assert.deepEqual(mesh.geometry.getAttribute('position').array, before)
  assert.equal(mesh.geometry.drawRange.count, count)
})
