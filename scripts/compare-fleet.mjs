// node scripts/compare-fleet.mjs paths.json OUT [p3c a1 ...]
// paths.json maps each machine ID to an authorised local source file.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile, access, copyFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { shots, prepareShot } from './reference-shots.mjs'
const [paths, out, ...keys] = process.argv.slice(2)
assert(paths && out, 'Supply a local media map and output directory')
const root = fileURLToPath(new URL('../', import.meta.url))
const input = JSON.parse(await readFile(paths, 'utf8'))
const selected = shots.filter((q) => (keys.length ? keys.includes(q.machine) : input[q.machine]))
assert(selected.length)
const base = resolve(out)
const timer = new Map(
  (await readFile(join(root, 'docs/h3c-6-to-2.csv'), 'utf8'))
    .trim()
    .split('\n')
    .slice(1)
    .map((row) => {
      const [i, , s] = row.split(',')
      return [+i, +s]
    })
)
const delta = (q, n) => {
  // P3C timer advances by 1/30 s, beginning halfway between 4392 and 4393.
  // Its two stages meet at 4472. The readout freezes at 4.90 on frame 4540.
  if (q.machine === 'p3c' && n > q.zero)
    return n >= 4540 ? 4.9 + (n - 4540) / q.fps : Math.round(((n - q.zero - 0.5) * 100) / q.fps) / 100
  if (q.machine === 'h3c' && n >= 13123) return n <= 13217 ? timer.get(n) : 4.72 + (n - 13217) / 30
  if (q.machine === 'x2d') return ((n - q.zero) * 20.21) / 407
  return (n - q.zero) / q.fps
}
const exists = async (f) =>
  access(f).then(
    () => true,
    () => false
  )
const preview = !!process.env.DRAFT
const server = await createServer({
  root,
  configFile: false,
  cacheDir: 'node_modules/.vite-fleet',
  logLevel: 'error',
  server: { host: '127.0.0.1', hmr: false, watch: null },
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
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
async function run(q) {
  const { machine, start, end } = q,
    src = input[machine]
  const sha256 = createHash('sha256')
    .update(await readFile(src))
    .digest('hex')
  const dest = join(base, ...(preview ? ['draft'] : []), machine)
  await mkdir(dest, { recursive: true })
  const [stream] = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=width,height,r_frame_rate,start_time,duration',
      '-of',
      'json',
      src,
    ])
  ).streams
  const [num, den] = stream.r_frame_rate.split('/').map(Number)
  assert(Math.abs(num / den - q.fps) < 0.001, 'Check source FPS ' + machine)
  const { width, height } = stream
  // The X1E excerpt can be supplied as the original four-second fragment.
  const offset = machine === 'x1e' && +stream.duration === 4 ? start : 0
  const signature = [sha256, start, end, offset].join('/')
  if (!(await exists(join(dest, 'source.txt'))) || (await readFile(join(dest, 'source.txt'), 'utf8')) !== signature) {
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-threads',
      '4',
      '-i',
      src,
      '-an',
      '-vf',
      'select=between(n\\,' + (start - offset) + '\\,' + (end - offset) + '),setpts=N/FRAME_RATE/TB',
      '-fps_mode',
      'passthrough',
      '-q:v',
      '2',
      '-start_number',
      String(start),
      '-frames:v',
      String(end - start + 1),
      join(dest, 'a%d.jpg'),
    ])
    assert(await exists(join(dest, 'a' + end + '.jpg')))
    await writeFile(join(dest, 'source.txt'), signature)
  }
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => console.error(e.message))
  const url = server.resolvedUrls.local[0]
  await page.route(url, (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0"><div id="stage" style="width:100vw;height:100vh"></div></body>',
    })
  )
  try {
    await page.goto(url)
    const info = await page.evaluate(prepareShot, q)
    const frames = []
    const timestamps = execFileSync(
      'ffprobe',
      ['-loglevel', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', src],
      { encoding: 'utf8', maxBuffer: 16000000 }
    )
      .trim()
      .split('\n')
      .map(Number)
      .filter(Number.isFinite)
      .sort((a, b) => a - b)
    assert(timestamps.length > end - offset)

    for (let n = start; n <= end; n++) {
      if (
        preview &&
        ![
          start,
          q.zero,
          Math.round((start + end) / 2),
          Math.round(start + 0.25 * (end - start)),
          Math.round(start + 0.75 * (end - start)),
          end,
        ].includes(n)
      )
        continue
      const t = delta(q, n)
      const { image, row } = await page.evaluate((args) => window.snap(...args), [t, (n - start) / (end - start)])
      assert(Number.isFinite(row.sim))
      await writeFile(join(dest, 'b' + n + '.jpg'), Buffer.from(image.split(',')[1], 'base64'))
      frames.push({ n, pts: +(timestamps[n - offset] + offset / q.fps).toFixed(6), t: +t.toFixed(6), ...row })
    }
    const meta = { ...q, ...info, sha256, width, height, frames }
    await writeFile(join(dest, preview ? 'draft.json' : 'frames.json'), JSON.stringify(meta))
    if (!preview)
      await writeFile(
        join(dest, 'timeline.csv'),
        [Object.keys(frames[0]).join(','), ...frames.map((f) => Object.values(f).join(','))].join('\n') + '\n'
      )
    console.log(machine, frames.length, info.anchor.toFixed(3), [...new Set(frames.map((f) => f.phase))].join(' '))
  } finally {
    await page.close()
  }
}
try {
  await server.listen()
  for (const q of selected) await run(q)
  if (!preview) {
    const catalog = []
    for (const q of shots) {
      const path = join(base, q.machine, 'frames.json')
      if (await exists(path)) catalog.push(JSON.parse(await readFile(path, 'utf8')))
    }
    await writeFile(join(base, 'data.js'), 'window.catalog=' + JSON.stringify(catalog))
    await copyFile(join(root, 'scripts/fleet-player.html'), join(base, 'index.html'))
  }
} finally {
  await browser.close()
  await server.close()
}
