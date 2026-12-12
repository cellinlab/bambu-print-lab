import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { createH2Series } from '../src/machine/h2-series'
import { batch } from '../src/machine/kit'
import { C, N, plan, sample, type Frame } from '../src/sim/motion'
import { rearTrack } from '../src/sim/box-scraps'
import { profile, stations } from '../src/sim/profiles'

const colors = ['#ff7308', '#fff1dd', '#23a497', '#213555', '#df2e38', '#dcbc30', '#7ecbd0', '#a14060']
type Machine = Parameters<typeof createH2Series>[1]
function near(a: number, b: number, e = 1e-4) {
  assert.ok(Math.abs(a - b) < e, 'expected ' + b + ', got ' + a)
}
function harness(id: Machine, slots: number[]) {
  const root = new T.Group()
  const machine = createH2Series(root, id)
  const all = new Set<string>()
  root.traverse((obj) => {
    if (obj.userData.part) {
      const { id } = obj.userData.part
      assert.ok(id.startsWith('h2-') && !all.has(id), 'unique part ' + id)
      all.add(id)
    }
    if (obj.userData.shank) obj.visible = false
  })
  batch(root)
  const lookup = (key: string) => {
    const node = root.getObjectByName('h2-' + key)
    assert.ok(node, key)
    return node
  }
  const at = (key: string) => lookup(key).getWorldPosition(new T.Vector3())
  const job = plan(
    slots.map((slot) => [
      {
        kind: 'wall',
        slot,
        points: [
          [-24, 7],
          [20, -8],
        ],
      },
    ]),
    0.2,
    undefined,
    { machine: id, tower: false }
  )
  const set = (f: Frame, lens = 'all') => {
    machine.update(f, colors, 0, lens)
    root.updateMatrixWorld(true)
  }
  const through = () => {
    const list: Frame[] = []
    for (let i = N; i < job.data.length; i += N) {
      const t = job.data[i + C.time],
        prev = job.data[i + C.time - N]
      if (t > prev) list.push(sample(job, (t + prev) / 2))
    }
    return list
  }
  return { root, machine, lookup, at, job, set, through, all }
}

for (const id of ['h2s', 'h2d', 'h2c'] as const) {
  test(id + ' keeps each selected nozzle exactly on the programmed path while only the platform changes Z', () => {
    const { at, all, lookup, through, set, machine } = harness(id, id === 'h2s' ? [0, 1] : [0, 4, 1, 0])
    const dimensions = profile(id)
    near(machine.bedY, dimensions.bedY)
    const frames = through()
    const printed = frames.filter((f) => f.phase === 'wall')
    assert.equal(printed.length, id === 'h2s' ? 2 : 4)
    assert.equal(
      [...all].filter((key) => key.startsWith('h2-tool-nozzle-')).length,
      id === 'h2s' ? 1 : id === 'h2c' ? 7 : 2
    )
    for (const f of printed) {
      set(f, 'tip')
      const target = f.attached === 0 ? 'left' : id === 'h2c' ? 'v' + (f.hotend + 1) : 'right'
      const nozzle = at('tool-nozzle-' + target)
      near(nozzle.x, f.x)
      near(nozzle.z, -f.y)
      near(nozzle.y, machine.bedY)
      const bed = at('bed-plate')
      near(bed.y, nozzle.y - f.z)
      near(bed.x, 0)
      near(bed.z, 0)
      assert.equal(lookup('body-door').parent!.visible, false)
      const plate = new T.Box3().setFromObject(lookup('bed-plate'), true)
      near(plate.max.y, bed.y)
      near(plate.max.x - plate.min.x, dimensions.x)
      const mesh = lookup('tool-nozzle-' + target).children.find(
        (obj) => obj instanceof T.Mesh && obj.geometry instanceof T.LatheGeometry
      ) as T.Mesh
      const ring = mesh.geometry.attributes.position
      let bore = Infinity
      for (let i = 0; i < ring.count; i++)
        if (Math.abs(ring.getY(i)) < 1e-6) bore = Math.min(bore, Math.hypot(ring.getX(i), ring.getZ(i)))
      near(bore * 2, 0.4)
    }
    const purge = frames.find((f) => f.phase === 'purge')
    assert.ok(purge)
    set(purge)
    const center = at('waste-chute')
    near(center.x, purge.x)
    near(center.z, -purge.y)
    const flap = lookup('waste-flap')
    const eject = frames.find((f) => f.phase === 'eject' && f.speed === 0)
    assert.ok(eject)
    near(flap.rotation.x, 0)
    const half = 1.2,
      hold = 0.36
    const track = rearTrack(dimensions, hold, half)
    const centerOfCoil = new T.Vector3(),
      tilt = new T.Euler()
    for (const ratio of [0, 0.12, 0.3, 0.48, 0.61, 0.71, 0.31, 0]) {
      set({ ...eject, ratio })
      track.sample(ratio * hold, centerOfCoil, tilt)
      near(tilt.x, flap.rotation.x)
      const local = flap.worldToLocal(centerOfCoil)
      near(local.x, 0)
      near(local.y, 1 + half)
      near(local.z, 10 + 10 * T.MathUtils.clamp((ratio - 0.48) / 0.23, 0, 1) ** 2)
    }
    set(printed[0], 'cabinet')
    const hinge = lookup('body-door').parent!
    assert.ok(hinge.visible && hinge.rotation.y < -Math.PI / 2)
    set(printed[0])
    assert.equal(hinge.rotation.y, 0)
  })
}

test('the head stays fixed while the two H2D nozzles and linked shutter exchange places', () => {
  const { at, through, set } = harness('h2d', [0, 4, 0])
  const switches = through().filter((f) => f.phase === 'switch')
  assert.equal(switches.length, 2)
  for (const f of switches) {
    for (const t of [0, 0.25, 0.5, 0.75, 1, 0.5, 0]) {
      const r = f.attached === 1 ? t : 1 - t
      set({ ...f, x: 75 + (r - 0.5) * 25, switchRatio: t })
      const carriage = at('tool-main'),
        left = at('tool-nozzle-left'),
        right = at('tool-nozzle-right')
      near(carriage.x, 75)
      near(carriage.z, -180)
      near(right.x - left.x, 25)
      near(left.y, 405 + r * 5)
      near(right.y, 410 - r * 5)
      const pad = at('tool-blocker')
      near(pad.x, 75 + (0.5 - r) * 25)
      if (r === 0 || r === 1) near(pad.y, Math.max(left.y, right.y))
      else assert.ok(pad.y < Math.max(left.y, right.y))
    }
  }
})

test('H2C transfer follows both directions of the planner and all six right seats with one physical copy per cartridge', () => {
  const { at, through, set } = harness('h2c', [0, 1, 2, 3, 4, 0])
  const frames = through()
  const exposed = frames.filter((f) => f.phase === 'slideTip')
  assert.ok(exposed.length > 0)
  for (const f of [...exposed, ...[...exposed].reverse()]) {
    set(f, 'switcher')
    near(f.hotend, -1)
    near(f.rack, 0)
    for (let i = 1; i <= 6; i++) {
      near(at('tool-nozzle-v' + i).distanceTo(at('rack-seat-' + i)), 0)
      near(at('rack-seat-' + i).y, 333)
    }
  }
  const vertical = frames.filter((f) => f.phase === 'liftBank' || f.phase === 'lowerBank')
  assert.ok(vertical.length >= 4)
  for (const f of vertical) {
    near(f.x, 185)
    assert.ok(stations.some((y) => Math.abs(f.y - y) < 1e-6))
    assert.ok(f.rack > 0 && f.rack < 1)
    set(f, 'switcher')
    const k = stations.findIndex((y) => Math.abs(f.y - y) < 1e-6)
    near(at('rack-seat-' + (k + 1)).y, 333 + 72 * f.rack)
    near(at('rack-seat-' + ((k ^ 1) + 1)).y, 333 - 72 * f.rack)
  }
  const right = frames.find((f) => f.phase === 'wall' && f.attached === 1)!
  for (const [i, y] of stations.entries()) {
    const contact = { ...right, x: 185, y, hotend: i, rack: 1 }
    set(contact)
    const pick = at('tool-nozzle-v' + (i + 1))
    near(pick.distanceTo(at('rack-seat-' + (i + 1))), 0)
    set({ ...contact, hotend: -1 })
    near(at('tool-nozzle-v' + (i + 1)).distanceTo(pick), 0)
    for (const rack of [0.6, 0.3, 0]) {
      set({ ...contact, hotend: -1, rack })
      near(at('tool-nozzle-v' + (i + 1)).y, 405 - 72 * (1 - rack))
    }
    set({ ...contact, x: 0, rack: 0 })
    near(at('tool-nozzle-v' + (i + 1)).x, 0)
    near(at('rack-seat-' + (i + 1)).x, 185)
  }
})

test('H2 feeds keep both buffer couplings pinned and the tube lengths stable across replay positions', () => {
  const { set, through, lookup } = harness('h2d', [0, 4])
  const first = through().find((f) => f.phase === 'wall')!
  const initial = [0, 0]
  for (const [x, y] of [
    [-157, -143],
    [75, 180],
    [20, 185],
    [0, 0],
    [140, -145],
    [45, -160],
    [45, 180],
    [-15, 120],
    [145, 100],
    [-175, -160],
    [20, 185],
    [-157, -143],
  ]) {
    const lower: T.Vector3[] = []
    set({ ...first, x, y })
    for (const upper of [false, true]) {
      const buffer = lookup('feed-' + (upper ? 'upper' : 'lower'))
      const mesh = buffer.children.find((obj) => obj instanceof T.Mesh && obj.material.transparent) as T.Mesh
      const pos = mesh.geometry.attributes.position
      const curve: T.Vector3[] = []
      for (let i = 0; i < pos.count; i += 9) {
        const center = new T.Vector3()
        for (let k = 0; k < 9; k++) center.add(new T.Vector3().fromBufferAttribute(pos, i + k))
        center.divideScalar(9)
        curve.push(center)
        assert.ok(center.y < 618 && center.y > 516, 'tube clearance')
      }
      const head = curve.at(-1)!
      near(curve[0].distanceTo(new T.Vector3(-196, upper ? 594 : 552, -257)), 0)
      near(head.x, x + (upper ? 25 : 0))
      near(head.z, -y)
      near(head.y, 517 + (first.attached === 0 ? 5 : 0))
      const length = curve.slice(1).reduce((s, p, k) => s + p.distanceTo(curve[k]), 0)
      if (upper) {
        // A return loop that crosses the other line looks fine in many
        // side views. Check rings against the *segments* of the lower line.
        const segment = new T.Line3(),
          nearest = new T.Vector3()
        for (const point of curve)
          for (let i = 1; i < lower.length; i++) {
            segment.set(lower[i - 1], lower[i]).closestPointToPoint(point, true, nearest)
            assert.ok(point.distanceTo(nearest) > 2 * 2.09, 'separated PTFE at ' + [x, y])
          }
      } else lower.push(...curve)
      near(length, upper ? 853 : 900, 0.05)
      initial[+upper] ||= length
      near(length, initial[+upper], 0.1)
    }
  }
})

test('H2C keeps both PTFE cores on the correct feeds through cut, hotend release, and reverse seeks', () => {
  const { set, through, lookup } = harness('h2c', [6, 1, 7, 2, 3, 4, 1])
  const frames = through()
  const m = profile('h2c')
  const probes = frames.filter((f) => ['wall', 'slideTip', 'load', 'unload'].includes(f.phase))
  const cores = ['lower', 'upper'].map(
    (k) =>
      lookup('feed-' + k).children.find(
        (o) => o instanceof T.Mesh && o.userData.dynamic && !o.material.transparent
      ) as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  )
  const length = (core: T.Mesh) => {
    const {
      drawRange,
      attributes: { position },
    } = core.geometry
    const count = drawRange.count / 54
    if (!count) return 0
    assert.ok(Number.isInteger(count) && count <= 64)
    const last = new T.Vector3()
    let d = 0
    for (let i = 0; i <= count; i++) {
      const p = new T.Vector3()
      for (let k = 0; k < 9; k++) p.add(new T.Vector3().fromBufferAttribute(position, 9 * i + k))
      p.divideScalar(9)
      if (i) d += p.distanceTo(last)
      last.copy(p)
    }
    return d
  }
  assert.ok(probes.some((f) => f.phase === 'slideTip'))
  for (const f of [...probes, ...probes.reverse()]) {
    const moving = f.phase === 'load' || f.phase === 'unload'
    for (const t of moving ? [0.14, 0.58, 0.98] : [f.ratio]) {
      set({ ...f, ratio: t })
      for (const [i, core] of cores.entries()) {
        const slot = f.loadedByHead[i]
        const fraction = slot < 0 ? 0 : moving && i === m.head(f.slot) ? (f.phase === 'unload' ? 1 - t : t) : 1
        const tubeLength = i ? 853 : 900
        const total = fraction * (tubeLength + 67)
        near(length(core), Math.min(tubeLength, total), 0.05)
        const wire = lookup('filament-' + (i ? 'right' : 'left'))
        near(wire.scale.y * 67, Math.max(0, total - tubeLength))
        near(wire.position.y + wire.scale.y * 33.5, 112)
        assert.equal(wire.visible, total > tubeLength)
        // Exactly one leading end. It cannot be inside the tool while
        // there is still an empty length of guide tube behind it.
        near(length(core) + wire.scale.y * 67, total, 0.05)
        if (slot >= 0) assert.equal('#' + core.material.color.getHexString(), colors[slot])
      }
    }
  }
})

test('H2S exposes a rotating three-mark feeder through the oval cap, independent of fan, camera and playback direction', () => {
  const { set, through, lookup } = harness('h2s', [0, 2])
  const axis = lookup('indicator-axis')
  const shell = lookup('tool-cover')
  const wall = through().find((f) => f.phase === 'wall')!
  const home = axis.getWorldPosition(new T.Vector3())
  assert.ok(!shell.getObjectByName('h2-indicator-axis'))
  assert.equal(axis.parent?.name, 'h2-tool-indicator')
  assert.ok(home.x > 0, 'indicator offset to the right')
  for (const delta of [0, 11.3, 67.5, 27.1, 11.3, 0]) {
    const f = { ...wall, lengths: [10, 0, delta, 0] }
    set(f)
    near(axis.rotation.z, -(10 + delta) / 5.25)
    assert.equal(shell.visible, true)
    const center = axis.getWorldPosition(new T.Vector3())
    set({ ...f, time: f.time + 1.72, fan: 0.01 }, 'cut')
    assert.equal(shell.visible, false)
    near(axis.rotation.z, -(10 + delta) / 5.25)
    near(center.distanceTo(axis.getWorldPosition(new T.Vector3())), 0)
  }
})

test('H2D switch reproduces the signed height change recorded at frames 1509–1517 with a rigid right seat', () => {
  const { lookup, set, at, through } = harness('h2d', [4, 0, 4])
  const change = through().find((f) => f.phase === 'switch' && f.attached === 0)!
  assert.ok(change)
  const observed = [-26, -21, -17, -11, -4, 1, 9, 16, 22]
  const dx = [113, 113, 113, 113, 112, 112, 112, 112, 112]
  const arm = lookup('blocker-axis')
  for (const n of [...observed.keys(), ...[...observed.keys()].reverse()]) {
    const t = n / 8
    set({ ...change, x: 75 + 12.5 - 25 * t, switchRatio: t })
    const frame = at('tool-main'),
      left = at('tool-nozzle-left'),
      right = at('tool-nozzle-right')
    near(frame.y, right.y)
    near(left.y - frame.y, 5 - 10 * t)
    // The two heat marks give a relative difference, not absolute Z.
    // Lens angle, changing zoom and the original video's compression leave
    // about 1 mm uncertainty in the linear interpolation between samples.
    near(right.y - left.y, (observed[n] * 25) / dx[n], 1.55)
    const contact = at('tool-blocker')
    const pivot = arm.getWorldPosition(new T.Vector3())
    near(contact.distanceTo(pivot), Math.hypot(12.5, 17.5))
    near(contact.x, 75 - 12.5 + 25 * t)
    if (n === 0 || n === 8) near(contact.distanceTo(n ? right : left), 0)
    else assert.ok(contact.z > left.z, 'swing follows an arc in plan view')
    near(lookup('selector-axis').rotation.z, Math.PI * t)
  }
})

test('H2C alternating banks countertravel around neutral and preserve one cartridge for every approach', () => {
  const { set, at, through, lookup } = harness('h2c', [1, 3, 2, 0])
  const f = through().find((f) => f.phase === 'wall')!
  const steps = [0, 0.38, 0.86, 1, 0.86, 0.38, 0]
  for (const [seat, y] of stations.entries()) {
    for (const rack of steps) {
      set({ ...f, x: 185, y, hotend: -1, rack }, 'switcher')
      for (const [i, pos] of stations.entries()) {
        const center = at('rack-seat-' + (i + 1))
        near(center.x, 185)
        near(center.z, -pos)
        near(center.y, 333 + (i % 2 === seat % 2 ? 72 : -72) * rack)
        near(center.distanceTo(at('tool-nozzle-v' + (i + 1))), 0)
      }
      near(at('rack-seat-1').y + at('rack-seat-2').y, 666)
    }
  }
  const docked = { ...f, x: 185, y: 70, hotend: 1, rack: 1 }
  set(docked, 'switcher')
  near(at('tool-nozzle-v2').y, 405)
  assert.equal(lookup('tool-cover').visible, false)
  assert.equal(lookup('tool-chest').visible, true)
  set({ ...docked, rack: 0 }, 'cut')
  assert.equal(lookup('tool-chest').visible, false)
  near(at('tool-nozzle-v2').y, 405)
  near(at('rack-seat-2').y, 333)
})

test('H2 wipers spread on contact, return clear of the purge mouth and repeat the same arc on reverse seeks', () => {
  const { set, through, lookup, at } = harness('h2d', [0, 1])
  const event = through().find((f) => f.phase === 'eject')!
  assert.ok(event)
  const station = at('waste-chute')
  near(at('waste-brush').z - station.z, 17)
  assert.ok(at('waste-pad').x > station.x)
  for (const [dx, dz, spread] of [
    [0, 0, 0],
    [0, 17, 1],
    [6, 17, 0],
    [0, 17, 1],
    [0, 0, 0],
  ]) {
    set({ ...event, x: station.x + dx, y: -station.z - dz }, 'waste')
    const r = lookup('waste-lip-0-1').rotation.y
    near(r, -0.44 + 0.157 * spread)
    near(lookup('waste-lip-0--1').rotation.y, -r)
    near(lookup('waste-lip--16-1').rotation.y, -0.44)
  }
})

test('H2 cutter edge clears the strand at rest, crosses it on the engaged side and releases under reverse seek', () => {
  for (const [machine, slots] of [
    ['h2s', [0, 1]],
    ['h2d', [0, 1, 4]],
    ['h2c', [1, 3, 6, 7]],
  ] as const) {
    const { set, at, through } = harness(machine, [...slots])
    const cuts = through().filter((f) => f.phase === 'cut' && f.speed === 0)
    assert.ok(cuts.length)
    for (const f of cuts) {
      const side = f.attached === 1 ? 1 : -1
      const end = f.attached === 1 ? 'right' : 'left'
      for (const amount of [0, 0.5, 1, 0.5, 0]) {
        set({ ...f, cut: amount, x: f.x - side * (1 - amount) * 3 }, 'cut')
        const socket = at('tool-feed-' + end)
        const edge = at('edge-' + end)
        const gap = side * (edge.x - socket.x)
        if (amount === 0) assert.ok(gap > 1, 'uncompressed lever')
        if (amount === 1) assert.ok(gap < -1, 'cutter passes through filament')
        near(edge.z, socket.z)
        // Pressure point stays on the stop as the carriage advances.
        near(side * at('strike-' + end).x + 3.2, 176, 0.13)
        if (machine !== 'h2s') {
          const other = end === 'left' ? 'right' : 'left'
          assert.ok(-side * (at('edge-' + other).x - at('tool-feed-' + other).x) > 1)
        }
      }
    }
  }
})

test('H2C 2→4 follows the measured four strokes in real time, with neutral travel and no jump when a cartridge changes hands', () => {
  const { set, at, job, lookup } = harness('h2c', [1, 3])
  // Vertical displacement in pixels at 30 fps. Both ascents have a
  // sub-frame entry offset. The model starts at the exact resting plane.
  const records = [
    [3, 32, 78, 122, 164, 175, 178, 181, 184, 186, 189],
    [189, 185, 181, 178, 175, 159, 113, 64, 16, 0],
    [10, 49, 92, 138, 171, 176],
    [176, 168, 161, 161, 153, 153, 153, 152, 152, 132, 83, 36, 4, 0],
  ]
  const strokes: { start: number; end: number; phase: Frame['phase']; hotend: number }[] = []
  for (let i = N; i < job.data.length; i += N) {
    const start = job.data[i - N + C.time],
      end = job.data[i + C.time]
    const { phase, hotend } = sample(job, (start + end) * 0.5)
    if (phase === 'liftBank' || phase === 'lowerBank') strokes.push({ start, end, phase, hotend })
  }
  assert.deepEqual(
    strokes.map((s) => s.phase),
    ['liftBank', 'lowerBank', 'liftBank', 'lowerBank']
  )
  assert.deepEqual(
    strokes.map((s) => s.hotend),
    [1, -1, -1, 3]
  )
  near(strokes[3].end - strokes[0].start, (835 - 757) / 30, 1 / 30)
  near(strokes[1].start - strokes[0].end, 20 / 30)
  near(strokes[3].start - strokes[2].end, 5 / 30)
  for (const [i, values] of records.entries()) {
    const { start, end } = strokes[i]
    near((end - start) * 30, values.length - 1)
    let previous = i % 2
    for (let k = 0; k <= (values.length - 1) * 8; k++) {
      const f = sample(job, start + k / 240)
      assert.ok(f.rack >= 0 && f.rack <= 1)
      assert.ok(i % 2 ? f.rack <= previous + 1e-6 : f.rack >= previous - 1e-6)
      previous = f.rack
      if (k % 8) continue
      set(f, 'bank')
      near(f.x, 185)
      near(f.y, stations[i < 2 ? 1 : 3])
      assert.equal(lookup('tool-cover').visible, false)
      const rise = (at('rack-seat-6').y - 333) / 72
      near(rise * Math.max(...values), k === 0 && i % 2 === 0 ? 0 : values[k / 8], 0.001)
    }
  }
  for (const [i, key] of [
    [1, 'tool-nozzle-v2'],
    [3, 'tool-nozzle-v4'],
  ] as const) {
    const contact = strokes[i].start
    for (const d of [-1e-5, 0, 1e-5, 0, -1e-5]) {
      set(sample(job, contact + d), 'bank')
      near(at(key).distanceTo(at('rack-seat-' + (i + 1))), 0, 0.001)
      near(at(key).y, 405, 0.001)
    }
  }
})
