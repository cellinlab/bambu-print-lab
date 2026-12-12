import assert from 'node:assert/strict'
import test from 'node:test'
import { cycles } from '../src/sim/cycles'
import { library } from '../src/sim/library'
import { filamentArea } from '../src/sim/flush'
import type { Path } from '../src/sim/models'
import { C, N, phaseCode, plan, sample, width, type Job, type Phase } from '../src/sim/motion'
import { isMachine, machines, profile, stations, supportSlot, type Machine } from '../src/sim/profiles'

const ids: Machine[] = [
  'a1',
  'a1mini',
  'a2l',
  'p1p',
  'p1s',
  'p2s',
  'p3c',
  'x1c',
  'x1e',
  'x2d',
  'h2s',
  'h2d',
  'h2c',
  'h3c',
]
const h = 0.2
const beadArea = h * (width - h * (1 - Math.PI / 4))
function strip(slot: number, y = 4, role?: Path['role']): Path {
  return {
    kind: 'skin',
    slot,
    role,
    points: [
      [-16, y],
      [16, y],
    ],
  }
}
function approx(a: number, b: number, eps = 1e-6) {
  assert.ok(Math.abs(a - b) < eps, 'expected ' + b + ' ± ' + eps + ', got ' + a)
}
function rows(job: Job, phase?: Phase) {
  const data = job.data
  const result = []
  for (let i = N; i < data.length; i += N) {
    if (phase && data[i + C.phase] !== phaseCode(phase)) continue
    const start = data[i - N + C.time],
      end = data[i + C.time]
    result.push({ start, end, row: data.subarray(i, i + N), f: sample(job, (start + end) / 2) })
  }
  return result
}

test('all 14 machine IDs are unique and map to a valid bed, material capacity and support path', () => {
  assert.deepEqual(new Set(machines), new Set(ids))
  assert.equal(machines.length, ids.length)
  for (const id of ids) {
    const m = profile(id)
    assert.equal(isMachine(id), true)
    assert.equal(m.id, id)
    const channels = m.p3 ? 7 : m.h3 ? 9 : id === 'h2c' ? 8 : id === 'x2d' || id === 'h2d' ? 5 : 4
    assert.equal(m.channels, channels)
    assert.ok(Math.abs(m.tower[0]) + 13 < m.x / 2 && Math.abs(m.tower[1]) + 10 < m.y / 2)
    assert.equal(supportSlot(id), m.two ? 4 : 1)
    if (m.two) assert.notEqual(m.head(supportSlot(id)), m.head(0))
    for (const invalid of [channels, -1, 0.5, NaN, Infinity]) {
      assert.throws(() => plan([[strip(invalid)]], h, undefined, { machine: id }), /料盘/)
      assert.throws(() => plan([[strip(0)]], h, invalid, { machine: id }), /料盘/)
    }
    for (const badHeight of [0, -0.2, NaN, Infinity]) {
      assert.throws(() => plan([[strip(0)]], badHeight, undefined, { machine: id }), /层高/)
    }
  }
  for (const invalid of [null, '', 'H2C', 'H3C', 'x1', 'unknown']) assert.equal(isMachine(invalid), false)
})

for (const machine of ids) {
  test(
    machine +
      ' runs the same part timeline with machine-specific support transitions, time reversibility and feed volume',
    () => {
      const m = profile(machine)
      const second = supportSlot(machine)
      const layers = [[strip(0)], [strip(second, -5, 'support')], [strip(second, -5, 'interface')], [strip(0)]]
      const job = plan(layers, h, undefined, { machine })
      const segments = rows(job)
      assert.equal(job.machine, machine)
      assert.equal(job.used.length, m.channels)
      assert.ok(job.primeVolume > 0 && job.towerVolume > 0)
      approx(job.auxVolume, job.primeVolume + job.towerVolume)
      approx(job.supportMass, 32 * beadArea * 0.00124)
      approx(job.interfaceMass, 32 * beadArea * 0.00124)
      assert.equal(job.layers.length, 4)
      assert.equal(job.first, job.layers[0])
      assert.equal(segments.at(-1)!.end, job.duration)
      assert.equal(sample(job, -5).time, 0)
      assert.equal(sample(job, job.duration + 5).time, job.duration)
      const feed = Array(m.channels).fill(0)
      let beads = 0,
        waste = 0
      for (const { row, start, end, f } of segments) {
        assert.ok(row.every(Number.isFinite) && end > start, 'non-positive or invalid interval at ' + start)
        assert.ok(f.slot >= 0 && f.slot < m.channels)
        assert.equal(f.lengths.length, m.channels)
        feed[f.slot] += row[C.feed]
        approx(row[C.a + f.slot], feed[f.slot])
        if (f.phase === 'purge') waste += row[C.vol]
        else if (row[C.vol] > 0) {
          beads++
          approx(row[C.feed] * filamentArea, row[C.vol])
          assert.ok(Math.abs(row[C.x]) <= m.x / 2 && Math.abs(row[C.y]) <= m.y / 2, 'deposit outside bed')
        }
        if (f.phase === 'tower') {
          assert.ok(Math.abs(row[C.x] - job.station[0]) <= 13.001 && Math.abs(row[C.y] - job.station[1]) <= 10.001)
          approx(f.z, f.layer * h)
        }
        assert.equal(row[C.beads], beads)
      }
      assert.equal(job.count, beads)
      approx(job.waste, waste)
      assert.deepEqual(job.used, feed)
      const part = segments.filter((s) => s.f.phase === 'skin')
      assert.deepEqual(
        part.map((s) => s.f.slot),
        [0, second, second, 0]
      )
      assert.deepEqual(
        part.map((s) => s.f.role),
        ['part', 'support', 'interface', 'part']
      )
      for (const [i, { f, row }] of part.entries()) {
        approx(f.z, (i + 1) * h)
        approx(row[C.vol], 32 * beadArea)
        approx(row[C.x], 16)
        if (!m.a) assert.equal(f.attached, m.head(f.slot))
        if (f.role === 'interface') assert.ok(row[C.peak] <= 54)
      }
      const changes = cycles(job)
      assert.equal(job.changes, 2)
      assert.deepEqual(
        changes.map((c) => [c.layer, c.from, c.to]),
        [
          [2, 0, second],
          [4, second, 0],
        ]
      )
      for (const [i, cycle] of changes.entries()) {
        assert.ok(cycle.time <= cycle.seat && cycle.seat < cycle.prime! && cycle.prime! < cycle.end)
        assert.equal(cycle.kind, m.swap ? '换头' : m.two ? '切换喷嘴' : '换料')
        const during = segments.filter((s) => s.start >= cycle.time && s.end <= cycle.end).map((s) => s.f.phase)
        assert.ok(during.includes(m.swap ? 'pickup' : m.two ? 'switch' : 'cut'))
        assert.equal(during.includes('purge'), !m.swap && !m.two)
        assert.equal(cycle.time, part[i ? 2 : 0].end)
        assert.equal(cycle.end, part[i ? 3 : 1].start)
      }
      for (const { start, end, f } of [...segments].reverse()) assert.deepEqual(sample(job, (start + end) / 2), f)
    }
  )

  test(machine + ' single-spool fallback suppresses changes and the tower unless smooth time lapse requires it', () => {
    const recipe = [[strip(0)], [strip(1)], [strip(0)]]
    const normal = plan(recipe, h, 1, { machine })
    assert.equal(normal.towerVolume, 0)
    assert.equal(normal.changes, 0)
    assert.equal(normal.observations.skin?.length, 3)
    assert.deepEqual(cycles(normal), [])
    assert.ok(rows(normal, 'skin').every((s) => s.f.slot === 1))
    const off = plan(recipe, h, undefined, { machine, tower: false })
    assert.equal(off.towerVolume, 0)
    assert.equal(off.changes, 2)
    assert.ok(cycles(off).every((c) => c.prime === undefined))
    const smooth = plan(recipe, h, 1, { machine, smooth: true })
    assert.equal(smooth.changes, 0)
    assert.ok(smooth.towerVolume > 0)
    assert.deepEqual(new Set(rows(smooth, 'tower').map((s) => s.f.layer)), new Set([1, 2, 3]))
    assert.deepEqual(new Set(rows(smooth, 'photo').map((s) => s.f.layer)), new Set([2, 3]))
  })
}

test('H2C eight-colour path changes induction hotends only on the right and flushes shared melt paths only on the left', () => {
  const orders = [0, 1, 2, 3, 4, 5, 6, 7, 0]
  const job = plan(
    orders.map((slot) => [strip(slot)]),
    h,
    undefined,
    { machine: 'h2c', flush: 230 }
  )
  const changes = cycles(job)
  const data = rows(job)
  const walls = data.filter((s) => s.f.phase === 'skin')
  assert.equal(changes.length, 8)
  assert.deepEqual(
    walls.map((s) => s.f.slot),
    orders
  )
  assert.deepEqual(
    walls.map((s) => s.f.hotend),
    [0, 1, 2, 3, 3, 3, 3, 3, 0]
  )
  assert.deepEqual(
    walls.map((s) => s.f.attached),
    [1, 1, 1, 1, 0, 0, 0, 0, 1]
  )
  assert.ok(job.used.every((length) => length > 0))
  for (const [i, cycle] of changes.entries()) {
    const spans = data.filter((s) => s.start >= cycle.time && s.end <= cycle.end)
    const phases = spans.map((s) => s.f.phase)
    const right = cycle.to < 4
    const switching = cycle.from < 4 !== right
    assert.equal(phases.includes('switch'), switching)
    assert.equal(phases.includes('liftBank'), right)
    assert.equal(phases.includes('purge'), !right && !switching)
    if (right) {
      const transit = spans.filter((s) => s.f.phase === 'slideTip')
      assert.ok(transit.every((s) => s.f.hotend === -1 && s.f.rack === 0))
      const deposit = spans.find((s) => s.f.phase === 'storeTip' && s.row[C.length] === 0)!
      const fetch = spans.find((s) => s.f.phase === 'fetchTip' && s.row[C.length] === 0)!
      assert.ok(deposit.start < transit[0].start && transit.at(-1)!.end < fetch.start)
      approx(deposit.f.x, 185)
      approx(deposit.f.y, stations[walls[i].f.hotend])
      approx(fetch.f.x, 185)
      approx(fetch.f.y, stations[cycle.to])
      assert.equal(fetch.f.hotend, -1)
    } else if (!switching) {
      const volume = spans.reduce((v, s) => v + (s.f.phase === 'purge' ? s.row[C.vol] : 0), 0)
      approx(volume, 230)
      assert.ok(phases.includes('eject'))
    }
  }
  const startup = data.filter((s) => s.f.phase === 'purge' && s.f.layer === 0).reduce((n, s) => n + s.row[C.vol], 0)
  approx(job.waste, startup + 3 * 230)
})

test('each machine exposes only compatible models, with isolated slot remapping for dual-material supports', () => {
  const seen = new Set<string>()
  for (const machine of ids) {
    const catalog = library(machine),
      m = profile(machine)
    const names = new Set(catalog.map((item) => item.id))
    assert.equal(names.size, catalog.length, 'unique IDs on ' + machine)
    for (const model of catalog) {
      assert.ok(
        model.slots.every((k) => Number.isInteger(k) && k >= 0 && k < m.channels),
        machine + ' ' + model.id
      )
      assert.ok(model.size[0] <= m.x && model.size[1] <= m.y && model.size[2] <= m.z)
      if (!model.id.startsWith('support-')) continue
      const slot = supportSlot(machine)
      assert.deepEqual(model.slots, [0, slot])
      const key = model.id + '-' + slot
      if (seen.has(key)) continue
      seen.add(key)
      const points = model.slice(0.2).flat()
      assert.ok(points.some((p) => p.role === 'interface'))
      for (const p of points) {
        const special = p.role === 'interface' || (p.role === 'support' && model.id === 'support-full')
        assert.equal(p.slot, special ? slot : 0)
      }
      const single = model.slice(0.2, 0)
      assert.ok(single[73].some((p) => p.role === 'interface'))
      assert.ok(
        single[74].every((p) => !p.role),
        'mono leaves a layer of air'
      )
    }
    assert.equal(names.has('spectrum'), m.h3)
    assert.equal(names.has('handoff'), m.swap)
    assert.equal(names.has('koi'), m.h3 || machine === 'h2c')
    for (const id of [
      'support-interface',
      'support-full',
      'benchy',
      'benchy-mono',
      'clearance',
      'overhang',
      'retraction',
      'sunset',
      'lighthouse',
    ])
      assert.ok(names.has(id), machine + ' needs ' + id)
  }
  assert.equal(seen.size, 4)
})

test('the very same koi relief uses the H2C eighth 1.75 mm input and reserves H3C input eight for TPU', () => {
  for (const machine of ['h2c', 'h3c'] as const) {
    const model = library(machine).find((m) => m.id === 'koi')!
    const slots = new Set([0, 1, 2, 3, 4, 5, 6, machine === 'h2c' ? 7 : 8])
    assert.deepEqual(new Set(model.slots), slots)
    const layers = model.slice(0.28)
    assert.deepEqual(new Set(layers.flat().map((p) => p.slot)), slots)
    const job = plan(layers, 0.28, undefined, { machine, id: model.id })
    const changes = cycles(job)
    assert.equal(changes.length, job.changes)
    assert.ok(job.used.every((v, k) => (slots.has(k) ? v > 0 : v === 0)))
    if (machine === 'h2c') {
      assert.deepEqual(new Set(changes.map((c) => c.kind)), new Set(['切换喷嘴', '换料', '换热端']))
      let count = 0
      for (let i = N; i < job.data.length; i += N)
        if (job.data[i + C.slot] === 7 && job.data[i + C.vol] > 0) {
          count++
          approx(job.data[i + C.feed] * filamentArea, job.data[i + C.vol])
        }
      assert.ok(count > 0)
    } else {
      assert.deepEqual(new Set(changes.map((c) => c.kind)), new Set(['换头']))
      assert.equal(job.waste, 0)
    }
  }
})

test('the measured H3C handoff has one six-to-two exchange and visits its own nearby prime tower', () => {
  const model = library('h3c').find((m) => m.id === 'handoff')!
  const job = plan(model.slice(0.2), 0.2, undefined, { machine: 'h3c', id: model.id })
  const changes = cycles(job)
  assert.equal(changes.length, 1)
  const [cycle] = changes
  assert.equal(cycle.from, 5)
  assert.equal(cycle.to, 1)
  assert.equal(cycle.kind, '换头')
  assert.ok(Math.hypot(job.station[0] - 60, job.station[1] + 60) < 20, 'tower within the camera-fit uncertainty')
  const phases = job.marks.filter((m) => m.time >= cycle.time && m.end <= cycle.end)
  assert.deepEqual(
    phases.map((m) => m.phase),
    ['lower', 'dock', 'exchange', 'pickup', 'raise', 'tower']
  )
  assert.equal(cycle.prime, phases.at(-1)!.time)
  // BV1E14M6ZEMh, source frames 13123–13217. The overlay advances 4.62 s
  // in 3.13 s of edited footage. These tolerances are for the witness only.
  approx(cycle.end - cycle.time, 4.72, 0.3)
  approx(phases.at(-1)!.time - cycle.time, 3.18, 0.23)
  approx(phases.at(-1)!.end - cycle.time, 4.58, 0.22)
  assert.equal(sample(job, cycle.time - 0.0001).slot, 5)
  assert.equal(sample(job, cycle.end + 0.0001).slot, 1)
})

test('dual-tool temperatures and idle spool assignments follow both feeds when seeking backward', () => {
  for (const machine of ['h2c', 'h2d', 'x2d'] as const) {
    const m = profile(machine),
      order = machine === 'h2c' ? [6, 1, 7, 2, 6, 0] : [4, 1, 4, 0, 2, 4]
    const job = plan(
      order.map((slot) => [strip(slot)]),
      h,
      undefined,
      { machine, tower: false }
    )
    const parts = rows(job, 'skin')
    const loaded = [-1, -1]
    loaded[m.head(order[1])] = order[1]
    const expected = order.map((k) => {
      loaded[m.head(k)] = k
      return loaded.slice()
    })
    assert.deepEqual(sample(job, 0).loadedByHead, [-1, -1])
    for (let i = parts.length - 1; i >= 0; i--) {
      const f = sample(job, parts[i].start + 0.001)
      assert.deepEqual(f.loadedByHead, expected[i])
      assert.ok(f.headTemps.length === 2 && f.headTemps.every((t) => t > 190))
      approx(f.nozzle, f.headTemps[f.attached])
    }
    for (const stage of rows(job, 'unload')) {
      const k = m.head(stage.f.slot)
      assert.equal(sample(job, stage.end - 0.00001).loadedByHead[k], stage.f.slot)
      const after = sample(job, stage.end)
      assert.equal(after.loadedByHead[k], after.phase === 'load' && m.head(after.slot) === k ? after.slot : -1)
    }
    assert.ok(job.used.every((mm) => mm >= 0))
    for (const mono of [0, 4]) {
      const one = plan(
        order.map((slot) => [strip(slot)]),
        h,
        mono,
        { machine }
      )
      for (const { f } of rows(one, 'skin')) {
        const k = m.head(mono)
        assert.equal(f.loadedByHead[k], mono)
        assert.equal(f.loadedByHead[1 - k], -1)
        assert.equal(f.headTemps[1 - k], 22)
        assert.ok(f.headTemps[k] > 190)
      }
    }
  }
})

test('planner rejects invalid feed channels and layer heights before generating any moves', () => {
  for (const machine of ids) {
    for (const bad of [-1, NaN, 0.5, Infinity]) {
      assert.throws(() => plan([[strip(bad)]], h, undefined, { machine }), /料盘/)
      assert.throws(() => plan([[strip(0)]], h, bad, { machine }), /料盘/)
    }
    for (const bad of [0, -1, NaN, Infinity])
      assert.throws(() => plan([[strip(0)]], bad, undefined, { machine }), /层高/)
  }
})
