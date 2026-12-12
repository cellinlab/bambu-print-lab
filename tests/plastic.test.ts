import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { C, N, h3Colors, plan, sample } from '../src/sim/motion'
import { deposits } from '../src/sim/plastic'
import type { Path } from '../src/sim/models'

const line = (y: number, slot: number, role?: Path['role']): Path => ({
  points: [
    [-4, y],
    [4, y],
  ],
  kind: 'skin',
  slot,
  role,
})

for (const machine of ['a1mini', 'x2d', 'h2d', 'h3c'] as const) {
  test(machine + ' hides support and interface independently of slot, seek direction and active bead', () => {
    const other = machine === 'a1mini' ? 1 : 4
    const job = plan(
      [
        [line(0, 0), line(1, 0, 'support'), line(2, other, 'interface')],
        [line(3, other), line(4, 0, 'support')],
      ],
      0.2,
      undefined,
      { machine }
    )
    const scene = new T.Group()
    const deposit = deposits(scene, job)
    const { body, group, setSupports, update } = deposit
    const tip = group.getObjectByName('print-active-bead') as T.Mesh
    const supports = group.getObjectByName('print-supports') as T.InstancedMesh
    const prime = group.getObjectByName('print-prime') as T.InstancedMesh
    try {
      const end = sample(job, job.duration)
      update(end, h3Colors, false, 0)
      assert.equal(body.count, 2)
      assert.equal(supports.count, 3)
      assert.ok(supports.visible && prime.visible && body.visible)
      assert.equal(body.count + prime.count + supports.count, end.beads)
      setSupports(false)
      assert.ok(!supports.visible && body.visible && prime.visible)
      const first = sample(job, 0)
      update(first, h3Colors, true, 0)
      assert.equal(body.count, 2)
      assert.equal(supports.count, 3)
      assert.ok(!supports.visible && !tip.visible && !prime.visible)
      setSupports(true)
      assert.ok(supports.visible)
      update(end, h3Colors, false, 0.4)
      setSupports(false)
      setSupports(true)
      assert.ok(!supports.visible && !tip.visible && !body.visible)

      const timeline = []
      let nPart = 0,
        nSupport = 0
      for (let i = N; i < job.data.length; i += N) {
        const f = sample(job, (job.data[i + C.time] + job.data[i - N + C.time]) / 2)
        if (!f.active || f.phase !== 'skin') continue
        const support = f.role !== 'part'
        timeline.push({ f, support, nPart, nSupport })
        if (support) ++nSupport
        else ++nPart
      }
      assert.equal(nPart, 2)
      assert.equal(nSupport, 3)
      assert.ok(timeline.some(({ f }) => f.role === 'interface'))
      const palette = h3Colors.map((_, k) => (k === other ? '#00ccff' : '#550011'))
      setSupports(false)
      for (const { f, support, nPart, nSupport } of [...timeline, ...timeline.slice().reverse()]) {
        update(f, palette, false, 0, true)
        assert.equal(body.count, nPart)
        assert.equal(supports.count, nSupport)
        assert.equal(tip.visible, !support)
        assert.ok(!supports.visible && !prime.visible && !deposit.bin.visible)
        setSupports(true)
        assert.ok(supports.visible && tip.visible)
        assert.ok(Math.abs(tip.matrix.elements[14] + f.y) < 1e-6)
        assert.equal((tip.material as T.MeshStandardMaterial).color.getHexString(), palette[f.slot].slice(1))
        setSupports(false)
        assert.equal(tip.visible, !support)
      }
      update(first, palette, false, 0)
      setSupports(true)
      assert.equal(supports.count + body.count + prime.count, 0)
      assert.equal(tip.visible, false)
    } finally {
      deposit.dispose()
    }
    assert.equal(scene.children.length, 0)
  })
}
