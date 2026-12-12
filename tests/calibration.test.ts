import assert from 'node:assert/strict'
import test from 'node:test'
import { cycles } from '../src/sim/cycles'
import { filamentArea } from '../src/sim/flush'
import { library } from '../src/sim/library'
import { C, N, plan, sample, type Job, type Mark } from '../src/sim/motion'

const h = 0.2
const near = (actual: number, expected: number, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} outside ${expected} ± ${tolerance}`)

// A mark may include several strokes and zero-length dwells. Check the
// underlying motion and material transfer, not just the label or duration.
function strokes(job: Job, interval: Pick<Mark, 'time' | 'end'>) {
  const d = job.data
  const rows = []
  for (let i = sample(job, interval.time).index; i < d.length && d[i - N] < interval.end; i += N) {
    const start = d[i - N + C.time],
      end = d[i + C.time]
    rows.push({
      frame: sample(job, (start + end) / 2),
      x: d[i + C.x],
      y: d[i + C.y],
      duration: end - start,
      volume: d[i + C.vol],
    })
  }
  return rows
}

function witness(machine: 'p3c' | 'x2d', id: string) {
  const model = library(machine).find((m) => m.id === id)!
  const job = plan(model.slice(h), h, undefined, { machine, id, tower: machine !== 'x2d' })
  const changes = cycles(job)
  const c = changes[0]
  return { job, changes, c, marks: job.marks.filter((m) => m.time >= c.time && m.end <= c.end) }
}

test('P3C handoff clears the rack and primes only the new tool on the adjacent tower', () => {
  const { job, changes, c, marks } = witness('p3c', 'handoff')
  assert.equal(changes.length, 1)
  assert.deepEqual([c.from, c.to], [0, 3])
  assert.deepEqual(
    marks.map((m) => m.phase),
    ['lower', 'dock', 'exchange', 'pickup', 'raise', 'tower']
  )
  const [lower, dock, exchange, pickup, raise, tower] = marks
  // BV1UjyfzrEHN timer shows S1=2.65 s and S2=2.25 s. Film and sim
  // can disagree on the exact frame where extrusion starts again.
  near(c.end - c.time, 4.9, 0.1)
  near(exchange.time - c.time, 1.23, 0.18)
  near(raise.time - c.time, 2.65, 0.09)
  near(tower.time - c.time, 3.1, 0.16)
  near(tower.end - c.time, 4.6, 0.15)
  assert.equal(c.seat, lower.time)
  assert.equal(c.prime, tower.time)
  assert.equal(tower.towerUse, 'prime')
  const before = sample(job, c.time)
  const after = sample(job, c.end)
  // With a descending bed, an increase in relative Z clears the old part.
  near(sample(job, lower.time).z - before.z, 3)
  for (const [mark, x, attached] of [
    [dock, -114, 0],
    [pickup, 0, -1],
  ] as const) {
    const parked = strokes(job, mark).find((s) => s.frame.speed === 0)!
    near(parked.x, x)
    near(parked.y, -193)
    assert.equal(parked.frame.attached, attached)
    near(parked.frame.rack, 1)
  }
  const cross = strokes(job, exchange)
  assert.ok(cross.every((s) => s.frame.attached === -1 && s.frame.flow === 0 && s.frame.rack === 1))
  assert.ok(cross.some((s) => s.frame.x > -114 && s.frame.x < 0 && s.frame.y === -155))
  assert.ok(strokes(job, raise).every((s) => s.frame.attached === 3 && s.frame.y >= -155))
  const prime = strokes(job, tower)
  assert.ok(prime.length > 4)
  for (const { frame: f } of prime) {
    assert.ok(f.active && f.feed > 0 && f.towerUse === 'prime')
    assert.equal(f.attached, 3)
    near(f.rack, 0)
    near(f.z, c.layer * h)
    assert.ok(Math.abs(f.x - 26) <= 8 && Math.abs(f.y + 41) <= 8)
  }
  near(after.lengths[0], before.lengths[0])
  near(
    (after.lengths[3] - before.lengths[3]) * filamentArea,
    prime.reduce((n, s) => n + s.volume, 0)
  )
  assert.equal(after.phase, 'wall')
  assert.equal(after.slot, 3)
  assert.ok(after.x < 0)
})

test('X2D preloaded no-tower change wipes both nozzles and keeps the carriage stationary at the selector', () => {
  const { job, c, marks } = witness('x2d', 'support-interface')
  assert.deepEqual([c.from, c.to], [0, 4])
  assert.equal(c.prime, undefined)
  near(job.towerVolume, 0)
  assert.deepEqual(
    marks.map((m) => m.phase),
    ['brush', 'switch', 'settle', 'brush']
  )
  const [outgoing, swap, settle, incoming] = marks
  // BV1uwQ3BGEJ2 #8563–8970. The phone advances 02.76–22.97 during
  // 407 source-frame intervals in the edited footage.
  // The pause at the selector and return to the pad constrain intermediate
  // motion independently of the total elapsed time.
  near(c.end - c.time, 22.97 - 2.76, 0.35)
  near(swap.time - c.time, 7.1, 0.48)
  near(incoming.time - c.time, 7.8, 0.48)
  assert.equal(c.seat, swap.time)
  assert.equal(settle.time, swap.end)
  const latched = sample(job, (settle.time + settle.end) / 2)
  near(latched.speed, 0)
  near(latched.x, 7 + 20.5 / 2)
  near(latched.y, 137)
  assert.equal(latched.attached, 1)
  for (let k = 0; k < 10; k++) {
    const f = sample(job, swap.time + ((swap.end - swap.time) * k) / 10)
    near(f.x - (f.switchRatio - 0.5) * 20.5, 7)
    near(f.y, 137)
    assert.equal(f.attached, 1)
  }
  for (const [mark, head, slow] of [
    [outgoing, 0, 0],
    [incoming, 1, 4],
  ] as const) {
    const rows = strokes(job, mark)
    const traversals = rows.filter((s) => s.frame.speed > 0 && s.x !== 50)
    assert.equal(traversals.length, 11 + slow)
    for (const [k, s] of traversals.entries()) {
      near(s.x, k % 2 ? 62 : 38)
      near(s.y, 137)
      near(s.duration, k < slow ? 0.6 : 0.4, 0.025)
      assert.equal(s.frame.attached, head)
    }
    near(rows.at(-1)!.x, 50)
  }
  const waiting = strokes(job, incoming)[0]
  near(waiting.frame.speed, 0)
  near(waiting.duration, 2.26, 0.08)
  for (const { frame: f } of strokes(job, c)) {
    assert.deepEqual(f.loadedByHead, [0, 4])
    near(f.flow, 0)
    near(f.cut, 0)
  }
  const before = sample(job, c.time)
  const after = sample(job, c.end)
  after.lengths.forEach((mm, k) => near(mm, before.lengths[k]))
  assert.equal(after.slot, c.to)
})

function twoColours(machine: 'p1p' | 'p1s' | 'x1c' | 'x1e' | 'p2s') {
  const job = plan(
    [0, 1].map((slot) => [
      {
        kind: 'wall',
        slot,
        points: [
          [-5, 0],
          [5, 0],
        ],
      },
    ]),
    h,
    undefined,
    { machine, flush: 240 }
  )
  const [change] = cycles(job)
  const marks = job.marks.filter((m) => m.time >= change.time && m.end <= change.end)
  return { job, marks }
}

for (const machine of ['p1p', 'p1s', 'x1c', 'x1e'] as const) {
  test(machine + ' cools only the last flush before the full rear wiping path', () => {
    const { job, marks } = twoColours(machine)
    const purges = marks.filter((m) => m.phase === 'purge')
    assert.equal(purges.length, 2)
    assert.ok(strokes(job, purges[0]).every((s) => s.volume > 0))
    const final = strokes(job, purges[1])
    const cool = final.at(-1)!
    near(cool.duration, 3)
    near(cool.frame.feed, 0)
    near(cool.frame.flow, 0)
    near(cool.frame.speed, 0)
    near(cool.frame.fan, 178 / 255)
    assert.ok(final[0].volume > 0 && final[0].frame.fan < cool.frame.fan)
    assert.deepEqual([cool.x, cool.y], [-58, 137])
    const wipe = marks.find((m) => m.phase === 'eject' && m.time === purges[1].end)!
    const rows = strokes(job, wipe)
    assert.ok(rows.every((s) => s.frame.feed === 0 && s.frame.z === cool.frame.z))
    // Slicer coordinates, measured from the front left of the plate.
    assert.deepEqual(
      rows.filter((s) => s.frame.speed > 0).map((s) => [s.x + 128, s.y + 128]),
      [
        [90, 265],
        [90, 255],
        [105, 255],
        [105, 265],
        [70, 265],
        [100, 265],
        [70, 265],
        [100, 265],
        [70, 265],
        [80, 265],
        [60, 265],
        [80, 265],
        [60, 265],
        [80, 265],
        [100, 265],
        [165, 265],
        [165, 256],
      ]
    )
  })
}

test('P2S performs three dry short strokes per flush before opening the chute', () => {
  const { job, marks } = twoColours('p2s')
  const jogs = marks.filter((m) => m.phase === 'jog')
  assert.equal(jogs.length, 2)
  for (const jog of jogs) {
    assert.ok(marks.some((m) => m.phase === 'purge' && m.end === jog.time))
    const rows = strokes(job, jog)
    assert.equal(rows.length, 6)
    for (const [i, s] of rows.entries()) {
      near(s.x, i % 2 ? -58 : -61.3)
      near(s.y, 137)
      near(s.frame.feed, 0)
      if (i % 2) near(s.duration + rows[i - 1].duration, 14 / 30, 0.01) // BV1fj4tzbEEE #9718, #9732, #9746
    }
    assert.equal(sample(job, jog.end).phase, 'eject')
  }
})

for (const machine of ['x1c', 'x1e'] as const) {
  test(machine + ' uses the template front line at fixed Z, independently of the model height', () => {
    for (const h of [0.12, 0.28]) {
      const job = plan(
        [
          [
            {
              kind: 'wall',
              slot: 0,
              points: [
                [1, 1],
                [2, 2],
              ],
            },
          ],
        ],
        h,
        undefined,
        { machine }
      )
      const line = job.marks.find((m) => m.phase === 'prime')!
      const [across, up] = strokes(job, line).filter((s) => s.volume)
      near(across.x, 111)
      near(across.y, -125.5)
      near(across.frame.z, 0.2)
      near(across.volume, 15 * filamentArea)
      near(up.y, -116)
      near(up.duration, 0.91, 0.02)
      near(job.primeVolume, 15.7 * filamentArea)
      near(sample(job, job.observations.wall![0].time).z, h)
    }
  })
}
