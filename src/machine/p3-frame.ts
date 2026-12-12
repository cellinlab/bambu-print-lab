import * as T from 'three'
import type { Frame } from '../sim/motion'
import { box, group, part, mat, cyl, fastener, label, type V } from './kit'
import { slab, contour, canvas, steel, rubber, shade, glass } from './chassis-detail'
import { joinPlastics } from './h3-ams-parts'
import { p3Drive } from './p3-frame-drive'
import { p3Back } from './p3-frame-air'

const shell = mat(0x58595c, 0.12, 0.49),
  rim = mat(0x373b40, 0.16, 0.44),
  black = mat(0x1a1d20, 0.09, 0.51)
const signs = [-1, 1] as const
function print(parent: T.Group, s: string, at: V, w: number, h: number) {
  if (typeof document !== 'undefined') label(parent, s, at, w, h, '#171a1d')
}

function sideWall(body: T.Group, s: number) {
  const name = s < 0 ? 'left' : 'right',
    title = s < 0 ? '左' : '右'
  const side = part(
    body,
    'p3-body-' + name,
    title + '侧板',
    '深灰塑料外壳包覆内部钢框架。下缘的凹口用来搬运设备。',
    [s * 204.5, 0, 0],
    [s * 163, 10, 0]
  )
  side.rotation.y = (s * Math.PI) / 2
  const profile = new T.Shape()
  profile
    .moveTo(-238, 9)
    .lineTo(-78, 9)
    .lineTo(-61, 29)
    .lineTo(61, 29)
    .lineTo(78, 9)
    .lineTo(238, 9)
    .lineTo(238, 539)
    .lineTo(-238, 539)
    .closePath()
  const opening = new T.Path()
  for (const [x, y, a] of [
    [165, 497, 0],
    [-165, 497, 1],
    [-165, 464, 2],
    [165, 464, 3],
  ])
    opening.absarc(x, y, 7, (a * Math.PI) / 2, ((a + 1) * Math.PI) / 2, false)
  profile.holes.push(opening)
  const sheet = new T.Mesh(new T.ExtrudeGeometry(profile, { depth: 4, bevelEnabled: false, curveSegments: 9 }), shell)
  sheet.position.z = -2
  sheet.castShadow = sheet.receiveShadow = true
  side.add(sheet)
  const radius = 20
  for (const end of signs) {
    const roll = new T.Shape()
    roll.moveTo(radius, 0)
    roll.absarc(0, 0, radius, 0, Math.PI / 2, false)
    roll.absarc(0, 0, radius - 4, Math.PI / 2, 0, true)
    roll.closePath()
    const bend = new T.Mesh(new T.ExtrudeGeometry(roll, { depth: 530, bevelEnabled: false, curveSegments: 14 }), shell)
    bend.rotation.x = -Math.PI / 2
    bend.scale.set(end, -1, 1)
    bend.position.set(end * 238, 9, -18)
    bend.castShadow = bend.receiveShadow = true
    side.add(bend)
    box(side, [4, 530, 18], [end * 256, 274, -27], shell, 0.29)
    box(side, [17, 517, 19], [end * 239, 274, -23], black, 1.2)
    box(side, [16, 503, 4], [end * 244, 274, -35], rim, 0.62)
  }
  const hatch = part(
    side,
    'p3-body-service-' + name,
    title + '检修面板',
    '上方的窄条面板由四枚螺钉固定。靠前的竖槽通向机架内侧。',
    [0, 480.5, -0.5],
    [0, 20, 72]
  )
  slab(hatch, 348, 51, 2, 8, 0.45, [0, 0, -3], black, false)
  const slots = Array.from({ length: 6 }, (_, i) => {
    const cut = new T.Path(),
      x = s * (-148 + i * 7.1)
    cut.absarc(x, -15, 1.85, Math.PI, Math.PI * 2, false)
    cut.absarc(x, 15, 1.85, 0, Math.PI, false)
    cut.closePath()
    return cut
  })
  slab(hatch, 342, 45.4, 3.95, 6.2, 0.36, [0, 0, 0], shell, false, slots)
  for (const x of [-163, 163]) for (const y of [-14, 14]) fastener(hatch, [x, y, 2], 'z', 2.25, false, 7, true)
  const cutout = new T.Shape()
  cutout.moveTo(-78, 9).lineTo(-61, 29).lineTo(61, 29).lineTo(78, 9).closePath()
  const grip = new T.Mesh(new T.ExtrudeGeometry(cutout, { depth: 3, bevelEnabled: false }), black)
  grip.position.z = -10
  side.add(grip)
  box(side, [122, 2, 10], [0, 28, -3], rim, 0.6)
  // Four slanted pieces form the recessed badge above the wordmark.
  const badge = group(side, [0, 271, 2.08])
  for (const [x1, x2, lo1, lo2, hi1, hi2] of [
    [-22, -1, -8, 9, 38, 38],
    [-22, -1, -38, -38, -12, 5],
    [1, 22, 15, -2, 38, 38],
    [1, 22, -38, -38, 11, -6],
  ]) {
    const path = new T.Shape()
    path.moveTo(x1, lo1).lineTo(x2, lo2).lineTo(x2, hi2).lineTo(x1, hi1).closePath()
    badge.add(new T.Mesh(new T.ShapeGeometry(path), black))
  }
  print(badge, 'Bambu Lab', [0, -54, 0], 100, 17)
  return side
}

function front(outer: T.Group) {
  const hinge = group(outer, [-168, 254, 256])
  const door = part(
    hinge,
    'p3-body-door',
    '前舱门',
    '左侧的两个轴套支撑整面玻璃。观察特写时隐藏舱门。',
    [168, 0, 0],
    [0, 0, 199]
  )
  slab(door, 336, 431, 4.9, 5, 0.8, [0, 0, 0], glass, false, [contour(320, 410, 5)])
  const pane = new T.Mesh(
    new T.PlaneGeometry(322, 412),
    new T.MeshStandardMaterial({
      color: 0x132329,
      roughness: 0.23,
      metalness: 0.19,
      transparent: true,
      opacity: 0.255,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
  )
  pane.renderOrder = 4
  door.add(pane)
  for (const s of signs) {
    const clip = part(
      door,
      'p3-body-hinge-' + (s > 0 ? 'top' : 'bottom'),
      (s > 0 ? '上' : '下') + '铰链',
      '铰链内的金属销轴与另一端同轴。',
      [-168, s * 185, 0],
      [-49, s * 35, 5]
    )
    cyl(clip, 5.3, 36, [0, 0, 0], rim)
    for (const end of signs) cyl(clip, 5.7, 7, [0, end * 16, 0], steel)
    box(clip, [26, 44, 5], [11, 0, -5], black, 1.48)
    for (const y of [-11.7, 11.7]) {
      cyl(clip, 4.2, 6.5, [16, y, 0], rim, 'z')
      fastener(clip, [16, y, 3.28], 'z', 2.42)
    }
  }
  const grip = part(door, 'p3-body-pull', '舱门拉手', '固定螺钉位于门内侧。', [158, 0, 7], [53, 0, 34])
  slab(grip, 17, 103, 14, 5, 1.3, [0, 0, 0], rubber, false)
  box(grip, [1.3, 90, 0.44], [-5.9, 0, 7], rim, 0.16)
  for (const y of [-42, 42]) fastener(grip, [0, y, -9.4], 'z', 2.6, true)
  return hinge
}

function display(brow: T.Group) {
  const mount = part(
    brow,
    'p3-body-display',
    '可调触摸屏',
    '5 英寸触控屏，按 854 × 480 像素绘制仿真读数。',
    [-86, 6, 20],
    [0, 48, 120]
  )
  box(mount, [72, 19, 15], [0, -3, 0], black, 1)
  cyl(mount, 8, 129, [0, -3, 3], rim, 'x')
  cyl(mount, 5.5, 133, [0, -3, 3], steel, 'x')
  const lcd = part(
    mount,
    'p3-body-lcd',
    '显示面板',
    '热床、层数、各个打印头的温度和当前工作头跟随时间轴变化。',
    [0, 0, 11],
    [0, 0, 30]
  )
  lcd.rotation.x = -0.195
  slab(lcd, 132, 82, 10, 8, 1.55, [0, 0, 0], shell, false)
  slab(lcd, 129, 79, 2, 7, 0.67, [0, 0, 5], glass, false)
  box(lcd, [1, 6, 9], [-66.1, 0, -1], black, 0.35)
  if (typeof document === 'undefined') return (_: Frame) => {}
  const { ctx, tex } = canvas(854, 480)
  const screen = new T.Mesh(new T.PlaneGeometry(110.7, 62.2), new T.MeshBasicMaterial({ map: tex, toneMapped: false }))
  screen.position.z = 6.26
  lcd.add(screen)
  let cache = ''
  return (f: Frame) => {
    const temperatures = Array.from({ length: 7 }, (_, i) => Math.round(f.temps[i] ?? 22))
    const key = [f.layer, Math.round(f.bed), f.attached, ...temperatures].join(',')
    if (key === cache) return
    cache = key
    ctx.fillStyle = '#101419'
    ctx.fillRect(0, 0, 854, 480)
    ctx.fillStyle = '#202832'
    ctx.fillRect(0, 0, 80, 480)
    ctx.textAlign = 'center'
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i === 2 ? '#72e496' : '#bbc2ce'
      ctx.font = '37px Arial'
      ctx.fillText(['⌂', '▥', '◉', '▱', '⚙'][i], 40, 66 + 89 * i)
    }
    ctx.font = 'bold 31px Arial'
    ctx.textAlign = 'left'
    ctx.fillStyle = '#f2f4f6'
    ctx.fillText('Bambu Lab   P3C', 114, 56)
    ctx.font = '28px Arial'
    ctx.fillText('热床   ' + Math.round(f.bed) + ' °C', 653, 56)
    ctx.fillText('第 ' + f.layer + ' 层', 114, 120)
    ctx.fillStyle = '#97e69d'
    ctx.fillText(f.attached === -1 ? '抓手空载' : '打印头 ' + (1 + f.attached), 655, 120)
    ctx.textAlign = 'center'
    for (const [i, temp] of temperatures.entries()) {
      const x = 159 + 102 * i,
        active = i === f.attached
      ctx.fillStyle = active ? '#28423a' : '#23303d'
      ctx.beginPath()
      ctx.roundRect(x - 46, 155, 92, 275, 12)
      ctx.fill()
      ctx.fillStyle = active ? '#90fb99' : '#d4dfe9'
      ctx.font = 'bold 26px Arial'
      ctx.fillText(String(i + 1), x, 203)
      ctx.fillRect(x - 15, 243, 30, 58)
      ctx.fillRect(x - 7, 301, 14, 13)
      ctx.fillText(temp + '°', x, 397)
      ctx.fillStyle = '#19202a'
      for (let k = 0; k < 5; k++) ctx.fillRect(x - 15, 250 + 8 * k, 30, 3)
      ctx.fillStyle = active ? '#8af49b' : '#74829b'
      ctx.fillRect(x - 25, 345, 50, 5)
    }
    tex.needsUpdate = true
  }
}

export function createP3Frame(root: T.Group) {
  const body = part(
    root,
    'p3-body-main',
    'P3C 机架',
    '钢框架与塑料外壳。仿真采用七头满配，标准套装自带五只打印头。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const base = part(body, 'p3-body-base', '底板与四角脚垫', '上层托盘覆盖同步带和 Z 轴电机。', [0, 0, 0], [0, -130, 0])
  slab(base, 411, 514, 4, 20, 0.8, [0, 7, 0], black)
  slab(base, 404, 506, 24, 17, 0.9, [0, 20, 0], rim, true, [contour(371, 476, 12)])
  slab(base, 385, 478, 3, 16, 0.6, [0, 32, 0], mat(0x353b43, 0.24, 0.58))
  box(base, [341, 30, 12], [0, 23, 252], shell, 0.37)
  for (const s of signs) {
    for (const z of [-214, 214]) {
      cyl(base, 16, 6, [182 * s, 3, z], rubber)
      cyl(base, 17, 4, [182 * s, 7, z], steel)
    }
    for (const z of [-209, -102, 0, 102, 209]) fastener(base, [178 * s, 33.5, z], 'y', 2.4)
  }
  const sides = signs.map((s) => sideWall(body, s))
  const brow = part(
    body,
    'p3-body-fascia',
    '前上梁与机型标志',
    '左侧为触屏安装座，右侧为品牌与机型丝印。',
    [0, 505, 247],
    [0, 46, 111]
  )
  box(brow, [341, 68, 22], [0, 0, 0], shell, 0.35)
  box(brow, [339, 3.2, 22], [0, -34, -1], black, 0.5)
  print(brow, 'Bambu', [103, 17, 11.18], 27, 6.3)
  print(brow, 'Lab', [97, 11, 11.18], 14, 6.3)
  print(brow, 'P3C', [137, 13, 11.18], 39, 14)
  const panel = display(brow)
  const rimTop = part(
    body,
    'p3-body-rim',
    'AMS 3P 安装框',
    '顶部开口留出七路线管和拖链活动空间。',
    [0, 536, 0],
    [0, 136, 0]
  )
  const boardSocket = new T.Path()
  boardSocket.moveTo(144, 225.8).lineTo(170, 225.8).lineTo(170, 239).lineTo(144, 239).closePath()
  slab(rimTop, 412, 515, 8, 19, 1, [0, 0, 0], rim, true, [contour(355, 449, 13), boardSocket])
  for (const s of signs) for (const z of [-195, -110, 0, 110, 195]) fastener(rimTop, [188 * s, 4, z], 'y', 2.55)
  const hinge = front(body)
  const back = p3Back(body),
    drive = p3Drive(body)
  const lights = signs.map((s) => {
    const light = new T.PointLight(0xe5f0ff, 19400, 580, 2)
    light.position.set(122 * s, 431, 18)
    root.add(light)
    return light
  })
  const covers = [brow, hinge, rimTop, ...sides, ...drive.occluders, ...back.occluders]
  joinPlastics(body, new Set([shell, rim, black, rubber, shade]))
  return {
    update(f: Frame, exploded: number, open: number, inside: boolean, witness = false) {
      hinge.rotation.y = -1.8 * T.MathUtils.clamp(open, 0, 1)
      for (const object of covers) object.visible = !inside
      if (witness) {
        sides[1].visible = true
        drive.occluders[1].visible = true
        for (const obj of back.occluders) obj.visible = true
        // Retain the far wall, lamp and the dark door lip when looking
        // down the X axis; the camera looks through the left service panel.
        brow.visible = true
        hinge.visible = true
      }
      for (const light of lights) light.intensity = (inside ? 21600 : 19400) * (1 - exploded * 0.65)
      drive.update(f)
      back.update(f)
      panel(f)
    },
  }
}
