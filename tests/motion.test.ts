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
        assert.ok(p[C.y] < -120)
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
  assert.ok(primeLength > 200 && towerLength > 3 * 2 * (26 + 20))
  assert.deepEqual([...towerLayers], [1, 2, 3])
  assert.ok(!rows(mono).some((m) => m.phase === 'tower'))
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
      [3, 1, 3],
    ]
  )
  const actions = job.marks.filter((m) => ['cut', 'unload', 'load', 'purge', 'shake', 'tower'].includes(m.phase))
  for (const mark of purges.slice(1)) {
    const k = actions.indexOf(mark),
      sequence = actions.slice(k - 3, k + 3)
    assert.deepEqual(
      sequence.map((m) => m.phase),
      ['cut', 'unload', 'load', 'purge', 'shake', 'tower']
    )
    assert.deepEqual(
      sequence.map((m) => m.slot),
      [mark.from, mark.from, mark.slot, mark.slot, mark.slot, mark.slot]
    )
    near(sample(job, (sequence[0].time + sequence[0].end) / 2).cut, 1)
    const purge = sample(job, (mark.time + mark.end) / 2)
    near(purge.x, wasteX)
    near(purge.y, 0)
    assert.equal(purge.active, false)
  }
  assert.equal(mono.marks.filter((m) => m.phase === 'purge').length, 1)
  assert.ok(mono.used.every((length, slot) => (slot === 1 ? length > 0 : length === 0)))
  assert.ok(job.duration > mono.duration && job.waste > mono.waste)
})

test('extruded volumes, purged waste and net spool feed balance independently for every channel', () => {
  for (const print of [job, mono, plan(paths, 0.12), plan(paths, 0.28)]) {
    const volumes = [0, 0, 0, 0]
    const area = print.height * (width - print.height * (1 - Math.PI / 4))
    let waste = 0,
      beads = 0
    for (const { phase, row: r, prev, dt } of rows(print)) {
      const vol = r[C.vol],
        slot = r[C.slot]
      const frame = sample(print, prev[C.time] + 0.5 * dt)
      assert.ok(frame.flow >= 0 && frame.flow <= 18.000001)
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

test('purge coils fall under gravity, settle once, and disappear when rewinding before release', () => {
  const bed = new Group()
  const plastic = deposits(bed, job)
  const purge = job.marks.filter((m) => m.phase === 'purge')
  const pile = plastic.bin.children.filter((obj) => obj instanceof InstancedMesh)
  const fresh = plastic.bin.children.find((obj) => !(obj instanceof InstancedMesh))
  assert.ok(fresh)
  const seek = (t: number) => {
    plastic.update(sample(job, t), colorSet, false, 0)
    return pile.reduce((n, p) => n + p.count, 0)
  }
  try {
    assert.equal(seek(0), 0)
    assert.equal(fresh.visible, false)
    const first = purge[0]
    assert.equal(seek((first.time + first.end) / 2), 0)
    assert.equal(fresh.visible, true)
    near(fresh.position.x, wasteX)
    const step = 0.025
    const y = [0, 1, 2].map((i) => {
      assert.equal(seek(first.end + 0.17 + i * step), 0)
      assert.equal(fresh.visible, true)
      return fresh.position.y
    })
    near((y[0] - 2 * y[1] + y[2]) / step ** 2, -9810, 0.01)
    assert.equal(seek(first.end + 1), 1)
    assert.equal(seek(job.duration), purge.length)
    assert.equal(seek(job.duration), purge.length)
    assert.equal(seek(first.time), 0)
    assert.equal(seek(first.time - 0.1), 0)
    assert.equal(fresh.visible, false)
  } finally {
    plastic.dispose()
  }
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
