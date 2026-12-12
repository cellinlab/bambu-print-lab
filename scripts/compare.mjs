// Local rendering only. Supply decoded source frames and timer readings
// separately. The clip and its embedded image stream stay outside Git.
import { strict as assert } from 'node:assert'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const scratch = join(tmpdir(), 'h3clip')
const [truth = join(tmpdir(), 'h3truth'), destination = join(scratch, 'out'), work = scratch] = process.argv.slice(2)
const source = resolve(truth)
const out = resolve(destination)
const temp = resolve(work)
const first = 13110,
  last = 13228,
  fps = 30
const zero = 13120,
  clockStart = 13123,
  clockStop = 13217,
  lead = (clockStart - zero) / fps
const preview = process.env.H3_PREVIEW === '1'
const reference = 'https://www.bilibili.com/video/BV1E14M6ZEMh/?t=437'
const ms = (v) => Math.round(v * 1e6) / 1e6
const seconds = (n) => ms(n / fps)
const htmlName = 'H3C-6-to-2.html',
  videoName = 'H3C-6-to-2.mp4'

async function referenceFrames() {
  const [header, ...rows] = (await readFile(join(project, 'docs', 'h3c-6-to-2.csv'), 'utf8')).trim().split(/\r?\n/)
  const field = header.split(',').indexOf('onscreen_seconds')
  assert.ok(field >= 0, 'Missing timer field')
  const timer = new Map(
    rows.map((row) => {
      const cols = row.split(',')
      assert.notEqual(cols[field], '')
      return [+cols[0], +cols[field]]
    })
  )
  assert.equal(timer.get(clockStart), 0)
  assert.equal(timer.get(clockStop), 4.62)
  const raw = Array.from({ length: last - first + 1 }, (_, i) => {
    const frame = first + i,
      reading = timer.get(frame)
    const t =
      frame < clockStart
        ? (frame - zero) / fps
        : frame > clockStop
        ? lead + timer.get(clockStop) + (frame - clockStop) / fps
        : lead + reading
    return { frame, t: ms(t), reading }
  })
  assert.ok(
    raw.every((p, i) => Number.isFinite(p.t) && (!i || p.t >= raw[i - 1].t)),
    'Timer must be monotonic and complete'
  )
  const path = join(temp, 'source')
  await mkdir(path, { recursive: true })
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-framerate',
    String(fps),
    '-start_number',
    String(first),
    '-i',
    join(source, 'frames', '%d.png'),
    '-frames:v',
    String(raw.length),
    '-c:v',
    'libwebp',
    '-quality',
    '94',
    '-compression_level',
    '4',
    '-start_number',
    String(first),
    join(path, '%d.webp'),
  ])
  for (const p of raw)
    p.image = 'data:image/webp;base64,' + (await readFile(join(path, p.frame + '.webp'))).toString('base64')
  return raw
}

// The planner supplies both the old tool's final stroke and the new tool's
// first stroke. Only the old stroke defines the alignment to the recording.
async function captureStudio(browser, raw) {
  const server = await createServer({
    root: project,
    configFile: false,
    cacheDir: join(temp, 'vite'),
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 6368, hmr: false, watch: null },
    optimizeDeps: {
      include: [
        'three',
        'clipper-lib',
        'three/examples/jsm/loaders/STLLoader.js',
        'three/examples/jsm/controls/OrbitControls.js',
        'three/examples/jsm/environments/RoomEnvironment.js',
      ],
    },
  })
  const page = await browser.newPage({ viewport: { width: 852, height: 480 }, deviceScaleFactor: 1 })
  page.on('pageerror', (err) => console.error(err.message))
  try {
    await server.listen()
    const url = server.resolvedUrls.local[0]
    await page.route(url, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta charset="utf-8"><body style="margin:0"><div id="stage" style="width:852px;height:480px"></div></body>',
      })
    )
    await page.goto(url)
    const info = await page.evaluate(async () => {
      const { createStudio, views } = await import('/src/studio.ts')
      const { plan, phases } = await import('/src/sim/motion.ts')
      const { witness, witnessColors } = await import('/src/sim/witness.ts')
      const { cycles } = await import('/src/sim/cycles.ts')
      if (!('witness' in views)) throw Error('The fixed witness camera is required')
      const job = plan(witness.slice(0.2), 0.2, undefined, { machine: 'h3c', id: 'handoff' })
      const [handoff] = cycles(job)
      const stage = document.getElementById('stage')
      const studio = createStudio(stage, document.createElement('canvas'), () => {}, 'h3c')
      studio.setJob(job, witness.size)
      studio.paint(witnessColors)
      studio.grid(false)
      studio.setView('witness', false)
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const canvas = stage.querySelector('canvas')
      const buffer = document.createElement('canvas')
      buffer.width = 852
      buffer.height = 480
      const ctx = buffer.getContext('2d', { alpha: false })
      window.snap = (t) => {
        const f = studio.seek(handoff.time + t)
        studio.render(performance.now())
        ctx.fillStyle = '#20262d'
        ctx.fillRect(0, 0, 852, 480)
        ctx.drawImage(canvas, 0, 0, 852, 480)
        return {
          t,
          phase: f.phase,
          label: phases[f.phase],
          attached: f.attached,
          x: f.x,
          y: f.y,
          image: buffer.toDataURL('image/webp', 0.92),
        }
      }
      return { duration: handoff.end - handoff.time, cycle: handoff, layer: handoff.layer }
    })
    assert.equal(info.cycle.from, 5)
    assert.equal(info.cycle.to, 1)
    const end = seconds(Math.ceil(Math.max(raw.at(-1).t, info.duration + 0.3) * fps))
    const ticks = Array.from({ length: Math.round(end * fps) + 10 }, (_, i) => seconds(i - 9))
    const times = [...new Set([...ticks, ...raw.map((p) => p.t), ms(info.duration)])].sort((a, b) => a - b)
    const frames = []
    const sequence = preview ? [-0.3, 0, 0.25, 0.65, 1.5, 2.25, 3.55, 4.72, end] : times
    const start = Date.now()
    console.log('Fixed camera, cycle', info.cycle)
    for (const [i, t] of sequence.entries()) {
      const frame = await page.evaluate((t) => window.snap(t), t)
      frames.push(frame)
      if (i % 40 === 0 || i === sequence.length - 1)
        console.log('Studio', i + 1, '/', sequence.length, Math.round((Date.now() - start) / 1000) + 's')
    }
    const data = { ...info, ticks, frames }
    await writeFile(join(temp, preview ? 'probe.json' : 'render.json'), JSON.stringify(data))
    return data
  } finally {
    await page.close()
    await server.close()
  }
}

// One compositor for the offline viewer and MP4 so every clock, caption,
// source-frame choice and missing-image marker is identical in both.
function board() {
  const $ = (id) => document.getElementById(id)
  const data = JSON.parse($('archive').textContent)
  $('archive').remove()
  const { duration, ticks, frames, raw, layer } = data
  const start = ticks[0],
    end = ticks.at(-1)
  const canvas = $('view')
  const ctx = canvas.getContext('2d', { alpha: false })
  const paper = '#f3f5f7',
    muted = '#a7b4c5',
    dim = '#8795a9',
    blue = '#73dad2',
    gold = '#ffba73'
  const mono = 'ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace'
  const sans = '"PingFang SC","Microsoft Yahei",system-ui,sans-serif'
  const number = (t, n = 3) => (t < 0 ? '−' : '') + Math.abs(t).toFixed(n)
  function at(rows, t) {
    let a = 0,
      b = rows.length
    while (a < b) {
      const m = (a + b) >> 1
      if (rows[m].t <= t + 0.0000006) a = m + 1
      else b = m
    }
    return Math.max(0, a - 1)
  }
  const rect = (x, y, w, h, c) => {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  const line = (x, y, w, c, h = 1) => rect(x, y, w, h, c)
  function print(str, x, y, size, color = paper, weight = 500, align = 'left', font = sans) {
    ctx.font = weight + ' ' + size + 'px ' + font
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillText(str, x, y)
  }
  function dot(x, y, c, r = 5) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = c
    ctx.fill()
  }
  const left = 36,
    right = 912,
    w = 852,
    y = 164
  const plot = (t) => left + (1728 * (t - start)) / (end - start)
  const checkpoints = [{ t: 0, name: '停印' }]
  for (const [phase, name] of [
    ['dock', '还 6 号'],
    ['exchange', '空车'],
    ['pickup', '取 2 号'],
    ['raise', '回升'],
    ['tower', '擦料塔'],
  ]) {
    const f = frames.find((o) => o.phase === phase)
    if (f && f.t - checkpoints.at(-1).t > (end - start) * 0.069 && duration - f.t > 0.37)
      checkpoints.push({ t: f.t, name })
  }
  checkpoints.push({ t: duration, name: '恢复打印' })
  let current = 0,
    idx = 0,
    active = false,
    base = 0,
    wall = 0
  function draw(time, exact) {
    current = time
    idx = exact ?? at(raw, time)
    if (exact === undefined)
      while (idx > 0 && raw[idx].t === raw[idx - 1].t && Math.abs(raw[idx].t - time) < 0.000001) idx--
    const real = raw[idx],
      missing = time > raw.at(-1).t + 0.0000005
    const f = frames[at(frames, time)]
    const shot = f.attached < 0 ? '空车' : f.attached + 1 + ' 号头'
    const phase = time < 0 ? '原色打印' : time >= duration ? '恢复打印' : f.label
    rect(0, 0, 1800, 832, '#0c1119')
    print('H3C', left, 53, 37, paper, 730)
    line(139, 33, 2, '#3d4d5f', 40)
    print('6 号 → 2 号', 163, 53, 32, paper, 660)
    print('换头对照', 364, 53, 32, paper, 660)
    print(time < 0 ? '停印前' : '停印后', 1340, 53, 22, muted, 500)
    print(number(Math.abs(time)), 1662, 53, 47, paper, 620, 'right', mono)
    print('秒', 1680, 53, 23, muted)
    line(left, 96, 1728, '#2b3747')
    dot(left + 5, 131, blue, 6)
    print('实拍', left + 24, 131, 24, blue, 650)
    print('大鱼DIY', left + 96, 131, 21, muted)
    const clock =
      real.reading === undefined ? (time < 0.1 ? '计时前' : '计时后') : '片内计时 ' + real.reading.toFixed(2) + ' s'
    if (!missing) {
      print(clock, left + 654, 131, 20, muted, 520, 'right')
      print('#' + real.frame, left + w, 131, 22, paper, 570, 'right', mono)
      ctx.drawImage(real.pic, left, y, w, 480)
    } else {
      print('片段结束', left + w, 131, 21, muted, 520, 'right')
      rect(left, y, w, 480, '#151f2b')
      for (let i = 0; i < 31; i++) rect(left + 210 + i * 14, y + 191, 7, 2, '#384758')
      print('此时无实拍帧', left + w / 2, y + 236, 29, paper, 600, 'center')
      print(
        '最后一帧  #' + real.frame + '     停印后 ' + number(real.t) + ' 秒',
        left + w / 2,
        y + 280,
        20,
        muted,
        500,
        'center'
      )
    }
    dot(right + 5, 131, gold, 6)
    print('仿真', right + 24, 131, 24, gold, 650)
    print('第 ' + layer + ' 层   /   层高 0.20 mm', right + 96, 131, 20, muted)
    print(shot + '    ·    ' + phase, right + w, 131, 23, paper, 600, 'right')
    ctx.drawImage(f.pic, right, y, w, 480)
    const a = Math.min(1764, Math.max(left, plot(time)))
    const track = 700
    print('仿真进度', left, 674, 18, muted, 580)
    print('仅按停印时刻对齐    ·    实拍依片内计时回放    ·    仿真连续运行', left + 1728, 674, 18, muted, 500, 'right')
    line(left, track, 1728, '#354456', 4)
    line(left, track, Math.max(0, a - left), gold, 4)
    for (const p of checkpoints) {
      const px = plot(p.t)
      dot(px, track + 2, time >= p.t ? gold : '#647286', 5)
      print(p.name, px, 736, 19, time >= p.t ? paper : muted, 520, 'center')
    }
    dot(a, track + 2, '#0c1119', 12)
    dot(a, track + 2, paper, 8)
    line(left, 771, 1728, '#263141')
    print('实拍出处    哔哩哔哩  /  大鱼DIY  /  BV1E14M6ZEMh      约 07:17', left, 803, 18, muted)
    print(
      '实拍回到工件附近  4.72 s     ·     仿真恢复打印  ' + duration.toFixed(3) + ' s',
      left + 1728,
      803,
      19,
      paper,
      520,
      'right'
    )
    $('position').value = String(Math.round(((time - start) / (end - start)) * 1e5))
    $('status').textContent =
      (time < 0 ? '停印前 ' : '停印后 ') +
      number(Math.abs(time)) +
      ' s  ·  ' +
      (missing ? '无实拍帧' : '#' + real.frame) +
      '  ·  ' +
      phase
  }
  function pause() {
    active = false
    $('play').textContent = '播放'
    $('play').setAttribute('aria-pressed', 'false')
  }
  function seek(t, i) {
    pause()
    draw(Math.min(end, Math.max(raw[0].t, t)), i)
  }
  function step(n, sim = false) {
    if (sim || current > raw.at(-1).t + 0.0000005 || (idx === raw.length - 1 && n > 0)) {
      const next = n > 0 ? Math.floor(current * 30 + 0.0001) + 1 : Math.ceil(current * 30 - 0.0001) - 1
      const t = next / 30
      if (!sim && t <= raw.at(-1).t) seek(raw.at(-1).t, raw.length - 1)
      else seek(t)
      return
    }
    const i = Math.min(raw.length - 1, Math.max(0, idx + n))
    seek(raw[i].t, i)
  }
  function run(now) {
    if (!active) return
    const t = base + (now - wall) * 0.001 * Number($('speed').value)
    if (t >= end) {
      seek(end)
      return
    }
    draw(t)
    requestAnimationFrame(run)
  }
  function toggle() {
    if (active) {
      pause()
      return
    }
    active = true
    base = current >= end ? start : current
    wall = performance.now()
    $('play').textContent = '暂停'
    $('play').setAttribute('aria-pressed', 'true')
    requestAnimationFrame(run)
  }
  function bind() {
    $('play').onclick = toggle
    $('prev').onclick = () => step(-1)
    $('next').onclick = () => step(1)
    $('zero').onclick = () => seek(0)
    $('speed').onchange = () => {
      base = current
      wall = performance.now()
      $('speed').blur()
    }
    $('position').oninput = (e) => seek(start + ((end - start) * Number(e.target.value)) / 1e5)
    canvas.onclick = (e) => {
      const b = canvas.getBoundingClientRect()
      const x = ((e.clientX - b.left) * 1800) / b.width,
        y = ((e.clientY - b.top) * 832) / b.height
      if (y >= 656 && y < 766) {
        const t = start + ((x - left) / 1728) * (end - start)
        const closest = checkpoints.find((p) => Math.abs(plot(p.t) - x) < 42)
        seek(closest?.t ?? t)
      } else toggle()
    }
    document.onkeydown = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.tagName === 'SELECT') return
      switch (e.code) {
        case 'ArrowLeft':
          step(-1, e.shiftKey)
          break
        case 'ArrowRight':
          step(1, e.shiftKey)
          break
        case 'Space':
          toggle()
          break
        case 'Home':
          seek(raw[0].t, 0)
          break
        case 'End':
          seek(end)
          break
        default:
          return
      }
      e.preventDefault()
    }
  }
  window.ready = Promise.all(
    [...raw, ...frames].map((o) => {
      const pic = (o.pic = new Image())
      pic.src = o.image
      delete o.image
      return pic.decode()
    })
  ).then(() => {
    bind()
    draw(start)
    $('wait').hidden = true
    $('controls').disabled = false
    window.exportFrame = (i) => {
      draw(ticks[i])
      return canvas.toDataURL('image/jpeg', 0.966).split(',')[1]
    }
  })
}
function html(data) {
  return `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>H3C · 6 号到 2 号换头对照</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#070c12;color:#dde6ef;font:15px/1.6 "PingFang SC","Microsoft YaHei",system-ui,sans-serif}
main{max-width:1800px;margin:auto;background:#0c1119;min-height:100vh}
canvas{width:100%;height:auto;display:block;cursor:pointer}
fieldset,footer{margin:0;border:0;padding:12px 2% 18px}
footer{border-top:1px solid #243141;color:#a9b8c9;background:#0a0f16;font-size:14px;line-height:1.85}
footer p{margin:4px 0}
fieldset{border-top:1px solid #243141}
nav{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-top:10px}
button,select{appearance:none;cursor:pointer;border:1px solid #344050;background:#18212e;color:inherit;font:inherit;padding:7px 15px;border-radius:7px}
button:hover,select:hover{border-color:#76d7d2}
button:focus-visible,select:focus-visible,a:focus-visible{outline:2px solid #76d7d2;outline-offset:3px}
#play{background:#73dad2;border-color:#73dad2;color:#06201f;font-weight:680;min-width:92px}
select{padding-right:26px;background:linear-gradient(45deg,transparent 50%,#d1dfec 50%) calc(100% - 12px) 52%/5px 5px no-repeat,#18212e}
#status{margin-left:auto;color:#c2d1df;font:14px ui-monospace,Menlo,monospace}
input{margin:0;display:block;width:100%;accent-color:#73dad2;cursor:pointer}
a{color:#73dad2}strong{color:#dfeaf3;font-weight:600} #wait{position:absolute;top:20vw;text-align:center;width:100%;color:#73dad2;max-width:1800px}
@media(max-width:830px){button,select{font-size:13px;padding:6px 9px}nav{gap:5px}#status{width:100%;margin-top:6px}footer{font-size:12px}}
</style>
<main>
<canvas width="1800" height="832" id="view" aria-label="H3C 实拍和仿真并排画面，点击播放或暂停"></canvas>
<div id="wait">正在解码实拍与仿真画面…</div>
<fieldset disabled id="controls">
<input id="position" type="range" min="0" max="100000" value="0" aria-label="时间轴">
<nav>
<button id="play" aria-pressed="false">播放</button>
<button id="prev">← 上一帧</button>
<button id="next">下一帧 →</button>
<button id="zero">回到停印</button>
<select id="speed" aria-label="播放速度"><option value="1">1 倍速</option><option value=".5">0.5 倍速</option><option value=".25">0.25 倍速</option></select>
<output id="status"></output>
</nav>
</fieldset>
<footer>
<p><strong>逐帧观察</strong>　空格播放或暂停，左右键逐帧查看实拍。按住 Shift 再用方向键可按 1/30 秒步进。点击画面下方的阶段名称可跳转到对应仿真动作。</p>
<p><strong>计时方法</strong>　实拍第 13120 帧与仿真最后一笔结束处对齐。片内秒表晚 0.10 秒开始，第 13123 至 13217 帧使用表上读数加 0.10 秒，其余按 30 帧/秒。相同读数的帧可逐张查看。仿真时钟连续推进，未逐段调速。</p>
<p><strong>终点差异</strong>　实拍第 13217 帧约在停印后 4.72 秒，能看到滑车回到工件附近。画面无法确认恢复挤出的时刻。仿真用 2 号头开始在工件上沉积作为结束标记。</p>
<p><strong>实拍来源</strong>　<a href="${reference}" target="_blank" rel="noopener noreferrer">哔哩哔哩 · 大鱼DIY · BV1E14M6ZEMh · 约 07:17</a>。保留画面角标与字幕。右侧为固定机位的几何仿真，试件与轨迹按画面近似重建。</p>
</footer>
</main>
<script id="archive" type="application/json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>
<script>(${board.toString()})();</script>
</html>`
}

async function encode(page, dest, n) {
  const ff = spawn(
    'ffmpeg',
    [
      '-y',
      '-v',
      'error',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-vcodec',
      'mjpeg',
      '-i',
      'pipe:0',
      '-an',
      '-vf',
      'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v',
      'libx264',
      '-crf',
      '16',
      '-preset',
      'fast',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-movflags',
      '+faststart',
      dest,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] }
  )
  const exited = once(ff, 'close')
  try {
    for (let i = 0; i < n; i++) {
      const image = await page.evaluate((j) => window.exportFrame(j), i)
      if (!ff.stdin.write(Buffer.from(image, 'base64'))) await once(ff.stdin, 'drain')
    }
  } finally {
    ff.stdin.end()
  }
  const [code] = await exited
  assert.equal(code, 0, 'ffmpeg failed')
}

await mkdir(temp, { recursive: true })
const dir = preview ? temp : out
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.H3_BROWSER || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const raw = await referenceFrames()
  const render = await captureStudio(browser, raw)
  const target = join(dir, preview ? 'preview.html' : htmlName)
  await writeFile(target, html({ ...render, raw }))
  const page = await browser.newPage({ viewport: { width: 1800, height: 1040 } })
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto(pathToFileURL(target).href)
  await page.evaluate(() => window.ready)
  const status = () => page.locator('#status').textContent()
  await page.locator('#zero').click()
  assert.match(await status(), /#13120/)
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
  assert.match(await status(), /#13124/)
  await page.keyboard.press('ArrowLeft')
  assert.match(await status(), /#13123/)
  await page.keyboard.press('End')
  assert.match(await status(), /无实拍帧/)
  for (const t of [0.65, 2.25, 4.72, render.ticks.at(-1)]) {
    const i = Math.round(t * fps) + 9
    const j = await page.evaluate((k) => window.exportFrame(k), i)
    await writeFile(join(temp, 'board-' + i + '.jpg'), Buffer.from(j, 'base64'))
    if (!preview && t < 3)
      await writeFile(join(out, 'H3C-6-to-2-' + (t < 1 ? 'dock' : 'pickup') + '.jpg'), Buffer.from(j, 'base64'))
  }
  if (!preview) await encode(page, join(out, videoName), render.ticks.length)
  console.log('Source frames', raw.length, 'studio frames', render.frames.length, 'movie frames', render.ticks.length)
  console.log('Artifacts', dir)
} finally {
  await browser.close()
}
