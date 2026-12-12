import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Vector3, InstancedMesh, Mesh } from 'three'
import { createCoreSeries } from '../src/machine/core-series'
import { dimensions, type CoreId } from '../src/machine/core-series-layout'
import { feedHarness } from '../src/machine/core-series-motion'
import { batch } from '../src/machine/kit'
import type { Frame } from '../src/sim/motion'

const colors = ['#af5648', '#446e1d', '#8593bb', '#cebb12', '#3c6fe4']
const near = (a: number, b: number, tol = 1e-5) => assert.ok(Math.abs(a - b) < tol, 'expected ' + b + ', got ' + a)
function create(id: CoreId) {
  // Only 2D text and plate artwork are stubbed. The kinematics and mesh batching use the same graph as the studio.
  const old = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const ctx = new Proxy(
    { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) },
    { get: (obj, key) => Reflect.get(obj, key) ?? (() => {}) }
  )
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => ({ getContext: () => ctx }) },
  })
  const root = new Group()
  try {
    const obj = createCoreSeries(root, id)
    batch(root)
    const get = (name: string) => {
      const n = root.getObjectByName('core-' + name)
      assert.ok(n, id + ' missing ' + name)
      return n
    }
    const world = (name: string) => get(name).getWorldPosition(new Vector3())
    const pose = (x: number, y: number, z: number, attached = 0, lens = 'bed', t?: number, loadedByHead?: number[]) => {
      const f = {
        x,
        y,
        z,
        attached,
        slot: attached * 4,
        switchRatio: t,
        loadedByHead,
        headTemps: [217, 175],
        time: 13,
        fan: 0.67,
        layer: 14,
        bed: 60,
        nozzle: 217,
        phase: t === undefined ? 'travel' : 'switch',
        cut: 0,
        lengths: [366, 27, 0, 0, 363],
      } as unknown as Frame
      obj.update(f, colors, 0, lens)
      root.updateMatrixWorld(true)
    }
    return { root, get, world, pose, bedY: obj.bedY, update: obj.update }
  } finally {
    if (old) Object.defineProperty(globalThis, 'document', old)
    else Reflect.deleteProperty(globalThis, 'document')
  }
}
for (const id of ['p1p', 'p1s', 'x1c', 'x1e', 'p2s', 'x2d'] as const) {
  test(id + ' full XY envelope, Z travel, feeder entries and inspection camera visibility', () => {
    const { root, get, world, pose, bedY } = create(id)
    const dual = id === 'x2d',
      second = dual || id === 'p2s'
    const ids: string[] = []
    root.traverse((o) => {
      if (o.userData.part) ids.push(o.name)
    })
    assert.equal(new Set(ids).size, ids.length)
    for (const [name, exists] of [
      ['door', id !== 'p1p'],
      ['switch-stop', dual],
      ['hotend-1', dual],
      ['ptfe-1', dual],
      ['ethernet', id === 'x1e'],
      ['chamber-heater', id === 'x1e' || dual],
      ['bed-calibration', id === 'x1c' || id === 'x1e'],
    ] as const) {
      assert.equal(ids.includes('core-' + name), exists, id + ' ' + name)
    }
    near(bedY, second ? 342 : 326)
    for (const attached of dual ? [0, 1] : [0]) {
      for (const x of [attached ? -107.5 : -128, 0, 128])
        for (const y of [-131, 0, 137]) {
          const z = ((y + 131) / 268) * 256
          pose(x, y, z, attached)
          near(world('bed-plate').distanceTo(new Vector3(0, bedY - z, 0)), 0)
          near(world('hotend-' + attached).distanceTo(new Vector3(x, bedY, -y)), 0)
          near(world('xy-bars').z, -y)
          near(world('chute').distanceTo(new Vector3(-58, bedY, -137)), 0)
          const entry = second ? new Vector3(-80, 452, -192) : new Vector3(-80, 431, -186)
          const cables = get('ptfe-' + attached).children.filter((o) => o.userData.dynamic)
          assert.equal(cables.length, 2)
          for (const m of cables) {
            assert.ok(m instanceof Mesh)
            const pos = m.geometry.getAttribute('position')
            const center = (i: number) => {
              const c = new Vector3()
              for (let k = 0; k < 9; k++) c.add(new Vector3().fromBufferAttribute(pos, i + k))
              return c.divideScalar(9)
            }
            near(center(0).distanceTo(attached ? new Vector3(-132, 443, -192) : entry), 0, 0.001)
            near(
              center(pos.count - 9).distanceTo(
                new Vector3(world('head').x + (dual ? (attached ? 9 : -9) : 0), bedY + 92, -y - 4)
              ),
              0,
              0.001
            )
          }
          const chain = get('cable').children.find((o) => o instanceof InstancedMesh)
          if (id !== 'p1p') {
            assert.ok(chain instanceof InstancedMesh)
            assert.ok(chain.instanceMatrix.array.every(Number.isFinite))
          }
        }
    }
    pose(4, 5, 3, 0, 'cabinet')
    assert.ok(get('top').visible)
    if (id !== 'p1p') assert.ok(get('door').parent!.rotation.y < -1.5)
    for (const lens of ['model', 'bed', 'tip', 'switcher', 'cut', 'waste', 'tower']) {
      pose(4, 5, 3, 0, lens)
      assert.equal(get('top').visible, false)
      if (id !== 'p1p') assert.equal(get('door').visible, false)
      assert.equal(get('head-cover').visible, !['tip', 'switcher', 'cut'].includes(lens))
    }
  })
}
test('P2S moves the front lip opposite the carriage before releasing the tray', () => {
  const { get, update } = create('p2s')
  const f = {
    slot: 2,
    attached: 0,
    x: -58,
    y: 137,
    z: 4,
    time: 1,
    fan: 0,
    layer: 4,
    bed: 60,
    nozzle: 218,
    cut: 0,
    lengths: [0, 0, 22, 0],
    speed: 0,
    phase: 'jog',
  } as unknown as Frame
  for (const t of [0, 0.2, 0.45, 0.85, 1, 0.6, 0.3, 0, 1, 0]) {
    update({ ...f, x: -58 - 3.3 * t }, colors, 0, 'waste')
    near(get('chute-face').position.x, t * 2.3)
    near(get('chute-tray').rotation.x, 0)
  }
  update({ ...f, phase: 'eject', ratio: 1 }, colors, 0, 'waste')
  near(get('chute-tray').rotation.x, 1.18)
  near(get('chute-face').position.x, 0)
})

test('X2D keeps its carriage at the rear stop while either nozzle takes over', () => {
  const { root, world, pose, bedY } = create('x2d')
  const gear = root.getObjectByName('core-selector-pinion')!
  const rack = root.getObjectByName('core-selector-rack')!
  for (const attached of [1, 0]) {
    for (let k = 0; k <= 40; k++) {
      const t = k / 40,
        side = attached ? t : 1 - t
      pose(7 + (side - 0.5) * 20.5, 137, 23, attached, 'switcher', t)
      near(world('head').distanceTo(new Vector3(7, bedY, -137)), 0)
      near(world('switch-stop').x, world('head').x)
      near(world('hotend-1').x - world('hotend-0').x, 20.5)
      near(world('hotend-0').y, bedY + side * 7)
      near(world('hotend-1').y, bedY + (1 - side) * 7)
      near(rack.position.y, (0.5 - side) * 7)
      near(gear.rotation.z * 6, rack.position.y)
    }
  }
  near(world('switch-wiper').x, 50)
  for (const attached of [0, 1]) {
    for (const x of [25, 50, 75, 50, 25]) {
      pose(x, 137, 22, attached)
      near(world('hotend-' + attached).x, x)
      near(
        root.getObjectByName('core-switch-wiper')!.getObjectByName('wiper-contact')!.position.y,
        x === 50 ? -0.99 : 0
      )
    }
  }
})

test('X2D loads through its flexible tube before the extruder, preserving the other colour on seeks', () => {
  const { get, update } = create('x2d')
  const core = (k: number) =>
    get('ptfe-' + k).children.find((o) => o.userData.dynamic && o instanceof Mesh && !o.material.transparent) as Mesh
  const f = {
    slot: 2,
    attached: 0,
    loadedByHead: [2, 4],
    x: -20,
    y: 137,
    z: 3,
    time: 2,
    fan: 0.8,
    layer: 0,
    bed: 56,
    nozzle: 217,
    cut: 0,
    lengths: [0, 0, 10, 0, 20],
  } as Frame
  const seat = get('extruder').children.find((o) => o.userData.dynamic && o instanceof Mesh) as Mesh
  const read = (ratio: number, phase: 'load' | 'unload') => {
    update({ ...f, ratio, phase }, colors, 0, 'tip')
    assert.equal(core(1).geometry.drawRange.count, core(1).geometry.index!.count)
    const line = core(0).geometry
    assert.equal(line.drawRange.count % 54, 0)
    if (line.drawRange.count < line.index!.count) assert.equal(seat.visible, false)
    // Each block in the draw range has all nine sides of one completed ring.
    for (let i = 0; i < line.drawRange.count; i += 54) {
      const ringVertices = new Set(Array.from(line.index!.array.subarray(i, i + 54)))
      assert.equal(ringVertices.size, 18)
    }
    return line.drawRange.count / line.index!.count
  }
  near(read(0, 'load'), 0)
  near(read(0.5, 'load'), 0)
  const middle = read(0.69, 'load')
  assert.ok(middle > 0 && middle < 1)
  near(read(1, 'load'), 1)
  assert.ok(seat.visible)
  near(read(0.31, 'unload'), middle)
  near(read(1, 'unload'), 0)
  near(read(0.69, 'load'), middle)
})

// Closest points on finite chords, including the case where the nearest
// point on either supporting line lies outside its segment.
const u = new Vector3(),
  v = new Vector3(),
  w = new Vector3()
const clamp01 = (x: number) => Math.min(1, Math.max(x, 0))
function distance(a: Vector3, b: Vector3, c: Vector3, d: Vector3) {
  u.subVectors(b, a)
  v.subVectors(d, c)
  w.subVectors(a, c)
  const A = u.dot(u),
    B = u.dot(v),
    C = v.dot(v),
    D = u.dot(w),
    E = v.dot(w),
    det = A * C - B * B
  let t = det > 1e-10 ? clamp01((B * E - C * D) / det) : 0
  let s = (B * t + E) / C
  if (s < 0) {
    s = 0
    t = clamp01(-D / A)
  } else if (s > 1) {
    s = 1
    t = clamp01((B - D) / A)
  }
  return w.addScaledVector(u, t).addScaledVector(v, -s).length()
}

function readTube(root: Group, slot: number) {
  const node = root.getObjectByName('core-ptfe-' + slot)!
  const tube = node.children.find((o) => o.userData.dynamic && o instanceof Mesh && o.material.transparent)
  assert.ok(tube instanceof Mesh)
  const attr = tube.geometry.getAttribute('position')
  const points = Array.from({ length: attr.count / 9 }, () => new Vector3())
  const vertex = new Vector3()
  return () => {
    let length = 0,
      highest = 0,
      rear = 0
    for (let j = 0; j < points.length; j++) {
      const p = points[j].set(0, 0, 0)
      for (let k = 0; k < 9; k++) {
        vertex.fromBufferAttribute(attr, j * 9 + k)
        p.addScaledVector(vertex, 1 / 9)
        highest = Math.max(highest, vertex.y)
        if (vertex.z <= -174) rear = Math.max(rear, vertex.y)
      }
      if (j) length += points[j - 1].distanceTo(p)
    }
    assert.ok(highest < 474.2 && rear < 466.5, 'tube must stay below the glass and the rear strip')
    near(length, slot ? 504 : 451, slot ? 5.04 : 4.51)
    return points
  }
}
test('X2D leaves clearance between the two 4.16 mm PTFE sleeves during the return bend', (t) => {
  const root = new Group(),
    route = feedHarness(root, dimensions('x2d'))
  const main = readTube(root, 0),
    aux = readTube(root, 1)
  const f = { slot: 2, attached: 0, loadedByHead: [2, 4] } as Frame
  let minimum = Infinity
  const check = (x: number, z: number) => {
    route(x, z, f, colors)
    const A = main(),
      B = aux()
    let closest = Infinity
    for (let i = 1; i < A.length; i++)
      for (let j = 1; j < B.length; j++) {
        const a = A[i - 1],
          b = A[i],
          c = B[j - 1],
          d = B[j]
        // Cheap rejection for separated bounding boxes.
        if (Math.max(a.x, b.x) + 6 < Math.min(c.x, d.x) || Math.max(c.x, d.x) + 6 < Math.min(a.x, b.x)) continue
        closest = Math.min(closest, distance(a, b, c, d))
      }
    minimum = Math.min(minimum, closest)
    assert.ok(closest > 4.55, 'X2D PTFE distance ' + closest + ' at carriage ' + x + ', ' + z)
  }
  const n = process.env.X2D_DENSE === '1' ? 110 : 16
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) check(-117.75 + (256 * i) / n, -137 + (268 * j) / n)
  if (n > 16) t.diagnostic('X2D ' + (n + 1) ** 2 + ' samples, minimum centre distance ' + minimum.toFixed(3) + ' mm')
  for (const x of [-117.75, -107, -58, -20, 7, 50, 55, 117.75, 128, 138.25])
    for (const z of [-137, -131, -110, -4, 14, 15, 128, 131]) check(x, z)
})

test('X2D restores both filament colours on seek and clears an empty path independently', () => {
  const { get, pose } = create('x2d')
  const cores = [0, 1].map((k) => {
    const stock = get('ptfe-' + k).children.find(
      (o) => o.userData.dynamic && o instanceof Mesh && !o.material.transparent
    )
    assert.ok(stock instanceof Mesh)
    return stock
  })
  for (const loaded of [
    [2, 4],
    [-1, 4],
    [1, -1],
    [-1, -1],
    [2, 4],
  ]) {
    pose(0, 0, 1, 1, 'tip', undefined, loaded)
    for (const [k, slot] of loaded.entries()) {
      assert.equal(cores[k].visible, slot >= 0)
      if (slot >= 0) assert.equal('#' + cores[k].material.color.getHexString(), colors[slot])
    }
  }
})
