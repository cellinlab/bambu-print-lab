import test from 'node:test'
import assert from 'node:assert/strict'
import { library } from '../src/sim/library'
import { refill, refillColors } from '../src/sim/refill'
import { cycles } from '../src/sim/cycles'
import { C, N, plan, sample } from '../src/sim/motion'
import { filamentArea } from '../src/sim/flush'

const settings = { machine: 'a1mini', id: 'refill' } as const
const near = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-6, x + ' != ' + y)

test('A1 mini refill splits a single wall and resumes at exactly the interruption point', () => {
  assert.equal(
    library('a1mini').find((m) => m.id === 'refill'),
    refill
  )
  assert.ok(!library('a1').some((m) => m.id === 'refill'))
  assert.deepEqual(refill.slots, [1, 3])
  assert.equal(refillColors[1], refillColors[3])
  for (const h of [0.12, 0.16, 0.2, 0.24, 0.28]) {
    const paths = refill.slice(h)
    const j = plan(paths, h, undefined, settings)
    assert.equal(j.towerVolume, 0)
    assert.equal(j.changes, 1)
    const events = cycles(j)
    assert.equal(events.length, 1)
    const c = events[0]
    assert.deepEqual([c.kind, c.from, c.to], ['续料', 1, 3])
    const a = sample(j, c.time),
      b = sample(j, c.end)
    near(a.x, b.x)
    near(a.y, b.y)
    near(a.z, b.z)
    assert.ok(a.x > 59 && a.tail && b.tail)
    near(a.tail.remaining, 34)
    near(b.tail.remaining, 0)
    const marks = j.marks.filter((m) => m.time >= c.time && m.end <= c.end)
    assert.deepEqual(
      marks.map((m) => m.phase),
      ['purge', 'shake', 'load', 'purge', 'shake']
    )
    assert.deepEqual(
      marks.map((m) => m.slot),
      [1, 1, 3, 3, 3]
    )
    near(marks[0].purge!.volume, filamentArea * 34)
    near(marks[3].purge!.volume, filamentArea * 56)
    near(j.waste, filamentArea * (105 + 34 + 56))
    const peaks = marks
      .filter((m) => m.phase === 'shake')
      .map((m) => {
        let count = 0
        for (let k = sample(j, m.time).index; k < j.data.length && j.data[k] <= m.end; k += N) {
          if (j.data[k + C.x] === -90) count++
        }
        return count
      })
    assert.deepEqual(peaks, [4, 1])
    const load = sample(j, (marks[2].time + marks[2].end) / 2)
    near(load.lengths[3], 52)
    near(load.lengths[1], j.refill!.endLength)
    // Consumption counts extruded volume, not the spent reel's unmatched loading stroke.
    const deposited = [0, 0, 0, 0]
    for (let i = N; i < j.data.length; i += N) deposited[j.data[i + C.slot]] += j.data[i + C.vol]
    for (let i = 0; i < 4; i++) near(j.used[i] * filamentArea, deposited[i])
    assert.deepEqual(sample(j, c.time), a)
    if (h === 0.2) {
      const normal = plan(paths, h, undefined, { machine: 'a1mini' })
      assert.ok(normal.towerVolume > 0)
      assert.equal(cycles(normal)[0].kind, '换料')
      assert.equal(normal.refill, undefined)
      assert.equal(plan(paths, h, 0, settings).changes, 0)
    }
  }
})
