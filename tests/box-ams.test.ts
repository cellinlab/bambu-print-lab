import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, Mesh, TubeGeometry, Vector3 } from 'three'
import { createBoxAMS } from '../src/machine/box-ams'
import { batch } from '../src/machine/kit'
import type { Frame } from '../src/sim/motion'
import { machines, profile, type BoxPrinter } from '../src/sim/profiles'

test('CoreXY buffer motion follows feed direction and does not react to the remote X2D spool', () => {
  for (const id of ['p1p', 'p1s', 'x1c', 'x1e', 'p2s', 'x2d'] as const) {
    const root = new Group()
    const model = mount(root, id)
    batch(root)
    const slider = root.getObjectByName('box-buffer-carriage')!
    const springs = slider.parent!.children.filter((o) =>
      o.children.some((m) => m instanceof Mesh && m.geometry instanceof TubeGeometry)
    )
    assert.equal(springs.length, id === 'x2d' || id === 'p2s' ? 2 : 1)
    const stroke = (ratio: number, phase: 'load' | 'unload', slot = 1) => {
      const frame = {
        slot,
        ratio,
        phase,
        lengths: [0, 14, 0, 0, 2],
        loadedByHead: id === 'x2d' ? [1, 4] : [],
        time: 4,
      } as Frame
      model.update(frame, [], 0, 'ams')
      for (const n of springs) near(n.scale.x, 1 - (slider.position.x * Math.sign(n.position.x)) / 24)
      return slider.position.x
    }
    near(stroke(0.5, 'load'), 6)
    near(stroke(0.5, 'unload'), -6)
    near(stroke(1, 'load'), 0)
    near(stroke(0, 'unload'), 0)
    if (id === 'x2d') {
      near(stroke(0.5, 'load', 4), 0)
      model.update(undefined, [], 0, 'switcher')
      assert.equal(root.getObjectByName('box-external-route')!.visible, false)
      model.update(undefined, [], 0, 'ams')
      assert.equal(root.getObjectByName('box-external-route')!.visible, true)
    }
    near(stroke(0.5, 'load'), 6)
  }
})

function mount(root: Group, id: BoxPrinter) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const ctx = { fillText() {}, fillRect() {}, beginPath() {}, fill() {}, arc() {}, translate() {} }
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => ({ getContext: () => ctx }) },
  })
  try {
    return createBoxAMS(root, id)
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous)
    else Reflect.deleteProperty(globalThis, 'document')
  }
}

const near = (a: number, b: number, tolerance = 0.05) =>
  assert.ok(Math.abs(a - b) < tolerance, 'expected ' + b + ' got ' + a)
function checkLines(root: Group, id: BoxPrinter) {
  // Only compare separate sleeves and bus cables. The filament itself is
  // coaxial with a sleeve, and is intentionally inside its tube.
  const paths: { samples: Vector3[]; radius: number }[] = []
  const terminals: Vector3[] = []
  for (const links of root.children.filter((n) => n.name.endsWith('-links') || n.name === 'box-external-route')) {
    for (const child of links.children) {
      if (!(child instanceof Mesh) || !(child.geometry instanceof TubeGeometry)) continue
      const { path, radius } = child.geometry.parameters
      if (radius < 1) continue
      const samples = path.getPoints(160)
      assert.ok(
        samples.every((p) => p.y >= radius),
        id + ' cable below table'
      )
      if (radius < 3) terminals.push(samples.at(-1)!)
      for (const other of paths) {
        const limit = (radius + other.radius) ** 2
        for (const p of samples)
          for (const r of other.samples) {
            if (p.distanceToSquared(r) < limit) assert.fail(id + ' rear tubes intersect')
          }
      }
      paths.push({ samples, radius })
    }
  }
  const at = (x: number, y: number, z: number) =>
    assert.ok(
      terminals.some((p) => p.distanceTo(new Vector3(x, y, z)) < 1e-5),
      id + ' missing connection'
    )
  if (id.startsWith('h2')) {
    at(-196, 594, -257)
    if (id !== 'h2s') at(-196, 552, -257)
  } else {
    const modern = id === 'p2s' || id === 'x2d'
    at(-80, modern ? 452 : 431, modern ? -192 : -186)
    if (id === 'x2d') {
      at(-132, 374, -220)
      at(-132, 443, -192)
    }
  }
}

for (const id of machines.filter((m): m is BoxPrinter => profile(m).core)) {
  test(id + ' feed bank, spool travel, body dimensions, external cable separation and destinations', () => {
    const root = new Group()
    const model = mount(root, id)
    const m = profile(id)
    const get = (name: string) => {
      const o = root.getObjectByName(name)
      assert.ok(o, 'missing ' + name)
      return o
    }
    const ids: string[] = []
    root.traverse((o) => {
      if (o.userData.part) ids.push(o.name)
    })
    assert.equal(new Set(ids).size, ids.length)
    assert.equal(ids.filter((s) => s.startsWith('box-spool-')).length, m.channels)
    checkLines(root, id)
    batch(root)
    const pro = m.h2 || id === 'p2s' || id === 'x2d'
    const box = new Box3().setFromObject(get('box-1-ams'), true)
    near(box.max.x - box.min.x, pro ? 372 : 368, 0.7)
    near(box.max.y, m.cabinet + (pro ? 226 : 224))
    if (id === 'h2c') assert.ok(new Box3().setFromObject(get('box-2-ams'), true).max.x < -246)
    if (id === 'h2d' || id === 'x2d') {
      const side = get('box-spool-5').getWorldPosition(new Vector3())
      assert.ok(id === 'h2d' ? side.x < -280 : side.x > 230)
    }
    for (let slot = 0; slot < m.channels; slot++) {
      const lengths = Array.from({ length: m.channels }, (_, i) => (i === slot ? 45 : 0))
      const f = { time: 1, lengths, slot } as Frame
      model.update(f, [], 0, 'ams')
      assert.ok(get('box-1-lid').rotation.x < -1)
      for (let k = 0; k < m.channels; k++) {
        const angle = get('box-spool-' + (k + 1)).children[0].rotation.x
        const sign = k === 4 && m.channels === 5 ? -1 : 1
        near(angle, k === slot ? (sign * 45) / 87 : 0, 0.001)
        if (k === slot && (k < 4 || m.channels === 8))
          near(get('box-rollers-' + (k + 1)).children[0].rotation.x, -angle * 9.98, 0.001)
      }
    }
    model.update(undefined, [], 0, '')
    near(get('box-1-lid').rotation.x, 0)
  })
}
