import * as T from 'three'
import { box, cyl, fastener, group, label, mat, part, tube } from './kit'
import {
  canvas,
  driveLoop,
  edge,
  frame,
  glass,
  rail,
  rubber,
  shade,
  shell,
  slab,
  steel,
  trim,
  vents,
} from './chassis-detail'
import type { ALayout } from './a-series-layout'

function screen(base: T.Group, q: ALayout) {
  const m = q.mini
  const display = part(
    base,
    'display',
    m ? '2.4 英寸触摸屏' : '3.5 英寸触摸屏',
    m ? '前缘斜面内嵌的触屏。显示温度与模拟进度。' : '右前方的触屏通过转轴支架展开。显示温度与模拟进度。',
    m ? [121, 29, 134] : [216, 89, 184],
    [86, 31, 65]
  )
  if (!m) {
    tube(
      display,
      [
        [-32, -55, 5],
        [-24, -48, 5],
        [-10, -31, 2],
        [0, -17, -2],
        [0, -8, -7],
      ],
      9,
      frame
    )
    cyl(display, 10, 20, [-32, -55, 5], frame, 'x')
    cyl(display, 8, 29, [0, -9, -8], trim, 'x')
    cyl(display, 4.6, 31, [0, -9, -8], rail, 'x')
  }
  const face = group(display)
  face.rotation.x = m ? -0.78 : -0.87
  const w = m ? 73 : 87,
    h = m ? 65 : 61
  slab(face, w, h, 8, 6, 1.8, [0, 0, 0], shell, false)
  const glassPart = part(
    face,
    'display-glass',
    '液晶面板',
    '黑色保护盖板、显示区与下方排线。界面按实拍近似绘制。',
    [0, 0, 4.2],
    [0, 0, 23]
  )
  slab(glassPart, w - 3, h - 3, 1.2, 5, 0.5, [0, 0, 0], glass, false)
  const fpc = part(face, 'lcd-fpc', '排线', '连接面板与控制板。', [0, 0, 3.8], [0, 0, 10])
  box(fpc, [18, 29, 0.44], [0, -6, 0], 0xb06d26, 0.16)
  for (let x = -8; x < 9; x++) box(fpc, [0.3, 24, 0.3], [x, -6, 0.2], 0xe5b973)
  box(fpc, [23, 5, 2], [0, 8, 0], rubber, 0.5)
  const { ctx, tex } = canvas(320, 240)
  const panel = new T.Mesh(
    new T.PlaneGeometry(m ? 48.77 : 71.1, m ? 36.58 : 53.3),
    new T.MeshBasicMaterial({ map: tex, toneMapped: false })
  )
  panel.position.set(0, m ? 4 : 0, 0.7)
  glassPart.add(panel)
  if (m) label(glassPart, 'Bambu Lab', [0, -21, 0.74], 30, 3.8, '#ccd2d6')
  let last = ''
  function draw(nozzle: number, bed: number, progress: number) {
    const status = [Math.round(nozzle), Math.round(bed), Math.floor(100 * progress)]
    if (last === status.join(',')) return
    last = status.join(',')
    ctx.fillStyle = '#171922'
    ctx.fillRect(0, 0, 320, 240)
    ctx.fillStyle = '#e9edf0'
    ctx.font = 'bold 15px Arial'
    ctx.textAlign = 'left'
    ctx.fillText(m ? 'A1 mini' : 'A2L', 8, 18)
    ctx.fillText('♨  ' + status[0] + '°C      ▱  ' + status[1] + '°C', 125, 18)
    for (let i = 0; i < 4; i++) ctx.fillRect(288 + 6 * i, 16 - 3 * i, 4, 3 + 3 * i)
    ctx.fillStyle = m ? '#30343a' : '#dce4eb'
    ctx.beginPath()
    ctx.roundRect(6, 32, 225, 116, 8)
    ctx.fill()
    ctx.fillStyle = m ? '#8adb9e' : '#298344'
    ctx.font = 'bold 34px Arial'
    ctx.fillText(status[2] + '%', 16, 94)
    ctx.font = 'bold 15px Arial'
    ctx.fillText(status[2] === 100 ? '打印完成' : progress > 0 ? '正在打印' : '就绪', 18, 62)
    ctx.fillRect(18, 121, Math.max(2, progress * 193), 6)
    for (const y of [98, 85, 72]) {
      ctx.beginPath()
      ctx.moveTo(135, y)
      ctx.lineTo(174, y - 19)
      ctx.lineTo(213, y)
      ctx.lineTo(174, y + 17)
      ctx.closePath()
      ctx.fillStyle = '#8eaf9f'
      ctx.fill()
      ctx.strokeStyle = '#3e6552'
      ctx.lineWidth = 3
      ctx.stroke()
    }
    ctx.fillStyle = '#eda15d'
    for (const x of [265, 275]) ctx.fillRect(x, 49, 4, 22)
    ctx.fillStyle = '#db5a5b'
    ctx.fillRect(261, 108, 22, 22)
    ctx.textAlign = 'center'
    ;['耗材', '控制', '设置', '助手'].forEach((title, i) => {
      ctx.fillStyle = i === 3 ? '#60cf72' : '#e9edf0'
      ctx.font = '27px Arial'
      ctx.fillText(['◎', '☷', '⚙', '▣'][i], 40 + i * 80, 191)
      ctx.font = '15px Arial'
      ctx.fillText(title, 40 + i * 80, 220)
    })
    tex.needsUpdate = true
  }
  return draw
}

function electronics(base: T.Group, q: ALayout) {
  const x = q.mini ? 108 : 94
  const board = part(base, 'control', '主控板', '板件与连接器示意，背面接口随底座拆出。', [x, 18, -66], [0, -48, 18])
  const w = q.mini ? 67 : 111
  box(board, [w, 1.8, 118], [0, 0, 0], mat(0x28544b, 0.18, 0.45), 0.65)
  for (const s of [-1, 1]) for (const r of [-1, 1]) fastener(board, [s * (w / 2 - 5), 1, r * 54], 'y', 2.15)
  for (const z of [-35, -4, 27]) {
    box(board, [22, 3, 22], [3, 2.3, z], edge, 0.6)
    for (const s of [-1, 1])
      for (let i = -7; i <= 7; i++) box(board, [4, 1, 0.5], [3 + s * 12, 1.3, z + i * 1.2], steel)
    for (const j of [-1, 1]) box(board, [8, 6, 13], [j * (w / 2 - 6), 4, z], shell, 0.9)
  }
  if (!q.mini) {
    const power = part(
      base,
      'power',
      '电源模组',
      '交流输入端与散热格栅朝向机背。结构为示意。',
      [-121, 26, -118],
      [-49, -61, -15]
    )
    box(power, [96, 37, 189], [0, 0, 0], steel, 3)
    vents(power, [0, 18.6, 0], 20, 35, 4.1).rotation.x = -Math.PI / 2
  }
}

function ioAndPower(base: T.Group, q: ALayout) {
  const side = q.mini
  const io = part(
    base,
    'io',
    side ? '侧面接口' : '后置接口',
    side ? '右侧双四针接口、存储卡槽及散热孔。' : '机背双四针接口、进线口和电源开关。',
    side ? [157.7, 27, 5] : [0, 33, q.rear],
    [side ? 47 : 0, 0, -59]
  )
  const face = group(io)
  face.rotation.y = side ? Math.PI / 2 : Math.PI
  const center = side ? 0 : -119
  if (side) slab(face, 59, 20, 1.4, 6, 0.35, [8, 0, 0], mat(0xe4e5e6), false)
  for (let i = 0; i < 2; i++) {
    const x = center + i * 16
    box(face, [11, 9, 1.4], [x, 0, 0.8], edge, 1)
    box(face, [9, 7, 1], [x, 0, 1.6], shade, 0.53)
    box(face, [5, 2, 1.6], [x, 4.35, 1], shade)
    for (const dx of [-2.2, 2.2])
      for (const dy of [-1.55, 1.55]) cyl(face, 0.55, 2.8, [x + dx, dy, 2], 0xd5b978, 'z', 8)
  }
  const link = group(io, side ? [3, 0, 0] : [-center, 0, -3])
  if (side) link.rotation.y = -Math.PI / 2
  link.name = 'ams-link'
  if (side) {
    box(face, [11, 2, 2], [-12, 2, 1], shade, 0.6)
    label(face, 'SD', [-12, -2, 1.1], 6, 3)
    vents(face, [-50, 0, 0.15], 14, 7, 3.4)
  } else {
    vents(face, [-17, 0, 0.26], 29, 9, 3.4)
    const card = part(
      base,
      'sd-reader',
      '存储卡槽',
      '前面右侧的 microSD 卡槽和上方的读写指示灯。',
      [138, 35, q.front],
      [0, -18, 46]
    )
    box(card, [14, 3.2, 2], [0, 0, 0], shade, 1)
    box(card, [7, 2, 1.8], [0, -1.7, 0], shade, 0.6)
    label(card, '▤', [0, 7, 0.22], 5.1, 5.1)
    box(card, [9, 0.6, 2], [0, 29, -18], 0x9bdae9, 0.26)
  }
  const power = part(
    base,
    'ac-port',
    '电源入口',
    '电源开关和插座位于机身后侧。',
    side ? [108, 27, q.rear] : [-121, 34, q.rear],
    [0, -5, -71]
  )
  const rear = group(power)
  rear.rotation.y = Math.PI
  slab(rear, 52, 26, 2.4, 2.5, 0.6, [0, 0, 0], edge, false)
  box(rear, [16, 21, 3], [-14, 0, 2], rubber, 1.7).rotation.x = 0.18
  label(rear, 'I', [-14, 5, 4.67], 2.9, 3, '#f1f2f3')
  label(rear, 'O', [-14, -4, 4.61], 3.5, 3.5, '#f1f2f3')
  box(rear, [24, 18, 1], [10, 0, 1.55], shade, 1.8)
  for (const [x, y] of [
    [3, -2],
    [10, 4],
    [17, -2],
  ])
    box(rear, [1.5, 4.2, 3.8], [x, y, 2], rail, 0.4)
  const heat = group(power, [side ? -58 : 46, -4, 0])
  for (let i = 0; i < 4; i++) cyl(heat, 8 - i * 0.53, 5, [0, 0, -4 * i], rubber, 'z')
  const harness = group(base, [side ? 151 : 225, side ? 13 : 37, side ? -95 : -132])
  for (let i = 0; i < 4; i++) cyl(harness, 7.7 - i * 0.6, 3, [2 * i, 0, 0], rubber, 'x')
  return { heat, harness }
}

function platform(base: T.Group, q: ALayout) {
  if (q.mini) {
    // Stepped plan with a narrow belt tunnel, cross-web, and the deeper
    // electronics housing. The front of the latter is raked for its screen.
    slab(base, 82, 315, 49, 8, 2, [0, 26.5, 0], shell)
    slab(base, 80, 313, 3, 7, 1, [0, 2, 0], edge)
    slab(base, 55, 230, 41, 6, 1.7, [61, 25, -11], shell)
    slab(base, 56, 228, 3, 6, 1, [61, 4, -11], trim)
    slab(base, 74, 267, 49, 7, 2, [121, 26.5, -24], shell)
    slab(base, 74, 309, 3, 6, 1, [121, 2.5, -0.5], edge)
    const wedge = new T.Shape()
    wedge.moveTo(103, 4)
    wedge.lineTo(154, 4)
    wedge.lineTo(108, 50)
    wedge.lineTo(103, 50)
    wedge.closePath()
    const geo = new T.ExtrudeGeometry(wedge, { depth: 71, bevelSize: 1, bevelThickness: 1, bevelSegments: 3 })
    geo.rotateY(-Math.PI / 2)
    const panel = new T.Mesh(geo, shell)
    panel.position.x = 156.5
    panel.castShadow = panel.receiveShadow = true
    base.add(panel)
    vents(base, [61, 45.65, 55], 8, 13, 3.25).rotation.x = -Math.PI / 2
    slab(base, 29, 286, 11, 5, 1.55, [0, 55.5, 2], shell)
    for (const x of [-26, 134]) for (const z of [-117, 93]) cyl(base, 10, 4, [x, 2, z], rubber)
  } else {
    slab(base, 350, 478, 16, 17, 3, [0, 13, -2], edge)
    slab(base, 380, q.front - q.rear, 46, 15, 4, [0, 41, (q.front + q.rear) / 2], shell)
    for (const s of [-1, 1]) {
      const port = vents(base, [190.2 * s, 41, 161 * s], 23, 8, 3.6)
      port.rotation.y = (s * Math.PI) / 2
      for (const z of [-197, 210]) {
        cyl(base, 14, 5, [154 * s, 2.5, z], rubber)
        cyl(base, 15, 5, [154 * s, 6, z], trim)
      }
    }
    const lid = part(base, 'y-cover', 'Y 轴上盖', '双导轨间的可拆面板。取下后可检查同步带。', [0, 63, -1], [0, 66, 115])
    slab(lid, 151, 462, 3.7, 4, 0.7, [0, 0, 0], mat(0xe8eaed))
    for (const s of [-1, 1]) fastener(lid, [65 * s, 1.92, -218], 'y', 2.3)
    const cap = part(base, 'z-motor-cover', 'Z 轴检修盖', '机背右侧独立小盖。', [122, 64, -212], [52, 32, -44])
    slab(cap, 49, 53, 1.7, 3, 0.28, [0, 0, 0], frame)
    for (const dx of [-17, 17]) fastener(cap, [dx, 1, 18], 'y', 1.8)
  }
}

function transmission(base: T.Group, q: ALayout) {
  const rails = part(
    base,
    'y-rail',
    'Y 轴导向组件',
    q.mini ? '狭窄的中央导向台支撑热床。' : '两条平行的导轨分列可拆上盖两边。',
    [0, q.baseTop, 0],
    [0, 18, -75]
  )
  const length = q.mini ? 276 : 466
  for (const s of [-1, 1]) {
    const x = q.rail * s
    box(rails, [q.mini ? 6 : 9, 7, length], [x, q.mini ? 5 : 2, 0], steel, 0.88)
    box(rails, [1.6, 3, length], [x + s * (q.mini ? 3 : 4.5), q.mini ? 5 : 2, 0], rail, 0.58)
    const count = q.mini ? 7 : 12
    for (let i = 0; i < count; i++)
      fastener(
        rails,
        [x, q.mini ? 8 : 5, (i * (length - 22)) / (count - 1) - length / 2 + 11],
        'y',
        1.82,
        false,
        6,
        true
      )
  }
  const drive = part(
    base,
    'y-belt',
    '热床驱动带',
    '同步带与热床滑架连接，带轮转动方向由热床位移决定。',
    [0, q.baseTop - 15, 0],
    [0, -55, 15]
  )
  const travel = q.mini ? 127 : 222
  const rotor = driveLoop(drive, 'y', -travel, travel, 10)
  box(drive, [32, 31, 34], [22, 0, -travel], edge, 3)
  for (const side of [-1, 1]) box(drive, [3, 32, 35], [22 + side * 16, 0, -travel], rail, 2)
  const motor = part(
    base,
    'z-motor',
    'Z 轴驱动',
    q.mini ? '底座内的电机带动单根丝杆。' : '电机和横向同步带驱动左右丝杆。',
    [q.mini ? 137 : 122, 30, q.mini ? -89 : -80],
    [0, -91, -65]
  )
  box(motor, [37, 34, 37], [0, 0, 0], edge, 2.5)
  for (const side of [-1, 1]) box(motor, [38, 4, 38], [0, 17 * side, 0], rail, 1.3)
  cyl(motor, 3.1, 19, [0, 19, 0], steel)
  const spindle = group(motor, [0, 22, 0])
  if (!q.mini) {
    for (const s of [-1, 1]) {
      box(spindle, [372, 7, 1.3], [-122, 0, 10 * s], rubber, 0.5)
      const wheel = group(spindle, [186 * s - 122, 0, 0])
      cyl(wheel, 10, 8, [0, 0, 0], steel)
      cyl(wheel, 7, 9, [0, 0, 0], edge)
      cyl(wheel, 4, 20, [0, 4, 0], rail)
      for (const k of [-1, 1]) cyl(wheel, 1.1, 10, [k * 5.3, 0, 0], brass)
    }
    cyl(spindle, 10, 8, [0, 0, 0], steel)
  }
  return { rotor, spindle }
}
const brass = mat(0xc19752, 0.71, 0.34)

export function createBase(root: T.Group, q: ALayout) {
  const base = part(
    root,
    'base',
    '机身底座',
    q.mini ? '分体式底座，左侧支撑热床，右侧承载立柱和触屏。' : '宽底座支撑大幅面热床，背部配置电源和总线接口。',
    [0, 0, 0],
    [0, -60, 0]
  )
  platform(base, q)
  const { rotor, spindle } = transmission(base, q)
  electronics(base, q)
  const display = screen(base, q)
  const { heat, harness } = ioAndPower(base, q)
  function drive(y: number, z: number) {
    rotor(y)
    for (const wheel of spindle.children) if (wheel instanceof T.Group) wheel.rotation.y = (-z * Math.PI) / 4
  }
  return { drive, display, heat, harness }
}
