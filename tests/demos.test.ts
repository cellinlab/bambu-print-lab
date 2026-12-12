import assert from 'node:assert/strict'
import test from 'node:test'
import { demoModels } from '../src/sim/demos'
import type { Path } from '../src/sim/models'
import { plan } from '../src/sim/motion'
import { lineWidth } from '../src/sim/slice-paths'

function demo(id: string) {
  const model = demoModels.find((item) => item.id === id)
  assert.ok(model, id)
  return model
}

function direction(path: Path) {
  const [[x, y], [u, v]] = path.points
  return Math.abs(x - u) > Math.abs(y - v) ? 'x' : 'y'
}

test('the two cantilevers share their exact part geometry and isolate all support extrusions', () => {
  for (const h of [0.08, 0.12, 0.2, 0.28, 0.32]) {
    const only = demo('support-interface').slice(h)
    const full = demo('support-full').slice(h)
    const parts = (layer: Path[]) => layer.filter((p) => !p.role)
    const deck = only.findIndex((layer) => parts(layer).some((path) => path.points.some(([x]) => x < 0)))
    assert.equal(deck, Math.round(15 / h))
    const surface = deck - Math.ceil(0.6 / h - 1e-8)
    assert.deepEqual(only.map(parts), full.map(parts))
    for (const [i, layer] of only.entries()) {
      assert.ok(parts(layer).every((p) => p.slot === 0))
      const strands = layer.filter((p) => p.role)
      assert.equal(strands.length, i < deck ? 1 : 0)
      if (!strands.length) continue
      const support = strands[0]
      const contact = i >= surface
      assert.equal(support.role, contact ? 'interface' : 'support')
      assert.equal(support.slot, contact ? 1 : 0)
      assert.equal(support.kind, contact || i === 0 ? 'skin' : 'infill')
      assert.deepEqual(
        full[i].find((p) => p.role),
        { ...support, slot: 1 }
      )
      const xMax = Math.max(...support.points.map(([x]) => x))
      const xMin = Math.min(...parts(layer).flatMap((p) => p.points.map(([x]) => x)))
      assert.ok(Math.abs(xMin - xMax - lineWidth - 0.55) < 0.002, 'web clearance')
      if (i === 1 || contact) assert.notEqual(direction(support), direction(only[i - 1].find((p) => p.role)!))
    }
    assert.equal(direction(only[deck - 1].find((p) => p.role)!), 'y')
    assert.equal(direction(only[deck].find((p) => p.kind === 'skin')!), 'x')
  }
})

test('single-spool override creates one empty layer below the roof and keeps a dense interface', () => {
  for (const id of ['support-interface', 'support-full']) {
    const model = demo(id)
    for (const slot of [0, 3]) {
      const paths = model.slice(0.2, slot)
      const lastContact = paths.map((layer) => layer.some((p) => p.role === 'interface')).lastIndexOf(true)
      assert.equal(lastContact, 73)
      assert.ok(paths[74].every((p) => !p.role && p.points.every(([x]) => x > 13)))
      assert.ok(paths[75].some((p) => p.points.some(([x]) => x < 0)))
      const job = plan(paths, 0.2, slot, { machine: slot === 0 ? 'a1' : 'h3c' })
      assert.equal(job.changes, 0)
      assert.equal(job.towerVolume, 0)
      assert.ok(job.used.every((length, index) => (index === slot ? length > 0 : length === 0)))
    }
  }
})

test('tool changes concentrate in the contact layers when the scaffold uses body material', () => {
  for (const machine of ['a1', 'h3c'] as const) {
    const [a, b] = ['support-interface', 'support-full'].map((id) =>
      plan(demo(id).slice(0.2), 0.2, undefined, { machine })
    )
    assert.ok(a.changes > 0 && a.changes <= 4)
    assert.ok(b.changes >= 75)
    assert.ok(a.duration < b.duration)
  }
})

test('wall centres on both sides of the pin gaps give 0.15–0.35 mm clearance after extrusion', () => {
  const walls = demo('clearance')
    .slice(0.2)[12]
    .filter((p) => p.kind === 'wall')
  for (const [i, x] of [-24, -12, 0, 12, 24].entries()) {
    const ring = walls
      .map((p) => Math.max(...p.points.map(([u, v]) => Math.hypot(u - x, v - 2.1))))
      .filter((r) => r < 5)
      .sort((a, b) => a - b)
    assert.equal(ring.length, 4)
    const gap = (ring[2] - ring[1]) * Math.cos(Math.PI / 40) - lineWidth
    assert.ok(Math.abs(gap - (0.15 + i * 0.05)) < 0.003, 'pin ' + i + ' gap ' + gap)
  }
})

test('five sloped faces track their embossed angles and the retraction towers stay separate', () => {
  const layers = demo('overhang').slice(0.2)
  for (const [i, x] of [-24, -12, 0, 12, 24].entries()) {
    const front = (layer: number) =>
      Math.min(...layers[layer].flatMap((p) => p.points.filter(([u]) => Math.abs(u - x) < 5).map(([, y]) => y)))
    const angle = (Math.atan((front(15) - front(65)) / 10) * 180) / Math.PI
    assert.ok(Math.abs(angle - [30, 40, 50, 60, 65][i]) < 0.02, 'fin ' + i)
  }
  for (const layer of demo('retraction').slice(0.2).slice(10)) {
    assert.deepEqual(new Set(layer.map((p) => Math.sign(p.points[0][0]))), new Set([-1, 1]))
    for (const p of layer) assert.ok(p.points.every(([x]) => Math.abs(x) > 14 && x * p.points[0][0] > 0))
  }
})

test('four-colour demos preserve the small details and generate valid single-spool paths', () => {
  const badge = demo('sunset').slice(0.2)
  assert.deepEqual(new Set(badge[7].map((p) => p.slot)), new Set([0, 1, 2, 3]))
  const lighthouse = demo('lighthouse').slice(0.2)
  const posts = lighthouse[152].filter(
    (p) => p.kind === 'wall' && p.slot === 3 && p.points.every(([x, y]) => Math.hypot(x, y) > 6)
  )
  assert.equal(posts.length, 8)
  for (const layers of [badge, lighthouse]) {
    const job = plan(layers, 0.2, 0, { machine: 'a1' })
    assert.equal(job.changes, 0)
    assert.ok(Number.isFinite(job.duration))
  }
})

for (const id of ['gauge', 'six-tray']) {
  test(id + ' is a continuous single-stock job within the path budget at all layer heights', () => {
    const m = demo(id)
    const [w, d, height] = m.size
    for (const h of [0.08, 0.12, 0.2, 0.28, 0.32]) {
      const layers = m.slice(h)
      assert.equal(layers.length, Math.ceil(height / h))
      let count = 0
      for (const row of layers) {
        assert.ok(row.length > 0)
        for (const path of row) {
          assert.equal(path.slot, m.slots[0])
          assert.ok(path.points.length >= 2)
          count += path.points.length - 1
          for (const [x, y] of path.points) {
            assert.ok(Math.abs(x) <= w / 2 && Math.abs(y) <= d / 2)
          }
        }
      }
      assert.ok(count < 220000)
      if (h === 0.2) {
        const job = plan(layers, h, undefined, { id, machine: 'x1e' })
        assert.equal(job.changes, 0)
        assert.equal(job.towerVolume, 0)
        if (id === 'six-tray') {
          assert.equal(job.layers.length, 40)
          assert.ok(job.observations.wall!.some((p) => p.layer === 31))
        }
      }
    }
  })
}
