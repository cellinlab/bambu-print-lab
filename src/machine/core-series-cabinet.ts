import * as T from 'three'
import type { Frame } from '../sim/motion'
import { group, part, mat, cyl, box, screw, fastener, tube, label, type V } from './kit'
import { slab, contour, canvas, vents } from './chassis-detail'
import { mesh, glass } from './h3-ams-parts'
import { sides, coat, black, gray, ink, alloy, pearl, steel, wire, inspection, type Layout } from './core-series-layout'

function screen(parent: T.Group, l: Layout) {
  const key = l.displayKeys
  const panel = part(
    parent,
    'core-display',
    key ? '按键液晶面板' : '触摸显示屏',
    key ? '单色屏、五向按键与两个独立功能键。' : '5 英寸触摸屏。屏幕温度与模拟时间轴同步。',
    [-83, l.h - (key ? 14 : 9), l.front + 12],
    [0, 81, 124]
  )
  box(panel, [64, 19, 19], [0, 0, -11], black, 4)
  cyl(panel, 7.8, 97, [0, 0, -13], coat, 'x')
  const tilt = group(panel)
  tilt.rotation.x = key ? -0.19 : -0.105
  const w = key ? 133 : 128,
    h = key ? 35 : 74
  slab(tilt, w, h, 12, 7, 1.8, [0, 0, 0], key ? coat : gray, false)
  slab(tilt, w - 1.6, h - 1.6, 2.4, 6, 0.6, [0, 0, 5.85], black, false)
  if (key) {
    slab(tilt, 80, 32, 1.1, 4, 0.3, [-25, 0, 7.2], ink, false)
    cyl(tilt, 14.3, 2.2, [36, 0, 7.8], coat, 'z')
    cyl(tilt, 12.2, 2.5, [36, 0, 8.45], gray, 'z')
    cyl(tilt, 5.65, 2.7, [36, 0, 8.82], coat, 'z')
    label(tilt, 'OK', [36, 0, 10.24], 5.9, 2.8, '#ddd')
    for (let n = 0; n < 4; n++) {
      const t = (n * Math.PI) / 2
      cyl(tilt, 1.3, 0.36, [36 + 9 * Math.sin(t), 9 * Math.cos(t), 9.73], pearl, 'z', 3).rotation.z = -t
    }
    for (const s of sides) {
      cyl(tilt, 3.55, 1.6, [58, 9.8 * s, 7.88], gray, 'z')
      label(tilt, s > 0 ? 'II' : '↩', [58, 9.8 * s, 8.82], 3.6, 3.2, '#f0f0f0')
    }
  }
  const { ctx, tex } = canvas(key ? 384 : 854, key ? 128 : 480)
  const face = mesh(
    tilt,
    new T.PlaneGeometry(key ? 66 : 113, key ? 22 : 63.5),
    new T.MeshBasicMaterial({ map: tex, toneMapped: false }),
    [key ? -25 : 0, 0, 8.22]
  )
  face.castShadow = false
  let old = ''
  return (f: Frame) => {
    const a = Math.round(f.nozzle),
      b = Math.round(f.bed),
      hotends = l.dual
        ? 'L ' + Math.round(f.headTemps?.[0] ?? a) + '°  R ' + Math.round(f.headTemps?.[1] ?? a) + '°'
        : 'Nozzle     ' + a + ' °C',
      code = hotends + '/' + b + '/' + f.layer + '/' + f.slot
    if (old === code) return
    old = code
    ctx.fillStyle = key ? '#12242a' : '#1e2329'
    ctx.fillRect(0, 0, 854, 480)
    if (key) {
      ctx.fillStyle = '#abdedf'
      ctx.font = 'bold 28px monospace'
      ctx.fillText('▤  Bambu Lab ' + l.logo, 8, 34)
      ctx.fillText('◈  ' + a + '°C   ▔  ' + b + '°C', 8, 77)
      ctx.fillText('»  Layer ' + f.layer + '   A' + (f.slot + 1), 8, 115)
    } else {
      ctx.fillStyle = '#171c22'
      ctx.fillRect(0, 0, 86, 480)
      for (const [i, t] of ['⌂', '☷', '◎', '⚙', '▤'].entries()) {
        ctx.font = '35px Arial'
        ctx.fillStyle = i ? '#bec3c9' : '#5ad992'
        ctx.fillText(t, 24, 57 + i * 91)
      }
      ctx.fillStyle = '#eef0f3'
      ctx.font = 'bold 31px Arial'
      ctx.fillText(l.logo, 114, 60)
      for (const [i, t] of [
        hotends,
        'Bed          ' + b + ' °C',
        'Layer        ' + f.layer,
        l.dual && f.attached === 1 ? 'External spool' : 'AMS         ' + (f.slot + 1),
      ].entries()) {
        ctx.fillStyle = '#34393f'
        ctx.fillRect(106, 92 + i * 91, 305, 74)
        ctx.fillStyle = '#8ad3ba'
        ctx.font = '26px monospace'
        ctx.fillText(t, 120, 140 + i * 91)
      }
      ctx.fillStyle = '#101419'
      ctx.fillRect(435, 28, 398, 422)
      ctx.strokeStyle = '#8f9aa4'
      ctx.lineWidth = 3
      ctx.strokeRect(537, 93, 188, 210)
      ctx.fillStyle = '#5c666b'
      ctx.fillRect(534, 93, 194, 33)
      ctx.fillStyle = '#ddd'
      ctx.fillRect(614, 126, 35, 46)
      ctx.fillStyle = '#464c55'
      ctx.beginPath()
      ctx.arc(632, 151, 11, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#aca083'
      ctx.fillRect(550, 253, 162, 9)
      ctx.fillStyle = '#45c882'
      ctx.font = 'bold 24px Arial'
      ctx.fillText('Bambu Lab', 562, 392)
    }
    tex.needsUpdate = true
  }
}

function sideWall(parent: T.Group, l: Layout, s: number) {
  const { w, front, h, finish, dual, open } = l
  const wall = part(
    parent,
    'core-body-' + (s < 0 ? 'left' : 'right'),
    (s < 0 ? '左' : '右') + (open ? '侧立柱' : '侧围板'),
    open
      ? '开放式机架保留侧面开口和立柱螺孔。'
      : dual
      ? '上方观察窗可从侧面查看打印头。'
      : '圆弧前缘、折边与底部提手位置按机型外观估计。',
    [s * w, 0, 0],
    [s * 152, 0, 0]
  )
  wall.rotation.y = (s * Math.PI) / 2
  const span = 2 * front - 54,
    H = h - 10
  if (!open) {
    const plate = new T.Shape()
    plate
      .moveTo(-span / 2, 5)
      .lineTo(-56, 5)
      .lineTo(-43, 17)
      .lineTo(43, 17)
      .lineTo(56, 5)
      .lineTo(span / 2, 5)
      .lineTo(span / 2, H + 5)
      .lineTo(-span / 2, H + 5)
      .closePath()
    if (dual) {
      const path = contour(263, 107, 16)
      const shifted = path.getPoints(10).map((v) => v.add(new T.Vector2(0, h - 105)))
      plate.holes.push(new T.Path(shifted))
      const pane = slab(wall, 269, 114, 3, 19, 0.4, [0, h - 105, -2.2], glass(0.54), false)
      pane.renderOrder = 3
      slab(wall, 273, 117, 1, 20, 0.2, [0, h - 105, -3.7], black, false, [contour(261, 105, 15)])
    }
    mesh(wall, new T.ExtrudeGeometry(plate, { depth: 2.6, bevelEnabled: false }), finish, [0, 0, -2.6])
    box(wall, [105, 3, 15], [0, 17, -7], black, 1)
    box(wall, [88, 11, 1], [0, 10, -13], ink, 0.4)
    if (l.second) for (let i = -7; i <= 7; i++) box(wall, [1.6, 9, 7], [i * 5.4, 11, -9], gray)
    for (const sign of sides) box(wall, [4, h - 11, 4], [sign * (span / 2 - 1), h / 2, -3], coat, 0.7)
  }
  // A radiused corner shell, open on the inside so that the post can separate.
  for (const a of sides) {
    const cap = group(wall, [(a * span) / 2, 0, -27])
    cap.scale.x = a
    const curve = new T.Shape()
    curve.absarc(0, 0, 27, 0, Math.PI / 2, false)
    curve
      .lineTo(0, 23.5)
      .absarc(0, 0, 23.5, Math.PI / 2, 0, true)
      .closePath()
    mesh(cap, new T.ExtrudeGeometry(curve, { depth: H, bevelEnabled: false, curveSegments: 13 }), finish, [
      0,
      H + 5,
      0,
    ]).rotation.x = Math.PI / 2
    box(cap, [26, H, 4], [13, h / 2, -23.5], finish, 0.7)
    box(cap, [3.7, H, 7], [25.1, h / 2, -23.5], finish, 0.65)
    if (open)
      for (const y of [20, 45, 84, 314, 370, 404, 432]) {
        cyl(cap, 2.2, 0.25, [26.98, y, -22], black, 'x', 12)
        if (y === 45 || y === 370) fastener(cap, [27, y, -22], 'x', 1.6)
      }
  }
  return wall
}

function doorPanel(parent: T.Group, l: Layout) {
  const width = 2 * l.w - 65,
    y = 31,
    ht = l.h - y - 62
  const hinge = group(parent, [-width / 2, y + ht / 2, l.front + 1.2])
  const door = part(
    hinge,
    'core-door',
    '前舱门',
    '前窗左侧铰接，门把手与磁吸座位于右侧。玻璃透光度为观察打印而调整。',
    [width / 2, 0, 0],
    [0, 0, 167]
  )
  const pane = slab(door, width, ht, 3.4, 2, 0.48, [0, 0, 0], glass(0.39, '#131a20'), false)
  pane.renderOrder = 5
  for (const s of sides) {
    box(door, [width, 14, 2], [0, s * (ht / 2 - 7), -1.75], black, 0.62)
    box(door, [9, ht - 18, 2], [s * (width / 2 - 4.5), 0, -1.75], black, 0.5)
    const mount = part(
      door,
      'core-hinge-' + s,
      (s === 1 ? '上' : '下') + '铰链',
      '黑色轴套、玻璃门夹和两枚固定螺钉。',
      [-width / 2, s * (ht / 2 - 10), 0],
      [-25, 30 * s, 18]
    )
    cyl(mount, 4.5, 24, [0, 0, -1.1], black)
    box(mount, [42, 18, 4], [20, 0, -3.2], coat, 1)
    for (const x of [13, 34]) {
      cyl(mount, 4.3, 2, [x, 0, 2.2], ink, 'z')
      screw(mount, [x, 0, 3.1], 'z', 2)
    }
  }
  const grip = part(
    door,
    'core-handle',
    '门把手',
    '胶囊形金属拉手，背面有固定垫。',
    [width / 2 - 7, 45, 10],
    [59, 0, 45]
  )
  slab(grip, 44, 13.6, 8, 6.8, 1.4, [0, 0, 0], pearl, false)
  slab(grip, 27, 9, 6, 4, 0.7, [-5, 0, -6], alloy, false)
  label(grip, 'Bambu Lab', [0, 0, 4.05], 33, 5.1, '#313539')
  return { door, hinge }
}

function backPlate(parent: T.Group, l: Layout) {
  const { front, h, w } = l
  const rear = part(
    parent,
    'core-body-back',
    '后盖与张紧器',
    '排废滑道穿过后盖。同步带张紧窗口、通风孔和电源入口按后视图定位。',
    [0, h / 2, -front + 2],
    [0, 0, -151]
  )
  rear.rotation.y = Math.PI
  const hatch = contour(53, 102, 5)
  rear.position.y = h * 0.5
  slab(rear, 2 * w - 54, h - 10, 3.4, 4, 0.4, [0, 0, 0], l.finish, false, [
    new T.Path(hatch.getPoints(7).map((a) => a.add(new T.Vector2(58, -31)))),
  ])
  slab(rear, 61, 110, 2, 8, 0.35, [58, -31, 2.5], black, false, [contour(52, 101, 5)])
  const outlet = part(rear, 'core-exit', '排废出口', '后部排出冲刷废丝的矩形滑道。', [58, -31, -12], [0, 0, 56])
  for (const s of sides) box(outlet, [3, 102, 28], [s * 25, 0, 0], black, 1)
  box(outlet, [49, 3, 29], [0, -50, 0], black, 0.5)
  box(outlet, [49, 3, 29], [0, 50, 0], black, 0.5)
  for (const s of sides) {
    const at = [s * 138, h / 2 - 78, 2.5] as V
    const tension = group(rear, at)
    box(tension, [34, 43, 2], [0, 0, 0], gray, 0.6)
    box(tension, [29, 38, 1], [0, 0, 1.7], black, 0.4)
    for (const dy of [-12, 12]) {
      box(tension, [19, 6, 1], [0, dy, 2.4], ink, 0.5)
      screw(tension, [s * 3, dy, 3.1], 'z', 2.1)
    }
    for (const y of [-h / 2 + 22, -109, -27, 73, h / 2 - 26]) fastener(rear, [s * (w - 36), y, 1.9], 'z', 2.1)
  }
  if (!l.open) {
    const x = l.dual ? -35 : -83
    if (l.id !== 'p2s') {
      slab(rear, 94, 96, 2.4, 3, 0.4, [x, -49, 1.9], coat, false)
      cyl(rear, 37, 1.1, [x, -49, 3.3], ink, 'z')
      vents(rear, [x, -49, 4.05], 22, 22, 4)
    }
    vents(rear, [122, -47, 2.05], 10, 27, 3.2)
    if (l.dual) vents(rear, [122, -140, 2.05], 10, 23, 3.2)
  }
  const ac = part(
    rear,
    'core-power',
    '电源开关与插座',
    '机背下方的翘板开关与三针接口。',
    [-129, -h / 2 + 51, 1.7],
    [0, -22, 69]
  )
  box(ac, [30, 52, 4], [0, 0, 1], black, 1.5)
  box(ac, [17, 19, 4], [0, 11, 4], ink, 1).rotation.x = -0.19
  box(ac, [23, 16, 3], [0, -12, 3], ink, 1)
  for (const x of [-7, 0, 7]) box(ac, [1.7, 4, 4], [x, x ? -14 : -10, 5], steel)
  label(ac, 'I', [0, 13, 6.7], 3, 5, '#ddd')
  if (l.id === 'x1e') {
    const net = part(rear, 'core-ethernet', '有线网络接口', 'X1E 背面的网口与独立开关。', [-111, 76, 2], [0, 35, 34])
    box(net, [37, 21, 4], [0, 0, 0], black, 1.1)
    box(net, [17, 12, 3], [-7, 0, 1.2], alloy, 0.7)
    box(net, [14, 10, 2], [-7, 0, 2.1], ink, 0.2)
    box(net, [7, 9, 4], [9, 0, 2], gray, 0.6)
  }
  return rear
}

export function cabinet(root: T.Group, l: Layout) {
  const { h, w, front, open } = l
  const body = part(
    root,
    'core-body',
    l.logo + ' 机架',
    '底部框架连接四角立柱、顶部横梁和 Z 驱动支架。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const base = part(body, 'core-base', '底座与减振脚', '底部四角橡胶脚承托机身。', [0, 0, 0], [0, -70, 0])
  slab(base, 2 * w, 2 * front, 13, 27, 1.4, [0, 12, 0], black)
  slab(base, 2 * w - 4, 2 * front - 4, 10, 27, 0.8, [0, 22, 0], coat)
  const posts = group(body)
  for (const s of sides)
    for (const a of sides) {
      cyl(base, 13.4, 6, [s * (w - 25), 3, a * (front - 25)], ink)
      box(posts, [12, h - 43, 14], [s * (w - 18), h / 2, a * (front - 19)], black, 2)
      box(posts, [7, h - 41, 21], [s * (w - 22), h / 2, a * (front - 15)], coat, 0.6)
    }
  const sideshell = sides.map((s) => sideWall(body, l, s))
  const fascia = part(
    body,
    'core-body-front',
    '前横梁与铭牌',
    '控制面板通过支架固定在横梁左侧。',
    [0, h - (open ? 25 : 34), front - 7.4],
    [0, 75, 108]
  )
  box(fascia, [2 * w - 54, open ? 42 : 58, 14.4], [0, 0, 0], l.finish, 0.84)
  box(fascia, [2 * w - 65, 4, 14], [0, open ? -23 : -31, -2], black, 0.8)
  box(base, [2 * w - 54, 25, 14], [0, 18, front - 8], l.finish, 0.8)
  const text = l.displayKeys || l.id === 'x1e' ? '#f0f1f2' : '#24272b'
  const xname = l.displayKeys ? 85 : 70,
    yname = open ? 5 : 13
  label(fascia, 'Bambu', [xname, yname + 3, 7.49], 26.6, 6.8, text)
  label(fascia, 'Lab', [xname - 6, yname - 3, 7.49], 14, 6.8, text)
  label(
    fascia,
    l.logo,
    [l.displayKeys ? 116 : 112, yname, 7.49],
    l.id === 'x1c' ? 55 : 36,
    l.displayKeys ? 9 : 12,
    text
  )
  if (l.second) {
    box(fascia, [17, 5.6, 14], [-134, 25, 0], gray, 0.65)
    box(fascia, [13, 4, 8], [-134, 25, 3.5], ink, 0.5)
  }
  const touch = group(body)
  const draw = screen(touch, l)
  const frontDoor = open ? undefined : doorPanel(body, l)
  const rear = backPlate(body, l)
  const roof = part(
    body,
    'core-top',
    open ? '上框架' : '顶盖与上框架',
    open ? '开放框架预留走线空间。' : '上盖可拆卸，提手居前，玻璃下方为线缆运动空间。',
    [0, h - 5, 0],
    [0, 103, -8]
  )
  slab(roof, 2 * w - 1, 2 * front - 1, 8, 27, 0.85, [0, -3.5, 0], l.finish, true, [
    contour(2 * w - 62, 2 * front - 56, 12),
  ])
  if (!open) {
    const pane = slab(roof, 2 * w - 38, 2 * front - 34, 3.8, 16, 0.6, [0, 3.1, 0], glass(0.35), true)
    pane.renderOrder = 5
    cyl(roof, 12.5, 5, [0, 6.25, front - 17], gray)
    cyl(roof, 12, 1, [0, 9.1, front - 17], alloy)
  }
  const lighting = new T.PointLight(0xeaf3ff, 26500, 570, 2)
  lighting.position.set(-109, h - 89, 68)
  root.add(lighting)
  const blockers = [posts, fascia, touch, ...sideshell, rear, roof]
  return (f: Frame, exploded: number, lens: string) => {
    const close = inspection.has(lens)
    for (const obj of blockers) obj.visible = !close
    // Interior rear references remain useful behind the cutaway.
    if (close && lens !== 'cut') rear.visible = true
    if (frontDoor) {
      frontDoor.door.visible = !close
      frontDoor.hinge.rotation.y = lens === 'cabinet' ? -1.92 : 0
    }
    lighting.intensity = (close ? 14800 : 23200) * (1 - 0.72 * exploded)
    draw(f)
  }
}
