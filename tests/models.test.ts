import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, ConeGeometry, Group, Mesh } from 'three'
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js'
import { importSTL, models, type Path } from '../src/sim/models'
import { lineWidth } from '../src/sim/slice-paths'

function byId(id: string) {
  const model = models.find((m) => m.id === id)
  assert.ok(model)
  return model
}

for (const model of models) {
  test(model.id + ' generates continuous occupied layers with declared colors and dimensions', () => {
    for (const h of [0.12, 0.2, 0.28]) {
      const layers = model.slice(h)
      assert.equal(layers.length, Math.ceil(model.size[2] / h - 1e-8))
      const slots = new Set<number>()
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity
      for (const paths of layers) {
        assert.ok(paths.length)
        for (const { points, slot, kind } of paths) {
          slots.add(slot)
          assert.ok(points.length >= 2)
          if (kind === 'wall') assert.deepEqual(points[0], points.at(-1))
          for (const [x, y] of points) {
            minX = Math.min(x, minX)
            minY = Math.min(y, minY)
            maxX = Math.max(x, maxX)
            maxY = Math.max(y, maxY)
          }
        }
      }
      assert.deepEqual(slots, new Set(model.slots))
      assert.ok(Math.abs(maxX - minX + lineWidth - model.size[0]) < 0.5)
      assert.ok(Math.abs(maxY - minY + lineWidth - model.size[1]) < 0.5)
      assert.ok(layers[0].some((p) => p.kind === 'skin'))
    }
  })
}

test('Benchy funnel is a pierced tube, not a capped solid', () => {
  const top = byId('benchy').slice(0.2).at(-1)!
  const radii = top.filter((p) => p.kind === 'wall').map((p) => Math.hypot(p.points[0][0] - 4.8, p.points[0][1]))
  assert.ok(Math.abs(Math.min(...radii) - 1.5 - lineWidth / 2) < 0.07)
  assert.ok(Math.abs(Math.max(...radii) - 3.5 + lineWidth / 2) < 0.07)
})

test('all four bridge spans begin with horizontal lines extending between their piers', () => {
  const layers = byId('bridge').slice(0.2)
  for (const [i, layer] of [24, 39, 54, 69].entries()) {
    const spans = layers[layer]
      .filter((p) => p.kind === 'skin')
      .flatMap((p) => p.points.slice(1).map(([x, y], j) => (y === p.points[j][1] ? Math.abs(x - p.points[j][0]) : 0)))
    assert.ok(Math.max(...spans) > (i + 1) * 5)
  }
})

function boxSTL(binary: boolean) {
  const obj = new Mesh(new BoxGeometry(20, 10, 8))
  obj.position.set(27.2, 11.4, -23)
  obj.updateMatrixWorld()
  const exporter = new STLExporter()
  return binary ? exporter.parse(obj, { binary: true }).buffer : new TextEncoder().encode(exporter.parse(obj)).buffer
}

for (const binary of [true, false]) {
  test((binary ? 'binary' : 'ASCII') + ' STL is centred on the plate with alternating infill and solid skins', () => {
    const model = importSTL(boxSTL(binary), 'calibration.stl')
    assert.equal(model.name, 'calibration')
    const paths = model.slice(0.2)
    assert.equal(paths.length, 40)
    assert.ok(paths[0].some((p) => p.kind === 'skin'))
    assert.ok(paths[39].some((p) => p.kind === 'skin'))
    function direction(layer: Path[]) {
      const p = layer.find((p) => p.kind === 'infill')
      assert.ok(p)
      const [[x0, y0], [x1, y1]] = p.points
      return Math.sign((x1 - x0) * (y1 - y0))
    }
    assert.equal(direction(paths[21]), -direction(paths[20]))
    for (const row of paths)
      for (const path of row) {
        for (const [x, y] of path.points) assert.ok(Math.abs(x) < 10 && Math.abs(y) < 5)
      }
  })
}

test('STL nested loops preserve an open square void through wall, infill and skin', () => {
  const group = new Group()
  group.add(new Mesh(new BoxGeometry(30, 30, 8)), new Mesh(new BoxGeometry(8, 8, 8)))
  const model = importSTL(new STLExporter().parse(group, { binary: true }).buffer, 'ring.stl')
  for (const layer of model.slice(0.2)) {
    const walls = layer.filter((p) => p.kind === 'wall')
    assert.equal(walls.length, 4)
    for (const { points } of layer) {
      for (let i = 1; i < points.length; ++i) {
        const x = (points[i][0] + points[i - 1][0]) / 2
        const y = (points[i][1] + points[i - 1][1]) / 2
        assert.ok(Math.max(Math.abs(x), Math.abs(y)) > 4)
      }
    }
  }
})

test('oversized models are fitted uniformly, malformed files and open cross sections are rejected', () => {
  const mesh = new Mesh(new BoxGeometry(200, 10, 5))
  const fitted = importSTL(new STLExporter().parse(mesh, { binary: true }).buffer, 'large.stl')
  assert.deepEqual(fitted.size, [100, 5, 2.5])
  assert.throws(() => fitted.slice(0), /层高/)
  const broken = new ArrayBuffer(100)
  new DataView(broken).setUint32(80, 0xffffffff, true)
  assert.throws(() => importSTL(broken, 'bad.stl'), /格式/)
  const missing = boxSTL(true)
  const sevenFaces = missing.slice(0, 84 + 7 * 50)
  new DataView(sevenFaces).setUint32(80, 7, true)
  // A missing side face makes one or more horizontal cuts impossible to close.
  assert.throws(() => importSTL(sevenFaces, 'open.stl').slice(0.2), /开放边/)
})

test('narrow tips do not leave an empty first layer, detached vertical parts are flagged', () => {
  const exporter = new STLExporter()
  const cone = new Mesh(new ConeGeometry(6, 20, 32))
  cone.rotation.x = -Math.PI / 2
  cone.updateMatrixWorld()
  const pointed = importSTL(exporter.parse(cone, { binary: true }).buffer, 'tip.stl')
  const layers = pointed.slice(0.2)
  assert.ok(layers.length <= 100 && layers.length > 90)
  assert.ok(layers.every((layer) => layer.length > 0))
  const pieces = new Group()
  const top = new Mesh(new BoxGeometry(5, 5, 2))
  top.position.z = 8
  pieces.add(top, new Mesh(new BoxGeometry(5, 5, 2)))
  pieces.updateMatrixWorld()
  const flying = importSTL(exporter.parse(pieces, { binary: true }).buffer, 'floating.stl')
  assert.throws(() => flying.slice(0.2), /空层/)
})
