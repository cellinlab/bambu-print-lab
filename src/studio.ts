import { createP3Frame } from './machine/p3-frame'
import { createP3AMS } from './machine/p3-ams'
import { createASeries } from './machine/a-series'
import { createCoreSeries } from './machine/core-series'
import { createH2Series } from './machine/h2-series'
import { createBoxAMS } from './machine/box-ams'
import { profile } from './sim/profiles'
import { createH3Tools } from './machine/h3-tools'
import { createH3Frame } from './machine/h3-frame'
import { createH3AMS } from './machine/h3-ams'
import { h3Colors, type Machine } from './sim/motion'
import * as T from 'three'
import { occlusion } from './occlusion'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { createSection } from './machine/section'
import { createHead } from './machine/head'
import { createAMS } from './machine/ams'
import { createChassis } from './machine/chassis'
import { batch, type V, type PartInfo } from './machine/kit'
import { deposits } from './sim/plastic'
import { colorSet, sample, type Frame, type Job } from './sim/motion'

import { distancesFor, type View, type Fixed } from './lenses'
export { views, type View } from './lenses'
const vec = (...v: V) => new T.Vector3(...v)
function isChildOf(node: T.Object3D | null, id: string) {
  while (node) {
    if (node.userData.part?.id === id) return true
    node = node.parent
  }
  return false
}
const partOf = (obj: T.Object3D | null): string => {
  while (obj) {
    if (obj.userData.part) return obj.userData.part.id
    obj = obj.parent
  }
  return ''
}

function lighting(scene: T.Scene, renderer: T.WebGLRenderer) {
  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const map = pmrem.fromScene(room, 0.04)
  scene.environment = map.texture
  scene.environmentIntensity = 0.6
  room.dispose()
  pmrem.dispose()
  const key = new T.DirectionalLight(0xfff9f2, 1.6)
  key.position.set(-375, 1070, 570)
  key.target.position.set(140, 110, 0)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -630, right: 630, top: 650, bottom: -650, near: 50, far: 2100 })
  key.shadow.bias = -0.0003
  key.shadow.normalBias = 0.55
  key.shadow.radius = 3.5
  const fill = new T.DirectionalLight(0xdceaff, 1.22)
  fill.position.set(460, 410, -600)
  scene.add(key, key.target, fill, new T.HemisphereLight(0xfdfdff, 0xc8cddd, 0.48))
  return map
}

function stage(scene: T.Scene) {
  // Opaque backdrop keeps the shadow and grid in linear color before tone mapping.
  const backdrop = document.createElement('canvas')
  backdrop.width = backdrop.height = 512
  const bg = backdrop.getContext('2d')!
  const gradient = bg.createRadialGradient(256, 304, 0, 256, 304, 375)
  gradient.addColorStop(0, '#eff1f5')
  gradient.addColorStop(0.65, '#dce0e7')
  gradient.addColorStop(1, '#c9ced7')
  bg.fillStyle = gradient
  bg.fillRect(0, 0, 512, 512)
  const textureBG = new T.CanvasTexture(backdrop)
  textureBG.colorSpace = T.SRGBColorSpace
  scene.background = textureBG
  const plane = new T.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2)
  const grid = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;
    void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `varying vec2 p;
    void main(){
      vec2 coord=p/50.;
      vec2 d=abs(fract(coord-.5)-.5)/fwidth(coord);
      float grid=1.-min(min(d.x,d.y),1.);
      gl_FragColor=vec4(vec3(1.),grid*.36*(1.-smoothstep(280.,1050.,length(p-vec2(140.,0.)))));
    }`,
    })
  )
  const floor = new T.Mesh(plane, new T.ShadowMaterial({ opacity: 0.11, depthWrite: false }))
  floor.receiveShadow = true
  floor.position.y = 0.01
  floor.renderOrder = 1
  scene.add(grid, floor)
  const ao = new T.Group()
  const soft = document.createElement('canvas')
  soft.width = soft.height = 256
  const ctx = soft.getContext('2d')!
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [v, alpha] of [
    [0, 0.9],
    [0.46, 0.76],
    [0.68, 0.45],
    [0.86, 0.12],
    [1, 0],
  ])
    g.addColorStop(v, 'rgba(13,17,26,' + alpha + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const texture = new T.CanvasTexture(soft)
  for (const [x, z, w, h, opacity] of [
    [0, 10, 565, 565, 0.27],
    [0, 20, 411, 476, 0.46],
    [425, -30, 452, 355, 0.29],
    [431, -30, 336, 306, 0.4],
    [-105, 163, 127, 52, 0.44],
    [105, 163, 127, 52, 0.44],
  ]) {
    const shade = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity })
    )
    shade.rotation.x = -Math.PI / 2
    shade.position.set(x, 0.09, z)
    shade.renderOrder = 2
    ao.add(shade)
  }
  scene.add(ao)
  return {
    grid,
    floor,
    ao,
    textureCleanup: () => {
      textureBG.dispose()
      texture.dispose()
    },
  }
}

function axes(canvas: HTMLCanvasElement, camera: T.Camera) {
  const ctx = canvas.getContext('2d')!
  const dirs = [vec(1, 0, 0), vec(0, 0, -1), vec(0, 1, 0)]
    .map((p, i) => ({ p: p.applyQuaternion(camera.quaternion.clone().invert()), i }))
    .sort((a, b) => a.p.z - b.p.z)
  ctx.clearRect(0, 0, 160, 160)
  ctx.font = 'bold 23px Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineCap = 'round'
  for (const { p, i } of dirs) {
    const a = Math.atan2(-p.y, p.x)
    const len = 24 + 25 * Math.hypot(p.x, p.y)
    ctx.fillStyle = ctx.strokeStyle = ['#de4035', '#2477d8', '#12963c'][i]
    ctx.save()
    ctx.translate(80, 80)
    ctx.rotate(a)
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(len - 8, 0)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(len + 3, 0)
    ctx.lineTo(len - 12, 7)
    ctx.lineTo(len - 12, -7)
    ctx.fill()
    ctx.restore()
    ctx.fillText('XYZ'[i], 80 + Math.cos(a) * (len + 17), 80 + Math.sin(a) * (len + 17))
  }
  ctx.fillStyle = '#808b9b'
  ctx.beginPath()
  ctx.arc(80, 80, 9, 0, Math.PI * 2)
  ctx.fill()
}

export function createStudio(
  host: HTMLDivElement,
  axisCanvas: HTMLCanvasElement,
  onPick: (id: string) => void,
  machine: Machine = 'a1'
) {
  const h3 = machine === 'h3c'
  const cfg = profile(machine)
  let station = cfg.tower
  let center: [number, number] = [0, 0]
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(29, 1, 0.5, 5500)
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 0.91
  const post = renderer.extensions.has('EXT_color_buffer_float') ? occlusion(renderer, scene, camera) : undefined
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const env = lighting(scene, renderer)
  const { grid, floor, ao, textureCleanup } = stage(scene)
  const backdrop = scene.background,
    dark = new T.Color(0x17191d)
  host.append(renderer.domElement)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.14
  controls.minDistance = 7
  controls.maxDistance = 3200
  controls.zoomToCursor = true
  controls.screenSpacePanning = true
  const section = createSection(scene)
  const root = new T.Group()
  scene.add(root)
  const open = machine === 'a1mini' || machine === 'a2l' ? createASeries(root, machine) : undefined
  const boxed =
    machine === 'h2s' || machine === 'h2c' || machine === 'h2d'
      ? createH2Series(root, machine)
      : machine === 'a1' || machine === 'a1mini' || machine === 'a2l' || machine === 'h3c' || machine === 'p3c'
      ? undefined
      : createCoreSeries(root, machine)
  const boxAMS = boxed ? createBoxAMS(root, machine) : undefined
  const a1 =
    machine !== 'a1'
      ? undefined
      : (() => {
          const chassis = createChassis(root),
            head = createHead(chassis.beam)
          return { chassis, head, ams: createAMS(root, head.ports) }
        })()
  const h = cfg.swap
    ? (() => {
        const frame = cfg.p3 ? createP3Frame(root) : createH3Frame(root),
          tools = createH3Tools(root, cfg.p3)
        const upper = new T.Group()
        root.add(upper)
        return { frame, tools, upper, ams: cfg.p3 ? createP3AMS(upper) : createH3AMS(upper) }
      })()
    : undefined
  if (h) {
    for (const light of scene.children)
      if (light instanceof T.DirectionalLight && light.castShadow) {
        light.position.set(-650, 1550, 1080)
        light.target.position.set(0, 480, 0)
        Object.assign(light.shadow.camera, { left: -850, right: 850, top: 810, bottom: -865, far: 2800 })
        light.shadow.camera.updateProjectionMatrix()
      }
  }
  const parts: PartInfo[] = []
  const shanks: T.Mesh[] = []
  const counts = new Map<string, number>()
  root.traverse((node) => {
    if (node.userData.shank && node instanceof T.Mesh) {
      node.visible = false
      shanks.push(node)
    }
    if (node.userData.fastener) {
      const { axis, sign, radius } = node.userData.fastener as { axis: 'x' | 'y' | 'z'; sign: number; radius: number }
      const owner = partOf(node.parent)
      const title = parts.find((p) => p.id === owner)?.title ?? '机架'
      const idx = (counts.get(owner) ?? 0) + 1
      counts.set(owner, idx)
      const offset = vec(0, 0, 0)
      offset[axis] = sign * radius * 9
      node.name = 'bolt-' + owner + '-' + idx
      node.userData.part = {
        id: node.name,
        title: title + ' · 螺钉 ' + idx,
        rest: node.position.clone(),
        offset,
        desc: '沿安装轴线展开。螺纹和长度为示意，编号仅用于在本模型中定位。',
      }
    }
    if (node.userData.part) parts.push({ ...node.userData.part, node })
  })
  const platform = cfg.core ? parts.find((p) => p.id === (cfg.h2 ? 'h2-bed-main' : 'core-bed'))?.node : undefined
  batch(root)
  parts.find((p) => p.id === 'wiper')?.node.traverse((o) => o.layers.enable(1))
  scene.traverse((o) => {
    if (o instanceof T.Light) o.layers.enable(1)
  })
  let job: Job | undefined
  let plastic: ReturnType<typeof deposits> | undefined
  let view: View = 'all',
    frame: Frame | undefined,
    exploded = 0,
    selected = '',
    solo = false,
    mode = false
  let colors = cfg.channels > 4 ? h3Colors : colorSet,
    preview = true,
    modelSize: V = [60, 31, 48]
  let dirty = true
  const active = new Map<T.Mesh, T.Material>()
  let lens: Fixed = 'all'
  function shot(): Fixed {
    if (view !== 'follow') return view
    if (!frame) return 'all'
    if (cfg.swap && ['lower', 'dock', 'pickup', 'exchange', 'raise'].includes(frame.phase)) return 'rack'
    if (frame.phase === 'travel' && frame.detached) return cfg.swap ? 'printer' : 'ams'
    if (['liftBank', 'lowerBank', 'storeTip', 'slideTip', 'fetchTip'].includes(frame.phase)) return 'bank'
    if (frame.phase === 'switch' || frame.phase === 'settle') return 'switcher'
    if (frame.phase === 'brush' && frame.layer && cfg.id === 'x2d') return 'switcher'
    if (frame.phase === 'eject' || frame.phase === 'jog') return 'waste'
    if (frame.phase === 'photo') return 'printer'
    switch (frame.phase) {
      case 'cut':
        return 'cut'
      case 'load':
      case 'unload':
        return 'ams'
      case 'purge':
        return 'waste'
      case 'shake':
        return 'waste'
      case 'heat':
      case 'home':
        return 'all'
      case 'level':
      case 'park':
        return 'printer'
      case 'cool':
        return 'model'
      case 'tower':
        return 'tower'
      case 'recover':
      case 'retract':
      case 'travel':
        if (job?.towerVolume && Math.hypot(frame.x - station[0], frame.y - station[1]) < 29) return 'tower'
        if (!cfg.swap && Math.hypot(frame.x - cfg.waste[0], frame.y - cfg.waste[1]) < 29) return 'waste'
        return 'model'
      case 'brush':
      case 'prime':
        return 'tip'
      default:
        return 'model'
    }
  }
  function distances() {
    const f = mode ? undefined : frame
    const preset = distancesFor(lens, cfg, modelSize, station, exploded, f, job)
    if (lens === 'model' || lens === 'paths') {
      preset[0][0] += center[0]
      preset[0][2] -= center[1]
    }
    return preset
  }
  let previous = vec(0, 0, 0)
  let transition: { from: T.Vector3; eye: T.Vector3; to: T.Vector3; end: T.Vector3; t0: number } | undefined
  function fly(target: T.Vector3, dir: T.Vector3, height: number, width: number, animate = true) {
    const span = Math.max(height, width / camera.aspect) / 0.89
    const end = target.clone().addScaledVector(dir.normalize(), span / (2 * Math.tan((camera.fov * Math.PI) / 360)))
    if (animate)
      transition = {
        from: controls.target.clone(),
        eye: camera.position.clone(),
        to: target,
        end,
        t0: performance.now(),
      }
    else {
      transition = undefined
      camera.position.copy(end)
      controls.target.copy(target)
      controls.update()
    }
    dirty = true
  }
  // Inspection lenses remove only camera obstructions. They do not alter the
  // planned tool state, the carried filament or the bed transform.
  function machinePose(f: Frame | undefined) {
    const xyz = f ?? { x: 0, y: 0, z: 112 }
    if (a1) {
      const { chassis, head, ams } = a1
      chassis.beam.position.y = 76 + xyz.z + exploded * 112
      head.head.position.set(xyz.x, 0, 156 * exploded)
      chassis.bed.position.z = xyz.y
      const t = f?.time ?? 0
      const lengths = f?.lengths ?? [0, 0, 0, 0]
      chassis.update(t, f?.nozzle ?? 22, f?.bed ?? 22, t / (job?.duration || 1), f?.wipe ?? 0, xyz.z, xyz.x)
      head.update(
        t,
        lengths.reduce((a, b) => a + b, 0),
        f?.fan ?? 0,
        f?.cut ?? 0
      )
      ams.update(t, lengths, f?.slot ?? 0, colors, exploded, f)
      chassis.wiper.top.visible = lens !== 'scraper'
    } else if (open) open.update(f, colors, exploded, lens, (f?.time ?? 0) / (job?.duration || 1))
    else if (boxed && job) {
      const pose = f ?? sample(job, 0)
      boxed.update(pose, colors, exploded, lens)
      boxAMS?.update(pose, colors, exploded, lens)
    } else if (h && job) {
      const pose = f ?? sample(job, 0)
      const inside = ['model', 'witness', 'rack', 'swap', 'tip', 'tower', 'bed'].includes(lens)
      h.frame.update(pose, exploded, lens === 'cabinet' ? 1 : 0, inside, lens === 'witness')
      h.upper.visible = !inside
      h.tools.setInspect(inside && lens !== 'rack' && lens !== 'witness', lens === 'model' ? pose.attached : undefined)
      h.tools.update(pose, colors, exploded)
      // Material in the guide is inventory. Keep it separate from deposited E.
      h.ams.update(pose, colors, exploded, lens === 'ams' || lens === 'loader' ? 1 : 0, lens === 'loader')
    }
    if (plastic) plastic.group.position.set(0, cfg.bedY - (cfg.a ? 0 : xyz.z), cfg.a ? xyz.y : 0)
  }
  function setView(next: View, animate = true) {
    view = next
    lens = shot()
    const width = host.clientWidth || 1,
      height = host.clientHeight || 1
    scene.background = cfg.p3 && lens === 'witness' ? dark : backdrop
    scene.environmentIntensity = lens === 'witness' ? 0.51 : 0.6
    camera.fov = lens === 'witness' ? (cfg.p3 ? 36.8 : 47.866) : 29
    if (lens === 'witness' && cfg.p3) camera.clearViewOffset()
    else if (lens === 'witness') {
      // Principal point from the two seated collar positions (852 × 480).
      camera.setViewOffset(width, height, (11 * width) / 852, (8 * height) / 480, width, height)
    } else camera.setViewOffset(width, height, 0, height * 0.052, width, height)
    camera.updateProjectionMatrix()
    camera.layers.set(lens === 'scraper' ? 1 : 0)
    machinePose(mode ? undefined : frame)
    root.visible = view !== 'paths' && view !== 'section'
    section.cut.visible = view === 'section'
    // For a clear sightline to the rear purge flap or nozzle toggle, section
    // away the bed and the print together. The waste mesh remains visible.
    const behindBed = cfg.core && ['switcher', 'waste', 'bank'].includes(lens)
    if (platform) platform.visible = !behindBed
    if (plastic) plastic.group.visible = !section.cut.visible && !behindBed
    if (section.cut.visible) section.update(frame, colors)
    if (plastic && job) plastic.update(frame ?? sample(job, 0), colors, preview, mode ? 1 : 0, view === 'paths')
    floor.visible = ao.visible = !solo && exploded < 0.01 && root.visible && !(cfg.p3 && lens === 'witness')
    const [target, dir, h, w] = distances()
    previous.fromArray(target)
    fly(previous.clone(), vec(...dir), h, w, animate)
  }
  const observer = new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h)
    camera.setViewOffset(w, h, 0, h * 0.052, w, h)
    post?.resize()
    setView(view, false)
    if (selected) focus(selected, false)
  })
  observer.observe(host)
  controls.addEventListener('change', () => {
    dirty = true
  })
  controls.addEventListener('start', () => {
    transition = undefined
  })
  // A calibrated research camera is applied only for an explicit capture.
  // Called on a private studio instance; the next setView restores its lens.
  function render(now: number, capture?: { eye: V; target: V; fov: number; near?: number; roll?: number }) {
    if (transition) {
      const t = T.MathUtils.smootherstep(now - transition.t0, 0, 420)
      camera.position.lerpVectors(transition.eye, transition.end, t)
      controls.target.lerpVectors(transition.from, transition.to, t)
      dirty = true
      if (t === 1) transition = undefined
    }
    controls.update()
    if (!dirty && !capture) return
    dirty = false
    // At narrow aspects the bank camera backs through the left column and
    // the light bar. Keep an inspection volume around the right-hand rack.
    const depth = camera.position.distanceTo(controls.target)
    camera.near =
      lens === 'bank' && !selected ? Math.max(0.12, depth - 164) : Math.max(0.12, Math.min(5, depth * 0.009))
    if (capture) {
      camera.position.fromArray(capture.eye)
      controls.target.fromArray(capture.target)
      camera.lookAt(controls.target)
      if (capture.roll) camera.rotateZ(capture.roll)
      camera.fov = capture.fov
      camera.near = capture.near ?? 0.5
      camera.clearViewOffset()
    }
    camera.updateProjectionMatrix()
    if (post) post.render(camera.position.distanceTo(controls.target))
    else renderer.render(scene, camera)
    axes(axisCanvas, camera)
  }
  function pose(f: Frame | undefined) {
    if (section.cut.visible) section.update(f, colors)
    machinePose(f)
    if (plastic && job) {
      plastic.update(f ?? sample(job, 0), colors, preview, mode ? 1 : 0, view === 'paths')
    }
    if (!mode) {
      if (lens !== shot()) setView(view, false)
      const point = vec(...distances()[0])
      const delta = point.clone().sub(previous)
      controls.target.add(delta)
      camera.position.add(delta)
      if (transition) {
        transition.to.add(delta)
        transition.end.add(delta)
      }
      previous.copy(point)
    }
    dirty = true
  }
  function seek(t: number) {
    if (!job) return
    preview = t === 0
    frame = preview ? undefined : sample(job, t)
    pose(mode ? undefined : frame)
    return frame
  }
  function setJob(next: Job, size: V, origin: [number, number] = [0, 0]) {
    center = origin
    plastic?.dispose()
    station = next.station
    job = next
    modelSize = size
    plastic = deposits(scene, next)
    scene.add(plastic.bin)
    plastic.bin.traverse((o) => o.layers.enable(1))
    seek(0)
    setView(view, false)
  }
  function setExplosion(amount: number, inMode: boolean) {
    const was = mode
    mode = inMode
    exploded = amount
    for (const m of shanks) m.visible = (amount > 0.001 || solo) && (!solo || isChildOf(m, selected))
    for (const p of parts) p.node.position.copy(p.rest).addScaledVector(p.offset, amount)
    if (a1) a1.ams.ams.position.x = 425 + 190 * amount
    pose(mode ? undefined : frame)
    if (!mode || !was) {
      setView('all')
    } else if (!selected && view === 'all') setView('all', false)
    else if (selected) focus(selected, false)
    floor.visible = ao.visible = !solo && amount < 0.01
  }
  function focus(id: string, animate = true) {
    const node = parts.find((p) => p.id === id)?.node
    if (!node) return
    node.updateWorldMatrix(true, true)
    const bounds = new T.Box3().setFromObject(node, true)
    if (bounds.isEmpty()) return
    const center = bounds.getCenter(vec(0, 0, 0))
    const span = Math.max(18, bounds.getSize(vec(0, 0, 0)).length() * (solo ? 1.25 : 1.72))
    const dir = node.userData.fastener
      ? vec(-0.78, 0.48, 1).applyQuaternion(node.getWorldQuaternion(new T.Quaternion()))
      : vec(-0.53, 0.45, 1)
    fly(center, dir, span, span, animate)
  }
  function select(id: string, isolate = false) {
    selected = id
    solo = isolate && !!id
    active.forEach((m, obj) => {
      ;(obj.material as T.Material).dispose()
      obj.material = m
    })
    active.clear()
    const picked = parts.find((p) => p.id === id)?.node
    const included = new Set<T.Object3D>()
    picked?.traverse((node) => included.add(node))
    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return
      const relevant = included.has(obj)
      obj.visible = (!solo || relevant) && (!obj.userData.shank || exploded > 0.001 || solo)
      if (relevant && !solo && obj.material instanceof T.MeshStandardMaterial) {
        const m = obj.material.clone()
        m.emissive.set(0x10b568)
        m.emissiveIntensity = 0.38
        active.set(obj, obj.material)
        obj.material = m
      }
    })
    floor.visible = ao.visible = !solo && exploded < 0.01
    dirty = true
    if (id) focus(id)
    else setView('all')
  }
  let downX = 0,
    downY = 0
  const canvas = renderer.domElement
  const ray = new T.Raycaster()
  canvas.addEventListener('pointerdown', (e) => {
    downX = e.clientX
    downY = e.clientY
  })
  canvas.addEventListener('pointerup', (e) => {
    if (!mode || Math.hypot(downX - e.clientX, downY - e.clientY) > 4 || e.button !== 0) return
    const b = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2),
      camera
    )
    const hit = ray.intersectObject(root).find((h) => h.object.visible && partOf(h.object))
    if (hit) onPick(partOf(hit.object))
  })
  // Use the actual sliced layers and the actual reels as the sidebar thumbnails.
  function thumbnail(slot?: number) {
    const reel = slot !== undefined
    const obj = reel
      ? parts.find(
          (p) =>
            p.id ===
            (cfg.p3 ? 'p3-ams-spool-' : h3 ? 'h3-ams-spool-' : cfg.core ? 'box-spool-' : 'ams-spool-') + (slot + 1)
        )?.node
      : plastic?.body
    if (!obj) return ''
    const shot = new T.Scene()
    shot.environment = env.texture
    shot.environmentIntensity = 0.38
    const sun = new T.DirectionalLight(0xfff9f1, 1.45)
    sun.position.set(-2, 4, 3)
    const copy = obj.clone()
    copy.position.set(0, 0, 0)
    copy.rotation.set(0, 0, 0)
    shot.add(copy, sun, new T.HemisphereLight(0xffffff, 0xc4c7d0, 0.6))
    if (copy instanceof T.InstancedMesh) copy.count = copy.instanceMatrix.count
    const span = reel ? 209 : Math.max(...modelSize) * 1.01
    const w = reel ? 160 : 220,
      h = 180
    const cam = new T.OrthographicCamera((-span * w) / h / 2, (span * w) / h / 2, span / 2, -span / 2, 1, 2000)
    const target = reel ? vec(0, 0, 0) : vec(center[0], modelSize[2] * 0.49, -center[1])
    cam.position.copy(target).add(reel ? vec(-265, 136, 540) : vec(-230, 168, 530))
    cam.lookAt(target)
    const rt = new T.WebGLRenderTarget(w, h, { samples: 4 })
    rt.texture.colorSpace = T.SRGBColorSpace
    renderer.setRenderTarget(rt)
    renderer.render(shot, cam)
    const pixels = new Uint8Array(w * h * 4)
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, pixels)
    renderer.setRenderTarget(null)
    rt.dispose()
    if (copy instanceof T.InstancedMesh) copy.dispose()
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const context = c.getContext('2d')!
    const img = context.createImageData(w, h)
    for (let y = 0; y < h; y++) img.data.set(pixels.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4)
    context.putImageData(img, 0, 0)
    return c.toDataURL()
  }
  pose(undefined)
  setView('all', false)
  return {
    parts,
    render,
    seek,
    setJob,
    setView,
    setExplosion,
    select,
    thumbnail,
    paint(next: string[]) {
      colors = next
      pose(mode ? undefined : frame)
    },
    setSupports(show: boolean) {
      plastic?.setSupports(show)
      dirty = true
    },
    grid(show: boolean) {
      grid.visible = show
      dirty = true
    },
    zoom(scale: number) {
      transition = undefined
      const d = camera.position.sub(controls.target).multiplyScalar(scale)
      d.clampLength(controls.minDistance, controls.maxDistance).add(controls.target)
      dirty = true
    },
    destroy() {
      observer.disconnect()
      controls.dispose()
      plastic?.dispose()
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          o.material.dispose()
        }
      })
      textureCleanup()
      post?.dispose()
      env.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
export type Studio = ReturnType<typeof createStudio>
