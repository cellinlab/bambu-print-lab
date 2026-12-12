import * as T from 'three'
import type { Frame } from '../sim/motion'
import { createAMS } from './ams'
import { createHead } from './head'
import { part, type V } from './kit'
import { loom } from './chassis-detail'
import { layouts, type ALayout } from './a-series-layout'
import { createAxis } from './a-series-rail'
import { createBase } from './a-series-base'
import { createBed } from './a-series-bed'

function harnesses(root: T.Group, q: ALayout, bed: T.Group, heat: T.Group, motor: T.Group, hub: T.Group) {
  const cables = part(
    root,
    'harness',
    '活动线束',
    '热床与主机之间的供电线、横梁右侧的集成线随各自插座移动，曲线按近似自由长度计算。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const rear = loom(
    cables,
    Array.from({ length: 7 }, (): V => [0, 0, 0]),
    3.7,
    q.mini ? 306 : 463
  )
  const side = loom(
    cables,
    Array.from({ length: 7 }, (): V => [0, 0, 0]),
    4.6,
    q.mini ? 360 : 498
  )
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    d = new T.Vector3()
  const oldA = new T.Vector3(),
    oldB = new T.Vector3(),
    oldC = new T.Vector3(),
    oldD = new T.Vector3()
  return () => {
    cables.worldToLocal(bed.getWorldPosition(a))
    cables.worldToLocal(heat.getWorldPosition(b))
    if (a.distanceToSquared(oldA) + b.distanceToSquared(oldB) > 0.000001) {
      oldA.copy(a)
      oldB.copy(b)
      rear((extra) => {
        const z = Math.min(a.z - 23, b.z - 26) - extra
        return [
          [b.x, b.y, b.z - 11],
          [b.x, b.y, b.z - 28],
          [b.x, b.y, z],
          [0.5 * (b.x + a.x), b.y + 6, z - 32],
          [a.x, a.y - 10, z],
          [a.x, a.y, a.z - 29],
          [a.x, a.y, a.z - 8],
        ]
      })
    }
    cables.worldToLocal(motor.getWorldPosition(c))
    cables.worldToLocal(hub.getWorldPosition(d))
    if (oldC.distanceToSquared(c) + oldD.distanceToSquared(d) > 0.000001) {
      oldC.copy(c)
      oldD.copy(d)
      side((extra) => {
        const x = Math.max(d.x + 36, c.x + 31) + extra * 0.28
        return [
          [d.x + 4, d.y, d.z],
          [d.x + 24, d.y, d.z],
          [x, d.y + 11, d.z - extra * 0.32],
          [x + 7, d.y + (c.y - d.y) * 0.4, d.z - 25 - extra * 0.75],
          [c.x + 12, c.y - 44, c.z - 31 - extra * 0.45],
          [c.x, c.y - 10, c.z - 29],
          [c.x, c.y, c.z - 6],
        ]
      })
    }
  }
}

export function createASeries(root: T.Group, id: keyof typeof layouts) {
  const q = layouts[id]
  const base = createBase(root, q)
  const plate = createBed(root, q)
  const axis = createAxis(root, q)
  const head = createHead(axis.beam, q.cord)
  const ams = createAMS(root, head.ports, q.ams)
  const cables = harnesses(root, q, plate.inlet, base.heat, axis.port, base.harness)
  function update(f: Frame | undefined, colors: string[], exploded: number, lens: string, progress = 0) {
    const x = f?.x ?? 0,
      y = f?.y ?? 0,
      z = f?.z ?? (q.mini ? 89 : 158)
    const lengths = f?.lengths ?? [0, 0, 0, 0]
    const t = f?.time ?? 0
    axis.beam.position.y = q.bedY + z + 112 * exploded
    plate.bed.position.z = y
    head.head.position.set(x, 0, 156 * exploded)
    axis.move(x)
    axis.moveZ(z)
    base.drive(y, z)
    plate.moveBrush(x, y, z)
    base.display(f?.nozzle ?? 22, f?.bed ?? 22, progress)
    axis.wiper.update(f?.wipe ?? 0)
    axis.wiper.top.visible = lens !== 'scraper'
    head.update(
      t,
      lengths.reduce((sum, n) => sum + n, 0),
      f?.fan ?? 0,
      f?.cut ?? 0
    )
    ams.update(t, lengths, f?.slot ?? 0, colors, exploded, f)
    cables()
  }
  update(undefined, [], 0, '')
  return { update, bedY: q.bedY }
}
