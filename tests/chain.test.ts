import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, InstancedMesh, Matrix4, Vector3 } from 'three'
import { chainPath, energyChain, links, pitch } from '../src/machine/h3-chain'

test('H3C drag chain keeps its pitch and both end pivots throughout the carriage sweep', () => {
  const route = chainPath()
  const poses = [
    [84, -186],
    [84, -179],
    [68, -173],
    [16, -165],
  ]
  for (let x = -165; x <= 165; x += 15) for (let z = -160; z <= 160; z += 16) poses.push([x, z])
  for (let slot = 0; slot < 9; slot++) for (const z of [135, 145, 155, 175, 193]) poses.push([38 * (slot - 4), z])
  const a = new Vector3(),
    b = new Vector3()
  for (const [x, z] of poses) {
    const p = route(x, z)
    assert.ok(p[0].distanceTo(a.set(0, 530, -215)) < 1e-6)
    assert.ok(p[links].distanceTo(a.set(x, 508, z - 41)) < 1e-6)
    for (let i = 1; i <= links; i++) {
      const v = p[i]
      assert.ok(Math.abs(v.distanceTo(p[i - 1]) - pitch) < 1e-6)
      // Centreline bounds, allowing for the link thickness at the light bar,
      // roof, rear brace and tool rack. These are not full mesh collision tests.
      assert.ok(v.x < 202 && v.x >= -165.01 && v.y < 568 && v.y > 495)
      assert.ok(v.z >= -228 && v.z <= 153)
      for (let j = 0; j < i - 2; j++) assert.ok(v.distanceTo(p[j]) > 17)
      if (i < links) {
        a.subVectors(v, p[i - 1])
        b.subVectors(p[i + 1], v)
        assert.ok(a.angleTo(b) < Math.PI / 3)
      }
    }
  }
})

test('H3C moving links stay joined, turn with the carriage and replay deterministically', () => {
  const root = new Group(),
    update = energyChain(root)
  const chain = root.getObjectByName('h3-xy-chain')!.children.find((o) => o instanceof InstancedMesh)!
  const m = new Matrix4(),
    tail = new Vector3(),
    head = new Vector3()
  function pose(x: number, z: number) {
    update(x, z)
    tail.set(0, 530, -215)
    for (let i = 0; i < links; i++) {
      chain.getMatrixAt(i, m)
      assert.ok(Math.abs(m.determinant() - 1) < 1e-5)
      assert.ok(head.setFromMatrixPosition(m).distanceTo(tail) < 0.0001)
      tail.set(pitch, 0, 0).applyMatrix4(m)
    }
    assert.ok(tail.distanceTo(head.set(x, 508, z - 41)) < 0.0001)
    return chain.instanceMatrix.array.slice()
  }
  const dock = pose(76, 193)
  assert.notDeepEqual(dock, pose(76, 135))
  pose(165, -160)
  pose(84, -186)
  pose(-152, 193)
  assert.deepEqual(pose(76, 193), dock)
})
