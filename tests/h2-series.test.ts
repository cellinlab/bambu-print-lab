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
    near(f.rack, 1)
    for (let i = 1; i <= 6; i++) near(at('tool-nozzle-v' + i).distanceTo(at('rack-seat-' + i)), 0)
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
      near(head.y, 517)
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
        near(length(core), fraction * (i ? 853 : 900), 0.05)
        if (slot >= 0) assert.equal('#' + core.material.color.getHexString(), colors[slot])
      }
    }
  }
})
