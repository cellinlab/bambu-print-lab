import assert from 'node:assert/strict'
import test from 'node:test'
import { library } from '../src/sim/library'
import { plan, sample, C, N, phaseCode, type PrintSettings } from '../src/sim/motion'
import { cycles } from '../src/sim/cycles'

function boat(settings: PrintSettings = {}) {
  const layers = library('p3c')
    .find((m) => m.id === 'benchy')!
    .slice(0.2)
  const job = plan(layers, 0.2, undefined, { machine: 'p3c', ...settings })
  const visits = job.marks.filter((m) => m.phase === 'tower')
  return { job, visits, changes: cycles(job) }
}

test('P3C Benchy adds no extra retained-tool visit to a layer with a handoff', () => {
  const { job, visits, changes } = boat()
  assert.equal(changes.length, 192)
  assert.equal(changes[0].layer, 22)
  assert.equal(visits.length, 309)
  assert.deepEqual(
    visits.filter((v) => v.towerUse === 'prime').map((v) => v.time),
    changes.map((c) => c.prime)
  )
  assert.equal(visits[0].towerUse, 'foundation')
  const changed = new Set(changes.map((c) => c.layer))
  for (const v of visits) {
    assert.equal(changed.has(v.layer), v.towerUse === 'prime')
    const f = sample(job, (v.time + v.end) / 2)
    assert.equal(f.towerUse, v.towerUse)
    assert.equal(f.z, v.layer * 0.2)
  }
  assert.ok(!job.marks.some((m) => m.layer && m.phase === 'brush'))
})

test('a compacted tower grows once per change layer and clears the part before travelling', () => {
  const { job, visits, changes } = boat({ skipSparse: true })
  assert.equal(visits.length, changes.length)
  assert.equal(visits[0].layer, 22)
  const levels = new Set<number>()
  for (const m of visits) {
    levels.add(m.layer)
    const f = sample(job, m.time + 0.001)
    assert.equal(f.z, levels.size * 0.2)
    assert.equal(f.towerUse, 'prime')
  }
  for (let i = N; i < job.data.length; i += N) {
    const d = job.data
    if (d[i + C.phase] !== phaseCode('travel') || !d[i + C.layer]) continue
    if (Math.abs(d[i + C.x] - d[i - N + C.x]) > 40 || Math.abs(d[i + C.y] - d[i - N + C.y]) > 40)
      assert.ok(d[i + C.z] >= d[i + C.layer] * 0.2)
  }
  assert.equal(boat({ tower: false, skipSparse: true }).visits.length, 0)
  const timed = boat({ smooth: true, skipSparse: true })
  assert.equal(new Set(timed.visits.map((m) => m.layer)).size, timed.job.layers.length)
})
