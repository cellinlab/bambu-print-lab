import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Vector3 } from 'three'
import { createH3Tools } from '../src/machine/h3-tools'
import { batch } from '../src/machine/kit'
import type { Path } from '../src/sim/models'
import {
  C,
  N,
  firstLoadMM,
  h3Colors,
  phaseCode,
  plan,
  sample,
  type Frame,
  type Job,
  type Machine,
} from '../src/sim/motion'

const height = 0.2
const filamentArea = Math.PI * (1.75 / 2) ** 2
const route = [0, 8, 1, 7, 2, 6, 3, 5, 4, 0]
const layers = (slots: number[]): Path[][] =>
  slots.map((slot) => [
    {
      slot,
      kind: 'wall',
      points: [
        [-24, 7],
        [25, -8],
      ],
    },
  ])
const h3 = { machine: 'h3c', tower: false } as const
const nine = plan(layers(route), height, undefined, h3)

function near(measured: number, expected: number, eps = 1e-7) {
  assert.ok(Math.abs(measured - expected) <= eps, `expected ${expected} ± ${eps}, got ${measured}`)
}

// Only label artwork needs a canvas. Keep the real mesh hierarchy, batching,
// kinematics and Three.js world transforms, even in the Node test runner.
function rackAssembly(root: Group) {
  if (typeof document !== 'undefined') return createH3Tools(root)
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const canvas = { getContext: () => ({ fillText() {}, fillRect() {} }) }
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => canvas } })
  try {
    return createH3Tools(root)
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous)
    else Reflect.deleteProperty(globalThis, 'document')
  }
}

test('all nine H3C nozzle origins meet the carrier and blocker in the scene at each hand-off', () => {
  const root = new Group()
  const tools = rackAssembly(root)
  batch(root)
  const get = (name: string) => {
    const part = root.getObjectByName(name)
    assert.ok(part, `missing part ${name}`)
    return part
  }
  const tips = Array.from({ length: 9 }, (_, k) => get('h3-tool-hotend-' + (k + 1)))
  const forks = Array.from({ length: 9 }, (_, k) => get('h3-rack-blocker-' + (k + 1)))
  const carrier = get('h3-tool-carrier')
  const pose = (f: Frame) => {
    tools.update(f, h3Colors, 0)
    const tool = carrier.getWorldPosition(new Vector3())
    near(tool.distanceTo(new Vector3(f.x, 385, -f.y)), 0)
    return tips.map((tip, k) => {
      const origin = tip.getWorldPosition(new Vector3())
      const seat = forks[k].getWorldPosition(new Vector3())
      near(seat.distanceTo(new Vector3(38 * (k - 4), 451 - 66 * f.rack, 193)), 0)
      near(origin.distanceTo(k === f.attached ? tool : seat), 0)
      return origin
    })
  }
  const transitions: number[] = []
  const d = nine.data
  for (let i = N; i < d.length; i += N) {
    const f = sample(nine, (d[i - N] + d[i]) * 0.5)
    if (['lower', 'raise', 'exchange', 'wall'].includes(f.phase)) pose(f)
    if (d[i + C.attached] === d[i - N + C.attached]) continue
    const t = d[i - N + C.time]
    const before = sample(nine, t - 1e-7)
    const after = sample(nine, t)
    const slot = Math.max(before.attached, after.attached)
    assert.equal(after.rack, 1)
    near(after.speed, 0)
    const start = pose(before)
    const end = pose(after)
    near(start[slot].distanceTo(end[slot]), 0)
    near(end[slot].distanceTo(carrier.getWorldPosition(new Vector3())), 0)
    near(end[slot].distanceTo(forks[slot].getWorldPosition(new Vector3())), 0)
    transitions.push(after.attached)
  }
  assert.deepEqual(
    transitions,
    route.flatMap((k, i) => (i ? [-1, k] : [k]))
  )
})

test('H3C heads preheat independently, cool on the rack and reheat before reuse', () => {
  const pickup = nine.marks.filter((m) => m.phase === 'pickup')
  const firstDock = nine.marks.find((m) => m.phase === 'dock')!
  const cool = nine.marks.find((m) => m.phase === 'cool')!
  assert.deepEqual(sample(nine, 0).temps, Array(9).fill(22))
  near(sample(nine, 10).temps[0], 22 + 10 * 7.5)
  const warming = sample(nine, pickup[1].time - 5)
  assert.equal(warming.attached, 0)
  near(warming.temps[8], 220 - 7.5 * 5)
  near(warming.lengths[8], 0)
  near(sample(nine, firstDock.end + 3).temps[0], 220 - 0.8 * 3)
  near(sample(nine, pickup.at(-1)!.time - 1).temps[0], 220 - 7.5)
  near(sample(nine, cool.time + 5).temps[0], 220 - 2 * 5)
  assert.deepEqual(sample(nine, nine.duration).targets, Array(9).fill(0))
  const times = pickup.map((m) => m.time)
  const atLoad = times.map((t) => sample(nine, t))
  for (const [i, t] of times.entries()) {
    const f = sample(nine, t)
    const slot = route[i]
    assert.equal(f.slot, slot)
    near(f.temps[slot], slot === 7 ? 235 : 220)
    near(f.targets[slot], f.temps[slot])
  }
  for (let i = times.length - 1; i >= 0; i--) assert.deepEqual(sample(nine, times[i]), atLoad[i])
})

test('H3C travel, extrusion and bed reversals respect the 0.4 mm machine profile', () => {
  const d = nine.data
  const velocity = [0, 0, 0]
  for (let i = N; i < d.length; i += N) {
    const length = d[i + C.length]
    const dt = d[i + C.time] - d[i - N + C.time]
    const peak = d[i + C.peak]
    const feed = d[i + C.feed]
    const eSpeed = Math.abs(feed) * (length ? peak / length : 1 / dt)
    assert.ok(eSpeed <= 30.000001, `E speed ${eSpeed}`)
    assert.ok(dt > 0 && peak >= 0, 'invalid move duration or speed')
    for (const [axis, column] of [C.x, C.y, C.z].entries()) {
      const direction = length ? (d[i + column] - d[i - N + column]) / length : 0
      const component = Math.abs(direction * peak)
      const change = Math.abs(direction * d[i + C.start] - velocity[axis])
      const key = 'XYZ'[axis]
      assert.ok(component <= (axis === 2 ? 35 : 1400) + 1e-6, `${key} speed ${component} mm/s`)
      assert.ok(change <= (axis === 2 ? 1 : 9) + 1e-6, `${key} velocity jumped by ${change} mm/s`)
      velocity[axis] = direction * d[i + C.end]
    }
    const limit = d[i + C.z] !== d[i - N + C.z] ? 1000 : d[i + C.vol] ? 25000 : 9000
    assert.ok(d[i + C.acc] > 0 && d[i + C.acc] <= limit, `acceleration outside (0, ${limit}]`)
  }
})

test('optional H3C first load fills only requested channels, once, without counting the tube contents as printed material', () => {
  const input = layers([6, 7, 1, 6])
  for (const mono of [undefined, 7]) {
    const ready = plan(input, height, mono, h3)
    const empty = plan(input, height, mono, { ...h3, preload: true })
    const channels = mono === undefined ? [6, 7, 1] : [7]
    assert.deepEqual(sample(ready, 0).preload, Array(9).fill(1))
    assert.deepEqual(sample(empty, 0).preload, Array(9).fill(0))
    assert.ok(!ready.marks.some((m) => m.phase === 'load'))
    const loads = empty.marks.filter((m) => m.phase === 'load')
    assert.deepEqual(
      loads.map((m) => m.slot),
      channels
    )
    assert.deepEqual(empty.used, ready.used)
    assert.equal(empty.count, ready.count)
    near(empty.waste, 0)
    // A stop for loading also changes braking at the end of homing.
    const loadingTime = loads.reduce((sum, m) => sum + (m.end - m.time), 0)
    assert.ok(empty.duration - ready.duration >= loadingTime - 1e-7)
    near(empty.duration - empty.first, ready.duration - ready.first)
    const full = Array(9).fill(0)
    for (const m of loads) {
      const mm = firstLoadMM[m.slot]
      const seconds = m.end - m.time
      const bypass = m.slot === 7
      near(seconds, bypass ? mm / 64 : 2.1 + (mm - 70) / 165)
      // At 2.1 s the first 70 mm have entered the funnel. The direct TPU
      // bypass skips this handoff and advances at 64 mm/s throughout.
      for (const elapsed of [0, 1.05, 2.1, 3.1, seconds]) {
        const f = sample(empty, m.time + elapsed)
        assert.equal(f.attached, -1)
        near(f.flow, 0)
        near(f.speed, 0)
        assert.deepEqual(f.lengths, Array(9).fill(0))
        const expected = bypass ? elapsed * 64 : Math.min(1, elapsed / 2.1) * 70 + Math.max(0, elapsed - 2.1) * 165
        full[m.slot] = expected / mm
        f.preload.forEach((level, k) => near(level, full[k]))
      }
      full[m.slot] = 1
    }
    assert.deepEqual(sample(empty, empty.first).preload, full)
    assert.deepEqual(sample(empty, 0).preload, Array(9).fill(0))
  }
})

function checkTower(job: Job, expectedLayers: number[]) {
  const [cx, cy] = job.machine === 'h3c' ? [110, -110] : [-84, 84]
  let volume = 0
  const occupied = new Set<number>()
  const d = job.data
  for (let i = N; i < d.length; i += N) {
    if (d[i + C.phase] !== phaseCode('tower')) continue
    const layer = d[i + C.layer]
    occupied.add(layer)
    for (const end of [i - N, i]) {
      assert.ok(
        Math.abs(d[end + C.x] - cx) <= 13 && Math.abs(d[end + C.y] - cy) <= 10,
        'tower escaped its reserved footprint'
      )
      near(d[end + C.z], layer * height)
    }
    volume += d[i + C.vol]
    const f = sample(job, (d[i - N] + d[i]) / 2)
    assert.equal(f.attached, f.slot)
    assert.ok(f.active && f.flow > 0)
  }
  assert.deepEqual([...occupied], expectedLayers)
  near(volume, job.towerVolume)
  near(job.auxVolume, job.primeVolume + volume)
  assert.equal(job.towerVolume > 0, expectedLayers.length > 0)
}

for (const machine of ['a1', 'h3c'] as Machine[]) {
  test(machine + ' respects a disabled tower, supports smooth timelapse and keeps plain mono prints tower-free', () => {
    // Repeating the last colour leaves one layer above the final tool change.
    const input = layers([0, 2, 2])
    for (const mono of [undefined, 1]) {
      const plain = plan(input, height, mono, { machine, tower: false })
      const auto = plan(input, height, mono, { machine, tower: true })
      const smooth = plan(input, height, mono, { machine, tower: false, smooth: true })
      checkTower(plain, [])
      checkTower(auto, mono === undefined ? [1, 2] : [])
      checkTower(smooth, [1, 2, 3])
      for (const p of [plain, auto, smooth]) {
        assert.equal(p.changes, mono === undefined ? 1 : 0)
        assert.equal(p.marks.filter((m) => m.phase === 'photo').length, p === smooth ? 2 : 0)
        assert.ok(p.primeVolume > 0)
        near(p.waste, plain.waste)
        near(p.primeVolume, plain.primeVolume)
        near(
          p.used.reduce((sum, len) => sum + len, 0) * filamentArea,
          p.auxVolume + p.waste + input.length * Math.hypot(49, 15) * height * (0.42 - height * (1 - Math.PI / 4))
        )
      }
    }
  })
}

test('explicit flush volume changes A1 waste once per colour change and leaves H3C tool swaps untouched', () => {
  const input = layers([0, 2, 0, 1, 1])
  const reference = plan(input, height, undefined, h3)
  for (const [flush, coils] of [
    [135, 1],
    [210, 1],
    [270, 2],
    [540, 4],
  ]) {
    const a1 = plan(input, height, undefined, { flush, tower: false })
    const h3c = plan(input, height, undefined, { ...h3, flush })
    assert.equal(a1.changes, 3)
    near(a1.waste, 105 * filamentArea + 3 * (flush + 6 * filamentArea))
    for (const phase of ['purge', 'shake']) {
      assert.equal(a1.marks.filter((m) => m.phase === phase).length, 1 + coils * 3)
      assert.ok(!h3c.marks.some((m) => m.phase === phase))
    }
    assert.equal(h3c.changes, 3)
    assert.equal(h3c.waste, 0)
    assert.deepEqual(h3c.data, reference.data)
  }
  for (const flush of [0, -1, NaN, Infinity, -Infinity]) {
    assert.throws(() => plan(input, height, undefined, { flush }), /冲刷/)
  }
})

test('the cutaway uses positive displaced volume and keeps its color at a stop or rewind', () => {
  const job = plan(layers([0, 1, 2]), height, undefined, { flush: 270 })
  const flush = job.marks.filter((m) => m.phase === 'purge' && m.layer > 0)
  assert.equal(job.changes, 2)
  assert.equal(flush.length, 4)
  for (const [i, m] of flush.entries()) {
    const start = sample(job, m.time)
    near(start.flush!.amount, 0)
    assert.equal(start.flush!.from, i % 2 === 0 ? m.slot - 1 : m.slot)
    const middle = sample(job, m.time + (m.end - m.time) * 0.2)
    assert.ok(middle.flush!.amount > 0 && middle.flush!.amount < middle.flush!.volume)
    const cooled = sample(job, m.end - 1)
    assert.equal(cooled.flow, 0)
    assert.equal(cooled.feed, 0)
    near(cooled.flush!.volume, 135 + (i % 2 === 0 ? 0 : 6 * filamentArea))
    near(cooled.flush!.amount, cooled.flush!.volume)
    assert.deepEqual(cooled.flush, sample(job, m.end - 2).flush)
    assert.deepEqual(middle, sample(job, middle.time))
    assert.deepEqual(start, sample(job, m.time))
  }
})
test('per-material auxiliary mass includes TPU on a mixed tower independently of PLA', () => {
  const job = plan(layers([7, 0, 7]), height, undefined, { machine: 'h3c' })
  let tower = 0
  for (let i = N; i < job.data.length; i += N) {
    if (job.data[i + C.phase] === phaseCode('tower'))
      tower += job.data[i + C.vol] * (job.data[i + C.slot] === 7 ? 0.0012 : 0.00124)
  }
  assert.ok(tower > 0 && tower < job.towerVolume * 0.00124)
  near(job.towerMass, tower)
  near(job.primeMass, job.primeVolume * 0.0012)
})
