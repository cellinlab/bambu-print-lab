import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { machines, profile } from '../src/sim/profiles'
import { h3Colors, plan, sample } from '../src/sim/motion'
import { scraps } from '../src/sim/scraps'
import type { Path } from '../src/sim/models'

const stroke = (slot: number): Path => ({
  slot,
  kind: 'wall',
  points: [
    [-4, slot],
    [4, slot],
  ],
})
const near = (x: number, y: number, eps = 1e-5) => assert.ok(Math.abs(x - y) < eps, `${x} differed from ${y}`)

for (const machine of machines) {
  test(machine + ' waste follows its own nozzle, tray, release and floor on forward and reverse seek', () => {
    const m = profile(machine)
    const job = plan([[stroke(0), stroke(1)], [stroke(0)]], 0.2, undefined, { machine })
    const marks = job.marks.filter((mark) => mark.phase === 'purge')
    const bin = scraps(job)
    try {
      bin.paint(h3Colors.map((c) => new T.Color(c)))
      if (m.swap) {
        assert.equal(marks.length, 0)
        assert.equal(bin.root.children.length, 0)
        return
      }
      if (machine === 'h2c') assert.equal(marks.length, 1)
      const fresh = bin.root.getObjectByName('purge-coil') as T.Mesh
      const neck = bin.root.getObjectByName('purge-neck') as T.Mesh
      const pile = bin.root.children.filter((o) => o instanceof T.InstancedMesh)
      function seek(time: number) {
        bin.update(sample(job, time))
        return pile.reduce((n, b) => n + b.count, 0)
      }
      const p = marks[0]
      const mid = (p.time + p.end) * 0.5
      assert.equal(seek(mid), 0)
      assert.ok(fresh.visible && neck.visible)
      const frame = sample(job, mid)
      near(neck.position.x, m.waste[0])
      near(neck.position.y, m.bedY + (m.a ? frame.z : 0))
      near(neck.position.z, -m.waste[1])
      const partial = fresh.geometry.drawRange.count
      assert.ok(partial > 0)
      const snapshot = fresh.position.clone()
      seek(p.end)
      assert.ok(fresh.geometry.drawRange.count > partial)
      const back = m.h2 ? -256 : m.cabinet === 478 ? -203 : -194.5
      let opened = p.end
      if(machine === 'p2s'){
        const jog = job.marks.find(mark=>mark.time===p.end && mark.phase==='jog')!
        near(jog.end - jog.time, 1.4, 0.01)
        seek(jog.time+0.233)
        near(fresh.rotation.x,0)
        assert.ok(neck.visible && fresh.visible)
        opened=jog.end
      }
      if (m.core) {
        const { index, phase } = sample(job, opened)
        assert.equal(phase, 'eject')
        const hold = job.data[index] - opened
        const at = hold * 0.6
        seek(opened + at)
        assert.ok(!neck.visible)
        near(fresh.rotation.x, 1.18 * T.MathUtils.smoothstep(0.6, 0.12, 0.71))
        const hinge = new T.Vector3(m.waste[0], m.bedY - 8, -m.waste[1] - (m.h2 ? 10 : 18))
        const onFlap = fresh.position.clone().sub(hinge).applyAxisAngle(new T.Vector3(1, 0, 0), -fresh.rotation.x)
        const bounds = fresh.geometry.boundingBox!
        near(onFlap.y, 1 - bounds.min.y)
        let crossed = false
        for (let step = 0; step < 450; ++step) {
          seek(opened + step * 0.002)
          assert.ok(fresh.visible && fresh.position.y > 0)
          if (fresh.position.z > back) continue
          near(fresh.position.x, m.h2 ? -88 : -58)
          const openingFloor = m.h2 ? 199 : m.cabinet / 2 - 82
          const openingTop = m.h2 ? 325 : m.cabinet / 2 + 20
          const box = bounds.clone().applyMatrix4(new T.Matrix4().makeRotationFromEuler(fresh.rotation))
          assert.ok(fresh.position.y + box.min.y > openingFloor && fresh.position.y + box.max.y < openingTop)
          crossed = true
          break
        }
        assert.ok(crossed)
      } else {
        seek(p.end + 0.075)
        assert.ok(!neck.visible && fresh.position.x < m.waste[0] - 25)
      }
      const airborne = opened + (m.h2 ? 0.69 : m.core ? 0.495 : 0.085)
      const [a, b, c] = [0, 0.01, 0.02].map((dt) => {
        seek(airborne + dt)
        assert.ok(fresh.visible)
        return fresh.position.y
      })
      near((c - 2 * b + a) / 0.01 ** 2, -9810, 0.001)
      assert.equal(seek(job.duration), marks.length)
      assert.ok(!fresh.visible && !neck.visible)
      for (const batch of pile)
        for (let i = 0; i < batch.count; i++) {
          const matrix = new T.Matrix4()
          batch.getMatrixAt(i, matrix)
          const v = new T.Vector3().setFromMatrixPosition(matrix)
          assert.ok(v.y > 0 && v.y < 15)
          assert.ok(m.core ? v.z < back - 10 : v.x < m.waste[0] - 16)
        }
      for (let k = marks.length - 1; k >= 0; --k) {
        const mark = marks[k]
        assert.equal(seek((mark.time + mark.end) / 2), k)
        assert.ok(fresh.visible && neck.visible)
        near(neck.position.y, m.bedY + (m.a ? sample(job, (mark.time + mark.end) / 2).z : 0))
      }
      near(fresh.position.distanceTo(snapshot), 0)
      assert.equal(fresh.geometry.drawRange.count, partial)
      assert.equal(seek(0), 0)
      assert.ok(!fresh.visible && !neck.visible)
    } finally {
      bin.dispose()
    }
  })
}
