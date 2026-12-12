import * as T from 'three'
import type { Frame } from '../sim/motion'
import { stations } from '../sim/profiles'
import { box, cyl, fastener, group, part } from './kit'
import { alloy, amber, bedY, charcoal, graphite, ink, sides, silver, steel, text } from './h2-cabinet'

const x = 185
const travel = 72

// Positions are indexed from the rear. Odd and even sockets are on
// different stages. During transfer the opposite stage descends by the
// same amount (see the service recording BV115SyBsE5C, frames 753–839).
export function bankAt(y: number) {
  let nearest = 0
  for (let i = 1; i < stations.length; i++) if (Math.abs(y - stations[i]) < Math.abs(y - stations[nearest])) nearest = i
  return nearest
}

function bank(base: T.Group, parity: number) {
  const side = parity ? 1 : -1
  const lift = group(base, [x, bedY - travel, 0])
  const deck = part(
    lift,
    parity ? 'h2-rack-even' : 'h2-rack-bar',
    parity ? '偶数位托架 · 2、4、6' : '奇数位托架 · 1、3、5',
    '升起一排时，另一排向下避让。放回旧热端后先回中位，空车移到新位置再升起相应的托架。',
    [0, 0, 0],
    [side * 27, side * 52, 0]
  )
  // The two thin side rails clear the descending forks. Guide bushings
  // and the orange drive belt lie outside the six nozzle envelopes.
  const a = parity ? 20 : -12
  for (const dx of [-3, 3]) box(deck, [1.5, 6, 244], [a + dx, -14, 0], charcoal, 0.3)
  for (let j = 0; j < 16; j++)
    box(deck, [1.2, 5.6, 16.6], [a, -14, -112.5 + 15 * j], graphite, 0.16).rotation.y = j % 2 ? 0.38 : -0.38
  for (const s of sides) {
    const z = 119 * s
    cyl(base, 2.5, 195, [x + a, 310.5, z], steel)
    cyl(deck, 5.12, 23, [a, -22, z], graphite)
    cyl(deck, 4.1, 18, [a, -25, z], silver)
    for (const y of [214, 407]) {
      box(base, [10.2, 5, 11], [x + a, y, z], graphite, 0.76)
      fastener(base, [x + a, y + 2.48, z], 'y', 1.56)
    }
  }
  // Separate pulley anchors at the front and rear avoid a cross member
  // passing through the other carriage as the two decks cross at rest.
  const z = 139 * side
  for (const s of sides) {
    box(base, [1.6, 181, 6], [x + a + 7.6 * s, 307, z], ink, 0.45)
    box(base, [0.56, 181, 2.7], [x + a + 8.42 * s, 307, z], amber)
    for (let k = 0; k < 31; k++) box(base, [0.85, 1.35, 3.45], [x + a + 8.6 * s, 218 + k * 5.86, z], charcoal)
  }
  const wheels = [216.5, 397.5].map((y) => {
    const shaft = group(base, [x + a, y, z])
    cyl(shaft, 7.6, 7, [0, 0, 0], ink, 'z')
    for (const s of sides) cyl(shaft, 8.45, 1, [0, 0, 4 * s], graphite, 'z')
    cyl(shaft, 4, 10, [0, 0, 0], steel, 'z')
    cyl(shaft, 1, 1.3, [0, -5.7, 5], alloy, 'z')
    return shaft
  })
  box(base, [35, 36, 25], [x + a, 216.5, z - 18 * side], charcoal, 2)
  box(deck, [7, 9, 23], [a, -14, 129 * side], graphite, 0.6)
  box(deck, [13, 13, 8], [a + 3, -14, z], charcoal, 1)
  return {
    deck,
    offset: a,
    move(dy: number) {
      lift.position.y = bedY - travel + dy
      for (const shaft of wheels) shaft.rotation.z = dy / 7.6
    },
  }
}

function socket(parent: T.Group, i: number, offset: number) {
  const dock = part(
    parent,
    'h2-rack-seat-' + (i + 1),
    '感应热端座 ' + (i + 1),
    '弹性定位销与支撑叉承托可拆热端。窄面数字从机身后方向前递增，白灯标示停放的热端。',
    [0, 0, -stations[i]],
    [-20, 8, (i - 2.5) * 25]
  )
  box(dock, [Math.abs(offset) + 10, 5.5, 14], [offset / 2, -13, 0], graphite, 0.55)
  box(dock, [12, 6, 14], [0, -7.5, 0], charcoal, 0.63)
  box(dock, [9, 3, 10], [0, -3, 0], ink, 0.72)
  // A narrow vertical latch on the front edge of each fork, the end cap
  // and its spring pin remain on the bank when a cartridge is carried away.
  box(dock, [10.8, 55, 4.2], [0, 16.8, 9.4], ink, 1.2)
  box(dock, [7, 47, 1.6], [0.4, 17.7, 11.6], graphite, 0.65)
  box(dock, [4.5, 42, 1.2], [0.4, 17.7, 12.37], charcoal, 0.45)
  box(dock, [3.4, 35, 2.8], [7.58, 13.7, 8.4], graphite, 0.48)
  for (const h of [8, 36.6]) fastener(dock, [0.2, h, 13], 'z', 1.32)
  for (const s of sides) {
    box(dock, [2.67, 6, 12], [s * 6.65, -4.2, 1], ink, 0.5)
    box(dock, [1.16, 12, 4], [s * 7.15, 1.1, 4.6], alloy, 0.15)
  }
  const lock = group(dock, [0, 40.5, 8.6])
  box(lock, [8.42, 4.4, 7], [0, 0, 0], charcoal, 0.51)
  cyl(lock, 1.25, 6, [0, 2.4, 0], steel)
  cyl(lock, 2.6, 1.12, [0, 5.65, 0], steel)
  for (let j = 0; j < 5; j++) cyl(lock, 1.85, 0.31, [0, 1.42 + j * 0.77, 0], graphite)
  // Slot tags are on the face aimed into the chamber, visible at the door.
  box(dock, [14.6, 12, 15], [-1.08, -5.6, 6.8], charcoal, 0.81)
  const n = text(dock, String(i + 1), [-8.52, -5.15, 4.25], 8.75, 10.4, '#ffffff')
  if (n) n.rotation.y = -Math.PI / 2
  for (let j = 0; j < 5; j++) box(dock, [0.36, 1, 3.8], [-8.52, -9.84 + j * 2.12, 11.53], amber).rotation.x = 0.64
  const light = new T.MeshBasicMaterial({ color: 0xc7f1ff })
  box(dock, [1.4, 3.8, 3.45], [-5.32, 23.5, 9.61], light, 0.47)
  return { dock, lock, light }
}

export function vortek(root: T.Group, create: (pivot: T.Group, index: number) => void) {
  const base = part(
    root,
    'h2-rack-base',
    'Vortek 升降机构',
    '六个停放位交错分布在两套相向运动的三位托架上。两侧传动与导轨尺寸为外观估算。',
    [0, 0, 0],
    [169, 0, 0]
  )
  const banks = [bank(base, 0), bank(base, 1)]
  const latch = part(
    base,
    'h2-rack-actuator',
    '热端架驱动座',
    '传动与限位件装在机身右侧。两组托架的升降取决于当前交接工位。',
    [218, 222, 0],
    [35, 18, -32]
  )
  box(latch, [16, 37, 296], [0, 0, 0], charcoal, 1.7)
  for (const s of sides) {
    box(latch, [10, 187, 12], [6.8, 89, 119 * s], graphite, 0.8)
    for (const y of [-6, 175]) fastener(latch, [1.8, y, 119 * s], 'x', 2.1, true)
    for (const y of [-8, 185]) box(latch, [49, 5.3, 11], [-21, y, 119 * s], charcoal, 0.55)
  }
  const hooks = stations.map((_, i) => {
    const { deck, offset } = banks[i % 2]
    const pivot = group(root)
    create(pivot, i)
    return { ...socket(deck, i, offset), pivot }
  })
  const at = new T.Vector3()
  return (frame: Frame, seat: T.Group, slot: number) => {
    // During empty travel both racks are neutral. Derive the active pair
    // from the selected station, never from last frame or current colour.
    const k = bankAt(frame.y)
    const stroke = T.MathUtils.clamp(frame.rack, 0, 1)
    banks[k % 2].move(travel * stroke)
    banks[1 - (k % 2)].move(-travel * stroke)
    for (const [i, { dock, pivot, light, lock }] of hooks.entries()) {
      const inUse = slot === i
      const release = i === k ? T.MathUtils.smoothstep(stroke, 0.84, 1) : 0
      light.color.setHex(inUse ? 0x2c3038 : 0xc7f1ff)
      lock.position.y = 40.5 - 2.3 * release
      const origin = inUse ? seat : dock
      origin.getWorldPosition(at)
      pivot.position.copy(root.worldToLocal(at))
    }
  }
}
