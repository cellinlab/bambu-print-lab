import test from 'node:test'
import assert from 'node:assert/strict'
import { C, N, plan, sample, width, type Job } from '../src/sim/motion'
import type { Path } from '../src/sim/models'

const height = 0.2
const options = { machine: 'h3c', smooth: false, tower: false } as const
type H3Options = { machine: 'h3c'; smooth?: boolean; tower?: boolean }
const schedule: (layers: Path[][], z: number, mono: number | undefined, settings: H3Options) => Job = plan

function near(value: number, expected: number, tolerance = 1e-6) {
  assert.ok(Math.abs(value - expected) < tolerance, `expected ${expected} ± ${tolerance}, received ${value}`)
}

// One identical straight bead per layer keeps startup, retractions and
// optional prime-tower material out of the independent volume calculation.
function paths(slots: number[]): Path[][] {
  return slots.map((slot) => [
    {
      kind: 'skin',
      slot,
      points: [
        [-112, -31],
        [114, -31],
      ],
    },
  ])
}

function frame(job: Job, t: number) {
  const f = sample(job, t)
  assert.ok('attached' in f && typeof f.attached === 'number')
  assert.ok('rack' in f && typeof f.rack === 'number')
  assert.ok('temps' in f && Array.isArray(f.temps))
  assert.ok(Number.isInteger(f.attached) && f.attached >= -1 && f.attached < 9)
  assert.ok(f.rack >= 0 && f.rack <= 1)
  for (const values of [f.temps, f.lengths]) {
    assert.equal(values.length, 9)
    assert.ok(values.every(Number.isFinite))
  }
  return { ...f, attached: f.attached, rack: f.rack, temps: f.temps }
}

function segments(job: Job) {
  const rows = []
  const { data } = job
  for (let i = N; i < data.length; i += N) {
    const start = data[i - N + C.time]
    const end = data[i + C.time]
    assert.ok(end > start)
    const mid = frame(job, (start + end) / 2)
    rows.push({ start, end, mid, phase: String(mid.phase), row: data.subarray(i, i + N) })
  }
  return rows
}

test('H3C moves the carriage in XY and lowers the platform by each layer height', () => {
  const slots = [0, 7, 8, 0]
  const job = schedule(paths(slots), height, undefined, options)
  const rows = segments(job)
  const lines = rows.filter(({ phase }) => phase === 'skin')
  assert.equal(lines.length, slots.length)
  for (const [i, { start, end, mid }] of lines.entries()) {
    const a = frame(job, start)
    const b = frame(job, end)
    near(a.x, -112)
    near(b.x, 114)
    near(a.y, -31)
    near(b.y, -31)
    near(mid.x, a.x + (b.x - a.x) * mid.ratio)
    near(mid.y, -31)
    near(mid.z, (i + 1) * height)
    near(a.z, b.z)
    assert.equal(mid.layer, i + 1)
    assert.equal(mid.attached, slots[i])
    assert.equal(mid.slot, mid.attached)
    assert.equal(mid.rack, 0)
    assert.ok(mid.active && mid.flow > 0)
  }
  for (const { start, end, row, mid } of rows) {
    const a = frame(job, start)
    const b = frame(job, end)
    near(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), row[C.length])
    for (const key of ['x', 'y', 'z'] as const) near(mid[key], a[key] + (b[key] - a[key]) * mid.ratio)
  }
})

test('H3C swaps complete tools at the nine front docks, with an empty carriage between seats', () => {
  const slots = [0, 8, 1, 7, 2, 6, 3, 5, 4, 0]
  const job = schedule(paths(slots), height, undefined, options)
  const rows = segments(job)
  const lines = rows.flatMap(({ phase }, i) => (phase === 'skin' ? [i] : []))
  assert.equal(lines.length, slots.length)
  const phases = ['lower', 'dock', 'exchange', 'pickup', 'raise']
  for (let i = 1; i < lines.length; i++) {
    const between = rows.slice(lines[i - 1] + 1, lines[i])
    const order = between.map(({ phase }) => phase).filter((p) => phases.includes(p))
    assert.deepEqual(
      order.filter((p, k) => p !== order[k - 1]),
      phases
    )
    assert.ok(!between.some(({ phase }) => ['cut', 'unload', 'load', 'tower'].includes(phase)))
    const old = slots[i - 1],
      next = slots[i]
    let previous = rows[lines[i - 1]].mid
    const switches: number[] = []
    let emptyTravel = 0
    for (const { start, end, phase } of between) {
      for (const fraction of [0.01, 0.5, 0.99]) {
        const current = frame(job, start + fraction * (end - start))
        if (phase === 'exchange' && current.attached === -1 && current.speed > 0) emptyTravel++
        if (current.attached !== previous.attached) {
          // Locate the latch event independently of how many moves a dock phase contains.
          let lo = previous.time,
            hi = current.time
          for (let k = 0; k < 40; k++) {
            const t = (lo + hi) * 0.5
            if (frame(job, t).attached === previous.attached) lo = t
            else hi = t
          }
          const latch = frame(job, hi)
          const slot = latch.attached < 0 ? old : next
          near(latch.x, (slot - 4) * 38)
          near(latch.y, -193)
          near(latch.rack, 1)
          switches.push(latch.attached)
        }
        previous = current
      }
    }
    assert.deepEqual(switches, [-1, next])
    assert.ok(emptyTravel > 0)
    for (const phase of ['lower', 'raise']) {
      const moves = between.filter((m) => m.phase === phase)
      const from = frame(job, moves[0].start).rack
      const to = frame(job, moves.at(-1)!.end).rack
      near(from, phase === 'lower' ? 0 : 1)
      near(to, 1 - from)
      assert.ok(moves.some(({ mid }) => mid.rack > 0 && mid.rack < 1))
    }
  }
})

test('nine spools conserve bead volume using 2.85 mm stock only at station 8', () => {
  const slots = Array.from({ length: 9 }, (_, i) => i)
  const job = schedule(paths(slots), height, undefined, options)
  const lines = segments(job).filter(({ phase }) => phase === 'skin')
  assert.equal(lines.length, 9)
  const volume = 226 * height * (width - height * (1 - Math.PI / 4))
  const consumed: number[] = []
  for (const [slot, { start, end, mid, row }] of lines.entries()) {
    assert.equal(mid.attached, slot)
    const before = frame(job, start).lengths,
      after = frame(job, end).lengths
    const area = Math.PI * ((slot === 7 ? 2.85 : 1.75) / 2) ** 2
    near(row[C.vol], volume)
    near(row[C.feed] * area, volume)
    for (const j of slots) near((after[j] - before[j]) * area, j === slot ? volume : 0)
    consumed.push(after[slot] - before[slot])
  }
  near(consumed[7] / consumed[8], (1.75 / 2.85) ** 2)
  const final = frame(job, job.duration)
  assert.equal(job.used.length, 9)
  for (const slot of slots) near(final.lengths[slot], job.used[slot])
})

test('a parked H3C tool can preheat without feeding its spool and reverse seeks preserve the state', () => {
  const job = schedule(paths([1, 8, 1]), height, undefined, options)
  const rows = segments(job)
  const [first, second] = rows.filter(({ phase }) => phase === 'skin')
  const start = frame(job, 0)
  const parked = rows.filter(
    ({ mid }) => mid.time >= first.mid.time && mid.time < second.mid.time && mid.attached !== 8
  )
  assert.ok(parked.some(({ mid }) => mid.temps[8] > start.temps[8] + 1))
  for (const { mid } of parked) near(mid.lengths[8], first.mid.lengths[8])
  assert.ok(second.mid.temps[8] > start.temps[8])
  for (const { mid } of rows.reverse()) assert.deepEqual(frame(job, mid.time), mid)
})

test('H3C tower and smooth mode keep model geometry, mono override keeps the requested head', () => {
  const input = paths([1, 8, 1])
  const simple = segments(schedule(input, height, undefined, options))
  const tower = segments(schedule(input, height, undefined, { ...options, smooth: true, tower: true }))
  assert.ok(!simple.some(({ phase }) => phase === 'tower'))
  assert.ok(tower.some(({ phase, row }) => phase === 'tower' && row[C.vol] > 0))
  const geometry = (rows: ReturnType<typeof segments>) =>
    rows
      .filter(({ phase }) => phase === 'skin')
      .map(({ mid, row }) => [mid.layer, mid.attached, row[C.x], row[C.y], row[C.z], row[C.length], row[C.vol]])
  assert.deepEqual(geometry(tower), geometry(simple))
  const mono = segments(schedule(input, height, 7, options))
  const lines = mono.filter(({ phase }) => phase === 'skin')
  assert.deepEqual(
    lines.map(({ mid }) => mid.attached),
    [7, 7, 7]
  )
  assert.ok(
    !mono.some(
      ({ phase, mid }) => phase === 'exchange' && mid.time > lines[0].end && mid.time < lines.at(-1)!.start
    )
  )
})
