import assert from 'node:assert/strict'
import test from 'node:test'
import { library } from '../src/sim/library'
import { plan, sample } from '../src/sim/motion'
import { lineWidth } from '../src/sim/slice-paths'

const vase = library('h2s').find((item) => item.id === 'vase-wide')!

test('wide vase has a solid floor and a supported open shell within the toolpath budget', () => {
  assert.ok(vase)
  assert.deepEqual(vase.size, [110, 110, 120])
  assert.deepEqual(vase.slots, [0])
  assert.ok(library('a1mini').some((m) => m.id === vase.id))
  for (const h of [0.08, 0.12, 0.2, 0.28, 0.32]) {
    const layers = vase.slice(h)
    assert.equal(layers.length, Math.ceil(120 / h))
    const base = Math.ceil(0.8 / h)
    let segments = 0
    let widest = 0
    for (const [i, layer] of layers.entries()) {
      for (const path of layer) {
        assert.equal(path.slot, 0)
        segments += path.points.length - 1
      }
      if (i < base) {
        assert.ok(layer.some((p) => p.kind === 'skin'))
        assert.ok(layer.every((p) => p.kind !== 'infill'))
        continue
      }
      assert.equal(layer.length, 1)
      const [{ kind, points }] = layer
      assert.equal(kind, 'wall')
      assert.deepEqual(points[0], points.at(-1))
      assert.ok(Math.abs(points[0][0]) < 1e-8 && points[0][1] > 0)
      for (let k = 1; k < points.length; k++) {
        const [x, y] = points[k]
        const [a, b] = points[k - 1]
        assert.ok(a * y - b * x > 0, 'one consistent sweep about the centre')
        const r = Math.hypot(x, y) + lineWidth / 2
        widest = Math.max(widest, r * 2)
        assert.ok(r > 40 && r <= 55.0001)
        if (i === base) continue
        const [u, v] = layers[i - 1][0].points[k]
        assert.ok(Math.hypot(u - x, v - y) < lineWidth / 2, 'adjacent walls overlap')
      }
    }
    assert.ok(widest > 109.9)
    assert.ok(segments < 220000)
  }
})

test('wide vase follows six rotating ribs, and layer 520 is a normal single-colour H2S wall', () => {
  const layers = vase.slice(0.2)
  const wave = (i: number) => {
    let x = 0,
      y = 0
    for (const [u, v] of layers[i][0].points.slice(1)) {
      const angle = Math.atan2(v, u) * 6
      const r = Math.hypot(u, v)
      x += r * Math.cos(angle)
      y += r * Math.sin(angle)
    }
    assert.ok(Math.hypot(x, y) > 20)
    return Math.atan2(y, x)
  }
  let turn = 0
  for (let i = 5; i < layers.length; i++) {
    const delta = wave(i) - wave(i - 1)
    turn += Math.atan2(Math.sin(delta), Math.cos(delta)) / 6
  }
  assert.ok(Math.abs(turn - Math.PI / 2) < 0.02)
  const job = plan(layers, 0.2, undefined, { machine: 'h2s' })
  assert.equal(job.layers.length, 600)
  assert.equal(job.changes, 0)
  assert.equal(job.towerVolume, 0)
  const pose = sample(job, job.layers[519] + 2.16)
  assert.equal(pose.phase, 'wall')
  assert.equal(pose.z, 104)
  assert.ok(pose.x > 0 && pose.y < 0)
})
