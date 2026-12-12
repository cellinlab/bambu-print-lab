import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { C, N, plan, sample } from '../src/sim/motion'
import { cycles } from '../src/sim/cycles'
import { witness } from '../src/sim/witness'

test('6 to 2 reference advances by the source timer, including duplicate clock readings', () => {
  const trace = readFileSync(new URL('../docs/h3c-6-to-2.csv', import.meta.url), 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)
  const job = plan(witness.slice(0.2), 0.2, undefined, { machine: 'h3c', id: witness.id })
  const [change] = cycles(job)
  assert.equal(trace.length, 95)
  let prev = -1
  for (const [index, row] of trace.entries()) {
    const [number, timer, t, , , , phase, tool, x, y, rack] = row.split(',')
    assert.equal(+number, 13123 + index)
    assert.ok(+t >= prev)
    assert.ok(Math.abs(+timer + 0.1 - +t) < 1e-6)
    prev = +t
    const f = sample(job, change.time + +t)
    assert.equal(f.phase, phase)
    assert.equal(f.attached + 1, +tool)
    assert.ok(Math.abs(f.x - +x) <= 0.005 && Math.abs(f.y - +y) <= 0.005)
    assert.ok(Math.abs(f.rack - +rack) <= 0.0005)
  }
  assert.equal(prev, 4.72)
  // Keep clear along Y after pickup, until the carriage can depart as the rail rises.
  const a = sample(job, change.time + 2.81),
    b = sample(job, change.time + 2.91)
  assert.equal(a.x, b.x)
  assert.equal(a.y, b.y)
  assert.ok(a.rack > b.rack)
  const d = job.data
  for (let i = N; i < d.length; i += N) {
    if (d[i] < change.time || d[i - N] > change.end || !d[i + C.length]) continue
    const z = Math.abs(d[i + C.z] - d[i - N + C.z]) / d[i + C.length]
    assert.ok(d[i + C.peak] * z <= 35.00001)
    assert.ok(d[i + C.acc] * z <= 1000.00001)
    if (!d[i + C.vol]) assert.ok(d[i + C.acc] <= 9000)
  }
})
