import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Mesh, Vector3 } from 'three'
import { createASeries } from '../src/machine/a-series'
import { layouts } from '../src/machine/a-series-layout'
import { batch } from '../src/machine/kit'
import type { Frame } from '../src/sim/motion'

// Stub only Canvas2D's artwork. Kinematics use the production Three.js graph.
function machine(root: Group, id: keyof typeof layouts) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const ctx = new Proxy(
    { createImageData: (w: number, h: number) => ({ data: new Uint8Array(w * h * 4) }) },
    {
      get(target, key) {
        return Reflect.get(target, key) ?? (() => {})
      },
    }
  )
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => ({ getContext: () => ctx }) },
  })
  try {
    return createASeries(root, id)
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous)
    else Reflect.deleteProperty(globalThis, 'document')
  }
}
const near = (a: number, b: number, tol = 1e-4) => assert.ok(Math.abs(a - b) < tol, 'expected ' + b + ' got ' + a)

for (const id of ['a1mini', 'a2l'] as const)
  test(id + ' gantry, bed, stop, purge and moving harness clearances', () => {
    const root = new Group()
    const instance = machine(root, id)
    batch(root)
    const q = layouts[id]
    const get = (name: string) => {
      const node = root.getObjectByName(name)
      assert.ok(node, 'missing ' + name)
      return node
    }
    const world = (name: string) => get(name).getWorldPosition(new Vector3())
    const reels = [1, 2, 3, 4].map((i) => get('ams-spool-' + i))
    const cables = get('harness').children
    const colors = ['#ffee00', '#ded9cf', '#ff4400', '#114477']
    const ids: string[] = []
    root.traverse((o) => {
      if (o.userData.part) ids.push(o.name)
    })
    assert.equal(new Set(ids).size, ids.length)
    assert.equal(Boolean(root.getObjectByName('bridge')), !q.mini)
    assert.equal(Boolean(root.getObjectByName('rear-brace-l')), !q.mini)
    assert.equal(Boolean(root.getObjectByName('z-guide')), q.mini)
    assert.equal(instance.bedY, q.mini ? 80 : 95)
    near(world('cap-right').y + 10, q.top)
    const mins = [Infinity, Infinity],
      maxima = [0, 0]
    for (let i = 0; i <= 128; ++i) {
      const f = {
        time: 1,
        x: i === 0 ? q.wasteX : i === 128 ? q.cutX : 0,
        y: (i / 64 - 1) * (q.depth / 2 + 6),
        z: (q.height * i) / 128,
        lengths: [0, 0, 0, 0],
        slot: 0,
        cut: i === 128 ? 1 : 0,
        wipe: i === 0 ? 1 : 0,
      } as Frame
      instance.update(f, colors, 0, i === 0 ? 'scraper' : '')
      root.updateMatrixWorld()
      const tip = world('head-carriage')
      near(tip.distanceTo(new Vector3(f.x, q.bedY + f.z, 0)), 0)
      near(world('plate').distanceTo(new Vector3(0, q.bedY, f.y)), 0)
      near(world('cut-stop').x, q.cutX + 30)
      near(world('wiper').distanceTo(new Vector3(q.wasteX, q.bedY + f.z, 0)), 0)
      assert.equal(get('wiper-cover').visible, i !== 0)
      for (const [index, cable] of cables.entries()) {
        assert.ok(cable instanceof Mesh)
        const p = cable.geometry.attributes.position
        const previous = new Vector3()
        let length = 0
        for (let j = 0; j < p.count; j += 11) {
          const center = new Vector3()
          for (let k = 0; k < 10; k++) center.add(new Vector3().fromBufferAttribute(p, j + k).multiplyScalar(0.1))
          assert.ok(center.y > 4.6)
          if (j) length += center.distanceTo(previous)
          previous.copy(center)
          for (const reel of reels) {
            const local = reel.worldToLocal(center.clone())
            const gap = Math.max(Math.hypot(local.y, local.z) - 100, Math.abs(local.x) - 34)
            assert.ok(gap > 8, 'wire nears ' + reel.name + ' at ' + i)
          }
        }
        mins[index] = Math.min(mins[index], length)
        maxima[index] = Math.max(maxima[index], length)
      }
    }
    for (const [i, length] of maxima.entries()) near(length, mins[i], 0.4)
  })
