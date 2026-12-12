import * as T from 'three'
import { box, cyl, fastener, group, mat, part } from './kit'
import { contour, slab } from './chassis-detail'
import { alloy, amber, charcoal, graphite, ink, sides, silver, steel, tau, text, type H2 } from './h2-cabinet'

const nylon = mat(0xe3e2d9, 0.03, 0.62)

// The bottom drive and the top selector are independent. A Z-axis
// eccentric bears on two spring-loaded links. See BV1H6zeBhEgi, 04:13.
export function selector(parent: T.Group) {
  const mount = part(
    parent,
    'h2-tool-linkage',
    '双路挤出与选择机构',
    '下方开孔轮传递挤出动力，上方偏心轮选择通道。白色加强筋摇臂与复位弹簧相配合。齿数与传动比为示意。',
    [0, 0, 0],
    [0, 40, 70]
  )
  const wheel = (h: number, r: number, count: number, material: T.Material) => {
    const hub = group(mount, [0, h, 10.45])
    cyl(hub, r, 2.4, [0, 0, 0], material, 'z', count)
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count
      box(hub, [1, 1.38, 2.2], [(r + 0.25) * Math.sin(a), (r + 0.25) * Math.cos(a), 0], material).rotation.z = -a
    }
    return hub
  }
  const drive = wheel(61, 14.6, 40, ink)
  drive.name = 'h2-drive-axis'
  const cam = wheel(95, 6.65, 20, nylon)
  cam.name = 'h2-selector-axis'
  cyl(cam, 4.45, 1.74, [1.68, 0, 1.62], alloy, 'z')
  cyl(cam, 3.45, 1.33, [1.68, 0, 2.66], steel, 'z')
  fastener(cam, [0, 0, 3.6], 'z', 1.44)
  cyl(drive, 9.78, 1.05, [0, 0, 1.51], steel, 'z')
  cyl(drive, 2.36, 2.1, [0, 0, 1.7], graphite, 'z')
  fastener(drive, [0, 0, 2.8], 'z', 1.4)
  // Four arc slots visible through the smoked cover.
  for (let i = 0; i < 4; i++) {
    const arc = new T.Mesh(new T.RingGeometry(4.8, 8.3, 16, 1, (i * tau) / 4 + 0.28, 1.01), ink)
    arc.position.z = 2.07
    drive.add(arc)
    for (const a of [(i * tau) / 4 + 0.28, (i * tau) / 4 + 1.29])
      cyl(drive, 1.74, 0.12, [6.55 * Math.cos(a), 6.55 * Math.sin(a), 2.07], ink, 'z')
  }
  cyl(mount, 2.29, 22, [0, 81.2, 10.45], ink, 'x')
  // Compression spring across the two arms, independent of the cam shaft.
  const spring = new T.Mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        Array.from(
          { length: 89 },
          (_, j) =>
            new T.Vector3(
              -7 + (j * 14) / 88,
              81.2 + 3.43 * Math.cos((tau * j) / 11),
              10.45 + 3.43 * Math.sin((tau * j) / 11)
            )
        )
      ),
      112,
      0.77,
      7,
      false
    ),
    charcoal
  )
  mount.add(spring)
  const arms = sides.map((s) => {
    const link = group(mount, [s * 16, 78, 13.5])
    link.name = 'h2-pressure-' + (s < 0 ? 'left' : 'right')
    // Reliefs inside the white mouldings, including the squared collar and
    // the small steel face on the upper contact surface of each lever.
    const spine = group(link)
    spine.scale.x = s
    box(spine, [10.3, 23.8, 2], [-2.1, 10.7, 0], nylon, 0.82).rotation.z = 0.245
    box(spine, [7, 21, 2], [2.63, -9, 0.03], nylon, 0.7).rotation.z = 0.19
    box(spine, [6.2, 8.28, 2], [1.9, -21, 0.1], nylon, 0.62).rotation.z = -0.6
    box(spine, [10.8, 6.88, 2.2], [-4.92, 21, 0], nylon, 0.91)
    box(spine, [6.7, 3.89, 0.55], [-4.92, 21, 1.1], ink, 0.2)
    cyl(spine, 1.89, 4, [-4.92, 21, 1], alloy, 'x')
    for (const [xx, y, length, angle] of [
      [-4.76, 15.2, 8, 0.36],
      [-1.33, 10.1, 8.4, -0.68],
      [-1.17, 4, 7.1, 0.24],
      [2.2, -7.9, 5.7, -0.21],
      [2.9, -14.2, 5.8, 0.18],
      [3.1, -20.3, 5.5, -0.52],
    ])
      box(spine, [length, 1.37, 1.53], [xx, y, 1.4], nylon, 0.32).rotation.z = angle
    for (const [xx, y] of [
      [-7.5, 4.1],
      [0.4, 10.8],
      [3, -11.3],
      [0.3, -23],
    ]) {
      cyl(spine, 3.19, 2.78, [xx, y, 0], nylon, 'z')
      cyl(spine, 2.34, 1.33, [xx, y, 1.3], charcoal, 'z')
      fastener(spine, [xx, y, 2], 'z', 1.58)
    }
    return link
  })
  return (leftMM: number, rightMM: number, right: number) => {
    drive.rotation.z = (leftMM - rightMM) / 14.6
    cam.rotation.z = Math.PI * (1 - right)
    for (const arm of arms) arm.rotation.z = (right - 0.5) * 0.139
  }
}

export function front(parent: T.Group, id: H2) {
  const dual = id !== 'h2s'
  const guard = part(
    parent,
    'h2-tool-cover',
    '前部防护盖',
    dual ? '前盖独立拆分，可查看下方送丝机构及热端锁扣。' : '长圆形窗口露出送丝指示轮。移去外盖仍可看到指示轮。',
    [0, 0, 0],
    [0, 45, 118]
  )
  const outer = dual ? 54 : 46
  const face =
    id === 'h2d'
      ? new T.MeshPhysicalMaterial({
          color: 0x25282b,
          metalness: 0.04,
          clearcoat: 0.83,
          roughness: 0.23,
          opacity: 0.78,
          transparent: true,
          depthWrite: false,
        })
      : id === 'h2s'
        ? mat(0x72777b, 0.37, 0.42)
        : silver
  const z = dual ? 20.6 : 19.35
  // Recessed window on the single-extruder cap. A real opening keeps the
  // knob on the extruder when the shell detaches in the exploded view.
  slab(guard, outer, 65, 4.5, 6, 0.88, [0, 72, z - 2.25], face, false, dual ? [] : [contour(31, 18, 8.99)])
  for (const s of sides) {
    box(guard, [3, 61, 15], [s * (outer / 2 - 1.72), 72, z - 11.5], face, 1)
    const frame = group(guard, [s * (outer / 2 + 1.74), 73, -7.4])
    for (const h of [28.6, -29.4]) box(frame, [3.8, 5.5, 30], [0, h, -1.45], silver, 0.93)
    box(frame, [3.8, 65, 5.1], [0, 0.15, 10.6], silver, 1.12)
    box(frame, [3.8, 47, 4.62], [0, 4, -6.4], silver, 0.98).rotation.x = -0.6
    for (const h of [29.3, -28.3]) fastener(frame, [s * 1.91, h, 10.6], 'x', 2.18, s < 0)
    for (const h of [43.1, 101.2]) cyl(guard, 1.12, 0.78, [s * (outer / 2 - 5.7), h, z - 0.22], ink, 'z')
  }
  text(guard, 'Bambu Lab', [0, 52.3, z + 0.18], 33, 5.6)
  if (id === 'h2c') box(guard, [32, 0.96, 0.58], [0, 102, z + 0.04], graphite, 0.34)
  let dial: T.Group | undefined
  if (!dual) {
    const plinth = part(
      parent,
      'h2-tool-indicator',
      '送丝指示轮',
      '偏右安装的橙色标记轮随挤出和回抽旋转，前盖取下时仍留在挤出机上。角度按累计送料距离估计。',
      [0, 72, 0],
      [0, 9, 64]
    )
    slab(plinth, 33, 19.1, 3, 9.53, 0.42, [0, 0, 13.8], ink, false)
    slab(guard, 34.9, 21.9, 1.75, 10.9, 0.51, [0, 72, z + 0.22], silver, false, [contour(30, 17.9, 8.94)])
    text(guard, 'DYNAMIC FLOW CONTROL', [0, 94.5, z + 0.22], 20.9, 1.96)
    for (let i = 0; i < 13; i++) box(guard, [0.72, 0.51, 0.21], [-5.91 + i * 0.99, 92.36, z + 0.03], alloy)
    dial = group(plinth, [5.8, 0, 17.7])
    dial.name = 'h2-indicator-axis'
    cyl(dial, 8.3, 6.55, [0, 0, 0.54], charcoal, 'z')
    cyl(dial, 7.85, 1.68, [0, 0, 3.53], ink, 'z')
    for (let k = 0; k < 3; k++) {
      const a = (tau * k) / 3
      const arc = new T.Mesh(new T.RingGeometry(5.13, 6.85, 14, 1, a + 0.32, 1.05), amber)
      arc.position.z = 4.41
      dial.add(arc)
      cyl(dial, 1.34, 0.38, [5.91 * Math.cos(a), 5.91 * Math.sin(a), 4.51], amber, 'z')
      cyl(dial, 1.42, 0.45, [5.28 * Math.cos(a + 0.23), 5.28 * Math.sin(a + 0.23), 4.66], steel, 'z')
    }
    cyl(dial, 2.7, 0.65, [0, 0, 4.57], graphite, 'z')
    cyl(dial, 1.53, 0.71, [0, 0, 4.96], amber, 'z')
    for (const s of sides)
      for (let j = 0; j < 4; j++) box(plinth, [6.84, 0.94, 0.9], [s * 15, -14 - 2.24 * j, 10.1], ink, 0.26)
  }
  return (lens: string, mm: number) => {
    guard.visible = lens !== 'cut' && lens !== 'switcher' && lens !== 'bank'
    if (dial) dial.rotation.z = -mm / 5.25
  }
}

export function blocker(parent: T.Group) {
  // A magnetically indexed lever, not a linear translation. The pad sweeps
  // the arc between the two tips on a thin steel flexure.
  const fixed = part(
    parent,
    'h2-tool-blocker-base',
    '磁吸限位座',
    '后部支点和两侧磁吸止挡限制堵嘴连杆的摆角。',
    [0, 0, 0],
    [0, -16, -35]
  )
  box(fixed, [29, 3, 7], [0, 7.6, -17.5], ink, 0.67)
  for (const s of sides) {
    cyl(fixed, 2.47, 1.42, [s * 10.84, 6.43, -17.4], steel)
    fastener(fixed, [s * 6.25, 5.93, -17.4], 'y', 1.4, true)
  }
  const pivot = group(fixed, [0, 4, -17.5])
  pivot.name = 'h2-blocker-axis'
  const r = Math.hypot(12.5, 17.5)
  box(pivot, [5.24, 2.7, 14.1], [0, 0, 0.1], charcoal, 0.61)
  box(pivot, [10.5, 2.7, 4.6], [0, 0, 0], charcoal, 0.54)
  cyl(pivot, 2.66, 5.7, [0, 1.2, 0], alloy)
  for (const s of sides) cyl(pivot, 1.9, 0.64, [0, 1.26, 5.1 * s], steel)
  const pad = part(
    pivot,
    'h2-tool-blocker',
    '联动堵嘴片',
    '磁性连杆摆动，弹性金属片末端的小垫压住非工作喷口。',
    [0, 0, r],
    [0, -27, 5]
  )
  box(pad, [4.2, 0.48, 16.9], [0, -0.54, -8.25], steel, 0.14)
  box(pad, [6.1, 1.05, 7.4], [0, -0.55, 0], ink, 0.24)
  cyl(pad, 2.15, 0.36, [0, -0.18, 0], charcoal)
  return (right: number) => {
    pivot.rotation.y = Math.asin(((0.5 - right) * 25) / r)
    pivot.position.y = 5 * right - 3.2 * Math.sin(Math.PI * right) ** 2
  }
}
