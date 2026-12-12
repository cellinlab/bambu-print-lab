import * as T from 'three'
import type { Frame } from '../sim/motion'
import { box, cyl, fastener, group, mat, part, label, type V } from './kit'
import { canvas, contour, slab } from './chassis-detail'

export type H2 = 'h2d' | 'h2s' | 'h2c'
export const bedY = 405,
  sides = [-1, 1] as const,
  tau = 2 * Math.PI
export const ink = mat(0x121419, 0.1, 0.5),
  charcoal = mat(0x25272c, 0.13, 0.46),
  graphite = mat(0x41454b, 0.28, 0.36),
  alloy = mat(0xa2a6ac, 0.55, 0.37),
  steel = mat(0xc1c5c9, 0.76, 0.24),
  brass = mat(0xbc8944, 0.69, 0.28),
  amber = mat(0xf4a321),
  silver = mat(0x81868b, 0.39, 0.35)
export const paints = new Set([ink, charcoal, graphite, amber])
export function text(parent: T.Group, s: string, p: V, w: number, h: number, c = '#e4e6e9') {
  if (typeof document !== 'undefined') return label(parent, s, p, w, h, c)
}

function windowPane(parent: T.Group, w: number, h: number, r: number, pos: V, opacity = 0.21) {
  const panel = new T.Mesh(
    new T.ShapeGeometry(contour(w, h, r)),
    new T.MeshStandardMaterial({
      color: 0x233343,
      transparent: true,
      opacity,
      side: T.DoubleSide,
      depthWrite: false,
      roughness: 0.16,
      metalness: 0.24,
      forceSinglePass: true,
    })
  )
  panel.position.fromArray(pos)
  panel.renderOrder = 4
  parent.add(panel)
  return panel
}

function sideWall(root: T.Group, s: number) {
  const panel = part(
    root,
    'h2-body-' + (s > 0 ? 'right' : 'left'),
    (s > 0 ? '右' : '左') + '侧舱壁',
    '折弯外板，中部留出观察窗，下缘内收形成搬运握位。',
    [244 * s, 0, 0],
    [174 * s, 0, 0]
  )
  panel.rotation.y = (s * Math.PI) / 2
  const sheet = new T.Shape()
  sheet.moveTo(-231, 12)
  for (const [x, y] of [
    [-88, 12],
    [-68, 30],
    [68, 30],
    [88, 12],
    [231, 12],
    [231, 625],
    [-231, 625],
  ])
    sheet.lineTo(x, y)
  sheet.closePath()
  const opening = new T.Path()
  for (const [x, y, a] of [
    [159, 534, 0],
    [-159, 534, 1],
    [-159, 263, 2],
    [159, 263, 3],
  ])
    opening.absarc(x, y, 22, (a * Math.PI) / 2, ((a + 1) * Math.PI) / 2, false)
  sheet.holes.push(opening)
  const skin = new T.Mesh(new T.ExtrudeGeometry(sheet, { depth: 4, curveSegments: 10, bevelEnabled: false }), alloy)
  skin.position.z = -2
  skin.castShadow = skin.receiveShadow = true
  panel.add(skin)
  const glass = part(
    panel,
    'h2-body-glass-' + (s > 0 ? 'r' : 'l'),
    (s > 0 ? '右' : '左') + '侧观察窗',
    '玻璃压条沿窗口圆角连续贴合。',
    [0, 398.5, -3],
    [0, 0, 57]
  )
  slab(glass, 371, 324, 3.7, 25, 0.48, [0, 0, 0], ink, false, [contour(354, 307, 18)])
  windowPane(glass, 356, 309, 19, [0, 0, 1], 0.29)
  for (const edge of sides) {
    const quarter = new T.Shape()
    quarter.absarc(0, 0, 26, 0, Math.PI / 2, false)
    quarter.absarc(0, 0, 22, Math.PI / 2, 0, true)
    quarter.closePath()
    const rolled = new T.Mesh(
      new T.ExtrudeGeometry(quarter, { depth: 613, curveSegments: 15, bevelEnabled: false }),
      alloy
    )
    rolled.position.set(231 * edge, 12, -24)
    rolled.rotation.x = -Math.PI / 2
    rolled.scale.set(edge, -1, 1)
    rolled.castShadow = rolled.receiveShadow = true
    panel.add(rolled)
    box(panel, [19, 613, 3.8], [edge * 254.9, 318.5, -33.5], alloy, 0.5)
    box(panel, [24, 588, 26], [edge * 237, 316, -22], charcoal, 2)
    box(panel, [2, 563, 11], [edge * 222, 308, -25], ink, 0.45)
  }
  box(panel, [443, 201, 2], [0, 134, -3.5], charcoal, 1.4)
  box(panel, [132, 15, 12], [0, 24, -8], ink, 3)
  return panel
}

function door(root: T.Group) {
  const hinge = group(root, [-202, 276, 250])
  const leaf = part(
    hinge,
    'h2-body-door',
    '整面玻璃舱门',
    '左侧两组铰链同轴旋转。舱内视角下可以查看开门后的机械结构。',
    [202, 0, 0],
    [0, 0, 220]
  )
  slab(leaf, 402, 506, 5, 7, 0.76, [0, 0, 0], ink, false, [contour(384, 488, 4)])
  windowPane(leaf, 386, 490, 4, [0, 0, 2.1])
  const handle = part(leaf, 'h2-body-pull', '开门拉手', '上下两个安装孔固定在玻璃门右缘。', [190, 0, 9], [44, 0, 64])
  slab(handle, 16, 97, 13, 6, 1.3, [0, 0, 0], charcoal, false)
  box(handle, [1.5, 81, 1], [4, 0, 6.5], silver, 0.22)
  for (const s of sides) {
    fastener(handle, [0, 40 * s, -10], 'z', 2.5, true)
    const clamp = part(
      leaf,
      'h2-body-hinge-' + (s > 0 ? 'top' : 'bottom'),
      (s > 0 ? '上' : '下') + '铰链',
      '夹持玻璃的内外金属件及不锈钢门轴。',
      [-202, s * 221, 0],
      [-48, s * 19, 0]
    )
    cyl(clamp, 5, 38, [0, 0, 0], graphite)
    box(clamp, [48, 19, 6], [22, 0, -5], charcoal, 1.8)
    for (const y of [-16, 16]) cyl(clamp, 5.3, 7, [0, y, 0], steel)
    for (const x of [14, 39]) {
      cyl(clamp, 5.5, 4, [x, 0, 1], ink, 'z')
      fastener(clamp, [x, 0, 3], 'z', 2.25)
    }
  }
  return hinge
}

function display(cap: T.Group, id: H2) {
  const mount = part(
    cap,
    'h2-body-screen',
    '前置触摸屏',
    '屏幕与安装座有一根横轴，仿真同步显示喷嘴、热床和层序。',
    [-129, 0, 26],
    [0, 44, 122]
  )
  cyl(mount, 9, 69, [0, 0, -6], ink, 'x')
  cyl(mount, 6.5, 73, [0, 0, -6], alloy, 'x')
  const lcd = group(mount)
  lcd.rotation.x = -0.22
  slab(lcd, 138, 83, 12, 8, 1, [0, 0, 0], graphite, false)
  slab(lcd, 136, 81, 2, 7, 0.56, [0, 0, 6.4], ink, false)
  for (const s of sides) fastener(lcd, [s * 55, 0, -6], 'z', 2.6, true)
  if (typeof document === 'undefined') return () => {}
  const { ctx, tex } = canvas(720, 406)
  const screen = new T.Mesh(
    new T.PlaneGeometry(125.7, 71),
    new T.MeshBasicMaterial({
      map: tex,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
  )
  screen.position.z = 7.95
  lcd.add(screen)
  let previous = ''
  return (f: Frame) => {
    const nozzle = Math.round(f.nozzle),
      bed = Math.round(f.bed)
    const dual = id !== 'h2s'
    const left = Math.round(f.headTemps?.[0] ?? nozzle),
      right = Math.round(f.headTemps?.[1] ?? nozzle)
    const detached = id === 'h2c' && f.hotend === -1
    const state = f.phase === 'cool' ? 'Cooling' : f.phase === 'heat' ? 'Heating' : f.layer ? 'Printing' : 'Ready'
    const key = [f.layer, nozzle, bed, f.attached, left, right, detached, state].join('/')
    if (key === previous) return
    previous = key
    ctx.fillStyle = '#10151b'
    ctx.fillRect(0, 0, 720, 406)
    ctx.fillStyle = '#1d242b'
    ctx.fillRect(0, 0, 72, 406)
    ctx.fillStyle = '#6bd98b'
    ctx.fillRect(0, 4, 6, 77)
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 33px Arial'
    for (const [i, icon] of ['⌂', '↔', '▤', '▥', '⚙'].entries()) {
      ctx.fillStyle = i ? '#aebbc6' : '#76ea96'
      ctx.fillText(icon, 17, 42 + 81 * i)
    }
    ctx.fillStyle = '#e7ecf0'
    ctx.fillText('Bambu Lab   ' + id.toUpperCase(), 100, 43)
    ctx.fillStyle = '#9be9ad'
    ctx.font = '26px Arial'
    ctx.fillText('●  ' + state, 555, 42)
    const fields = dual
      ? [
          ['Left', left + '°C'],
          ['Right', detached ? '—' : right + '°C'],
        ]
      : [['Nozzle', nozzle + '°C']]
    fields.push(['Heatbed', bed + '°C'], ['Layer', String(f.layer)])
    const pitch = 612 / fields.length
    for (const [i, [label, val]] of fields.entries()) {
      const x = 94 + i * pitch
      const engaged = dual && i === f.attached && !(detached && i === 1)
      ctx.fillStyle = engaged ? '#1e3732' : '#252e36'
      ctx.fillRect(x, 99, pitch - 13, 182)
      ctx.fillStyle = engaged ? '#8bf5ac' : '#afbaca'
      ctx.font = '26px Arial'
      ctx.fillText(label, x + 13, 144)
      ctx.fillStyle = '#fafcff'
      ctx.font = 'bold ' + (dual ? 36 : 48) + 'px Arial'
      ctx.fillText(val, x + 13, 218)
    }
    ctx.fillStyle = '#aebac3'
    ctx.font = '25px Arial'
    ctx.fillText(
      detached
        ? 'Hotend exchange'
        : '0.4 mm     ' + (id === 'h2s' ? 'Single' : f.attached === 1 ? 'Right' : 'Left') + ' hotend',
      98,
      344
    )
    ctx.fillStyle = '#36b468'
    ctx.fillRect(525, 316, 160, 50)
    ctx.fillStyle = '#ffffff'
    ctx.fillText('Control', 559, 343)
    tex.needsUpdate = true
  }
}

function backPanel(root: T.Group, id: H2) {
  const panel = part(
    root,
    'h2-body-back',
    '后盖板与排风口',
    '上方装有供料接头，下方为废料出口、进排风栅和电源接口。',
    [0, 0, -250],
    [0, 0, -177]
  )
  const aperture = new T.Path()
  aperture.moveTo(-118, 199)
  aperture.lineTo(-58, 199)
  aperture.lineTo(-58, 325)
  aperture.lineTo(-118, 325)
  aperture.closePath()
  const cover = new T.Shape()
  cover.moveTo(-204, 15)
  cover.lineTo(204, 15)
  cover.lineTo(204, 624)
  cover.lineTo(-204, 624)
  cover.closePath()
  cover.holes.push(aperture)
  const plate = new T.Mesh(new T.ExtrudeGeometry(cover, { depth: 4, bevelEnabled: false }), charcoal)
  plate.position.z = -6
  panel.add(plate)
  slab(panel, 68, 134, 2, 3, 0.4, [-88, 262, -6.5], ink, false, [contour(60, 126, 2)])
  for (const s of sides) {
    box(panel, [138, 48, 1], [s * 119, 173, -6.1], ink)
    for (let i = 0; i < 34; i++) box(panel, [1.9, 48, 0.91], [s * 119 - 66 + 4 * i, 173, -6.6], graphite)
    for (let y = 37; y < 605; y += 93) fastener(panel, [s * 199, y, -6], 'z', 2.4, true)
  }
  // The shallow return flange closes the seam around the rear sheet.
  for (const s of sides) box(panel, [14, 607, 17], [s * 205, 320, 5], graphite, 0.5)
  box(panel, [68, 132, 2], [-88, 262, 37], ink, 1)
  box(panel, [68, 3, 44], [-88, 198, 16], graphite, 0.5)
  for (const s of sides) box(panel, [3, 130, 45], [-88 + 32 * s, 262, 16], charcoal, 0.6)
  box(panel, [147, 124, 7], [119, 290, -8], ink, 2)
  for (let i = 0; i < 7; i++) box(panel, [146, 3, 12], [119, 237 + 17 * i, -14], graphite).rotation.x = -0.48
  box(panel, [42, 42, 11], [172, 66, -10], ink, 2)
  box(panel, [20, 14, 3], [172, 73, -16], graphite)
  box(panel, [15, 8, 3], [172, 55, -16], mat(0xa1352d))
  for (const s of sides) {
    const x = 171 * s
    box(panel, [12, 32, 1.5], [x, 453, -6.7], ink, 1.3)
    box(panel, [6, 22, 1], [x, 453, -7.6], graphite, 0.5)
    for (const y of [443, 463]) fastener(panel, [x, y, -8.1], 'z', 2.4, true)
  }
  const sockets = part(
    panel,
    'h2-body-connectors',
    '机背接口',
    '总线插座、附件插口和进料接头。TPU 直入接头仅展示外形。',
    [0, 0, 0],
    [46, 15, -95]
  )
  if (id !== 'h2s') {
    slab(sockets, 34, 15, 3.5, 6.9, 0.7, [60, 581, -7.4], graphite, false)
    cyl(sockets, 5.8, 4, [62, 581, -10], alloy, 'z')
    cyl(sockets, 3.9, 4.5, [62, 581, -10], ink, 'z')
    cyl(sockets, 6, 5, [162, 110, -8.5], silver, 'z')
    cyl(sockets, 3.8, 5.4, [162, 110, -8.5], ink, 'z')
    box(sockets, [2, 4.9, 1.2], [162, 110, -11], graphite)
    for (let j = 0; j < 14; j++) box(sockets, [2, 11, 1], [151 - 4 * j, 110, -6.6], ink)
  }
  if (id === 'h2c') {
    cyl(sockets, 7, 4, [-175, 380, -8], ink, 'z')
    for (const a of sides)
      for (const b of sides) cyl(sockets, 0.84, 1.2, [-175 + 2.3 * a, 380 + 2.3 * b, -10], brass, 'z', 8)
  }
  cyl(sockets, 8, 4, [-78, 594, -8], ink, 'z')
  for (let i = 0; i < 6; i++)
    cyl(sockets, 1, 1.1, [-78 + 4 * Math.cos((i * tau) / 6), 594 + 4 * Math.sin((i * tau) / 6), -10], brass, 'z', 10)
  for (const y of id === 'h2s' ? [594] : [594, 552]) {
    box(sockets, [35, 16, 4], [-187, y, -6], graphite, 2)
    cyl(sockets, 5.5, 9, [-196, y, -3], ink, 'z')
    cyl(sockets, 3.3, 1, [-196, y, -7], alloy, 'z')
  }
  return panel
}

export function cabinet(root: T.Group, id: H2) {
  const body = part(
    root,
    'h2-body-main',
    id.toUpperCase() + ' 封闭机架',
    '四角立柱、玻璃顶盖和侧观察窗围出恒温腔。',
    [0, 0, 0],
    [0, 0, 0]
  )
  const base = part(body, 'h2-body-base', '底盘与减振垫', '四处弹性脚垫托住底部承力板。', [0, 0, 0], [0, -100, 0])
  slab(base, 482, 503, 7, 25, 1.6, [0, 10, 0], charcoal)
  slab(base, 466, 482, 7, 21, 1, [0, 25, 0], graphite)
  box(base, [406, 12, 17], [0, 18, 248], alloy, 0.8)
  for (const s of sides)
    for (const z of [-214, 214]) {
      cyl(base, 19, 7, [211 * s, 3.5, z], ink)
      cyl(base, 16, 10, [211 * s, 14, z], silver)
      fastener(base, [211 * s, 29, z], 'y', 2.9)
    }
  const sidesheets = sides.map((s) => sideWall(body, s))
  const cap = part(
    body,
    'h2-body-fascia',
    '前上面板与机型铭牌',
    '左侧显示屏与右侧丝印共用前横梁。',
    [0, 577, 241],
    [0, 65, 105]
  )
  box(cap, [404, 94, 32], [0, 0, 0], alloy, 0.72)
  box(cap, [405, 7, 35], [0, -47, -2], ink, 0.72)
  text(cap, 'Bambu', [125, 26, 16.2], 32, 7, '#21272b')
  text(cap, 'Lab', [118, 19, 16.2], 16, 7, '#21272b')
  text(cap, id.toUpperCase(), [166, 22, 16.2], 42, 16, '#21272b')
  const screen = display(cap, id)
  const top = part(body, 'h2-body-lid', '钢化玻璃顶盖', '长条形活动风门位于顶盖前方。', [0, 622, 0], [0, 152, -30])
  slab(top, 488, 511, 8, 24, 1, [0, 0, 0], graphite, true, [contour(409, 429, 12)])
  windowPane(top, 412, 432, 13, [0, 3, 0], 0.19).rotation.x = -Math.PI / 2
  for (const s of sides) {
    box(top, [14, 21, 440], [229 * s, -13, 0], charcoal, 1)
    for (const z of [-190, 0, 190]) fastener(top, [226 * s, 3, z], 'y', 2.4)
  }
  cyl(top, 7, 2, [228, 4, 230], ink)
  cyl(top, 5, 2, [228, 4, 230], mat('#c9d3d9'))
  box(top, [15, 0.8, 6], [-227, 4, 228], ink, 0.25)
  const damper = part(
    top,
    'h2-body-vent',
    '自动风门',
    '开度随仿真散热状态变化，位于顶盖前横梁。',
    [0, 1.8, 223],
    [0, 51, 39]
  )
  box(damper, [401, 4, 18], [0, 0, 8], silver, 0.96)
  const hinge = door(body)
  const back = backPanel(body, id)
  const lamps = sides.map((s) => {
    const led = new T.PointLight(0xe6efff, 27000, 690, 2)
    led.position.set(148 * s, 492, 65)
    body.add(led)
    box(body, [9, 8, 290], [201 * s, 517, -6], new T.MeshBasicMaterial({ color: 0xe2f1ff }), 0.76)
    return led
  })
  // A single-sided view of the chamber lining. A close camera outside
  // the enclosure can still see in, while far walls remain behind the
  // mechanisms as in the in-chamber footage.
  const lining = group(body)
  const sheet = new T.MeshStandardMaterial({ color: 0x34383b, metalness: 0.33, roughness: 0.58 })
  for (const s of sides) {
    const wall = new T.Mesh(new T.PlaneGeometry(496, 588), sheet)
    wall.position.set(241 * s, 324, 0)
    wall.rotation.y = (-s * Math.PI) / 2
    lining.add(wall)
  }
  const backsheet = new T.Mesh(new T.PlaneGeometry(482, 588), sheet)
  backsheet.position.set(0, 324, -247)
  lining.add(backsheet)
  const roof = new T.Mesh(new T.PlaneGeometry(482, 494), sheet)
  roof.position.y = 617
  roof.rotation.x = Math.PI / 2
  lining.add(roof)
  const obstruction = [top, cap, hinge, back, ...sidesheets]
  const cutaway = new Set(['bed', 'tip', 'model', 'waste', 'cut', 'switcher', 'tower', 'paths', 'rack', 'swap', 'bank'])
  return (f: Frame, explode: number, lens: string) => {
    const inside = cutaway.has(lens) && explode === 0
    for (const obj of obstruction) obj.visible = !inside
    lining.visible = inside
    // Preserve the through view of both the inner gate and rear outlet.
    backsheet.visible = lens !== 'waste'
    for (const lamp of lamps) lamp.intensity = (inside ? 32000 : 27000) * (1 - 0.7 * explode)
    hinge.rotation.y = lens === 'cabinet' ? -1.82 : 0
    damper.rotation.x = -0.47 * f.fan
    screen(f)
  }
}
