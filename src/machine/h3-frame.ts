import * as T from 'three'
import type { Frame } from '../sim/motion'
import { group, part, box, cyl, mat, label, fastener } from './kit'
import { canvas, contour, slab, steel, rubber, shade, glass } from './chassis-detail'
import { h3Chamber, h3Lift } from './h3-frame-motion'
import { h3Backplane } from './h3-frame-back'

const pearl = mat(0xe3e5e4, 0.18, 0.38),
  seam = mat(0x858a8d, 0.27, 0.47),
  seal = mat(0x171a1f, 0.09, 0.52)

// The cabinet bends continuously around the four corners. Its front and rear
// flanges terminate beside the door and back cover rather than crossing them.
function makeSide(g: T.Group, sign: number) {
  const side = part(
    g,
    'h3-body-' + (sign > 0 ? 'right' : 'left'),
    (sign > 0 ? '右' : '左') + '侧外板',
    '包覆机架立柱，顶部独立检修板可沿侧向取出。',
    [0, 0, 0],
    [sign * 188, 12, 0]
  )
  const wrap = group(side)
  if (sign < 0) wrap.rotation.y = Math.PI
  const bend = new T.Shape()
  bend.moveTo(200, -265)
  bend.lineTo(216.5, -265)
  bend.absarc(216.5, -235, 30, -Math.PI / 2, 0, false)
  bend.lineTo(242.5, -235)
  bend.absarc(216.5, -235, 26, 0, -Math.PI / 2, true)
  bend.lineTo(200, -261)
  bend.closePath()
  const rolled = new T.ExtrudeGeometry(bend, { depth: 573, bevelEnabled: false, curveSegments: 18 })
  rolled.rotateX(-Math.PI / 2)
  for (const end of [-1, 1]) {
    const corner = new T.Mesh(rolled, pearl)
    corner.position.y = 13
    if (end < 0) {
      corner.rotation.x = Math.PI
      corner.position.y = 586
    }
    corner.castShadow = corner.receiveShadow = true
    wrap.add(corner)
  }
  const sheet = new T.Shape()
  sheet.moveTo(-235, 13)
  sheet.lineTo(-96, 13)
  sheet.lineTo(-81, 34)
  sheet.lineTo(81, 34)
  sheet.lineTo(96, 13)
  sheet.lineTo(235, 13)
  sheet.lineTo(235, 586)
  sheet.lineTo(-235, 586)
  sheet.closePath()
  const window = new T.Path()
  window.moveTo(209, 545)
  window.absarc(195, 545, 14, 0, Math.PI / 2, false)
  window.absarc(-195, 545, 14, Math.PI / 2, Math.PI, false)
  window.absarc(-195, 421, 14, Math.PI, Math.PI * 1.5, false)
  window.absarc(195, 421, 14, Math.PI * 1.5, Math.PI * 2, false)
  window.closePath()
  sheet.holes.push(window)
  const flat = new T.Mesh(new T.ExtrudeGeometry(sheet, { depth: 4, bevelEnabled: false, curveSegments: 6 }), pearl)
  flat.position.x = 242.5
  flat.rotation.y = Math.PI / 2
  flat.castShadow = flat.receiveShadow = true
  wrap.add(flat)
  for (const z of [-251, 251]) box(wrap, [13, 568, 20], [208, 298, z], seal, 0.6)
  const access = part(
    side,
    'h3-body-hatch-' + (sign > 0 ? 'r' : 'l'),
    (sign > 0 ? '右' : '左') + '侧检修板',
    '顶角通风槽及四处内六角固定点。',
    [sign * 245.16, 483, 0],
    [sign * 72, 42, -50]
  )
  access.rotation.y = (sign * Math.PI) / 2
  slab(access, 421, 155, 1.6, 14, 0.4, [0, 0, -3.5], seal, false)
  const cuts = Array.from({ length: 6 }, (_, i) => {
    const slit = new T.Path(),
      x = -177 + 8 * i
    slit.absarc(x, 42, 2, Math.PI, Math.PI * 2, false)
    slit.absarc(x, 65, 2, 0, Math.PI, false)
    slit.closePath()
    return slit
  })
  slab(access, 416, 149, 3.4, 13, 0.32, [0, 0, -0.9], pearl, false, cuts)
  for (const x of [-198, 198]) for (const y of [-63, 63]) fastener(access, [x, y, 0.8], 'z', 2.4, false, 7, true)

  for (let i = 0; i < 6; i++) box(access, [2.85, 27, 2.9], [-177 + i * 8, 53, -1.18], seal, 0.5)
  // Recessed lower handhold.
  const grip = group(side, [sign * 241, 22, 0])
  grip.rotation.y = (sign * Math.PI) / 2
  const opening = new T.Shape()
  opening.moveTo(-96, -9)
  opening.lineTo(-81, 12)
  opening.lineTo(81, 12)
  opening.lineTo(96, -9)
  opening.closePath()
  grip.add(new T.Mesh(new T.ExtrudeGeometry(opening, { depth: 0.25, bevelEnabled: false }), rubber))
  box(grip, [160, 2, 5], [0, 11.8, 1.2], seam)
  return side
}

function makeDoor(body: T.Group) {
  const hinge = group(body, [-199, 275, 264])
  const door = part(
    hinge,
    'h3-body-door',
    '前舱玻璃门',
    '左端上下两组铰链共轴，右侧窄条为拉手。玻璃透光率为观察舱内运动做了调整。',
    [199, 0, 0],
    [0, 0, 213]
  )
  // A single optical surface avoids double tinting. Edge strips provide thickness.
  const pane = new T.Mesh(
    new T.PlaneGeometry(387, 476),
    new T.MeshStandardMaterial({
      color: 0x152026,
      metalness: 0.22,
      roughness: 0.23,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
  )
  pane.renderOrder = 4
  door.add(pane)
  for (const sign of [-1, 1]) {
    box(door, [10, 484, 5.7], [sign * 193.6, 0, 0], glass, 0.8)
    box(door, [378, 8.8, 5.7], [0, sign * 237.6, 0], glass, 0.8)
    box(door, [3, 471, 3], [sign * 188, -1, -2.5], seal, 0.5)
    const barrel = part(
      door,
      'h3-body-hinge-' + (sign > 0 ? 'top' : 'bottom'),
      (sign > 0 ? '上' : '下') + '门轴',
      '金属销轴连接门夹与固定座。',
      [-199, sign * 213, 0],
      [-36, sign * 29, 0]
    )
    cyl(barrel, 6.2, 39, [0, 0, 0], seal)
    for (const v of [-1, 1]) cyl(barrel, 6.6, 10, [0, v * 20, 0], steel)
    box(barrel, [21, 38, 8], [9, 0, 0], seal, 2)
    for (const y of [-11, 11]) fastener(barrel, [13, y, -4], 'z', 2.28, true)
  }
  const grip = part(door, 'h3-body-pull', '舱门拉手', '窄条拉手固定在玻璃右边缘。', [187, -1, 6], [42, 0, 38])
  slab(grip, 17, 101, 12, 6, 2, [0, 0, 0], rubber, false)
  box(grip, [1.4, 89, 0.4], [-5.5, 0, 6], seam, 0.17)
  for (const y of [-39, 39]) fastener(grip, [0, y, -9], 'z', 2.6, true)
  return { door, hinge }
}

function makePanel(cap: T.Group) {
  const display = part(
    cap,
    'h3-body-display',
    '前置触控屏',
    '显示当前热床、层高、在用工具与九路热端模拟温度。',
    [-121, 6, 34.48],
    [0, 57, 123]
  )
  box(display, [52, 21, 13], [0, -8, -15], rubber, 2)
  cyl(display, 9, 59, [0, -8, -9], rubber, 'x')
  cyl(display, 6, 63, [0, -8, -9], steel, 'x')
  const pivot = group(display)
  pivot.rotation.x = -0.19
  slab(pivot, 143, 87, 11, 9, 2, [0, 0, 0], pearl, false)
  box(pivot, [2, 6, 14], [71, 0, 0], shade, 0.73)
  const screen = part(
    pivot,
    'h3-body-lcd',
    '触控面板与液晶屏',
    '显示内容由仿真数据重绘，菜单键仅作示意。',
    [0, 0, 5.5],
    [0, 0, 27]
  )
  slab(screen, 140, 84, 1.6, 8, 0.55, [0, 0, 0], glass, false)
  const { ctx, tex } = canvas(854, 480)
  ctx.scale(854 / 768, 480 / 432)
  const panel = new T.Mesh(new T.PlaneGeometry(110.7, 62.2), new T.MeshBasicMaterial({ map: tex, toneMapped: false }))
  panel.position.z = 1.02
  screen.add(panel)
  let previous = ''
  return (f: Frame & { attached?: number; temps?: number[] }) => {
    const slot = f.attached ?? f.slot
    const temps =
      f.temps?.map(Math.round) ?? Array.from({ length: 9 }, (_, i) => (i === slot ? Math.round(f.nozzle) : 24))
    const key = [slot, f.layer, Math.round(f.bed), ...temps].join('|')
    if (key === previous) return
    previous = key
    ctx.fillStyle = '#131922'
    ctx.fillRect(0, 0, 768, 432)
    ctx.fillStyle = '#1f2a38'
    ctx.fillRect(0, 0, 64, 432)
    ctx.textAlign = 'center'
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i === 2 ? '#9df477' : '#bbc9dc'
      ctx.font = '34px Arial'
      ctx.fillText(['⌂', '▥', '◉', '▱', '⚙'][i], 32, 67 + 78 * i)
    }
    ctx.fillStyle = '#e9edf7'
    ctx.font = '600 26px Arial'
    ctx.fillText('H3C', 138, 48)
    ctx.font = '21px Arial'
    ctx.fillText('热床   ' + Math.round(f.bed) + ' °C', 636, 48)
    ctx.textAlign = 'left'
    ctx.font = '29px Arial'
    ctx.fillText('第 ' + f.layer + ' 层', 108, 109)
    ctx.fillStyle = '#9ddd80'
    ctx.fillText(slot < 0 ? '抓手空载' : '工具 ' + (slot + 1), 544, 109)
    ctx.textAlign = 'center'
    temps.forEach((temp, i) => {
      const x = 128 + i * 73,
        live = slot === i
      ctx.fillStyle = live ? '#44594a' : '#263545'
      ctx.beginPath()
      ctx.roundRect(x - 33, 144, 66, 240, 9)
      ctx.fill()
      ctx.fillStyle = live ? '#9df477' : '#dce3ed'
      ctx.font = '600 22px Arial'
      ctx.fillText(String(i + 1), x, 182)
      ctx.fillText(temp + '°', x, 358)
      ctx.fillRect(x - 11, 215, 22, 56)
      ctx.fillRect(x - 6, 271, 12, 21)
      ctx.fillStyle = '#19202a'
      for (let j = 0; j < 4; j++) ctx.fillRect(x - 11, 221 + j * 8, 22, 3)
      ctx.fillStyle = live ? '#9df477' : '#8396ac'
      ctx.fillRect(x - 21, 312, 42, 4)
    })
    tex.needsUpdate = true
  }
}

export function createH3Frame(root: T.Group) {
  const body = part(
    root,
    'h3-body-main',
    'H3C 机架',
    '封闭式机身，前方九位换头架，顶部连接供料系统。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const sides = [makeSide(body, 1), makeSide(body, -1)]
  const base = part(body, 'h3-body-base', '底盘与隔振脚', '底部金属托盘、橡胶脚垫与舱底。', [0, 0, 0], [0, -104, 0])
  slab(base, 490, 528, 6, 30, 2, [0, 8, 0], shade)
  slab(base, 481, 519, 3, 25, 0.7, [0, 12, 0], rubber, true, [contour(439, 492, 22)])
  slab(base, 481, 519, 15, 25, 2, [0, 21, 0], rubber, true, [contour(439, 492, 22)])
  slab(base, 447, 474, 3, 22, 1, [0, 30, 0], mat(0x393d43, 0.28, 0.46))
  box(base, [400, 20, 13], [0, 23, 258.5], pearl, 0.75)
  const posts = group(body)
  for (const s of [-1, 1]) {
    for (const z of [-221, 221]) {
      cyl(base, 19, 5, [s * 208, 2.5, z], rubber)
      cyl(base, 14, 3, [s * 208, 4, z], steel)
      for (const dx of [-25, 25]) fastener(base, [s * 208 + dx, 5, z], 'y', 2.4, true)
    }
    for (const z of [-207, -131, 0, 131, 207]) fastener(base, [s * 210, 31.5, z], 'y', 2.1)
    for (const z of [-245, 247]) {
      box(posts, [21, 546, 21], [s * 225, 298, z], seal, 1.6)
      box(posts, [12, 522, 2], [s * 225, 298, z + 10.4], rubber, 0.5)
    }
    box(posts, [13, 482, 16], [s * 205, 275, 248], seal, 1)
  }
  const cap = part(
    body,
    'h3-body-fascia',
    '前上横梁与铭牌',
    '显示屏和前部框架共用一根横向安装梁。',
    [0, 552, 250],
    [0, 70, 118]
  )
  box(cap, [400, 68, 30], [0, 0, 0], pearl, 0.6)
  box(cap, [397, 4, 34], [0, -33, -4], seal, 0.65)
  label(cap, 'Bambu', [125, 15.5, 15.2], 31, 6.8, '#424749')
  label(cap, 'Lab', [117.6, 9.3, 15.2], 15.8, 6.8, '#424749')
  label(cap, 'H3C', [165, 12, 15.2], 42, 17, '#424749')
  const refresh = makePanel(cap)
  const roof = part(body, 'h3-body-rim', '顶盖安装框', '中央开口供九路耗材导管和拖链活动。', [0, 583, 0], [0, 132, -36])
  slab(roof, 490, 527, 8, 29, 1.5, [0, 0, 0], seal, true, [contour(417, 440, 16)])
  for (const sign of [-1, 1]) {
    box(roof, [20, 22, 439], [sign * 229, -14, 0], rubber, 2)
    for (const z of [-203, 0, 203]) fastener(roof, [sign * 230, 4, z], 'y', 2.55)
  }
  const { door, hinge } = makeDoor(body)
  const interior = h3Chamber(body)
  const lift = h3Lift(body)
  const back = h3Backplane(body)
  const lights = [-1, 1].map((s) => {
    const led = new T.PointLight(0xe2efff, 29000, 660, 2)
    led.position.set(s * 157, 490, -14)
    root.add(led)
    return led
  })
  const occluders = [posts, cap, roof, door, ...sides, ...interior.enclosures, ...back.occluders]
  function update(f: Frame, explode: number, open: number, inside: boolean, witness = false) {
    const angle = T.MathUtils.clamp(open, 0, 1)
    hinge.rotation.y = -1.78 * angle
    for (const obj of occluders) obj.visible = !inside
    // Chamber lens above the left rail. Keep the far cladding in the shot.
    if (witness) {
      for (const panel of [sides[0], ...interior.enclosures.slice(2), door, posts, cap]) panel.visible = true
    }
    for (const led of lights) led.intensity = (inside ? 32000 : 26500) * (1 - 0.67 * explode)
    interior.move(f.x, f.y, f.time, f.fan)
    back.update(f)
    lift(f.z)

    refresh(f)
  }
  return { update }
}
