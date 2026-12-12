import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { box, cyl, group, label, mat, part, screw, tube, type V } from './kit'

const white = '#ebece9'
const chalk = '#f7f7f4'
const rubber = '#232429'
const alloy = mat('#afbac3', 0.74, 0.29)
const slate = '#55595f'
const yellow = '#ffbd27'
const tau = Math.PI * 2

/** A swept circular section with a transported frame. Keep GPU buffers when
 * the print head moves rather than rebuilding TubeGeometry on each tick. */
export function flex(parent: THREE.Object3D, radius: number, material: THREE.Material, n = 46) {
  const geo = new THREE.BufferGeometry()
  const sides = 9
  const pos = new THREE.BufferAttribute(new Float32Array((n + 1) * sides * 3), 3)
  const nor = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3)
  const indices: number[] = []
  const cs: number[] = [],
    sn: number[] = []
  for (let j = 0; j < sides; ++j) {
    cs.push(Math.cos((tau * j) / sides))
    sn.push(Math.sin((tau * j) / sides))
    for (let i = 0; i < n; ++i) {
      const a = sides * i + j,
        b = sides * i + ((j + 1) % sides)
      indices.push(a, b, b + sides, a, b + sides, a + sides)
    }
  }
  geo.setIndex(indices)
  geo.setAttribute('position', pos.setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('normal', nor.setUsage(THREE.DynamicDrawUsage))
  const mesh = new THREE.Mesh(geo, material)
  mesh.userData.dynamic = true
  mesh.frustumCulled = false
  parent.add(mesh)
  const bezier = new THREE.CubicBezierCurve3()
  const p = new THREE.Vector3(),
    t = new THREE.Vector3()
  const u = new THREE.Vector3(),
    v = new THREE.Vector3(),
    h = new THREE.Vector3()
  const last = new Float64Array(12).fill(Infinity)
  function set(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) {
    if (
      [a, b, c, d].every(
        (pt, i) =>
          Math.abs(pt.x - last[i * 3]) + Math.abs(pt.y - last[i * 3 + 1]) + Math.abs(pt.z - last[i * 3 + 2]) < 0.002
      )
    )
      return
    ;[a, b, c, d].forEach((point, i) => point.toArray(last, i * 3))
    bezier.v0.copy(a)
    bezier.v1.copy(b)
    bezier.v2.copy(c)
    bezier.v3.copy(d)
    u.set(0, 0, 1)
    for (let i = 0; i <= n; ++i) {
      const f = i / n,
        s = 1 - f
      bezier.getPoint(f, p)
      t.set(0, 0, 0)
        .addScaledVector(h.subVectors(b, a), s * s)
        .addScaledVector(h.subVectors(c, b), 2 * f * s)
        .addScaledVector(h.subVectors(d, c), f * f)
        .normalize()
      v.crossVectors(t, u).normalize()
      u.crossVectors(v, t).normalize()
      for (let j = 0; j < sides; ++j) {
        const k = i * sides + j
        h.copy(u).multiplyScalar(cs[j]).addScaledVector(v, sn[j])
        nor.setXYZ(k, h.x, h.y, h.z)
        pos.setXYZ(k, p.x + radius * h.x, p.y + radius * h.y, p.z + radius * h.z)
      }
    }
    pos.needsUpdate = nor.needsUpdate = true
    geo.computeBoundingSphere()
  }
  return { mesh, set, bezier }
}

function cover(head: THREE.Group) {
  const shell = part(
    head,
    'head-shell',
    '磁吸工具头前盖',
    '薄壳包围挤出机，圆窗内可观察随送料旋转的指示轮。',
    [0, 0, 0],
    [0, 18, 139]
  )
  // Extruded ABS fascia with a real through-hole and rolled edge around the lens.
  const face = new THREE.Shape()
  face.moveTo(-22, 26)
  face.lineTo(22, 26)
  face.quadraticCurveTo(25, 26, 25, 29)
  face.lineTo(25, 93)
  face.quadraticCurveTo(25, 96, 22, 96)
  face.lineTo(-22, 96)
  face.quadraticCurveTo(-25, 96, -25, 93)
  face.lineTo(-25, 29)
  face.quadraticCurveTo(-25, 26, -22, 26)
  const aperture = new THREE.Path()
  aperture.absarc(5, 64, 12.4, 0, tau, true)
  face.holes.push(aperture)
  const front = new THREE.Mesh(
    toCreasedNormals(
      new THREE.ExtrudeGeometry(face, {
        depth: 3.5,
        bevelEnabled: true,
        bevelThickness: 1,
        bevelSize: 0.95,
        bevelSegments: 4,
        curveSegments: 28,
      })
    ),
    mat(chalk)
  )
  front.position.z = 22
  front.castShadow = front.receiveShadow = true
  shell.add(front)
  for (const x of [-1, 1]) {
    box(shell, [1.6, 64, 8], [x * 25.1, 61, 18], white, 0.65)
    for (const y of [27.1, 94.9]) {
      box(shell, [2, 3.7, 0.7], [x * 16.8, y, 26.22], '#acb1af', 0.3)
      box(shell, [1.5, 3, 0.7], [x * 16.75, y, 26.37], white, 0.3)
      cyl(shell, 1.85, 1, [x * 19, y + (y > 70 ? -4 : 4), 20.65], alloy, 'z')
    }
  }
  const lip = new THREE.Mesh(new THREE.TorusGeometry(12.25, 1.3, 10, 56), mat(white))
  lip.position.set(5, 64, 26)
  shell.add(lip)
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(20, 40, 10, 0, tau, 0, 0.64),
    new THREE.MeshPhysicalMaterial({
      color: 0xd5edf9,
      transparent: true,
      opacity: 0.14,
      roughness: 0.16,
      clearcoat: 1,
      depthWrite: false,
    })
  )
  lens.position.set(5, 64, 10.5)
  lens.rotation.x = Math.PI / 2
  shell.add(lens)
  const shine = new THREE.Mesh(
    new THREE.SphereGeometry(1, 16, 10),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.57, depthWrite: false })
  )
  shine.scale.set(1.65, 0.83, 0.17)
  shine.position.set(10.6, 68.4, 29.35)
  shine.rotation.set(0.09, 0.26, -0.76)
  shell.add(shine)
  label(shell, 'Bambu Lab', [0, 37.4, 26.61], 36, 5.6, '#50545a').scale.x = 1.44
  label(shell, 'Remove this cover for', [0, 87, 26.56], 24, 2.1, '#53565a')
  label(shell, 'hotend replacement', [0, 84.7, 26.56], 21, 2.1, '#53565a')
}

function extrusion(head: THREE.Group) {
  const drive = part(
    head,
    'head-drive',
    '双齿轮挤出机',
    '主动轮与压轮夹持耗材，向下送入热端。前方黄黑指示轮与送料同步。',
    [0, 0, 0],
    [0, 12, 41]
  )
  box(drive, [47, 42, 17], [0, 67, -4], white, 2.1)
  box(drive, [43, 36, 4], [0, 67, 4], '#404046', 1)
  const gear = part(
    drive,
    'head-gear',
    '挤出主动轮与指示轮',
    '前盖圆窗中的指示轮随送料、回抽和换料改变转向。',
    [5, 64, 8],
    [22, 5, 37]
  )
  const idler = part(
    drive,
    'head-idler',
    '从动压轮',
    '与主动轮一起夹持线材，模拟反向旋转。',
    [-6.8, 64, 8],
    [-21, 7, 23]
  )
  ;[gear, idler].forEach((g, i) => {
    const rad = i ? 6.3 : 5.1
    cyl(g, rad, 4, [0, 0, 0], alloy, 'z')
    cyl(g, rad * 0.57, 5, [0, 0, 0], rubber, 'z')
    cyl(g, 1.35, 6, [0, 0, 0], alloy, 'z')
    for (let k = 0; k < 18; k++) {
      const a = (k * tau) / 18
      box(g, [1.1, 0.8, 3], [Math.sin(a) * rad, Math.cos(a) * rad, 0], alloy).rotation.z = -a
    }
  })
  const plate = part(
    drive,
    'head-drive-plate',
    '挤出机面板',
    '固定传动轴与前盖，下方为可拆卸热端。',
    [0, 0, 0],
    [-64, 21, 10]
  )
  box(plate, [46, 43, 3.3], [0, 67, 13], white, 1.3)
  for (const x of [-19, 19]) for (const y of [50, 84]) screw(plate, [x, y, 14.5], 'z', 1.7)
  label(plate, 'HOT END', [-10, 81, 14.72], 10, 1.8, '#4f5255')
  for (const y of [77, 73, 69, 65, 61]) {
    box(plate, [2.1, 2.1, 0.2], [-15, y, 14.7], slate)
    box(plate, [8.2, 0.55, 0.2], [-8, y, 14.7], slate)
    box(plate, [6, 0.45, 0.2], [-9.1, y - 1.1, 14.7], slate)
  }
  cyl(gear, 2, 8, [0, 0, 6], alloy, 'z')
  cyl(gear, 10.5, 4.1, [0, 0, 11.5], rubber, 'z', 48)
  cyl(gear, 9.2, 2.8, [0, 0, 14.4], '#3a3b3d', 'z', 48)
  cyl(gear, 6.2, 1.5, [0, 0, 15.15], '#17191a', 'z')
  cyl(gear, 2.6, 3.8, [0, 0, 16], slate, 'z')
  cyl(gear, 1.9, 0.5, [0, 0, 18.1], yellow, 'z')
  for (let k = 0; k < 3; k++) {
    const a = (k * tau) / 3
    box(gear, [2.8, 6, 2.4], [4.4 * Math.sin(a), 4.4 * Math.cos(a), 16.1], slate, 0.6).rotation.z = -a
    cyl(gear, 1.91, 0.9, [7.7 * Math.sin(a), 7.7 * Math.cos(a), 17.86], yellow, 'z')
    const arc = new THREE.Mesh(new THREE.TorusGeometry(7.85, 1.12, 8, 18, 0.91), mat(yellow))
    arc.position.set(0, 0, 16.1)
    arc.rotation.z = a + 0.07
    gear.add(arc)
  }
  const cutAssembly = part(
    head,
    'head-cutter',
    '切料拨杆',
    '换色时拨杆受压，联动切刀分离热端内残留的旧料。',
    [0, 0, 0],
    [65, 18, 20]
  )
  const lever = part(
    cutAssembly,
    'head-lever',
    '连杆与切刀',
    '右移时拨杆触碰限位臂，推动切刀分离线材。',
    [25, 50, 6],
    [26, 15, 9]
  )
  cyl(lever, 3.4, 9, [0, 0, 0], alloy, 'z')
  box(lever, [4, 24, 13], [3, 11, 0], white, 1.8).rotation.z = -0.25
  box(lever, [4, 23, 13], [5.8, 29, 0], white, 1.9)
  box(lever, [30, 1.2, 8], [-12, 0, 0], alloy, 0.4)
  screw(lever, [0, 0, 5], 'z', 1.55)
  const grill = group(cutAssembly, [25.6, 36.5, 5])
  box(grill, [3, 18, 21], [0, 0, 0], white, 1.3)
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 4; col++)
      cyl(grill, 0.87, 0.3, [1.45, 3.4 * (row - 1.5), 3.6 * (col - 1.5)], rubber, 'x', 10)
  return { gear, idler, lever }
}

function hotEnd(head: THREE.Group) {
  const heater = part(
    head,
    'head-heater',
    '加热座与锁扣',
    '加热座夹紧可更换热端，弹簧扣位于安装面前方。',
    [0, 0, 0],
    [0, -5, -47]
  )
  box(heater, [21, 27, 8], [0, 29, -11], rubber, 1.2)
  box(heater, [13, 12, 12], [0, 15, -4], alloy, 1.3)
  for (const x of [-7, 7]) screw(heater, [x, 37, -6], 'z', 1.5)
  tube(
    heater,
    [
      [-7, 17, -4],
      [-7, 17, 4],
      [-6, 17, 6],
      [4, 17, 6],
      [6, 14, 6],
      [7, 14, -3],
    ],
    0.63,
    alloy
  )
  tube(
    heater,
    [
      [6, 14, -3],
      [6, 14, 5],
      [4, 12, 6],
      [-6, 12, 6],
      [-7, 12, 4],
      [-7, 12, -3],
    ],
    0.63,
    alloy
  )
  for (let i = 0; i < 2; i++)
    tube(
      heater,
      [
        [6, 18 + i * 2, -5],
        [12 + i * 1.6, 24, -9],
        [16 + i * 1.6, 35, -13],
        [13, 53, -15],
      ],
      0.71,
      i ? white : rubber
    )
  const thermal = part(
    head,
    'head-hotend',
    '快拆热端 · 0.4 mm',
    '全金属热端。上部散热片限制热量上移，底端为喷嘴，尖端是运动坐标原点。',
    [0, 0, 0],
    [0, -11, 45]
  )
  cyl(thermal, 3, 34, [0, 19, 0], alloy, 'y')
  cyl(thermal, 4.2, 15, [0, 12, 0], alloy, 'y')
  cyl(thermal, 3.9, 4, [0, 5, 0], alloy, 'y', 6)
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(3.75, 0.36, 3.1, 48), mat('#c9c7c3', 0.78, 0.25))
  nozzle.position.y = 1.55
  nozzle.castShadow = true
  thermal.add(nozzle)
  cyl(thermal, 0.2, 0.04, [0, 0, 0], rubber, 'y', 20)
  box(thermal, [4, 16, 15], [0, 30.7, 0], alloy, 0.55)
  for (let i = 0; i < 9; i++) box(thermal, [18, 0.67, 15], [0, 23 + i * 1.9, 0], alloy, 0.25)
  label(thermal, '0.4', [0, 30, 7.56], 7.6, 2.4, '#494c4f').rotation.z = Math.PI / 2
  const sock = part(
    head,
    'head-sock',
    '热端硅胶套',
    '覆盖加热块与喷嘴上段，减少热量散失与表面粘料。',
    [0, 0, 0],
    [0, -6, 80]
  )
  box(sock, [21.5, 15, 21], [0, 15.6, 0], rubber, 2.1)
  cyl(sock, 6.5, 5.7, [0, 5.9, 0], rubber)
  for (const x of [-2, 0, 2])
    tube(
      sock,
      [
        [x, 14.6, 10.6],
        [x - 0.45, 16.2, 10.6],
        [x + 0.45, 17.9, 10.6],
        [x, 19.4, 10.6],
      ],
      0.28,
      yellow
    )
  box(sock, [7, 0.5, 0.2], [0, 13.9, 10.6], yellow)
  label(sock, 'CAUTION HOT', [0, 11.8, 10.6], 12.5, 1.55, '#ffc34c')
}

function cooling(head: THREE.Group) {
  const cooler = part(
    head,
    'head-cooler',
    '部件冷却风扇与双风道',
    '风机经左右风道将气流送到喷嘴附近，帮助新挤出的熔丝冷却。',
    [0, 0, 0],
    [-65, 0, -10]
  )
  // Narrow, curved duct outlets taper down beside (not below) the nozzle.
  for (const sign of [-1, 1]) {
    const duct = group(cooler, [sign * 18.5, 0, 0])
    const section = new THREE.Shape()
    section.moveTo(-21, 5.2)
    section.lineTo(21, 5)
    section.quadraticCurveTo(27, 5, 27, 11)
    section.lineTo(27, 19)
    section.lineTo(-1, 18)
    section.bezierCurveTo(-12, 18, -21, 12, -22, 7)
    section.closePath()
    const loft = new THREE.Mesh(
      toCreasedNormals(
        new THREE.ExtrudeGeometry(section, {
          depth: 11,
          bevelEnabled: true,
          bevelThickness: 2.45,
          bevelSize: 1.7,
          bevelSegments: 7,
          curveSegments: 19,
        })
      ),
      mat(slate)
    )
    loft.rotation.y = Math.PI / 2
    loft.position.x = -5.5
    loft.castShadow = loft.receiveShadow = true
    duct.add(loft)
    box(duct, [0.7, 3, 15], [-sign * 7.84, 7, 7], rubber, 0.3)
    box(duct, [14, 10, 12], [0, 20, -10], slate, 2.1)
    screw(duct, [sign * 7.1, 22, -10], 'x', 1.8)
    label(duct, 'Bambu Lab', [sign * 8.06, 8.5, 3], 19, 3, '#c1c5c7').rotation.y = (sign * Math.PI) / 2
  }
  box(cooler, [29, 13, 19], [0, 12.8, -19], slate, 2.7)
  cyl(cooler, 8.8, 1.2, [0, 19, -19], rubber, 'y')
  const rotor = group(cooler, [0, 20, -19])
  cyl(rotor, 3, 1.4, [0, 0, 0], slate, 'y')
  for (let i = 0; i < 9; i++) {
    const blade = group(rotor)
    blade.rotation.y = (i * tau) / 9
    box(blade, [5.6, 1.3, 1], [5.2, 0, 0], slate, 0.4).rotation.y = -0.45
  }
  const heatFan = part(
    head,
    'head-heat-fan',
    '热端散热风扇',
    '侧风扇直接吹过热端散热片，独立于下方部件风扇。',
    [0, 0, 0],
    [-58, 6, 52]
  )
  box(heatFan, [10, 24, 24], [-20, 37, 1], white, 1.75)
  cyl(heatFan, 10.2, 1.7, [-25.3, 37, 1], rubber, 'x')
  const fin = group(heatFan, [-26.3, 37, 1])
  cyl(fin, 3.9, 1, [0, 0, 0], slate, 'x')
  for (let i = 0; i < 7; i++) {
    const blade = group(fin)
    blade.rotation.x = (i * tau) / 7
    box(blade, [0.7, 6, 2.6], [0, 6.4, 0], slate, 0.32).rotation.x = 0.41
  }
  return { rotor, fin }
}

function carriage(head: THREE.Group) {
  const rail = part(
    head,
    'head-carriage',
    '工具头滑座',
    '沿 X 轴导轨运动，承载挤出机、热端和零件冷却风扇。',
    [0, 0, 0],
    [0, 0, -15]
  )
  box(rail, [46, 24, 8], [0, 48, -27], alloy, 1.7)
  box(rail, [52, 36, 10], [0, 44, -18], white, 2)
  box(rail, [24, 16, 7], [0, 40, -13], white, 1)
  for (const s of [-1, 1]) {
    box(rail, [4, 46, 13], [24 * s, 72, -7.5], white, 1.8)
    box(rail, [7, 6, 41], [23 * s, 66, -30], white, 2)
    box(rail, [7, 6, 43], [23 * s, 103, -29], white, 2)
    box(rail, [7, 42, 6], [23 * s, 86, -48], white, 2)
    box(rail, [6, 5, 48], [23 * s, 85, -28], white, 1.8).rotation.x = 0.78
    cyl(rail, 4.3, 3.2, [22 * s, 102, -6], white, 'z')
    cyl(rail, 3, 0.7, [22 * s, 102, -4.3], rubber, 'z')
    screw(rail, [22 * s, 102, -4], 'z', 2.2)
    for (const z of [-25, -39]) screw(rail, [26.6 * s, 66.5, z], 'x', 1.8)
  }
  const motor = part(
    head,
    'head-motor',
    '挤出机步进电机',
    '位于镂空支架内，通过减速齿轮驱动挤出机。',
    [0, 0, 0],
    [0, 50, -68]
  )
  box(motor, [37, 35, 32], [0, 84, -29], rubber, 2.8)
  for (const z of [-14, -40]) box(motor, [38, 36, 4], [0, 84, z], slate, 1.2)
  cyl(motor, 6.5, 6, [0, 84, -10], alloy, 'z')
  cyl(motor, 2.1, 12, [0, 84, -8], alloy, 'z')
  for (const x of [-14, 14]) for (const y of [71, 97]) screw(motor, [x, y, -11], 'z', 1.55)
  const pcb = part(
    head,
    'head-board',
    '工具头控制板',
    '连接温度检测、加热器、送料电机和冷却风扇。电路布局为示意。',
    [0, 0, 0],
    [0, 7, -79]
  )
  box(pcb, [40, 35, 1.7], [0, 85, -46], '#243433', 0.75)
  for (let i = 0; i < 4; i++) {
    box(pcb, [6, 5, 3], [-14 + 9 * i, 96, -47.5], white, 0.5)
    for (let j = 0; j < 4; j++) box(pcb, [0.8, 2, 1], [-15.4 + 9 * i + j, 91, -47.3], alloy)
    box(pcb, [4.4, 5.5, 1.6], [-14 + 9 * i, 76, -47.5], rubber, 0.3)
  }
  box(pcb, [42, 37, 2], [0, 85, -50.4], white, 0.8)
  box(rail, [48, 5, 39], [0, 103, -29], white, 1.7)
  box(rail, [18, 8, 13], [0, 108, -34], white, 1.6)
  for (const [r, y] of [
    [6, 112],
    [4.8, 115],
    [3.8, 118],
    [2.8, 121],
  ])
    cyl(rail, r, 3, [0, y, -34], rubber)
  return group(rail, [0, 121, -34])
}

function hub(head: THREE.Group) {
  const sensor = part(
    head,
    'head-sensor',
    '断料传感器',
    '多路汇流后在挤出入口检测是否有线料。',
    [0, 0, 0],
    [-33, 54, 23]
  )
  box(sensor, [19, 13, 14], [0, 96, 1], white, 2)
  box(sensor, [12, 7, 3], [0, 94, 9], rubber, 0.85)
  box(sensor, [4, 13, 5], [-13, 98, 3], white, 1.3).rotation.z = 0.62
  const manifold = part(
    head,
    'head-hub',
    '四路进料口',
    'AMS lite 的四条 PTFE 管接入工具头，每次由一个通道向喷嘴供料。',
    [0, 0, 0],
    [0, 93, 7]
  )
  box(manifold, [16, 5, 15], [0, 104, 1], white, 1.8)
  cyl(manifold, 5.5, 7, [0, 110, 1], '#ccccce')
  box(manifold, [16, 31, 16], [0, 128, 1], white, 3.8)
  for (const [i, t] of ['A', 'M', 'S'].entries()) label(manifold, t, [0, 136 - i * 8, 9.1], 4.8, 6.1, '#c4c5c5')
  const channels: V[] = [
    [-3.5, 145, -2.5],
    [-3.5, 145, 4.5],
    [3.5, 145, 4.5],
    [3.5, 145, -2.5],
  ]
  return channels.map(([x, y, z]) => {
    cyl(manifold, 3.35, 2.9, [x, y - 1.1, z], slate)
    cyl(manifold, 2.75, 1.65, [x, y + 0.7, z], rubber)
    return group(manifold, [x, y + 1, z])
  })
}

export function createHead(beam: THREE.Group) {
  const head = group(beam)
  const cablePort = carriage(head)
  const { gear, idler, lever } = extrusion(head)
  cover(head)
  hotEnd(head)
  const { rotor, fin } = cooling(head)
  const ports = hub(head)
  const cord = part(
    beam,
    'head-cord',
    '工具头线缆',
    '从右侧梁端引到工具头上方，随 X 轴运动弯曲。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const usb = flex(cord, 2.45, mat('#38383d', 0.12, 0.56))
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3(),
    d = new THREE.Vector3(209, 78, -23)
  const housing = beam.getObjectByName('x-motor-shell')
  const socket = group(cord, [209, 76, -23])
  for (const [r, y] of [
    [5, 0],
    [4, 3],
    [3.5, 6],
  ])
    cyl(socket, r, 3, [0, y, 0], rubber)
  function update(time: number, feed: number, fan: number, cut: number) {
    gear.rotation.z = feed / 5.1
    idler.rotation.z = -feed / 6.3
    lever.rotation.z = 0.129 * cut
    rotor.rotation.y = time * fan * 97
    fin.rotation.x = time * fan * 128
    cablePort.getWorldPosition(a)
    cord.worldToLocal(a)
    if (housing) {
      d.set(4, 27, 31)
      cord.worldToLocal(housing.localToWorld(d))
      socket.position.copy(d)
      d.y += 6
    }
    const distance = Math.abs(d.x - a.x)
    const h = Math.max(100, 373 - distance * 0.43)
    b.copy(a).add(new THREE.Vector3(0, h, 53))
    c.copy(d).add(new THREE.Vector3(Math.max(0, 95 - distance * 0.39), h + 18, 0))
    usb.set(a, b, c, d)
  }
  return { head, ports, update }
}
