import * as THREE from 'three'
import { fastener } from './kit'
export { fastener } from './kit'
import { box, group, mat, part, tube, cyl, type V } from './kit'

export const shell = mat(0xf5f6f6, 0.045, 0.37)
export const trim = mat(0x73777f, 0.28, 0.42)
export const edge = mat(0x444851, 0.28, 0.42)
export const rail = mat(0xbec2c7, 0.68, 0.36)
export const frame = mat(0xd9dbde, 0.46, 0.32)
export const steel = mat(0xa1a5ab, 0.78, 0.29)
export const rubber = mat(0x252730, 0.07, 0.65)
export const shade = mat(0x11151b, 0, 0.72)
export const glass = mat(0x16191f, 0.12, 0.14)

export function canvas(w: number, h: number) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  const tex = new THREE.CanvasTexture(el)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return { ctx: el.getContext('2d')!, tex }
}

function face(g: THREE.Object3D, width: number, height: number, map: THREE.Texture, p: V, transparent = false) {
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map, transparent, alphaTest: 0.02, toneMapped: false })
  )
  panel.position.set(...p)
  g.add(panel)
  return panel
}

export function vents(g: THREE.Object3D, p: V, nx: number, ny: number, pitch: number) {
  const { ctx, tex } = canvas(nx * 16, ny * 16)
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      ctx.fillStyle = '#afb2b7'
      ctx.beginPath()
      ctx.arc(8 + i * 16, 8 + j * 16, 4.8, 0, 2 * Math.PI)
      ctx.fill()
      ctx.fillStyle = '#262833'
      ctx.beginPath()
      ctx.arc(8 + i * 16, 7.5 + j * 16, 4.1, 0, 2 * Math.PI)
      ctx.fill()
    }
  return face(g, nx * pitch, ny * pitch, tex, p, true)
}

// XY-rounded panel, extruded in the local Z direction. Rotating it by -π/2 lays it flat.
export function contour(w: number, h: number, r: number) {
  const shape = new THREE.Shape()
  const a = w / 2,
    b = h / 2,
    k = r
  shape.moveTo(a, b - k)
  shape.absarc(a - k, b - k, k, 0, Math.PI / 2, false)
  shape.absarc(-a + k, b - k, k, Math.PI / 2, Math.PI, false)
  shape.absarc(-a + k, -b + k, k, Math.PI, 1.5 * Math.PI, false)
  shape.absarc(a - k, -b + k, k, 1.5 * Math.PI, 2 * Math.PI, false)
  shape.closePath()
  return shape
}

export function slab(
  g: THREE.Object3D,
  w: number,
  h: number,
  depth: number,
  r: number,
  bevel: number,
  pos: V,
  paint: THREE.Material,
  horizontal = true,
  holes: THREE.Path[] = []
) {
  const shape = contour(w - 2 * bevel, h - 2 * bevel, r - bevel)
  shape.holes = holes
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    curveSegments: 5,
    bevelEnabled: bevel > 0,
    bevelSegments: 3,
    bevelSize: bevel,
    bevelThickness: bevel,
  })
  geometry.translate(0, 0, bevel - depth / 2)
  // Smooth the rolled edges analytically. Keep intentionally sharp faces inside holes.
  const { position, normal } = geometry.attributes
  const v = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const dx = x - THREE.MathUtils.clamp(x, r - w / 2, w / 2 - r)
    const dy = y - THREE.MathUtils.clamp(y, r - h / 2, h / 2 - r)
    const axial = z - THREE.MathUtils.clamp(z, bevel - depth / 2, depth / 2 - bevel)
    const d = Math.hypot(dx, dy)
    if (d < r - bevel - 0.002) continue
    const k = Math.max(0, 1 - (r - bevel) / d)
    v.set(k * dx, k * dy, axial).normalize()
    normal.setXYZ(i, v.x, v.y, v.z)
  }
  if (horizontal) geometry.rotateX(-Math.PI / 2)
  const obj = new THREE.Mesh(geometry, paint)
  obj.position.set(...pos)
  obj.castShadow = obj.receiveShadow = true
  g.add(obj)
  return obj
}

export function plateMaterial() {
  const { ctx, tex } = canvas(1536, 1536)
  // A fixed grain seed keeps the plate's roughness and color stable between replays.
  const data = ctx.createImageData(1536, 1536)
  let seed = 1701
  for (let i = 0; i < data.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const u = seed / 4294967295
    // A darker binder with scattered reflective gold flecks, not uniform sand.
    const noise = 102 * u + 90 * u ** 11
    data.data[i] = 75 + noise
    data.data[i + 1] = 57 + noise * 0.86
    data.data[i + 2] = 42 + noise * 0.64
    data.data[i + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  ctx.fillStyle = '#f1ebdc'
  ctx.font = 'bold 28px Arial'
  ctx.save()
  ctx.translate(44, 521)
  ctx.rotate(-Math.PI / 2)
  ctx.fillText('Bambu Textured PEI Plate', 0, 0)
  ctx.restore()
  ctx.fillRect(110, 1491, 990, 33)
  ctx.fillStyle = '#5c5041'
  ctx.font = 'bold 19px Arial'
  ctx.fillText(
    '⚠   CAUTION HOT SURFACE     /     CLEAN WITH DETERGENT AND WATER                       PLA    PETG    ABS    TPU    PC',
    122,
    1515,
    965
  )
  ctx.fillStyle = '#f1ebdc'
  ctx.font = 'bold 25px Arial'
  ctx.fillText('Bambu Lab', 1130, 1516)
  for (let i = 0; i < 2; i++) {
    const x = 24 + i * 38
    ctx.beginPath()
    ctx.moveTo(x, 1491)
    ctx.lineTo(x + 28, 1491)
    ctx.lineTo(x + 42, 1524)
    ctx.lineTo(x + 14, 1524)
    ctx.fill()
  }
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex,
    bumpMap: tex,
    bumpScale: 0.26,
    metalness: 0.48,
    roughness: 0.51,
  })
}

export function makeDisplay(base: THREE.Group) {
  const display = part(
    base,
    'display',
    '3.5 英寸触摸屏',
    '前右侧可折叠 IPS 面板。画面同步显示模拟温度和打印进度。',
    [181, 70, 162],
    [83, 3, 55]
  )
  const pivot = group(display)
  pivot.rotation.x = -0.89
  tube(
    display,
    [
      [-36, -42, 12],
      [-26, -34, 9],
      [-18, -22, 4],
      [-9, -14, 0],
      [0, -12, -2],
    ],
    8.3,
    frame
  )
  cyl(display, 9, 22, [-28, -38, 8], frame, 'x')
  cyl(display, 8, 27, [0, -10, -2], frame, 'x')
  cyl(display, 3.5, 28, [0, -10, -2], trim, 'x')
  box(pivot, [28, 13, 7], [0, -14, -7], trim, 0.8)
  const flex = part(pivot, 'lcd-fpc', '触摸屏排线', '金色柔性排线从转轴附近接入显示面板。', [0, 0, 0], [0, 0, 11])
  box(flex, [16, 26, 0.35], [0, -10, 4.53], 0xca8633)
  for (let k = -6; k <= 6; k++) box(flex, [0.37, 22, 0.22], [k, -10, 4.75], 0xffcd74)
  box(flex, [19, 5, 1.4], [0, 3, 4.6], edge, 0.3)
  slab(pivot, 87, 60, 9, 6, 1.9, [0, 0, 0], shell, false)
  const screen = part(
    pivot,
    'display-glass',
    '盖板与液晶模组',
    '黑色边框内的显示区域采用 320 × 240 分辨率。界面为模拟绘制。',
    [0, 0, 4.7],
    [0, 0, 18]
  )
  slab(screen, 85.7, 58.7, 1.4, 5, 0.5, [0, 0, 0], glass, false)
  const { ctx, tex } = canvas(320, 240)
  face(screen, 70.8, 53.1, tex, [0, 0, 0.82])
  let prev = ''
  return (nozzle: number, bed: number, progress: number) => {
    const current = [Math.round(nozzle), Math.round(bed), Math.floor(100 * progress)].join('-')
    if (prev === current) return
    prev = current
    ctx.fillStyle = '#1e2129'
    ctx.fillRect(0, 0, 320, 240)
    ctx.font = 'bold 14px Arial'
    ctx.fillStyle = '#eaecef'
    ctx.fillText('A1', 8, 18)
    ctx.fillText('◈  ' + Math.round(nozzle) + '°C     ▱  ' + Math.round(bed) + '°C', 133, 18, 145)
    for (let i = 0; i < 4; i++) ctx.fillRect(288 + i * 6, 16 - 3 * i, 4, 3 * i + 3)
    ctx.fillStyle = '#373a44'
    ctx.beginPath()
    ctx.roundRect(2, 28, 316, 133, 8)
    ctx.fill()
    ctx.fillStyle = '#f7f8fa'
    ctx.font = 'bold 17px Arial'
    ctx.fillText(progress === 1 ? '打印完成' : progress > 0 ? '正在打印' : '就绪', 19, 57)
    ctx.font = 'bold 34px Arial'
    ctx.fillText(Math.floor(100 * progress) + '%', 19, 106)
    ctx.fillStyle = '#505660'
    ctx.beginPath()
    ctx.roundRect(18, 136, 283, 7, 3)
    ctx.fill()
    ctx.fillStyle = '#62cb8c'
    ctx.beginPath()
    ctx.roundRect(18, 136, Math.max(2, 283 * progress), 7, 3)
    ctx.fill()
    // Isometric layer stack on the preview area.
    for (const y of [103, 90, 77]) {
      ctx.beginPath()
      ctx.moveTo(193, y)
      ctx.lineTo(237, y - 22)
      ctx.lineTo(281, y)
      ctx.lineTo(237, y + 21)
      ctx.closePath()
      ctx.fillStyle = '#d9efe7'
      ctx.fill()
      ctx.strokeStyle = '#4e8f79'
      ctx.lineWidth = 3
      ctx.stroke()
    }
    ;['打印', '控制', '设置', '助手'].forEach((txt, i) => {
      const x = 40 + i * 80
      ctx.fillStyle = '#373a44'
      ctx.beginPath()
      ctx.roundRect(x - 38, 168, 75, 69, 7)
      ctx.fill()
      ctx.fillStyle = i === 3 ? '#5fdc98' : '#fafafa'
      ctx.font = '26px Arial'
      ctx.textAlign = 'center'
      ctx.fillText(['▧', '☷', '⚙', '◉'][i], x, 201)
      ctx.font = 'bold 12px Arial'
      ctx.fillText(txt, x, 225)
      ctx.textAlign = 'start'
    })
    tex.needsUpdate = true
  }
}

// Reuse the same vertex arrays while the endpoints of the two looms move.
export function loom(parent: THREE.Group, points: V[], radius: number, length: number) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  const count = 38,
    sides = 10
  const geo = new THREE.TubeGeometry(curve, count, radius, sides)
  const { ctx, tex } = canvas(128, 128)
  const weave = ctx.createImageData(128, 128)
  for (let i = 0; i < 128; i++)
    for (let j = 0; j < 128; j++) {
      const u = (i + j) % 32,
        v = (128 + i - j) % 32
      const k = 4 * (128 * j + i)
      const first = (Math.floor((i + j) / 32) + Math.floor((128 + i - j) / 32)) % 2 === 0
      const a = (first ? u : v) / 32
      const value = 22 + Math.round(Math.sin(a * Math.PI) ** 2 * (16 + 10 * Math.cos(a * Math.PI * 8)))
      weave.data.set([value, value + 2, value + 7, 255], k)
    }
  ctx.putImageData(weave, 0, 0)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(38, 3)
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.15, roughness: 0.55 })
  )
  mesh.frustumCulled = false
  mesh.userData.dynamic = mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  const pos = geo.attributes.position,
    normal = geo.attributes.normal
  const tangent = new THREE.Vector3(),
    center = new THREE.Vector3(),
    next = new THREE.Vector3()
  const up = new THREE.Vector3(),
    left = new THREE.Vector3()
  return (path: (bend: number) => V[]) => {
    // Solve the length of the same sampled spline used to place the mesh rings.
    // When exploded, a stretched loom illustrates the original connections.
    let low = 0,
      high = 235
    for (let n = 0; n < 12; n++) {
      const bend = (low + high) / 2
      path(bend).forEach((p, i) => curve.points[i].set(...p))
      let span = 0
      curve.getPoint(0, center)
      for (let i = 1; i <= count; i++) {
        curve.getPoint(i / count, next)
        span += center.distanceTo(next)
        center.copy(next)
      }
      if (span < length) low = bend
      else high = bend
    }
    up.set(1, 0, 0)
    curve.getPoint(0, center)
    for (let i = 0; i <= count; i++) {
      curve.getPoint(Math.min(1, (i + 1) / count), next)
      if (i < count) tangent.subVectors(next, center).normalize()
      if (Math.abs(tangent.dot(up)) > 0.999) up.set(0, 1, 0)
      left.crossVectors(tangent, up).normalize()
      up.crossVectors(left, tangent).normalize()
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2
        const x = -Math.cos(a),
          y = Math.sin(a),
          k = i * (sides + 1) + j
        const nx = x * up.x + y * left.x,
          ny = x * up.y + y * left.y,
          nz = x * up.z + y * left.z
        pos.setXYZ(k, center.x + radius * nx, center.y + radius * ny, center.z + radius * nz)
        normal.setXYZ(k, nx, ny, nz)
      }
      center.copy(next)
    }
    pos.needsUpdate = normal.needsUpdate = true
    geo.computeBoundingSphere()
  }
}

// Pulley rotation and tooth travel come from the same signed displacement, including while scrubbing.
export function driveLoop(parent: THREE.Group, axis: 'x' | 'y', from: number, to: number, radius: number) {
  const alongX = axis === 'x'
  const length = to - from,
    center = (from + to) * 0.5,
    pitch = 2
  const pulleys = [from, to].map((u) => {
    const wheel = group(parent, alongX ? [u, 0, 0] : [0, 0, u])
    const face = group(wheel)
    if (!alongX) face.rotation.y = Math.PI / 2
    cyl(face, radius, 6.4, [0, 0, 0], edge, 'z')
    cyl(face, radius * 0.85, 7.2, [0, 0, 0], steel, 'z')
    cyl(face, 4, 8, [0, 0, 0], mat(0xc89e61, 0.7, 0.3), 'z')
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2,
        r = radius * 0.62
      cyl(face, 1.1, 7.64, [Math.cos(a) * r, Math.sin(a) * r, 0], shade, 'z', 10)
    }
    fastener(face, [0, 0, 4], 'z', 2.4)
    return wheel
  })
  const { ctx, tex } = canvas(32, 32)
  ctx.fillStyle = '#292b31'
  ctx.fillRect(0, 0, 32, 32)
  ctx.fillStyle = '#43464c'
  ctx.fillRect(0, 0, 12, 32)
  ctx.fillStyle = '#111319'
  ctx.fillRect(20, 0, 6, 32)
  tex.wrapS = THREE.RepeatWrapping
  tex.repeat.x = length / pitch
  const bands = [-1, 1].map((side) => {
    const map = tex.clone()
    const paint = new THREE.MeshStandardMaterial({ map, roughness: 0.7 })
    const band = group(parent, alongX ? [center, side * radius, 0] : [0, side * radius, center])
    if (!alongX) band.rotation.y = -Math.PI / 2
    box(band, [length, 1.62, 6.2], [0, 0, 0], paint)
    return (travel: number) => {
      map.offset.x = ((-side * travel) / pitch) % 1
    }
  })
  return (travel: number) => {
    for (const advance of bands) advance(travel)
    for (const wheel of pulleys) wheel.rotation[alongX ? 'z' : 'x'] = (alongX ? -travel : travel) / radius
  }
}
