import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, InstancedMesh, Matrix4, Vector3 } from 'three'
import { models, type Path } from '../src/sim/models'
import {
  C,
  N,
  colorSet,
  deposit,
  phases,
  plan,
  sample,
  towerXY,
  wasteX,
  width,
  type Job,
  type Phase,
} from '../src/sim/motion'
import { deposits } from '../src/sim/plastic'
import { rackContact, releaseX, scraperX } from '../src/sim/flush'

// The second layer requests the loaded material last. It should be printed
// first, saving a swap. The fourth layer needs no more changes or prime tower.
const paths: Path[][] = [
  [
    {
      slot: 0,
      kind: 'wall',
      points: [
        [-9, -7],
        [8, -7],
        [8, 3],
        [-9, 3],
        [-9, -7],
      ],
    },
    {
      slot: 2,
      kind: 'skin',
      points: [
        [-8, 2],
        [5, 2],
        [5, 1.58],
        [-8, 1.58],
      ],
    },
  ],
  [
    {
      slot: 0,
      kind: 'infill',
      points: [
        [-7, 1],
        [-1, -5],
      ],
    },
    {
      slot: 2,
      kind: 'wall',
      points: [
        [-9, -7],
        [8, -7],
        [8, 3],
      ],
    },
  ],
  [
    {
      slot: 1,
      kind: 'wall',
      points: [
        [4, 0],
        [4, 4],
        [4.03, 4.01],
        [6, 3],
      ],
    },
    {
      slot: 3,
      kind: 'skin',
      points: [
        [-3, -5],
        [7, 2],
      ],
    },
  ],
  [
    {
      slot: 3,
      kind: 'wall',
      points: [
        [-9, -7],
        [8, -7],
        [8, 3],
      ],
    },
  ],
]
const h = 0.2
const job = plan(paths, h)
const mono = plan(paths, h, 1)
const codes = Object.keys(phases) as Phase[]
const depositsOnly = new Set<Phase>(deposit)
const objectPhases = new Set<Phase>(['wall', 'skin', 'infill'])
const filamentArea = Math.PI * (1.75 / 2) ** 2

function near(measured: number, expected: number, tolerance = 1e-7) {
  if (!(Math.abs(measured - expected) <= tolerance)) {
    assert.fail(`Expected ${expected} ± ${tolerance}, received ${measured}`)
  }
}

function rows({ data }: Job) {
  const result = []
  for (let i = N; i < data.length; i += N) {
    const row = data.subarray(i, i + N)
    const prev = data.subarray(i - N, i)
    result.push({ row, prev, phase: codes[row[C.phase]], dt: row[C.time] - prev[C.time] })
  }
  return result
}

function* objectLines(print: Job) {
  for (const { row, prev, phase } of rows(print)) {
    if (objectPhases.has(phase)) {
      yield [row[C.layer], row[C.slot], phase, prev[C.x], prev[C.y], row[C.x], row[C.y]]
    }
  }
}

test('moves obey velocity, acceleration and braking bounds, including short triangular profiles', () => {
  assert.ok(job.data.every(Number.isFinite))
  assert.ok(job.duration > 0)
  assert.equal(job.duration, job.data[job.data.length - N + C.time])
  let triangular = 0,
    cruising = 0
  for (const { row: r, prev, dt } of rows(job)) {
    assert.ok(dt > 0)
    const d = r[C.length],
      u = r[C.start],
      peak = r[C.peak],
      v = r[C.end],
      acc = r[C.acc]
    near(Math.hypot(...[C.x, C.y, C.z].map((k) => r[k] - prev[k])), d)
    near(u, prev[C.end])
    assert.ok(acc > 0 && acc <= 10000)
    assert.ok(peak <= 500 && peak >= Math.max(u, v) - 1e-7 && Math.min(u, v) >= 0)
    if (r[C.z] !== prev[C.z]) assert.ok(peak <= 25)
    const end = sample(job, r[C.time])
    near(end.x, r[C.x])
    near(end.y, r[C.y])
    near(end.z, r[C.z])
    near(end.speed, v)
    if (!d) {
      assert.equal(peak, 0)
      continue
    }
    const up = (peak - u) / acc,
      down = (peak - v) / acc
    const flat = dt - up - down
    assert.ok(flat >= -1e-8)
    if (flat > 1e-6) cruising++
    else triangular++
    // Independently integrate the speed profile; endpoints alone could pass
    // even if seek() were merely interpolating distance linearly in time.
    near(((u + peak) * up) / 2 + peak * flat + ((v + peak) * down) / 2, d)
    for (const fraction of [0.13, 0.47, 0.91]) {
      const t = fraction * dt
      const frame = sample(job, prev[C.time] + t)
      const a = Math.min(up, t),
        c = Math.max(0, t - (dt - down))
      const dist = u * a + (acc * a * a) / 2 + peak * (t - a) - (acc * c * c) / 2
      near(frame.speed, u + acc * (a - c))
      near(frame.ratio, dist / d)
      near(frame.x, prev[C.x] + ((r[C.x] - prev[C.x]) * dist) / d)
      near(frame.y, prev[C.y] + ((r[C.y] - prev[C.y]) * dist) / d)
      near(frame.z, prev[C.z] + ((r[C.z] - prev[C.z]) * dist) / d)
    }
  }
  assert.ok(cruising > 0 && triangular > 0)
})

test('all requested segments survive planning with correct layer, color and endpoints', () => {
  assert.throws(() => plan([], h), /路径/)
  assert.throws(() => plan([[]], h), /路径/)
  const expected = paths.flatMap((layer, i) =>
    layer.flatMap((p) => p.points.slice(1).map((end, j) => [i + 1, p.slot, p.kind, ...p.points[j], ...end]))
  )
  assert.deepEqual([...objectLines(job)].sort(), expected.sort())
  assert.deepEqual([...objectLines(mono)].sort(), expected.map(([l, , ...rest]) => [l, 1, ...rest]).sort())
  for (const { row, prev, phase } of rows(job)) {
    if (!objectPhases.has(phase)) continue
    near(row[C.z], row[C.layer] * h)
    assert.equal(prev[C.z], row[C.z])
  }
})

test('each marked event and layer can be sought exactly, including on reverse scrubs', () => {
  assert.equal(job.first, job.layers[0])
  assert.equal(job.layers.length, paths.length)
  for (const [i, t] of job.layers.entries()) {
    assert.equal(sample(job, t).layer, i + 1)
    assert.equal(sample(job, t - 0.000001).layer, i)
  }
  for (const [k, mark] of job.marks.entries()) {
    assert.ok(mark.time >= 0 && mark.end > mark.time && mark.end <= job.duration)
    if (k) assert.ok(mark.time >= job.marks[k - 1].end)
    const at = sample(job, mark.time)
    assert.equal(at.phase, mark.phase)
    assert.equal(at.slot, mark.slot)
    assert.equal(at.layer, mark.layer)
    assert.equal(sample(job, (mark.time + mark.end) / 2).phase, mark.phase)
  }
  const times = [
    ...job.layers,
    ...job.marks.map((m) => m.time + (m.end - m.time) * 0.55),
    ...Array.from({ length: 110 }, (_, i) => (job.duration * i) / 109),
  ].sort((a, b) => a - b)
  const snapshots = times.map((t) => sample(job, t))
  for (let i = snapshots.length - 1; i >= 0; i--) {
    assert.deepEqual(sample(job, times[i]), snapshots[i])
    if (i) assert.ok(snapshots[i].beads >= snapshots[i - 1].beads)
  }
  assert.deepEqual(sample(job, -1), sample(job, 0))
  assert.deepEqual(sample(job, job.duration + 1), sample(job, job.duration))
  assert.equal(sample(job, job.duration).beads, job.count)
})

test('startup probes the sheet, lays the front prime line and builds the tower only through the last swap', () => {
  const probes = new Set<string>(),
    towerLayers = new Set<number>()
  let primeLength = 0,
    towerLength = 0
  for (const { phase, row, prev } of rows(job)) {
    if (phase === 'level' && row[C.z] < 0.1) probes.add([row[C.x], row[C.y]].join())
    if (!row[C.vol] || !depositsOnly.has(phase)) continue
    for (const p of [prev, row]) {
      assert.ok(Math.abs(p[C.x]) + width / 2 <= 128 && Math.abs(p[C.y]) + width / 2 <= 128)
      if (phase === 'prime') {
        near(p[C.z], h)
        near(p[C.y], -127.5)
      }
      if (phase === 'tower') {
        assert.ok(Math.abs(p[C.x] - towerXY[0]) <= 13 && Math.abs(p[C.y] - towerXY[1]) <= 10)
        near(p[C.z], row[C.layer] * h)
      }
    }
    if (phase === 'prime') primeLength += row[C.length]
    if (phase === 'tower') {
      towerLength += row[C.length]
      towerLayers.add(row[C.layer])
    }
  }
  assert.equal(probes.size, 25)
  near(primeLength, 45)
  assert.ok(towerLength > 3 * 2 * (26 + 20))
  assert.deepEqual([...towerLayers], [1, 2, 3])
  assert.ok(!rows(mono).some((m) => m.phase === 'tower'))
  near(mono.towerVolume, 0)
  near(mono.auxVolume, mono.primeVolume)
  // A1 20260513 X108 → X153, centred on the sheet in our coordinate frame.
  for (const print of [job, mono, plan([[paths[0][1]]], h)]) {
    const bars = rows(print).filter(({ row, phase }) => phase === 'prime' && row[C.vol] > 0)
    assert.deepEqual(
      bars.map(({ prev, row }) => [prev[C.x], row[C.x], row[C.peak]]),
      [
        [-20, 0, 35],
        [0, 5, 30],
        [5, 10, 120],
        [10, 15, 30],
        [15, 20, 120],
        [20, 25, 30],
      ]
    )
    assert.ok(bars.every(({ row }) => row[C.layer] === 0 && row[C.time] <= print.first))
    near(print.primeVolume, 45 * h * (width - h * (1 - Math.PI / 4)))
    if (!print.changes) assert.ok(!print.marks.some((m) => m.phase === 'tower'))
  }
})

test('smooth timelapse parks at the scraper between layers and needs a full-height scaffold', () => {
  const bare = plan(paths, h, undefined, { tower: false, smooth: false })
  near(bare.towerVolume, 0)
  assert.ok(!bare.marks.some((m) => m.phase === 'tower'))
  assert.deepEqual([...objectLines(bare)], [...objectLines(job)])
  near(bare.waste, job.waste)
  for (const original of [job, mono]) {
    const timed = plan(paths, h, original === mono ? 1 : undefined, { tower: false, smooth: true })
    assert.equal(original.smooth, false)
    assert.equal(timed.smooth, true)
    assert.ok(!original.marks.some((m) => m.phase === 'photo'))
    assert.deepEqual([...objectLines(timed)], [...objectLines(original)])
    assert.equal(timed.changes, original.changes)
    near(timed.waste, original.waste)
    near(timed.primeVolume, original.primeVolume)
    assert.ok(timed.towerVolume > original.towerVolume && timed.duration > original.duration)
    const towerLayers = timed.marks.filter((m) => m.phase === 'tower').map((m) => m.layer)
    assert.deepEqual([...new Set(towerLayers)], [1, 2, 3, 4])
    assert.deepEqual(
      timed.marks.filter((m) => m.phase === 'photo').map((m) => m.time),
      timed.layers.slice(1)
    )
    const steps = rows(timed)
    const photos = steps.filter(({ phase }) => phase === 'photo')
    const shutter = photos.filter(({ row }) => !row[C.length] && !row[C.feed])
    assert.deepEqual(
      shutter.map(({ row }) => row[C.layer]),
      [2, 3, 4]
    )
    for (const { row, dt } of shutter) {
      near(dt, 0.3)
      near(row[C.x], wasteX)
      near(row[C.y], 0)
      near(row[C.z], (row[C.layer] - 1) * h + 0.4)
    }
    assert.deepEqual(
      photos.filter(({ row }) => row[C.feed]).map(({ row }) => row[C.feed]),
      [-0.8, 0.8, -0.8, 0.8, -0.8, 0.8]
    )
    for (const [slot, length] of timed.used.entries()) {
      const added = steps.filter(
        ({ row, phase }) => phase === 'tower' && row[C.slot] === slot && (original === mono || row[C.layer] === 4)
      )
      near(
        (length - original.used[slot]) * filamentArea,
        added.reduce((v, { row }) => v + row[C.vol], 0)
      )
    }
  }
})

test('AMS changes cut and withdraw the active material before loading, purging, shaking and priming', () => {
  const purges = job.marks.filter((m) => m.phase === 'purge')
  assert.deepEqual(
    purges.map((m) => [m.layer, m.from, m.slot]),
    [
      [0, 0, 0],
      [1, 0, 2],
      [2, 2, 0],
      [3, 0, 1],
      [3, 1, 1],
      [3, 1, 3],
    ]
  )
  const actions = job.marks.filter((m) => ['cut', 'unload', 'load', 'purge', 'shake', 'tower'].includes(m.phase))
  assert.equal(job.changes, 4)
  assert.equal(mono.changes, 0)
  assert.equal(actions.filter((m) => m.phase === 'shake').length, purges.length)
  for (const phase of ['cut', 'unload', 'load']) {
    assert.equal(actions.filter((m) => m.phase === phase).length, job.changes + 1)
  }
  for (const mark of purges) {
    const shake = actions[actions.indexOf(mark) + 1]
    assert.deepEqual([shake.phase, shake.time, shake.layer, shake.slot], ['shake', mark.end, mark.layer, mark.slot])
    const purge = sample(job, (mark.time + mark.end) / 2)
    near(purge.x, wasteX)
    near(purge.y, 0)
    assert.equal(purge.active, false)
  }
  for (const mark of purges.filter((m) => m.from !== m.slot)) {
    const k = actions.indexOf(mark),
      // The 270 mm³ transition has two ejections, but only one cut and one tower visit.
      flush = mark.from === 0 && mark.slot === 1 ? ['purge', 'shake', 'purge', 'shake'] : ['purge', 'shake'],
      sequence = actions.slice(k - 3, k + flush.length + 1)
    assert.deepEqual(
      sequence.map((m) => m.phase),
      ['cut', 'unload', 'load', ...flush, 'tower']
    )
    assert.deepEqual(
      sequence.map((m) => m.slot),
      [mark.from, mark.from, mark.slot, ...flush.map(() => mark.slot), mark.slot]
    )
    near(sample(job, (sequence[0].time + sequence[0].end) / 2).cut, 1)
  }
  assert.equal(mono.marks.filter((m) => m.phase === 'purge').length, 1)
  assert.ok(mono.used.every((length, slot) => (slot === 1 ? length > 0 : length === 0)))
  assert.ok(job.duration > mono.duration && job.waste > mono.waste)
  near(job.waste - mono.waste, 190 + 190 + 270 + 135 + job.changes * 6 * filamentArea)
})

test('A1 startup feeds 50 + 50 + 5 mm, cools the last stroke and retracts before wiping', () => {
  const steps = rows(mono)
  const startup = steps.filter((m) => m.phase === 'purge')
  assert.deepEqual(
    startup.map(({ row }) => row[C.feed]),
    [50, 50, 5, -0.5]
  )
  for (const [i, { row, prev, dt }] of startup.entries()) {
    const f = sample(mono, prev[C.time] + dt / 2)
    near(dt, i === 3 ? 0.1 : (row[C.feed] * 60) / 200)
    near(f.fan * 255, i < 2 ? 0 : 178)
    near(f.wipe, 1)
    near(row[C.vol], Math.max(0, row[C.feed]) * filamentArea)
  }
  near(mono.waste, 105 * filamentArea)
  const end = mono.marks.find((m) => m.phase === 'shake')!.end
  const recovery = steps.find((m) => m.prev[C.time] === end)!
  assert.equal(recovery.phase, 'recover')
  near(recovery.row[C.feed], 0.5)
})

test('A1 flush volumes follow the template pulses, conditional cooling pauses and a single final compensation', () => {
  // Independent cases for the 135 mm³ split rule, the strict >45 mm
  // middle-wipe threshold (filament length) and the four-section limit.
  for (const [flush, sections, coils] of [
    [30, 1, 1],
    [190, 1, 1],
    [210, 2, 1],
    [90 * filamentArea, 2, 1],
    [220, 2, 2],
    [405, 3, 3],
    [540, 4, 4],
    [700, 4, 4],
  ]) {
    const print = plan([[paths[0][0]], [paths[0][1]]], h, undefined, { flush, tower: false })
    const steps = rows(print)
    const purges = print.marks.filter((m) => m.layer && m.phase === 'purge')
    const shakes = print.marks.filter((m) => m.layer && m.phase === 'shake')
    assert.equal(print.changes, 1)
    assert.equal(purges.length, coils)
    assert.equal(shakes.length, coils)
    for (const [i, purge] of purges.entries()) {
      assert.equal(purge.from, i === 0 ? 0 : 2)
      assert.equal(purge.slot, 2)
      assert.equal(purge.end, shakes[i].time)
      const strokes = steps.filter(
        (m) => m.phase === 'shake' && m.prev[C.time] >= purge.end && m.row[C.time] <= shakes[i].end
      )
      assert.equal(strokes.length, i === coils - 1 ? 8 : 6)
      if (i + 1 < coils) assert.equal(shakes[i].end, purges[i + 1].time)
    }
    const pulses = steps.filter((m) => m.row[C.layer] && m.phase === 'purge')
    let index = 0
    const expectPulse = (feed: number, seconds: number, fan = 60, volume = 0) => {
      const { row, prev, dt } = pulses[index++]
      const f = sample(print, prev[C.time] + dt / 2)
      near(row[C.feed], feed)
      near(row[C.vol], volume)
      near(f.flow, volume / seconds)
      near(dt, seconds)
      near(f.fan * 255, fan)
      near(f.wipe, 1)
      near(f.x, wasteX)
      near(f.y, 0)
      assert.equal(f.active, false)
    }
    // A1 0.4 mm 20251031, PLA F50 slow strokes and 21 mm³/s fast strokes.
    const emit = (length: number, slow = false) =>
      expectPulse(length, slow ? (length * 60) / 50 : (length * filamentArea) / 21, 60, length * filamentArea)
    const length = flush / sections / filamentArea
    for (let s = 0; s < sections; s++) {
      if (!s) {
        emit(Math.min(23.7, length))
        for (let i = 0; length > 23.7 && i < 4; i++) {
          emit(0.02 * (length - 23.7), true)
          emit(0.23 * (length - 23.7))
        }
      } else {
        for (let i = 0; i < 5; i++) {
          emit(0.18 * length)
          emit(0.02 * length, true)
        }
      }
      // Sections 1–3 have their own retract/reload, even when last.
      if (s < 3) {
        expectPulse(-2, 2 / 30)
        expectPulse(2, 2 / 5)
      }
      if (s === sections - 1) {
        emit(6)
        expectPulse(-2, 2 / 30)
      }
      if (s === sections - 1 || coils > 1) {
        expectPulse(0, 3, 178)
        assert.equal(sample(print, pulses[index - 1].row[C.time]).phase, 'shake')
      }
    }
    assert.equal(index, pulses.length)
    const recovered = steps.find((m) => m.prev[C.time] === shakes.at(-1)!.end)!
    assert.equal(recovered.phase, 'recover')
    near(recovered.row[C.feed], 2)
    near(print.waste, (105 + 6) * filamentArea + flush)
    const deposited = steps.reduce((v, m) => v + (depositsOnly.has(m.phase) ? m.row[C.vol] : 0), 0)
    near(print.used.reduce((a, b) => a + b, 0) * filamentArea, print.waste + deposited)
  }
})

test('scraper follows the rack on every fast outward and slow return stroke, clipping at the end stops', () => {
  near(wasteX, -48.2 - 128)
  const shakes = job.marks.filter((m) => m.phase === 'shake')
  const strokes = rows(job).filter((m) => m.phase === 'shake')
  for (const [j, m] of shakes.entries()) {
    const sequence = strokes.filter(({ prev, row }) => prev[C.time] >= m.time && row[C.time] <= m.end)
    const distance = m.layer ? 10 : 19.7
    assert.equal(sequence.length, 2 * [3, 4, 4, 3, 4, 4][j])
    for (const [i, { row, prev, dt }] of sequence.entries()) {
      const returning = i % 2 === 1
      near(row[C.x], wasteX + (returning ? 0 : distance))
      near(row[C.length], distance)
      near(row[C.acc], 8500)
      const triangular = Math.sqrt(8500 * distance + (row[C.start] ** 2 + row[C.end] ** 2) / 2)
      near(row[C.peak], returning ? 50 : Math.min(m.layer ? 300 : 500, triangular))
      near(row[C.feed], 0)
      for (const q of [0, 0.25, 0.5, 0.75, 0.99]) {
        const frame = sample(job, prev[C.time] + dt * q)
        near(frame.fan * 255, 178)
        near(frame.flow, 0)
        near(frame.wipe, Math.max(0, 1 - (frame.x - wasteX) / 9.5))
        near(scraperX(frame.wipe), Math.max(-14.7, 4.3 - 2 * (frame.x - wasteX)))
      }
    }
  }
  near(rackContact(wasteX - 1, wasteX), 1)
  near(rackContact(0, wasteX), 0)
})

test('extruded volumes, purged waste and net spool feed balance independently for every channel', () => {
  for (const print of [job, mono, plan(paths, 0.12), plan(paths, 0.28)]) {
    const volumes = [0, 0, 0, 0]
    const area = print.height * (width - print.height * (1 - Math.PI / 4))
    let waste = 0,
      tower = 0,
      prime = 0,
      beads = 0
    for (const { phase, row: r, prev, dt } of rows(print)) {
      const vol = r[C.vol],
        slot = r[C.slot]
      const frame = sample(print, prev[C.time] + 0.5 * dt)
      const limit = phase === 'purge' ? 21 : 18
      assert.ok(frame.flow >= 0 && frame.flow <= limit + 1e-6, `${phase}: ${frame.flow} mm³/s exceeds ${limit}`)
      for (let i = 0; i < 4; i++) {
        const delta = i === slot ? r[C.feed] : 0
        near(r[C.a + i] - prev[C.a + i], delta)
        near(frame.lengths[i], prev[C.a + i] + frame.ratio * delta)
      }
      if (vol > 0) {
        volumes[slot] += vol
        near(r[C.feed] * filamentArea, vol)
        if (phase === 'purge') {
          waste += vol
          near(frame.flow * dt, vol)
          near(r[C.length], 0)
        } else {
          assert.ok(depositsOnly.has(phase))
          beads++
          if (phase === 'tower') tower += vol
          if (phase === 'prime') prime += vol
          near(vol, r[C.length] * area)
          near(frame.flow, frame.speed * area)
        }
      } else {
        near(frame.flow, 0)
      }
      assert.equal(r[C.beads], beads)
    }
    assert.equal(beads, print.count)
    near(waste, print.waste)
    near(tower, print.towerVolume)
    near(prime, print.primeVolume)
    near(tower + prime, print.auxVolume)
    const final = sample(print, print.duration)
    for (const [slot, volume] of volumes.entries()) {
      near(print.used[slot], final.lengths[slot])
      near(print.used[slot] * filamentArea, volume)
    }
  }
})

test('moving the bed by +Y keeps the end of each deposited bead under the nozzle', () => {
  const bed = new Group()
  const plastic = deposits(bed, job)
  const matrix = new Matrix4()
  let completed = 0
  try {
    for (const { row, prev, phase } of rows(job)) {
      if (!objectPhases.has(phase)) continue
      const frame = sample(job, row[C.time])
      bed.position.set(0, 76, frame.y)
      plastic.update(frame, colorSet, false, 0)
      assert.equal(plastic.body.count, ++completed)
      plastic.body.getMatrixAt(completed - 1, matrix)
      // The line is centred on the local Y axis of a rounded extrusion
      // profile. Its caps overlap slightly at corners; use commanded length.
      const center = new Vector3().setFromMatrixPosition(matrix)
      const direction = new Vector3().setFromMatrixColumn(matrix, 1).normalize()
      const end = center.clone().addScaledVector(direction, row[C.length] / 2)
      const start = center.clone().addScaledVector(direction, -row[C.length] / 2)
      near(start.x, prev[C.x], 1e-5)
      near(start.z, -prev[C.y], 1e-5)
      const world = bed.localToWorld(end)
      near(world.x, frame.x, 1e-5)
      near(world.y + job.height / 2, 76 + frame.z, 1e-5)
      near(world.z, 0, 1e-5)
    }
    plastic.update(sample(job, 0), colorSet, false, 0)
    assert.equal(plastic.body.count, 0)
    plastic.update(sample(job, 0), colorSet, true, 0)
    assert.equal(plastic.body.count, completed)
    plastic.update(sample(job, job.duration), colorSet, false, 1)
    assert.equal(plastic.body.visible, false)
  } finally {
    plastic.dispose()
  }
  assert.equal(bed.children.length, 0)
})

test('purge coils fall under gravity, settle once, and disappear when rewinding before release', async () => {
  const { Mesh, Color } = await import('three')
  const bed = new Group()
  const plastic = deposits(bed, job)
  const purge = job.marks.filter((m) => m.phase === 'purge')
  const pile = plastic.bin.children.filter((obj) => obj instanceof InstancedMesh)
  const fresh = plastic.bin.getObjectByName('purge-coil')
  const neck = plastic.bin.getObjectByName('purge-neck')
  assert.ok(fresh instanceof Mesh && neck instanceof Mesh)
  const seek = (t: number) => {
    plastic.update(sample(job, t), colorSet, false, 0)
    return pile.reduce((n, p) => n + p.count, 0)
  }
  try {
    assert.equal(seek(0), 0)
    assert.equal(fresh.visible || neck.visible, false)
    const first = purge[0]
    // Only the fine strand exists before reaching the fixed cup.
    assert.equal(seek(first.time + 0.004), 0)
    assert.equal(neck.visible, true)
    assert.equal(fresh.visible, false)
    const mixed = purge.find((p) => p.from !== p.slot)!
    assert.ok(mixed)
    seek(mixed.end)
    const ink = fresh.geometry.attributes.color
    for (const [i, slot] of [
      [0, mixed.from],
      [ink.count - 1, mixed.slot],
    ]) {
      const c = new Color(colorSet[slot])
      near(ink.getX(i), c.r, 1e-6)
      near(ink.getY(i), c.g, 1e-6)
      near(ink.getZ(i), c.b, 1e-6)
    }
    const full = fresh.geometry.drawRange.count
    let last = 0
    const { data } = job
    for (let i = N; i < data.length; i += N) {
      if (data[i + C.time] <= mixed.time || data[i + C.time] > mixed.end) continue
      seek(data[i + C.time])
      const next: number = fresh.geometry.drawRange.count
      assert.ok(next >= last && next <= full)
      if (data[i + C.vol] <= 0) assert.equal(next, last)
      last = next
    }
    assert.equal(last, full)
    // Each outgoing stroke has its own acceleration profile. Locate the
    // instant of release from the simulated travel, independently of the coil.
    for (const [k, mark] of purge.entries()) {
      const middle = (mark.time + mark.end) / 2
      assert.equal(seek(middle), k)
      assert.ok(fresh.visible && neck.visible)
      fresh.geometry.computeBoundingBox()
      const box: import('three').Box3 = fresh.geometry.boundingBox!
      const h = 76 + sample(job, middle).z
      near(fresh.position.y + box.min.y, h - 7.8, 0.001)
      assert.ok(fresh.position.y + box.max.y < h)
      near(neck.position.x, wasteX)
      near(neck.position.y, h)
      let lo = mark.end,
        hi = mark.end + 0.058
      for (let i = 0; i < 38; i++) {
        const t = (lo + hi) / 2
        if (sample(job, t).x - wasteX < releaseX) lo = t
        else hi = t
      }
      const before = lo - 0.0001,
        after = hi + 0.0001
      assert.equal(seek(before), k)
      assert.equal(neck.visible, true)
      const blade = wasteX + scraperX(rackContact(sample(job, before).x, wasteX))
      near(fresh.position.x + box.max.x, blade - 0.3, 0.001)
      const lastX: number = fresh.position.x
      assert.ok(lastX < wasteX - 15)
      assert.equal(seek(after), k)
      assert.equal(neck.visible, false)
      assert.ok(fresh.position.x < lastX && fresh.position.x > lastX - 0.3)
      const step = 0.015
      const y = [0, 1, 2].map((i) => {
        assert.equal(seek(after + 0.012 + i * step), k)
        assert.equal(fresh.visible, true)
        return fresh.position.y
      })
      near((y[0] - 2 * y[1] + y[2]) / step ** 2, -9810, 0.01)
      const replay = fresh.position.clone()
      assert.equal(seek(mark.end + 0.42), k + 1)
      seek(after + 0.012 + 2 * step)
      assert.deepEqual(fresh.position, replay)
    }
    assert.equal(seek(job.duration), purge.length)
    assert.equal(seek(job.duration), purge.length)
    for (const mesh of pile) {
      const matrix = new Matrix4()
      for (let i = 0; i < mesh.count; ++i) {
        mesh.getMatrixAt(i, matrix)
        assert.ok(matrix.elements.every(Number.isFinite))
        assert.ok(matrix.elements[12] < wasteX - 16)
        assert.ok(matrix.elements[13] > 0)
      }
    }
    assert.equal(seek(first.time), 0)
    assert.equal(seek(first.time - 0.1), 0)
    assert.equal(fresh.visible || neck.visible, false)
  } finally {
    plastic.dispose()
  }

  // Repeated split flushes must not build an arbitrarily high column or
  // produce NaNs when rewinding from the last event back to the first.
  const alternating: Path[][] = Array.from({ length: 48 }, (_, layer) => [
    {
      kind: 'wall',
      slot: layer % 2,
      points: [
        [1, 0],
        [2, 1],
      ],
    },
  ])
  const dense = plan(alternating, h, undefined, { flush: 540 })
  const parent = new Group()
  const replay = deposits(parent, dense)
  parent.add(replay.bin)
  const heaps = replay.bin.children.filter((obj) => obj instanceof InstancedMesh)
  try {
    const total = dense.marks.filter((m) => m.phase === 'purge').length
    assert.ok(total > alternating.length * 3)
    for (const time of [dense.duration, 0, dense.duration]) {
      replay.update(sample(dense, time), colorSet, false, 0)
      assert.equal(
        heaps.reduce((n, mesh) => n + mesh.count, 0),
        time ? total : 0
      )
      for (const mesh of heaps) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    }
  } finally {
    replay.dispose()
  }
  assert.equal(parent.children.length, 0)
})

test('warmup, cooler probing, print and cooldown respect the thermal and feed states', () => {
  const first = sample(job, 0)
  const during = (phase: Phase) => {
    const m = job.marks.find((m) => m.phase === phase)!
    return sample(job, (m.time + m.end) / 2)
  }
  const purge = during('purge'),
    level = during('level'),
    tower = during('tower')
  const done = sample(job, job.duration)
  assert.equal(first.phase, 'heat')
  assert.equal(first.detached, true)
  assert.ok(first.nozzle < 40 && first.bed < 40)
  assert.ok(level.nozzle < purge.nozzle && level.nozzle < tower.nozzle)
  assert.ok(tower.nozzle >= 200 && tower.nozzle <= 300)
  assert.ok(tower.bed >= 50 && tower.bed <= 100)
  assert.equal(tower.detached, false)
  assert.equal(done.detached, true)
  assert.equal(done.phase, 'cool')
  assert.ok(done.nozzle < tower.nozzle && done.bed < tower.bed)
  for (const m of job.marks.filter((m) => m.phase === 'unload')) {
    assert.equal(sample(job, m.end).detached, true)
  }
})

test('a full four-color Benchy survives buffer growth, transfer and random seeking', () => {
  const model = models.find((m) => m.id === 'benchy')!
  const print = plan(model.slice(h), h)
  const received = structuredClone(print, { transfer: [print.data.buffer] })
  assert.equal(print.data.byteLength, 0)
  assert.ok(received.data.length / N > 65536)
  assert.equal(received.layers.length, 240)
  assert.ok(received.used.every((n) => n > 0))
  assert.equal(received.data.at(-N), received.duration)
  for (let i = 0; i < received.layers.length; ++i) {
    // 137 is coprime to 240, so every layer is visited out of order.
    const target: number = (i * 137) % received.layers.length
    const frame = sample(received, received.layers[target])
    assert.equal(frame.layer, target + 1)
    assert.ok(frame.lengths.every(Number.isFinite))
    assert.ok(frame.beads < received.count)
  }
  for (const m of received.marks) {
    const frame = sample(received, m.time)
    assert.equal(frame.phase, m.phase)
    assert.equal(frame.slot, m.slot)
    assert.equal(frame.layer, m.layer)
  }
  assert.equal(sample(received, received.duration).beads, received.count)
})
