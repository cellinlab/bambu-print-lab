// Source frame numbers are zero-based, inclusive. The caller supplies media
// explicitly. No credentials, media URLs with expiring tokens or video fetches.
const broadcast = 30000 / 1001
const entries = [
  [
    'p3c',
    'BV1UjyfzrEHN',
    '电解碳酸钠',
    '粉色归位 · 黄色接手',
    4385,
    4552,
    4392,
    30,
    'handoff',
    'witness',
    '从机内左侧观察，按画面计时。采用估计的 1、4 号位和替代试件，原始槽号与切片未知。',
  ],
  [
    'a1',
    'BV1mp4y1d7Xe',
    'A1 排废实拍',
    '右移与甩料',
    2558,
    2605,
    2563,
    30,
    'benchy',
    'printer',
    '对齐换色末段甩料。画面右侧为仿真，比较槽口、齿条与废丝脱离。',
  ],
  [
    'a1mini',
    'BV17H4y127hw',
    'A1 mini 自动续料',
    '离槽前最后一轮',
    1494,
    1520,
    1502,
    30,
    'refill',
    'printer',
    '自动续料的最后一次甩料后直接续印。实拍前段有加速与转场，早期等待和冲刷时间为估计。',
  ],
  [
    'a2l',
    'BV1bjEN6kEuz',
    'CNC Kitchen',
    '连续四轮甩料',
    48506,
    48571,
    48516,
    broadcast,
    'benchy',
    'printer',
    '以第一次右移前一帧对齐。比较相邻峰值、停留与离槽，工件和供料外设可能不同。',
  ],
  [
    'p1p',
    'BV1UT411r7Bx',
    '拓竹服务',
    '排料槽近景',
    1395,
    1560,
    1395,
    30,
    'benchy',
    'waste',
    '实拍为外挂换料，仿真为单喷嘴冲刷。只看卷丝与槽口位置，起止时间不同。',
  ],
  [
    'p1s',
    'BV12Ms7zMEJj',
    '老图丁',
    '正面观察铺丝',
    4500,
    4670,
    4500,
    30,
    'benchy-mono',
    'cabinet',
    '按源帧率连续播放，白色小船代替未知原件。比较头、热床和前门的位置，路径不重合。',
  ],
  [
    'p2s',
    'BV1fj4tzbEEE',
    '橙豆造物ing',
    '清料口的反向拨动',
    9699,
    9754,
    9704,
    30,
    'lighthouse',
    'waste',
    '对齐首次拨动，观察风扇外框和下方挡板的反向运动。原片讲解故障，三轮动作不能代表全部排废。',
  ],
  [
    'x1c',
    'BV1WSA5e2Edc',
    'Caliban511',
    '板前引料线与雷达位置',
    4296,
    4395,
    4296,
    30,
    'benchy-mono',
    'bed',
    '实拍前缘有深色料线，右侧沿开机模板重放末道引料。比较相对移动，无法确认实拍对应哪道引料或传感器状态。',
  ],
  [
    'x1e',
    'https://rutube.ru/video/bfd3518c252402538cf5bd89e704c973/?t=480',
    'iGo3D Russia',
    '六格收纳盒 · 外壁铺丝',
    28800,
    29039,
    28800,
    60,
    'six-tray',
    'cabinet',
    '前视近景。按原片 08:00–08:04 播放，源流包含重复画面。格盒几何与打印层高为估计。',
  ],
  [
    'x2d',
    'BV1uwQ3BGEJ2',
    '大鱼 DIY',
    '后方擦拭与双嘴切换',
    8556,
    8977,
    8563,
    30,
    'support-interface',
    'cabinet',
    '片内手机从 2.76 到 22.97 秒。按两次读数统一换算整段时间。仿真关闭塔，后方擦拭和停顿按该样本估计。',
  ],
  [
    'h2s',
    'BV1iDWvzzE4U',
    '叫我杰克大王',
    '观察送料转轮',
    10905,
    11094,
    10905,
    broadcast,
    'vase-wide',
    'tip',
    '原片镜头缓慢拉远。右侧用宽口花瓶代替原件，观察送料轮与喷嘴。轮速取自仿真切片。',
  ],
  [
    'h2d',
    'BV1HJ5yzEESD',
    '时雨没精神',
    '右嘴转左嘴',
    1504,
    1746,
    1509,
    broadcast,
    'support-interface',
    'tip',
    '以左嘴开始下降为基准，回到工件时逐渐拉远。原件和耗材配方未知。',
  ],
  [
    'h2c',
    'BV115SyBsE5C',
    '拓竹服务',
    '2 号归还 · 4 号取出',
    753,
    839,
    757,
    30,
    'koi',
    'bank',
    '对齐旧托座首次上升。为观察机构隐藏遮挡件。升降曲线拟合自本片，移动幅度不是编码器实测。',
  ],
  [
    'h3c',
    'BV1E14M6ZEMh',
    '大鱼 DIY',
    '6 号归还 · 2 号取出',
    13110,
    13228,
    13120,
    30,
    'handoff',
    'witness',
    '使用片内秒表逐帧还原时标，重复读数落在同一仿真时刻。以离件为零点。',
  ],
]
export const shots = entries.map(([machine, source, author, title, start, end, zero, fps, model, view, note]) => ({
  machine,
  source,
  author,
  title,
  start,
  end,
  zero,
  fps,
  model,
  view,
  note,
  url: source.startsWith('https:')
    ? source
    : 'https://www.bilibili.com/video/' + source + '/?t=' + Math.floor(start / fps),
}))

// Runs in a clean local browser on the same modules as the user interface.
export async function prepareShot(q) {
  const { machine, model, view } = q
  const { createStudio } = await import('/src/studio.ts')
  const { library } = await import('/src/sim/library.ts')
  const { plan, phases, sample, h3Colors } = await import('/src/sim/motion.ts')
  const { witnessColors, p3WitnessColors } = await import('/src/sim/witness.ts')
  const { cycles } = await import('/src/sim/cycles.ts')
  const { profile } = await import('/src/sim/profiles.ts')
  const cfg = profile(machine)
  const m = library(machine).find((e) => e.id === model)
  const paths = m.slice(0.2)
  const job = plan(paths, 0.2, undefined, { machine, id: model, tower: machine !== 'x2d' })
  const cs = cycles(job)
  const ranges = (p) => job.marks.filter((v) => v.phase === p)
  const start = () => {
    switch (machine) {
      case 'a1':
      case 'a2l':
      case 'a1mini':
        return ranges('purge')
          .filter((p) => p.time > cs[0].time && p.end < cs[0].end)
          .at(-1).end
      case 'p1p':
        return ranges('purge')[0].time + 0.8
      case 'p2s':
        return ranges('jog').find((p) => p.layer).time
      case 'p1s':
        return job.observations.skin.find((o) => o.layer > 4).time
      case 'x1c':
        return ranges('prime')[0].end - 4.5
      case 'x1e':
        return job.layers[30] + 3.05
      case 'h2c':
        return ranges('liftBank').find((p) => p.time > cs.find((c) => c.from === 1 && c.to === 3).time).time
      case 'h2d':
        return ranges('switch')[1].time
      case 'h2s':
        return job.layers[519] + 2.16
      default:
        return cs[0].time
    }
  }
  const anchor = start(),
    finish = ranges('park')[0].time
  const host = document.getElementById('stage')
  const studio = createStudio(host, document.createElement('canvas'), () => {}, machine)
  const colors = h3Colors.slice(0, cfg.channels)
  if (['p1p', 'p1s', 'h2d', 'x2d'].includes(machine)) colors.fill('#f5f4ef')
  if (machine === 'x1e') colors.fill('#202124')
  if (machine === 'a2l') colors[1] = '#9ce464'
  if (machine === 'x1c') colors.fill('#24262a')
  if (machine === 'h2s') colors.fill('#606369')
  if (model === 'refill') colors.splice(0, 4, ...(await import('/src/sim/refill.ts')).refillColors)
  studio.setJob(job, m.size, m.center)
  studio.paint(machine === 'h3c' ? witnessColors : machine === 'p3c' ? p3WitnessColors : colors)
  studio.grid(false)
  studio.setView(view, false)
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  const canvas = host.querySelector('canvas')
  const buffer = document.createElement('canvas')
  buffer.width = innerWidth
  buffer.height = innerHeight
  const ctx = buffer.getContext('2d', { alpha: false })
  const Z = cfg.bedY + (cfg.a ? sample(job, anchor).z : 0)
  const cam = (target, dir, d, fov, near = 0.5) => {
    const L = Math.hypot(...dir)
    return { target, eye: target.map((v, i) => v + (dir[i] * d) / L), fov, near }
  }
  const cameras = {
    a1: cam([-176.2, Z + 28, 0], [-0.008, 0.284, 1], 175, 67.17),
    a1mini: cam([134, Z + 68, 0], [0.068, 0.1275, 1], 1063, 25.27),
    a2l: cam([-43, Z - 36, 0], [0.226, 0.487, 1], 870, 30.8),
    p1p: cam([-52, Z + 8, -137], [0.01, 0.05, 1], 265, 25.5, 165),
    p1s: cam([-17, Z + 10, 0], [-0.14, 0.032, 1], 446, 25, 204),
    p2s: cam([-26, Z - 2, -137], [0.02, 0.01, 1], 288, 25, 176),
    x1e: { eye: [0, 357, 285], target: [0, 332, 0], fov: 18, near: 65 },
    x2d: cam([15, Z + 18, 0], [0, 0.11, 1], 582, 25, 391),
    h2c: { eye: [-174, 404, 204], target: [137, 412, 0], fov: 22.7, near: 209 },
  }
  window.snap = (delta, frac) => {
    if (machine === 'x1c') {
      const pan = Math.max(0, frac - 0.49)
      cameras.x1c = cam([11 + 43 * pan, Z + 13, 125], [0.01, 0.175, 1], 253, 22, 127)
    }
    const time = anchor + delta
    const f = studio.seek(time)
    const left = 5 * (f.phase === 'switch' ? f.switchRatio : f.attached === 0 ? 1 : 0)
    if (machine === 'h2d') {
      const ramp = Math.max(0, Math.min(1, (delta - 5.2) / 2.1))
      const returnToPart = Math.max(0, Math.min(1, (delta - 6.9) / 0.5))
      cameras.h2d = {
        eye: [94 - 51 * returnToPart, 422 + left + 20 * ramp, 59 + 180 * ramp],
        target: [99 - 51 * returnToPart, 402 + left, -180 + 153 * returnToPart],
        fov: 24 + 5 * ramp,
        near: 1 + 110 * ramp,
      }
    }
    if (machine === 'h2s') {
      const pull = Math.min(1, Math.max(0, (frac - 0.1) / 0.8))
      cameras.h2s = {
        eye: [-48 + 23 * pull, 473 - 8 * pull, 274 + 254 * pull],
        target: [-24 + 20 * pull, 433 - 73 * pull, 23],
        fov: 38,
        near: 70 + 260 * pull,
        roll: -0.055 * (1 - pull),
      }
    }
    studio.render(performance.now(), cameras[machine])
    ctx.fillStyle = '#212830'
    ctx.fillRect(0, 0, innerWidth, innerHeight)
    ctx.drawImage(canvas, 0, 0, innerWidth, innerHeight)
    const r = (v) => +v.toFixed(4)
    return {
      image: buffer.toDataURL('image/jpeg', 0.93),
      row: {
        sim: r(time),
        phase: phases[f.phase],
        x: r(f.x),
        y: r(f.y),
        z: r(f.z),
        slot: f.slot + 1,
        tool: f.attached + 1,
        hotend: f.hotend + 1,
        rack: r(f.rack),
        feed: r(f.feed),
        flow: r(f.flow),
        layer: f.layer,
      },
    }
  }
  return { name: cfg.name, anchor, finish }
}
