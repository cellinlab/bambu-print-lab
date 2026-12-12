import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Mesh, Raycaster, Vector3 } from 'three'
import { createASeries } from '../src/machine/a-series'
import { layouts } from '../src/machine/a-series-layout'
import { batch } from '../src/machine/kit'
import { type Frame, wasteX } from '../src/sim/motion'
import { createChassis } from '../src/machine/chassis'
import { createHead } from '../src/machine/head'
import { createAMS } from '../src/machine/ams'
import { rackContact, scraperX } from '../src/sim/flush'

// Stub only Canvas2D's artwork. Kinematics use the production Three.js graph.
function machine(root: Group, id: keyof typeof layouts | 'a1') {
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
    if (id !== 'a1') return createASeries(root, id)
    const chassis = createChassis(root)
    const head = createHead(chassis.beam)
    const ams = createAMS(root, head.ports)
    return {
      bedY: 76,
      update(f: Frame, colors: string[], exploded: number, lens: string) {
        chassis.beam.position.y = 76 + f.z
        head.head.position.x = f.x
        chassis.update(f.time, 220, 55, 0, f.wipe, f.z, f.x)
        head.update(
          f.time,
          f.lengths.reduce((x, y) => x + y),
          0,
          f.cut
        )
        ams.update(f.time, f.lengths, f.slot, colors, exploded, f)
        chassis.wiper.top.visible = lens !== 'scraper'
      },
    }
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

function tubePath(mesh: Mesh) {
  const p = mesh.geometry.attributes.position
  const v = new Vector3()
  return Array.from({ length: p.count / 9 }, (_, i) => {
    const point = new Vector3()
    for (let k = 0; k < 9; k++) point.add(v.fromBufferAttribute(p, i * 9 + k))
    return mesh.localToWorld(point.divideScalar(9))
  })
}

for (const id of ['a1', 'a1mini', 'a2l'] as const) {
  test(id + ' assembled wiper contact, feed clip and cutter to PTFE retraction in both seek directions', () => {
    const root = new Group()
    const unit = machine(root, id)
    const colors = ['#ffaa11', '#44ffee', '#ac4578', '#155a9d']
    const q = id === 'a1' ? { wasteX, cutX: 139, height: 256, ams: { tubes: [737, 825] } } : layouts[id]
    batch(root)
    const get = (name: string) => {
      const obj = root.getObjectByName(name)
      assert.ok(obj, 'missing ' + name)
      return obj
    }
    const world = (name: string) => get(name).getWorldPosition(new Vector3())
    const frame = (x: number, z: number, slot = 0, ratio = 0, phase = 'unload') => {
      const f = {
        time: 1,
        x,
        y: 0,
        z,
        slot,
        phase,
        ratio,
        lengths: colors.map((_, k) => (k === slot ? (phase === 'load' ? ratio : 1 - ratio) * 104 : 0)),
        wipe: rackContact(x, q.wasteX),
        cut: 0,
      } as Frame
      unit.update(f, colors, 0, '')
      root.updateMatrixWorld()
      return f
    }
    const cup = get('wiper-cup')
    // Three independent signed distances: drive to duct, rack to shaft
    // (small radius), and output stroke to the same shaft (large radius).
    for (let step = 0; step <= 96; step++) {
      const dx = 12 * (1 - Math.abs(step / 48 - 1))
      const f = frame(q.wasteX + dx, 20)
      const pad = world('head-wiper-pad'),
        key = world('wiper-contact')
      near(pad.x - key.x, Math.max(0, dx - 9.5))
      near(pad.y, key.y)
      near(pad.z, key.z)
      // Hit actual triangles as well as the contact reference nodes.
      if (step % 6 === 0) {
        const ray = new Raycaster(pad.clone().add(new Vector3(-5, 0, 0)), new Vector3(1, 0, 0))
        const duct = ray.intersectObject(get('head-cooler'), true)[0]
        assert.ok(duct, 'cooling duct did not meet the key')
        near(duct.point.x, pad.x, 0.015)
        ray.set(key.clone().add(new Vector3(5, 0, 0)), new Vector3(-1, 0, 0))
        const plunger = ray.intersectObject(get('wiper-plunger'), true)[0]
        assert.ok(plunger, 'missing plunger wall')
        near(plunger.point.x, key.x, 0.015)
      }
      const angle = get('wiper-shaft').rotation.y
      near(-get('wiper-plunger').position.x, angle * 3.25)
      near(get('wiper-slide').position.x, scraperX(f.wipe))
      near(get('wiper-slide').position.x + 14.7, angle * 6.5)
      near(get('wiper-coil').scale.x * 10, scraperX(f.wipe) + 24)
      near(cup.getWorldPosition(new Vector3()).x, q.wasteX)
    }
    const lengths = [0, 0, 0, 0]
    for (let k = 0; k < 33; k++) {
      const x = k % 3 === 0 ? q.wasteX : k % 3 === 1 ? 0 : q.cutX
      frame(x, (q.height * k) / 32)
      const routes: Vector3[][] = []
      for (let i = 1; i <= 4; i++) {
        const low = tubePath(get('ams-bend-' + i) as Mesh)
        const high = tubePath(get('ams-free-' + i) as Mesh)
        near(low.at(-1)!.distanceTo(high[0]), 0, 0.003)
        const clip = get('ams-keeper').worldToLocal(low.at(-1)!.clone())
        near(Math.abs(clip.x), 3.5, 0.001)
        near(clip.y, 0, 0.001)
        near(Math.abs(clip.z), 3.5, 0.001)
        const combined = low.concat(high.slice(1))
        routes.push(combined)
        let span = 0
        for (let j = 1; j < combined.length; j++) span += combined[j].distanceTo(combined[j - 1])
        const standby = world('ams-standby-' + i)
        if (i > 1) near(standby.distanceTo(low[0]), 6.8, 0.003)
        const err = Math.abs(span - q.ams.tubes[i < 3 ? 0 : 1])
        lengths[i - 1] = Math.max(err, lengths[i - 1])
      }
      // Sample each guide against the nearest point on each line segment
      // of the other three. Check the complete tube, not only the clip.
      const delta = new Vector3(),
        from = new Vector3()
      let distanceSquared = Infinity
      for (const path of routes)
        for (const other of routes)
          if (path !== other) {
            for (const p of path)
              for (let n = 1; n < other.length; n++) {
                const a = other[n - 1],
                  b = other[n]
                if (Math.abs(p.x - a.x) > 50 || Math.abs(p.y - a.y) > 50 || Math.abs(p.z - a.z) > 50) continue
                delta.subVectors(b, a)
                from.subVectors(p, a)
                const u = Math.max(0, Math.min(1, from.dot(delta) / delta.lengthSq()))
                distanceSquared = Math.min(distanceSquared, from.addScaledVector(delta, -u).lengthSq())
              }
          }
      assert.ok(distanceSquared > 4.2 ** 2, id + ' tubes overlap near sample ' + k)
    }
    for (const error of lengths) assert.ok(error < 0.08, id + ' sleeve drifted by ' + error + ' mm')
    for (let i = 1; i <= 4; i++) {
      const roller = (s: string) => get('ams-roller-' + i + '-' + s).rotation.z
      const core = (j: number) => get('ams-core-' + i + '-' + j)
      const state = () => {
        const stages = [1, 2, 3, 4].map(core)
        return [
          get('ams-reel-' + i).rotation.x,
          roller('left'),
          roller('right'),
          get('head-indicator').rotation.z,
          ...stages.map((o) => o.scale.y),
        ]
      }
      const samples: number[][] = []
      for (let k = 0; k <= 52; k++) {
        frame(q.wasteX, 0, i - 1, k / 52)
        near(roller('left') + roller('right'), Math.PI / 18)
        near(roller('left') * 7, 104 - 2 * k)
        near(get('head-indicator').rotation.z, get('head-gear').rotation.z)
        const reach = [1, 2, 3, 4]
          .map(core)
          .reduce((sum, o) => sum - o.scale.y * new Vector3(0, 1, 0).applyQuaternion(o.quaternion).y, 0)
        near(reach, Math.max(0, 97.2 - 2 * k))
        for (let slot = 1; slot <= 4; ++slot)
          if (slot !== i) {
            near(get('ams-roller-' + slot + '-left').rotation.z, 0)
            assert.equal(get('ams-core-' + slot + '-1').visible, false)
          }
        samples.push(state())
      }
      for (let k = 52; k >= 0; k--) {
        frame(q.wasteX, 0, i - 1, 1 - k / 52, 'load')
        state().forEach((v, j) => near(v, samples[k][j]))
      }
    }
    if (id !== 'a1') {
      const count = get('x-guide').children.filter((o) => o.userData.fastener).length
      assert.equal(count, id === 'a1mini' ? 10 : 19)
      assert.equal(Boolean(root.getObjectByName('heat-board')), id === 'a2l')
      for (const part of ['motor-lid', 'internal-harness', 'bottom-cover', 'power', 'control'])
        assert.ok(get(part).userData.part)
    }
  })
}

test('mini exhausted reel, tube, sensor and short driven tail seek independently', () => {
  const root = new Group()
  const unit = machine(root, 'a1mini')
  batch(root)
  const get = (name: string) => root.getObjectByName(name)!
  for (const remaining of [6000, 510, 118, 34, 0, 17, 118, 510, 6000]) {
    const f = {
      x: -103.5, y: 0, z: 16.6, slot: 1, phase: 'purge', time: 20,
      lengths: [0, 6000 - remaining, 0, 0], tail: { slot: 1, remaining },
    } as Frame
    unit.update(f, ['#aaaaaa', '#212121', '#ff7711', '#212121'], 0, '')
    assert.equal(get('ams-reel-2').visible, remaining === 6000)
    assert.equal(get('ams-reel-4').visible, true)
    assert.equal(get('ams-guide-core-2').visible, remaining > 151.2)
    assert.equal(get('ams-bend-core-2').visible, remaining > 97.2)
    assert.equal(get('ams-core-2-3').visible, remaining > 41.2)
    near(get('ams-core-2-4').scale.y, Math.min(41.2, remaining))
    assert.equal(get('ams-core-4-4').visible, false)
  }
})
