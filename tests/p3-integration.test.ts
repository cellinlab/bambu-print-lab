import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createP3Frame } from '../src/machine/p3-frame'
import { batch } from '../src/machine/kit'
import { createH3Tools } from '../src/machine/h3-tools'
import { Umbilical } from '../src/machine/h3-umbilical'
import { plan, sample, type Frame, h3Colors } from '../src/sim/motion'
import { chainPath, pitch } from '../src/machine/h3-chain'

test('P3C seven tool latches, usable bed and guide rod positions are reversible', () => {
  const root = new T.Group()
  const frame = createP3Frame(root)
  const job = plan(
    Array.from({ length: 7 }, (_, slot) => [
      {
        slot,
        kind: 'wall',
        points: [
          [-4, 38],
          [8, 14],
        ],
      },
    ]),
    0.2,
    undefined,
    { machine: 'p3c' }
  )
  // Canvas labels do not participate in geometry.
  const canvas = { getContext: () => ({ fillText() {}, fillRect() {} }) }
  const tools = (() => {
    Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => canvas } })
    try {
      return createH3Tools(root, true)
    } finally {
      Reflect.deleteProperty(globalThis, 'document')
    }
  })()
  batch(root)
  const at = (id: string) => {
    const o = root.getObjectByName(id)
    assert.ok(o, id)
    return o
  }
  const position = (id: string) => at(id).getWorldPosition(new T.Vector3())
  const box = (id: string) => new T.Box3().setFromObject(at(id), true)
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-4, a + ' vs ' + b)
  function check(f: Frame) {
    frame.update(f, 0, 0, false)
    tools.update(f, h3Colors, 0)
    root.updateMatrixWorld(true)
    near(position('h3-tool-carrier').distanceTo(new T.Vector3(f.x, 340, -f.y)), 0)
    for (let k = 0; k < 7; k++) {
      const seat = position('h3-rack-blocker-' + (k + 1))
      near(seat.distanceTo(new T.Vector3(38 * (k - 3), 406 - 66 * f.rack, 193)), 0)
      near(position('h3-tool-hotend-' + (k + 1)).distanceTo(k === f.attached ? new T.Vector3(f.x, 340, -f.y) : seat), 0)
    }
    const bed = box('p3-bed-plate')
    near(bed.max.y, 340 - f.z)
    near(bed.min.x, -128)
    near(bed.max.x, 128)
    near(at('p3-drive-y-right').position.x, 166)
    near(at('p3-drive-y-right').position.y, 391)
  }
  assert.equal(job.heating.length, 7)
  assert.equal(job.changes, 6)
  assert.equal(job.waste, 0)
  const samples = job.marks.map((m) => sample(job, (m.time + m.end) / 2))
  samples.forEach(check)
  samples.reverse().forEach(check)
  assert.equal(root.getObjectByName('h3-tool-hotend-8'), undefined)
})

test('P3C guide fittings meet AMS 3P outlets and the compact chain keeps its pitch', () => {
  const chain = chainPath(154)
  for (let k = 0; k < 7; k++) {
    const span = new Umbilical(k, true)
    const x = (k - 3) * 38
    for (const [dx, y, z] of [
      [x, 451, 193],
      [x, 385, 193],
      [x, 385, 155],
      [-128, 385, 128],
      [128, 385, -128],
      [84, 385, -186],
    ]) {
      const socket = new T.Vector3(dx, y + 97.5, z)
      span.update(socket)
      assert.ok(span.core[0].distanceTo(socket) < 1e-6)
      assert.ok(span.core.at(-1)!.distanceTo(new T.Vector3(x, 675, 40)) < 1e-6)
      assert.ok(span.cable.at(-1)!.distanceTo(new T.Vector3(x - 4.1, 675, 40)) < 1e-6)
      const joints = chain(dx, z)
      for (let j = 1; j < joints.length; j++) {
        assert.ok(Math.abs(joints[j].distanceTo(joints[j - 1]) - pitch) < 1e-6)
        assert.ok(joints[j].x < 169)
      }
    }
  }
})
