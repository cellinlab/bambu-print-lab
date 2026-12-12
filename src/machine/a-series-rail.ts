import * as T from 'three'
import { box, cyl, fastener, group, label, mat, part } from './kit'
import { driveLoop, edge, frame, glass, rail, rubber, shade, shell, slab, steel, trim, vents } from './chassis-detail'
import { makeWiper } from './wiper'
import { wasteX as a1Waste } from '../sim/motion'
import type { ALayout } from './a-series-layout'

const brass = mat(0xb6985a, 0.68, 0.32)
const satin = mat(0xcbccd0, 0.44, 0.36)

// Four-start, 8 mm lead visual approximation. Rings share vertices so the
// threads can run the entire stroke without a draw call for each revolution.
function screwDrive(parent: T.Group, span: number) {
  const rotor = group(parent)
  const xyz: number[] = [],
    indices: number[] = []
  const profile = [
    [0, 3.15],
    [0.5, 4],
    [1, 4],
    [1.5, 3.15],
  ]
  const count = 18
  for (let k = 0; k < span * 2 - 16; k++) {
    const [dy, r] = profile[k % 4]
    for (let i = 0; i <= count; i++) {
      const a = (i * 2 * Math.PI) / count
      xyz.push(r * Math.cos(a), Math.floor(k / 4) * 2 + dy + (i * 8) / count, -r * Math.sin(a))
      const n = xyz.length / 3 - 1
      if (k && i) indices.push(n - count - 2, n - count - 1, n - 1, n - count - 1, n, n - 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.computeVertexNormals()
  const mesh = new T.Mesh(geometry, rail)
  mesh.castShadow = mesh.receiveShadow = true
  rotor.add(mesh)
  for (const y of [1, span - 1]) {
    cyl(parent, 6.6, 6, [0, y, 0], edge)
    cyl(parent, 5.35, 7, [0, y, 0], steel)
  }
  return rotor
}

function crossMember(parent: T.Group, s: number) {
  // The two braces on the A2L run backwards in Z, never out to the sides.
  const gusset = part(
    parent,
    'rear-brace-' + (s > 0 ? 'r' : 'l'),
    (s > 0 ? '右' : '左') + '侧后斜撑',
    '下部撑脚与立柱背面形成三角支撑，横梁升降时保持固定。',
    [0, 0, 0],
    [s * 46, 0, -82]
  )
  slab(gusset, 44, 132, 43, 9, 3, [0, 25, -70], trim)
  const diagonal = group(gusset, [0, 187, -69])
  diagonal.rotation.x = Math.atan2(102, 300)
  box(diagonal, [35, 324, 25], [0, 0, 0], trim, 8)
  for (const y of [-149, 149]) {
    cyl(diagonal, 12, 34, [0, y, 0], trim, 'x')
    box(diagonal, [21, 45, 2], [0, y > 0 ? 143 : -143, -12.4], edge, 1)
    for (const k of [-9, 9]) fastener(diagonal, [0, y > 0 ? 143 + k : -143 + k, -13.6], 'z', 4.2, true)
  }
}

function lift(root: T.Group, beam: T.Group, q: ALayout) {
  const gantry = part(
    root,
    'gantry',
    q.mini ? '单臂升降架' : '加固龙门架',
    q.mini ? '右侧立柱承担横梁弯矩，前侧的直线导轨约束滑块。' : '顶部横梁连接左右立柱，背面两根斜撑落在底座两侧。',
    [0, 0, 0],
    [0, 0, -112]
  )
  const shafts: T.Group[] = []
  if (!q.mini) {
    const bridge = part(
      gantry,
      'bridge',
      '上横梁',
      '连接两侧型材，端部盖板与两侧立柱对齐。',
      [0, q.top - 10, -80],
      [0, 70, 0]
    )
    box(bridge, [356, 19.8, 36], [0, 0, 0], frame, 3)
    for (const s of [-1, 1]) for (const z of [-8, 8]) fastener(bridge, [s * 166, 9.8, z], 'y', 2.3)
    box(gantry, [371, 6, 42], [0, 10, -80], steel, 1.5)
  }
  for (const s of q.mini ? [1] : [-1, 1]) {
    const suffix = s < 0 ? 'left' : 'right',
      side = s < 0 ? '左' : '右',
      col = s * q.column
    const height = q.top - 20 - q.baseTop,
      z = q.mini ? -89 : -80
    const column = part(
      gantry,
      'tower-' + suffix,
      side + '侧 Z 轴立柱',
      q.mini ? '正面钢轨固定在单柱上，侧槽容纳丝杆。' : '立柱内侧预留螺母和滑座的升降槽。',
      [col, 0, z],
      [65 * s, 0, 0]
    )
    const stock = group(column, [0, q.baseTop + height / 2, 0])
    // Side slot is open to the drive nut. The mini has its slot facing out.
    const sign = q.mini ? 1 : -s
    slab(stock, 31, 38, height, 5, 0.7, [-8.5 * sign, 0, 0], frame)
    for (const dir of [-1, 1]) {
      box(stock, [21, height, 12], [13.5 * sign, 0, dir * 13], frame, 2.7)
      box(stock, [15, height, 1], [16 * sign, 0, dir * 7.1], steel, 0.44)
    }
    box(stock, [1, height, 14], [7 * sign, 0, 0], edge)
    if (q.mini) {
      const vertical = part(
        column,
        'z-guide',
        'Z 轴直线导轨',
        '导轨与丝杆分开布置，直接限制悬臂滑座的侧向位移。',
        [0, 196, 22.5],
        [0, 0, 42]
      )
      box(vertical, [15, 288, 7], [0, 0, 0], steel, 0.65)
      for (const side of [-1, 1]) box(vertical, [0.9, 288, 1.2], [side * 7.5, 0, 1], rail, 0.3)
      for (let y = -128; y <= 136; y += 40) fastener(vertical, [0, y, 3.5], 'z', 2.95, false, 10, true)
    } else {
      slab(column, 52, 50, q.baseTop, 9, 2.3, [0, q.baseTop / 2 + 2, 0], trim)
      for (const k of [-9, 9]) {
        box(column, [0.5, 33, 3.6], [26 * s, 33, k], shade, 0.22)
        box(column, [0.6, 30, 2.5], [26.2 * s, 32, k], steel, 0.24)
      }
      crossMember(column, s)
    }
    const cap = part(
      column,
      'cap-' + suffix,
      side + '侧顶盖',
      '上端轴承与塑料防尘盖。',
      [0, q.top - 10, 0],
      [s * 11, 51, 0]
    )
    slab(cap, 48.5, 38.5, 20, 6, 2.5, [0, 0, 0], trim)
    if (q.mini) {
      box(cap, [15, 11, 6], [0, -4, 21], trim, 1)
      fastener(cap, [0, -4, 24], 'z', 2.9)
    } else for (const dx of [-11, 11]) fastener(cap, [dx, 10, -6], 'y', 2.2)
    const rod = part(
      column,
      'lead-' + suffix,
      side + '侧 Z 轴丝杆',
      '丝杆驱动螺母升降。模拟采用 8 mm 导程。',
      [16 * sign, q.baseTop, 0],
      [29 * sign, 18, 28]
    )
    shafts.push(screwDrive(rod, height))
    const slider = part(
      beam,
      'x-carriage-' + suffix,
      side + '侧升降滑座',
      '包围直线导向面的滑块与铜螺母随横梁一起升降。',
      [col, 48, z],
      [s * 12, 52, -19]
    )
    const offset = q.mini ? 0 : sign * 31
    if (q.mini) {
      box(slider, [37, 57, 12], [0, 0, 29], frame, 2.1)
      box(slider, [16, 54, 31], [31, 0, 13], rail, 2.2)
      box(slider, [18, 48, 9], [19, 0, 29], frame, 1)
      for (const x of [-13, 13]) for (const y of [-18, 18]) fastener(slider, [x, y, 35], 'z', 2.7)
    } else {
      box(slider, [14, 30, 37], [offset, 0, 7], steel, 1.6)
      box(slider, [28, 29, 3], [offset, 0, 24], frame, 0.9)
      for (const y of [-8, 8]) fastener(slider, [offset, y, -11.5], 'z', 2.4, true)
    }
    box(slider, [18, 24, 10], [sign * 24, 0, 0], edge, 1.2)
    cyl(slider, 6.4, 28, [sign * 16, 0, 0], brass)
    for (const dy of [-13, 13]) cyl(slider, 7.1, 2, [sign * 16, dy, 0], brass)
  }
  return (printZ: number) => {
    for (const rod of shafts) rod.rotation.y = (-printZ * Math.PI) / 4
  }
}

function railAndBelt(beam: T.Group, q: ALayout) {
  const support = part(
    beam,
    'x-rail',
    q.mini ? '悬臂横梁' : 'X 轴横梁',
    q.mini ? '由右侧单根立柱带动，左端悬空承载甩料器。' : '横梁水平跨过两侧 Z 滑座。前面安装直线导轨，背面容纳同步带。',
    [0, 48, -43],
    [0, 55, 51]
  )
  const left = q.beamLeft + 15,
    right = q.motor - q.motorWidth / 2 + 8
  const span = right - left,
    mid = (right + left) / 2
  box(support, [span, 26, 18], [mid, 0, -3], frame, 1.1)
  for (const s of [-1, 1]) {
    box(support, [span, 3.9, 6], [mid, s * 10.3, 6], frame, 0.7)
    box(support, [span, 1.1, 4], [mid, s * 8.2, 7], steel, 0.36)
  }
  const guide = part(support, 'x-guide', '直线钢轨', '滚动滑块沿钢轨两侧的滚道平移。', [mid, 0, 9], [0, 0, 23])
  box(guide, [span, 12, 6], [0, 0, 0], rail, 0.65)
  for (const y of [-5.9, 5.9]) box(guide, [span, 1, 1.4], [0, y, 2.1], steel, 0.25)
  // The exposed front row spans ten positions on the cantilever and
  // eighteen plus the terminal mounting hole on the longer A2L beam.
  const holes = q.mini ? 10 : 19
  for (let i = 0; i < holes; i++) fastener(guide, [(i - (holes - 1) / 2) * 25, 0, 3], 'z', 2.9, false, 6, true)
  const belt = part(
    support,
    'x-belt',
    'X 轴同步带',
    '主动轮与左端惰轮联动，齿面位移跟随工具头。',
    [0, 0, -3],
    [0, 41, 0]
  )
  const move = driveLoop(belt, 'x', left - 4, q.motor, 12.5)
  const cap = part(
    support,
    'x-left',
    '惰轮端盖',
    '下方的安装槽固定甩料器支撑件。',
    [q.beamLeft + 10, 0, 0],
    [-37, 0, 0]
  )
  box(cap, [20, 29, 24], [0, 0, 0], trim, 3)
  box(cap, [17, 14, 5], [10, 0, 10], steel, 1.2)
  fastener(cap, [13, 0, 12.5], 'z', 2.82)
  label(cap, '▦', [-10.15, 0, 0], 9, 9, '#464750').rotation.y = -Math.PI / 2
  const wiper = makeWiper(group(support, [q.wasteX - a1Waste, 0, 0]))
  const mountX = q.wasteX - 30
  box(cap, [15, 6, 18], [mountX - cap.position.x, -15, 0], trim, 1.3)
  return { move, wiper }
}

function motorAndCamera(beam: T.Group, q: ALayout) {
  const motor = part(beam, 'x-motor', 'X 轴驱动', '右端电机通过主动带轮牵引滑座。', [q.motor, 49, -54], [92, 50, 45])
  const rotor = group(motor, [q.mini ? 11 : 0, 0, -7])
  box(rotor, [39, 39, 36], [0, 0, 0], edge, 2.2)
  for (const s of [-1, 1]) {
    box(rotor, [41, 41, 4], [0, 0, s * 18], rail, 2.8)
    for (const dx of [-15, 15]) for (const dy of [-15, 15]) fastener(rotor, [dx, dy, s * 20], 'z', 2.3, s < 0)
  }
  cyl(rotor, 11, 6, [0, 0, 21], trim, 'z')
  cyl(rotor, 3, 14, [0, 0, 28], steel, 'z')
  // Front inspection opening on the mini exposes the drive pulley.
  cyl(rotor, 9.7, 12.2, [0, 0, 30], edge, 'z')
  for (const z of [24, 36]) cyl(rotor, 11.38, 1.1, [0, 0, z], rail, 'z')
  cyl(rotor, 4.4, 2.8, [0, 0, 36], steel, 'z')
  const shellGroup = part(
    motor,
    'x-motor-shell',
    '电机护罩',
    '上方为工具头线缆接口与切料挡块，底部带摄像头。',
    [0, 0, 0],
    [66, 0, 0]
  )
  const w = q.motorWidth
  for (const s of [-1, 1]) {
    box(shellGroup, [w, 3.6, 94], [0, s * 25.2, -2], shell, 1.6)
    box(shellGroup, [3.25, 52, 93], [s * (w / 2 - 1.63), 0, -2], shell, 1.52)
    for (const side of [-1, 1]) cyl(shellGroup, 2.45, 36, [s * (w / 2 - 5.2), side * 21, 25], shell, 'z')
  }
  slab(shellGroup, w, 54, 4.1, 4.25, 1.5, [0, 0, -49], shell, false)
  const faceplate = part(
    shellGroup,
    'motor-lid',
    '电机前盖',
    '拆下前盖后可见同步轮和线束。外侧的机型标记随盖板一起打开。',
    [0, 0, 0],
    [18, 0, 42]
  )
  slab(faceplate, w, 54, 3.6, 4.1, 1.25, [0, 0, 45.2], shell, false)
  label(faceplate, 'Bambu', [-w / 2 + 12, 17, 47.03], 17, 4.5, '#464851')
  label(faceplate, 'Lab', [-w / 2 + 8.5, 13.8, 47.03], 10, 4.5, '#464851')
  if (q.mini) {
    label(faceplate, 'A1', [9, 15, 47.1], 17, 10, '#45484d')
    label(faceplate, 'mini', [22, 14, 47.1], 9, 4.1, '#45484d')
    const inlet = group(shellGroup, [33, 9, 19])
    inlet.rotation.z = 0.2
    box(inlet, [12, 20, 15], [0, 0, 0], trim, 2.9)
    for (const z of [-3.5, 3.5]) cyl(inlet, 3.55, 2, [0, 10, z], rubber)
    fastener(inlet, [0, 1, 7.5], 'z', 2.4)
  } else label(faceplate, 'A2L', [-3, 7, 47.1], 32, 10, '#444750')
  label(faceplate, 'Caution', [-w / 2 + 9, -18, 47.1], 10, 2.3)
  label(faceplate, 'Keep Hands Clear', [-w / 2 + 14.8, -20.4, 47.1], 22, 2.3)
  vents(shellGroup, [q.mini ? 7 : 0, 27.14, -22], 8, 10, 3.6).rotation.x = -Math.PI / 2
  // At full cut the tip of the lever sits exactly 30 mm right of nozzle centre.
  const stop = part(
    shellGroup,
    'cut-stop',
    '切料触发臂',
    '切料杆接触圆柱底侧，随工具头右移再压入 3 mm。',
    [q.cutX + 30 - q.motor, 37, 60],
    [0, 53, 17]
  )
  const dx = q.mini ? 21 : 33
  cyl(stop, 5, dx, [dx / 2, 0, 0], shell, 'x')
  cyl(stop, 4.6, 1, [dx + 0.1, 0, 0], edge, 'x')
  box(stop, [11, 6, 34], [dx - 5, 0, -17], shell, 2.1)
  box(stop, [12, 25, 13], [dx, -9, -27], trim, 1.5).rotation.z = 0.55
  const camera = part(motor, 'camera', '摄像头', '固定在右端电机下方，随横梁上升。', [-9, -26, 32], [0, -54, 22])
  const pivot = group(camera)
  pivot.rotation.z = 0.43
  box(pivot, [25, 13, 26], [0, 0, 0], trim, 2.7)
  cyl(pivot, 6.4, 4, [-13, 0, 0], rubber, 'x')
  cyl(pivot, 4.6, 4, [-14, 0, 0], glass, 'x')
  cyl(pivot, 2.6, 1, [-16, 0, 0], mat(0x294f68, 0.63, 0.14), 'x')
  const port = group(shellGroup, [q.mini ? 15 : 0, -17, -51])
  for (let i = 0; i < 4; i++) cyl(port, 7 - i * 0.55, 3, [0, 0, -i * 2.3], rubber, 'z')
  return port
}

export function createAxis(root: T.Group, q: ALayout) {
  const beam = group(root, [0, q.bedY, 0])
  const moveZ = lift(root, beam, q)
  const { move, wiper } = railAndBelt(beam, q)
  const port = motorAndCamera(beam, q)
  return { beam, port, moveZ, move, wiper }
}
