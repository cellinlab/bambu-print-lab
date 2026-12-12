import * as T from 'three'
import type { Frame } from '../sim/motion'
import { box, group, mat, fastener, part, cyl, label, tube, type V } from './kit'
import { slab, contour, plateMaterial } from './chassis-detail'
import { mesh } from './h3-ams-parts'
import {
  sides,
  steel,
  brass,
  coat,
  alloy,
  black,
  ink,
  carbon,
  wire,
  gray,
  yellow,
  pearl,
  inspection,
  type Layout,
} from './core-series-layout'

function bedAssembly(parent: T.Group, l: Layout) {
  const slide = group(parent, [0, l.bedY, 0])
  const bed = part(
    slide,
    'core-bed',
    '热床组件',
    '三处支点由同一条底部同步带驱动，平台随层高下降。',
    [0, 0, 0],
    [0, -49, 0]
  )
  const holder = part(
    bed,
    'core-bed-cradle',
    '平台承托框',
    '底部线束、弹簧调节轮与三个承力点。',
    [0, -18, 0],
    [0, -55, 0]
  )
  slab(holder, 262, 258, 7, 9, 1, [0, 0, 0], black)
  box(holder, [262, 14, 8], [0, 3, 128], l.lidar ? alloy : gray, 1.2)
  label(
    holder,
    '⚠ HOT SURFACE    |    Build Volume   256 × 256 × ' + (l.dual ? '260' : '256') + ' mm',
    [-36, 3, 132.15],
    161,
    5.9,
    '#242830'
  )
  for (let j = 0; j < 3; j++)
    for (let k = 0; k < 3; k++)
      if (j + k !== 1) box(holder, [1.3, 1.2, 0.25], [113 + j * 1.8, 1 + k * 1.8, 132.13], ink)
  for (const [x, z] of [
    [-108, 108],
    [108, 108],
    [0, -108],
  ]) {
    const wheel = part(
      holder,
      'core-bed-wheel-' + x,
      '热床调节轮',
      '螺杆、压簧和带防滑纹的旋钮。',
      [x, -4, z],
      [x * 0.3, -33, z * 0.27]
    )
    cyl(wheel, 10, 4.5, [0, -2, 0], gray)
    cyl(wheel, 5.3, 3, [0, -5, 0], black)
    for (let j = 0; j < 20; j++) {
      const a = (j * Math.PI) / 10
      box(wheel, [1.5, 3.8, 1.4], [10 * Math.sin(a), -2, 10 * Math.cos(a)], black).rotation.y = a
    }
    cyl(wheel, 1.6, 17, [0, 5, 0], steel)
    tube(
      wheel,
      Array.from({ length: 28 }, (_, j): V => [3.9 * Math.cos(j * 1.3), 7 + j * 0.26, 3.9 * Math.sin(j * 1.3)]),
      0.6,
      steel
    )
    fastener(wheel, [0, -6.6, 0], 'y', 2.45, true)
  }
  const heater = part(
    bed,
    'core-bed-heater',
    '加热片与匀热板',
    '铝板下方的加热走线、引出端及绝缘层为结构示意。',
    [0, -8, 0],
    [0, -22, 0]
  )
  slab(heater, 257, 257, 4, 7, 0.6, [0, 0.6, 0], alloy)
  slab(heater, 252, 252, 1, 6, 0.3, [0, -1.9, 0], black)
  for (let i = -13; i <= 13; i++) {
    box(heater, [218, 0.42, 4.6], [0, -2.51, i * 8.2], gray)
    if (i < 13) box(heater, [5, 0.42, 12.6], [109 * (i % 2 ? 1 : -1), -2.52, i * 8.2 + 4.1], gray)
  }
  const magnet = part(bed, 'core-bed-magnetic', '磁吸层', '衔接加热板与弹性钢板。', [0, -3.5, 0], [0, 17, 0])
  slab(magnet, 258, 258, 3.8, 6, 0.55, [0, 0, 0], ink)
  const plate = part(
    bed,
    'core-bed-plate',
    '纹理 PEI 打印板',
    '256 × 256 mm 有效区，前提耳、后部定位耳及精擦区。',
    [0, 0, 0],
    [0, 47, 0]
  )
  slab(plate, 257, 257, 1.31, 5, 0.24, [0, -0.75, 0], steel)
  const printFace = mesh(plate, new T.PlaneGeometry(256, 256), plateMaterial(), [0, 0, 0])
  printFace.rotation.x = -Math.PI / 2
  slab(plate, 72, 11, 1, 4, 0.18, [0, -0.64, 132.2], mat(0xa78756, 0.47, 0.48))
  slab(plate, 61, 9, 1, 3, 0.18, [0, -0.64, -132], steel)
  for (const s of sides) {
    box(magnet, [20, 4, 5], [s * 100, 1.8, -131.5], coat, 0.83)
    fastener(magnet, [s * 100, 3.6, -131.5], 'y', 1.84)
  }
  if (l.lidar) {
    const tab = group(plate, [0, -0.09, 132.4])
    tab.rotation.x = -Math.PI / 2
    label(tab, 'Bambu Lab    PLA / ABS / PETG', [-4, 0, 0], 53, 5, '#353638', '#d7d8da')
    for (const x of [25.5, 32.5]) {
      box(tab, [1.4, 3.4, 0.03], [x, -0.45, 0], pearl)
      const arr = new T.Shape().moveTo(-1.6, 0).lineTo(0, 2).lineTo(1.6, 0).closePath()
      mesh(tab, new T.ShapeGeometry(arr), pearl, [x, 0.85, 0])
    }
    for (const s of sides) {
      box(tab, [4, 0.42, 0.03], [29, s * 1.85, 0], pearl)
      box(tab, [0.42, 4, 0.03], [29 + s * 1.85, 0, 0], pearl)
    }
    const calibration = part(
      holder,
      'core-bed-calibration',
      '扫描校准片',
      '床侧条纹为工具头光学模组提供位置参照。',
      [137, 15, 42],
      [33, 0, 0]
    )
    slab(calibration, 15, 48, 5, 3, 0.7, [0, 0, 0], pearl)
    for (let k = -6; k <= 6; k++) box(calibration, [k % 2 ? 9 : 5, 0.14, 1], [0, 2.56, 2.5 * k], black)
  }
  return slide
}

function zDrive(parent: T.Group, slide: T.Group, l: Layout) {
  const spin: T.Group[] = []
  const radius = 4.02
  const points: Array<[number, number]> = [
    [-155, 111],
    [155, 111],
    [0, -153],
  ]
  for (const [index, [x, z]] of points.entries()) {
    const id = ['left', 'right', 'back'][index],
      sign = x < 0 ? -1 : 1
    const col = part(
      parent,
      'core-drive-z-' + id,
      ['左前', '右前', '后侧'][index] + ' Z 丝杆与导杆',
      '光杆负责导向，丝杆螺母带动热床。',
      [x, 0, z],
      [x * 0.54, 0, z * 0.46]
    )
    const top = l.bedY + 14,
      rod = x ? 15 * sign : 21
    const screw = group(col)
    spin.push(screw)
    cyl(screw, radius, top - 16, [0, (top + 16) / 2, 0], steel)
    const helix: T.Vector3[] = []
    for (let j = 0; j <= Math.floor((top - 32) * 4); j++) {
      const t = 0.25 * j,
        a = (t * Math.PI) / 2
      helix.push(new T.Vector3(radius * Math.cos(a), t + 24, radius * Math.sin(a)))
    }
    mesh(screw, new T.TubeGeometry(new T.CatmullRomCurve3(helix), helix.length, 0.66, 4), alloy)
    cyl(col, 5, top - 17, [rod, (top + 17) / 2, 0], steel)
    for (const y of [27, top]) {
      box(col, [34, 12, 22], [rod * 0.5, y, 0], black, 2.5)
      for (const xx of [0, rod]) cyl(col, 7.2, 13, [xx, y, 0], alloy)
    }
    const nut = part(
      slide,
      'core-drive-nut-' + id,
      '升降滑块',
      '黄铜螺母与直线轴承在同一承力座内。',
      [x, -12, z],
      [x * 0.25, -49, z * 0.22]
    )
    box(nut, [38, 18, 22], [rod * 0.5, 0, 0], coat, 2)
    cyl(nut, 6.7, 20, [0, 0, 0], brass)
    cyl(nut, 7.6, 21, [rod, 0, 0], black)
    cyl(nut, 6.4, 21.5, [rod, 0, 0], alloy)
    if (x) box(nut, [30, 12, 27], [-18 * sign, 0, 0], black, 1.25)
    else box(nut, [40, 11, 27], [7, 0, 14], black, 1.25)
    for (const dz of [-7, 7]) fastener(nut, [rod / 2, 9, dz], 'y', 1.75)
    cyl(screw, 12, 8, [0, 13, 0], gray)
    for (const dy of [8.5, 17.5]) cyl(screw, 13, 1, [0, dy, 0], alloy)
  }
  const floor = part(
    parent,
    'core-drive-z-belt',
    'Z 轴电机与底部同步带',
    '同步带绕过三枚丝杆带轮及张紧轮，底部走向为近似。',
    [0, 13, 0],
    [0, -101, 0]
  )
  box(floor, [42, 23, 42], [-63, 2, -138], coat, 2)
  cyl(floor, 8, 9, [-63, 1, -138], alloy)
  const path = [
    [-167, 111],
    [-167, -122],
    [-63, -147],
    [0, -165],
    [167, -125],
    [167, 111],
    [155, 123],
    [-155, 123],
    [-167, 111],
  ]
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1],
      [u, v] = path[i]
    box(floor, [Math.hypot(u - x, v - z), 7, 1.6], [(x + u) / 2, 0, (v + z) / 2], black).rotation.y = -Math.atan2(
      v - z,
      u - x
    )
  }
  for (const x of [-157, 157]) cyl(floor, 10, 8, [x, 0, -119], gray)
  return (z: number) => {
    slide.position.y = l.bedY - z
    for (const s of spin) s.rotation.y = (z * Math.PI) / 4
  }
}

function fan(parent: T.Group, r: number, x: number, y: number, z: number) {
  const rotor = group(parent, [x, y, z])
  cyl(rotor, 0.95 * r, 2, [0, 0, 0], ink, 'z', 36)
  cyl(rotor, r * 0.36, 9, [0, 0, 2], black, 'z')
  for (let i = 0; i < 13; i++) {
    const a = (Math.PI * 2 * i) / 13
    const fin = box(rotor, [0.56 * r, 0.09 * r, 5], [0.64 * r * Math.cos(a), 0.64 * r * Math.sin(a), 2.5], coat, 0.55)
    fin.rotation.set(0.32, -0.17, a + 0.37)
  }
  return rotor
}
function air(parent: T.Group, l: Layout) {
  const rotors: T.Group[] = []
  if (!l.open) {
    const rear = part(
      parent,
      'core-filter',
      '排气与滤芯',
      '后部风扇和过滤件分层放置，滤材用折叠片表示。',
      [93, 180, -161],
      [83, 8, -112]
    )
    box(rear, [107, 192, 12], [0, 0, 0], black, 3)
    box(rear, [78, 133, 15], [0, 6, 9], ink, 3)
    for (let j = -7; j <= 7; j++) box(rear, [2.2, 126, 4], [4.75 * j, 6, 18], gray, 0.63)
    const rotor = fan(rear, 43, 0, -11, -10)
    rotor.rotation.y = Math.PI
    rotors.push(rotor)
    if (l.id === 'x1e') {
      const grille = part(
        rear,
        'core-filter-grille',
        '过滤器盖板',
        '舱内右后方盖板带取放拉手。',
        [0, 10, 22],
        [-38, 8, 51]
      )
      box(grille, [91, 142, 2], [0, 0, 0], coat, 1.4)
      cyl(grille, 10, 5, [-45, 0, 2], gray, 'z')
      const grilleHoles = new T.InstancedMesh(new T.CircleGeometry(1.21, 8), ink, 24 * 38)
      const transform = new T.Matrix4()
      for (let i = 0; i < 24; i++)
        for (let j = 0; j < 38; j++) {
          grilleHoles.setMatrixAt(i * 38 + j, transform.makeTranslation((i - 11.5) * 3.5, (j - 18.5) * 3.5, 1.04))
        }
      grille.add(grilleHoles)
      const heater = part(
        parent,
        'core-chamber-heater',
        '右侧腔体加热模块',
        '右侧壁竖直风道，上部风机送风，下部导流。按拆机图片估计风口位置。',
        [169, 155, -29],
        [105, 0, 15]
      )
      heater.rotation.y = -Math.PI / 2
      box(heater, [123, 218, 20], [0, 0, 0], black, 3.2)
      cyl(heater, 50, 11, [0, 49, 10], ink, 'z')
      rotors.push(fan(heater, 44, 0, 49, 13))
      const lid = part(
        heater,
        'core-chamber-heater-lid',
        '风机和出风格栅',
        '拆开上盖可查看风轮和下部出风口。',
        [0, 0, 20],
        [-32, 0, 58]
      )
      box(lid, [122, 212, 2], [0, 0, 0], coat, 1.45)
      const holes = new T.InstancedMesh(new T.CircleGeometry(1.55, 8), ink, 23 * 19)
      for (let i = 0; i < 23; i++)
        for (let j = 0; j < 19; j++)
          holes.setMatrixAt(i * 19 + j, transform.makeTranslation((i - 11) * 4.25, (j - 9) * 4.3 + 49, 1.1))
      lid.add(holes)
      box(lid, [101, 29, 2], [0, -72, 1.8], ink, 0.51)
      for (let j = -8; j <= 8; j++) box(lid, [1.4, 26, 3], [j * 5.7, -72, 3], gray, 0.43)
      label(lid, '⚠', [-36, -43, 1.12], 11, 10, '#ffbb37')
      for (const s of sides) for (const t of sides) fastener(lid, [s * 55, t * 96, 1.16], 'z', 1.85)
      const board = part(
        heater,
        'core-chamber-controller',
        '腔温控制板',
        '供电端子、信号插座与驱动电路为布局示意。',
        [0, -31, -13],
        [0, -52, -45]
      )
      board.rotation.y = Math.PI
      box(board, [58, 41, 2], [0, 0, 0], carbon, 0.6)
      for (const x of [-20, 0, 20]) {
        box(board, [11, 7, 9], [x, -14, 5], yellow, 0.6)
        cyl(board, 3.1, 8, [x, 3, 5], steel, 'z')
        box(board, [12, 6, 4], [x, 15, 3], pearl, 0.52)
      }
    } else if (l.heated) {
      const heat = part(
        rear,
        'core-chamber-heater',
        '腔体加热模块',
        '风道末端的换热片和风门为分区示意。',
        [0, 87, 0],
        [0, 57, -37]
      )
      box(heat, [95, 29, 21], [0, 0, 0], ink, 1.2)
      for (let j = -14; j <= 14; j++) box(heat, [1.4, 23, 18], [j * 3, 0, 4], alloy)
      label(heat, '⚠', [0, 0, 13.1], 15, 13, '#fac446')
    }
    const duct = part(
      parent,
      'core-aux',
      '辅助冷却风道',
      l.second ? '独立进气、导风口与空气切换挡板。' : '左侧离心风机通过上部扁平出口横吹打印区域。',
      [-165, 193, 3],
      [-116, 28, 0]
    )
    duct.rotation.y = Math.PI / 2
    box(duct, [124, 145, 18], [0, -22, 0], black, 4)
    cyl(duct, 55, 13, [0, -29, 9], coat, 'z', 48)
    rotors.push(fan(duct, 50, 0, -29, 16))
    box(duct, [139, 51, 28], [0, 61, 2], coat, 4)
    box(duct, [136, 18, 10], [0, 78, 15], ink, 1)
    for (const y of [72, 78, 84]) box(duct, [134, 1.5, 6], [0, y, 19], gray, 0.55)
    if (l.second) {
      const inlet = part(
        parent,
        'core-air-inlet',
        '气流切换单元',
        '侧面提手处进气，上方导风板改变气流方向。',
        [172, 145, -26],
        [83, 0, 0]
      )
      box(inlet, [17, 230, 105], [0, 0, 0], black, 3)
      for (let i = -9; i <= 9; i++) box(inlet, [9, 1.7, 84], [-8, 55 + i * 3.6, 0], gray, 0.33)
    }
  }
  const beam = part(parent, 'core-led', '舱内照明', '灯带沿左侧上框架布置。', [-174, l.bedY - 22, -9], [-54, 24, 0])
  box(beam, [11, 17, 205], [0, 0, 0], black, 1.1)
  box(
    beam,
    [3, 11, 194],
    [5.5, 0, 0],
    new T.MeshStandardMaterial({ color: '#f1f6ff', emissive: '#e2edff', emissiveIntensity: 1.8 }),
    0.8
  )
  const camera = part(
    parent,
    'core-camera',
    '舱内摄像头',
    '前方左上角的摄像头朝向打印床。',
    [-160, l.bedY + 25, 155],
    [-58, 0, 49]
  )
  camera.rotation.set(-0.34, -0.65, 0)
  box(camera, [26, 23, 14], [0, 0, 0], coat, 1.7)
  cyl(camera, 8, 6, [0, 0, -9], black, 'z')
  cyl(camera, 5.5, 2, [0, 0, -12], mat(0x21304a, 0.51, 0.13), 'z')
  cyl(camera, 1, 0.5, [8, 7, -7.2], mat(0x5eec98), 'z')
  return (f: Frame) => {
    for (const r of rotors) r.rotation.z = f.time * 36 * f.fan
  }
}

function control(parent: T.Group, l: Layout) {
  const module = part(
    parent,
    'core-electronics',
    '电控与电源组件',
    '背板下方的电控模块分区示意，电子元件及线路排列经过简化。',
    [0, 0, -l.front + 16],
    [0, -30, -94]
  )
  const psu = part(module, 'core-psu', '金属壳电源', '散热孔、低压输出端子和外接线束。', [77, 80, 0], [90, -45, -41])
  box(psu, [146, 87, 20], [0, 0, 0], alloy, 1.3)
  for (let i = 0; i < 14; i++) box(psu, [3.3, 53, 1], [-61 + 6 * i, 6, -10.1], coat, 0.4)
  for (let i = 0; i < 8; i++) box(psu, [6, 9, 4], [-49 + 9 * i, -31, -11], black, 0.4)
  const main = part(module, 'core-board', '运动主板', '驱动芯片、连接器及散热片。', [-122, 150, -2], [-68, 0, -42])
  box(main, [71, 197, 1.8], [0, 0, 0], mat('#1f4a42'), 0.5)
  for (let i = 0; i < 6; i++) {
    box(main, [31, 14, 4], [-7, 73 - i * 25, -3], black, 1)
    box(main, [11, 16, 8], [24, 73 - i * 25, -5], pearl, 0.8)
    for (let j = -3; j <= 3; j++) box(main, [1.4, 13, 5], [-7 + 3.7 * j, 73 - i * 25, -7], alloy)
  }
  for (const s of sides) for (const a of sides) fastener(main, [s * 29, 91 * a, -1.1], 'z', 2, true)
  for (const s of sides)
    tube(
      module,
      [
        [-132, 51, -3],
        [-123, 31, -5],
        [15, 32, -1],
        [35, 49, -8],
      ],
      2.2,
      s > 0 ? '#ad5044' : wire
    ).position.y = s * 2.5
  return module
}

// Front-to-back tube on a spring clip on the first generation. The newer
// moulded insert has several contact ridges. Only the contact surface moves.
function wipingInsert(parent: T.Group, second: boolean, wide = false) {
  const leaf = group(parent)
  leaf.name = 'wiper-contact'
  if (second) {
    const n = wide ? 7 : 3
    box(leaf, [n * 3.6 + 3.2, 2, 10.8], [0, -1.4, 0], gray, 0.6)
    for (let i = -n; i <= n; i++)
      for (let j = -2; j <= 2; j++) cyl(leaf, 0.68, 1.7, [i * 1.8, 0.14, j * 1.9], carbon, 'y', 8)
  } else {
    box(leaf, [5.5, 0.72, 17], [0, -3.8, -0.6], steel, 0.28)
    for (const s of sides) box(leaf, [5.3, 3, 0.68], [0, -2.5, s * 7], steel, 0.24)
    cyl(leaf, 1.28, 15.4, [0, -1.42, 0], alloy, 'z')
    cyl(leaf, 2.3, 13, [0, -1.42, 0], pearl, 'z')
    box(parent, [10, 0.7, 14], [5, -1.4, 0], alloy, 0.24)
    fastener(parent, [6, -1.04, 0], 'y', 1.86)
  }
  return (f: Frame, centerX: number) => {
    const x = f.x - centerX
    const contact =
      (1 - T.MathUtils.smoothstep(Math.abs(f.y - 137), 3, 5.4)) *
      (1 - T.MathUtils.smoothstep(Math.abs(x), second ? (wide ? 11.6 : 4.5) : 0, second ? (wide ? 14.5 : 7.1) : 2.7))
    leaf.position.y = -(second ? 0.99 : 0.89) * contact
    leaf.rotation.z = second ? 0 : -0.084 * contact * x
  }
}

function waste(parent: T.Group, l: Layout) {
  const chute = part(
    parent,
    'core-chute',
    '排废口与刮嘴组件',
    '热端在后侧排料。横向擦嘴后，废料经倾斜滑道排出机背。',
    [-58, l.bedY, -137],
    [0, 35, -92]
  )
  const h = l.bedY - l.h * 0.5
  for (const s of sides) {
    box(chute, [2.7, h + 32, 38], [s * 22, -h * 0.5 - 22, -17], coat, 1.2)
    box(chute, [3.1, 9, 25], [s * 18, -7, -7], black, 0.85)
  }
  box(chute, [43, h + 32, 2.6], [0, -h * 0.5 - 22, 2.3], black, 0.8)
  box(chute, [46, h - 11, 2.6], [0, -h * 0.5 - 4, -34], black, 0.8)
  box(chute, [45, 4, 55], [0, -h - 34, -19], gray, 0.6).rotation.x = -0.65
  const flap = group(chute, [0, -8, -18])
  flap.name = 'core-chute-tray'
  box(flap, [33, 2, 18], [0, 0, 9], alloy, 0.38)
  cyl(flap, 1.7, 39, [0, 0, 0], steel, 'x')
  box(flap, [3, 18, 4], [16, 7, 0], ink, 0.55)
  const face = group(chute)
  face.name = 'core-chute-face'
  box(face, [40, 18, 3], [0, -13.2, 4.7], coat, 1)
  box(face, [23, 13, 1.4], [-5, -11.7, 6.5], l.second ? gray : alloy, 0.7)
  if (l.id === 'p2s') {
    // The moving lip and the internal waste tray are separate. The lip
    // travels to the right during the short leftward strokes of the head.
    box(face, [14, 3.6, 2], [-9.5, -4.7, 6.18], gray, 0.48)
    box(face, [12, 1.7, 5.5], [-10.6, -3.62, 3.68], steel, 0.32)
    box(face, [9, 5.7, 1.44], [-12, -4.8, 1.34], black, 0.36)
    for (const s of sides) box(chute, [2.8, 12, 3.8], [s * 22.8, -11, 4.64], black, 0.61)
  }
  for (const s of sides) {
    cyl(chute, 2.8, 4.1, [s * 19.5, -8, -18], ink, 'x')
    box(chute, [3, 10, 6], [s * 19.7, -6.8, -0.7], gray, 0.75)
  }
  const rocker = group(chute, [-19.3, -8, -18])
  box(rocker, [2.8, 13, 3.8], [0, 5.3, 0], black, 0.78)
  cyl(rocker, 2.75, 3.9, [0, 11.8, 0], carbon, 'x')
  cyl(rocker, 1.1, 4.4, [0, 11.8, 0], steel, 'x')
  // The warning panel is just to the left of the chute on the real cabinet.
  box(chute, [25, 24, 8], [-40, 10, -31], black, 1.05)
  label(chute, '⚠', [-40, 11, -26.8], 13, 13, '#ffbd32')
  label(chute, 'CAUTION', [-40, 4.4, -26.8], 12.6, 2.3, '#dddde1')
  const brush = part(
    chute,
    'core-wiper',
    '喷嘴擦拭件',
    l.second ? '弹性擦拭垫与刮板。' : '金属弹片固定短擦嘴套管。',
    [25, 0, 0],
    [41, 22, -16]
  )
  box(brush, [18, 10, 17], [0, -6, -1], black, 0.65)
  const wipe = wipingInsert(brush, l.second)
  let wipeRight: ReturnType<typeof wipingInsert> | undefined
  const cut = part(
    parent,
    'core-cutter-stop',
    '切料挡块',
    '工具头靠近挡块时，拨杆驱动内部切刀。',
    l.dual ? [-20, l.bedY + 55, -177] : [-170, l.bedY + 48, 131],
    [-54, 33, -35]
  )
  box(cut, l.dual ? [22, 14, 12] : [15, 18, 24], [0, 0, 0], black, 2)
  if (l.dual) cyl(cut, 3.6, 3.4, [0, 0, 6.7], alloy, 'z')
  else cyl(cut, 3.5, 9, [6, 0, 0], alloy, 'x')
  if (l.dual) {
    const stop = part(
      parent,
      'core-switch-stop',
      '换嘴拨块',
      '后侧拨块与右侧擦拭垫分别独立。位置按实拍横向运动推定。',
      [7, l.bedY + 36, -181],
      [35, 22, -56]
    )
    box(stop, [18, 19, 15], [0, 0, 0], coat, 1.7)
    cyl(stop, 3.5, 10, [0, 0, 10], steel, 'z')
    cyl(stop, 3.55, 3, [0, 0, 14.5], yellow, 'z')
    const station = part(
      parent,
      'core-switch-wiper',
      '双喷嘴擦拭垫',
      '同一擦拭位置分别对准左、右喷嘴，滑车两段往返的中心随之错开。',
      [50, l.bedY, -137],
      [65, 54, -48]
    )
    box(station, [37, 9, 18], [0, -7.2, -2], coat, 1.4)
    box(station, [37, 13, 14], [0, -12, -17], black, 1.9)
    for (const s of sides) fastener(station, [s * 15.8, -2.7, -2], 'y', 1.85)
    wipeRight = wipingInsert(station, true, true)
  }
  return (f: Frame) => {
    const overChute = T.MathUtils.smoothstep(f.y, 129, 136) * (1 - T.MathUtils.smoothstep(Math.abs(f.x + 58), 3, 19))
    const jog = l.id === 'p2s' && f.phase === 'jog'
    face.position.x = jog ? 2.3 * T.MathUtils.clamp((-58 - f.x) / 3.3, 0, 1) : 0
    const hold = f.phase === 'purge' || f.phase === 'load' || f.phase === 'travel'
    const release = f.phase === 'eject' && f.speed === 0 ? T.MathUtils.smoothstep(f.ratio, 0.12, 0.71) : 1
    flap.rotation.x = jog ? 0 : 1.18 * (hold ? 1 - overChute : release)
    rocker.rotation.x = -0.38 * flap.rotation.x
    wipe(f, -33)
    wipeRight?.(f, 50)
  }
}

export function platform(root: T.Group, l: Layout) {
  const support = part(root, 'core-drive', 'Z 轴升降系统', '三点支承的升降床和底部传动。', [0, 0, 0], [0, 0, 0])
  const slide = bedAssembly(root, l),
    lift = zDrive(support, slide, l)
  const shell = group(root),
    cool = air(shell, l),
    power = control(shell, l)
  const cover = part(
    shell,
    'core-back-inner',
    '后腔内衬',
    '内衬留出后丝杆和清料滑道的工作区域。',
    [0, l.bedY / 2, -171],
    [0, 0, -74]
  )
  for (const [x, width] of [
    [90, 153],
    [-126, 80],
    [-23, 18],
  ])
    box(cover, [width, l.bedY - 73, 4], [x, 0, 0], coat, 1.4)
  box(cover, [52, l.h * 0.5 - 121, 4], [-58, (l.h * 0.5 - 121 - l.bedY) / 2 + 37, 0], coat, 1.1)
  box(cover, [26, l.bedY - 73, 4], [0, 0, 0], ink, 0.44)
  for (const s of sides) box(cover, [9, l.bedY - 68, 8], [s * 160, 0, 5], black, 1.2)
  if (l.open) {
    box(shell, [9, 25, 347], [-180, l.bedY - 22, 0], coat, 1.1)
    box(shell, [9, 25, 347], [180, l.bedY - 22, 0], coat, 1.1)
  }
  const purge = waste(root, l)
  return (f: Frame, lens: string) => {
    lift(f.z)
    cool(f)
    purge(f)
    shell.visible = !inspection.has(lens) || ['bed', 'waste', 'switcher'].includes(lens)
    power.visible = shell.visible
  }
}
