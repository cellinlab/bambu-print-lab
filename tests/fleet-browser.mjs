// Run after npm run build. FLEET_URL can target a running server instead.
// Set FLEET_SCREENSHOTS to a directory outside the checkout for a contact sheet.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'

// Independent expectations: part and spool counts include external holders.
const fleet = {
  a1: [256, 4],
  a1mini: [222, 4],
  a2l: [263, 4],
  p1p: [187, 4],
  p1s: [184, 4],
  p2s: [186, 4],
  p3c: [310, 7],
  x1c: [186, 4],
  x1e: [195, 4],
  x2d: [210, 5],
  h2s: [219, 4],
  h2d: [259, 5],
  h2c: [348, 8],
  h3c: [396, 9],
}
const viewport = { width: 1440, height: 900 }
const output = process.env.FLEET_SCREENSHOTS
const shots = []
const failures = []
const redraw = (p) =>
  p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
const jpeg = (buffer) => 'data:image/jpeg;base64,' + buffer.toString('base64')

async function capture(p, id) {
  await redraw(p)
  const frame = await p.screenshot({ type: 'jpeg', quality: 94 })
  if (output) {
    await writeFile(join(output, id + '.jpg'), frame)
    shots.push(jpeg(frame))
  }
  // Use a composited screenshot. WebGL does not preserve its drawing buffer.
  const rect = await p.locator('.viewport canvas').boundingBox()
  assert.ok(rect && rect.width > 700 && rect.height > 450)
  const { contrast, dark, thumbs } = await p.evaluate(
    async ({ src, rect }) => {
      const photo = new Image()
      photo.src = src
      await photo.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 120
      canvas.height = 90
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(
        photo,
        rect.x + rect.width * 0.15,
        rect.y + rect.height * 0.12,
        rect.width * 0.7,
        rect.height * 0.66,
        0,
        0,
        120,
        90
      )
      const pixels = ctx.getImageData(0, 0, 120, 90).data
      let low = 255,
        high = 0,
        dark = 0
      for (let i = 0; i < pixels.length; i += 4) {
        const y = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3
        if (y < 140) dark++
        low = Math.min(low, y)
        high = Math.max(high, y)
      }
      const thumbs = []
      for (const img of document.querySelectorAll('.model-btn img,.spools img')) {
        await img.decode()
        ctx.clearRect(0, 0, 120, 90)
        ctx.drawImage(img, 0, 0, 120, 90)
        const bytes = ctx.getImageData(0, 0, 120, 90).data
        let covered = 0
        for (let j = 3; j < bytes.length; j += 4) if (bytes[j] > 100) covered++
        thumbs.push(covered)
      }
      return { contrast: high - low, dark, thumbs }
    },
    { src: jpeg(frame), rect }
  )
  assert.ok(contrast > 85 && dark > 100, 'empty or flat WebGL viewport')
  assert.equal(thumbs.length, fleet[id][1] + 1)
  assert.ok(
    thumbs.every((n) => n > 50),
    'empty thumbnail: ' + thumbs.join(', ')
  )
}

async function verify(p, base, id) {
  const [partCount, spools] = fleet[id]
  const workers = []
  p.on('worker', (w) => workers.push(w.url()))
  p.setDefaultTimeout(15000)
  const click = (text) => p.getByText(text, { exact: true }).first().click()
  const ready = async () => {
    await p.locator('.model-btn img, [role=alert], .error').first().waitFor({ timeout: 60000 })
    assert.deepEqual(await p.locator('[role=alert], .error').allTextContents(), [])
    await p.locator('.toast').waitFor({ state: 'hidden' })
    assert.equal(await p.locator('.readout strong').innerText(), '成品预览')
    assert.ok(
      workers.some((w) => /worker/i.test(w)),
      'missing slicing worker'
    )
    assert.ok(+(await p.locator('.timeline').getAttribute('max')) > 1)
  }
  const url = new URL(base)
  url.searchParams.set('machine', id)
  await p.goto(url.href)
  await ready()
  let model = await p.locator('.model-btn strong').innerText()
  assert.ok(model)
  assert.equal(await p.locator('.spools button').count(), spools)
  assert.ok(
    await p.locator('.viewport canvas').evaluate((c) => {
      const gl = c.getContext('webgl2')
      return !!gl && !gl.isContextLost() && gl.drawingBufferWidth > 700
    })
  )
  await capture(p, id)
  await p.locator('.fleet-open').click()
  const links = await p.locator('.fleet a').evaluateAll((els) =>
    els.map((el) => ({
      id: new URL(el.href).searchParams.get('machine'),
      active: el.hasAttribute('aria-current'),
    }))
  )
  assert.deepEqual(links.map((a) => a.id).sort(), Object.keys(fleet).sort())
  assert.deepEqual(
    links.filter((a) => a.active).map((a) => a.id),
    [id]
  )
  await p.keyboard.press('Escape')
  const cycle = p.locator('.cycle-jump')
  // The mini's initial calibration cube is monochrome.
  if (id === 'a1mini') {
    assert.equal(await cycle.count(), 0)
    const before = workers.length
    await p.locator('.model-btn').click()
    await p.locator('.list').getByText('海岬灯塔', { exact: true }).click()
    await p.locator('.model-btn strong').getByText('海岬灯塔', { exact: true }).waitFor()
    await ready()
    assert.ok(workers.length > before)
    model += ' → 海岬灯塔'
  }
  if (spools === 5) {
    await click('隐藏支撑')
    assert.equal(await p.locator('.supports button').getAttribute('aria-pressed'), 'true')
    await click('显示支撑')
  }
  const timeline = p.locator('.timeline')
  const advancing = async (start) => {
    await p.locator('.play[title="暂停"]').waitFor()
    await p.waitForFunction((t) => Number(document.querySelector('.timeline').value) > t, start)
    await p.locator('.play').click()
    await p.locator('.play[title="播放"]').waitFor()
    return +(await timeline.inputValue())
  }
  await p.locator('.play').click()
  assert.ok((await advancing(0)) > 0)
  await p.getByTitle('从头开始').click()
  assert.equal(+(await timeline.inputValue()), 0)
  const options = p.locator('.cycle-bar option:enabled')
  const count = await options.count()
  assert.ok(count > 0, 'no material or tool changes for ' + model)
  const stamp = async (i) => {
    const hit = (await options.nth(i).innerText()).match(/(\d+):(\d+):(\d+)/)
    assert.ok(hit)
    return Number(hit[1]) * 3600 + Number(hit[2]) * 60 + Number(hit[3])
  }
  const jump = async (i, action) => {
    const target = await stamp(i)
    await action()
    const time = await advancing(target - 1)
    assert.ok(time >= target - 1 && time < target + 5, 'unexpected node on timeline ' + time + ' vs ' + target)
    assert.equal(await p.getByLabel('播放速度').inputValue(), '1')
    assert.equal(await p.locator('.view-btn').innerText(), id === 'h3c' ? '实拍机位' : '自动跟拍')
  }
  await jump(0, () => cycle.click())
  if (count > 1) await jump(count - 1, () => p.getByLabel('选择切换节点').selectOption(String(count - 1)))
  await click('部件拆解')
  const ids = await p.locator('.parts button').evaluateAll((els) => els.map((el) => el.id))
  assert.equal(new Set(ids).size, ids.length, 'non-unique exploded part IDs')
  assert.ok(ids.every((s) => s.startsWith('part-') && s.length > 5))
  const prefix = id[0] === 'a' ? 'ams-' : id === 'h3c' ? 'h3-ams-' : id === 'p3c' ? 'p3-ams-' : 'box-'
  for (let k = 1; k <= spools; ++k) assert.ok(ids.includes('part-' + prefix + 'spool-' + k))
  await p.getByLabel('拆解程度').press('End')
  assert.equal(await p.locator('.explosion strong').innerText(), '100%')
  await p.locator('#part-' + prefix + 'spool-' + spools).click()
  await click('单独查看')
  await click('显示全部')
  await p.getByTitle('取消选择').click()
  await click('合拢')
  assert.equal(await p.getByLabel('拆解程度').inputValue(), '0')
  await click('打印仿真')
  await cycle.waitFor()
  assert.equal(ids.length, partCount, id + ' part count')
  console.log(id, model, '·', workers.length, 'workers ·', spools, 'spools ·', ids.length, 'parts ·', count, 'switches')
}

async function montage(browser) {
  const p = await browser.newPage()
  const encoded = await p.evaluate(async (shots) => {
    const canvas = document.createElement('canvas')
    canvas.width = 2208
    canvas.height = 1632
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#d8dee3'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // Four rows, one per series.
    for (const [i, src] of shots.entries()) {
      const img = new Image()
      img.src = src
      await img.decode()
      const row = i < 3 ? 0 : i < 7 ? 1 : i < 10 ? 2 : 3,
        col = i - [0, 3, 7, 10][row]
      const width = row % 2 === 0 ? 720 : 537
      ctx.drawImage(img, 12 + col * (width + 12), [12, 474, 822, 1284][row], width, (width * 900) / 1440)
    }
    return canvas.toDataURL('image/jpeg', 0.94).split(',')[1]
  }, shots)
  await writeFile(join(output, 'fleet.jpg'), Buffer.from(encoded, 'base64'))
  await p.close()
}

let server, browser
try {
  if (output) await mkdir(output, { recursive: true })
  if (!process.env.FLEET_URL) server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
  const url = process.env.FLEET_URL || 'http://127.0.0.1:' + server.httpServer.address().port + '/'
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader'],
  })
  for (const id of Object.keys(fleet)) {
    const page = await browser.newPage({ viewport })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    try {
      await verify(page, url, id)
    } catch (e) {
      errors.push(e.stack)
      if (output) await page.screenshot({ path: join(output, id + '-failure.jpg'), timeout: 4000 }).catch(() => {})
    } finally {
      await page.close()
    }
    if (errors.length) {
      console.error(id, errors)
      failures.push(id)
    }
  }
  if (output && shots.length === Object.keys(fleet).length) await montage(browser)
  assert.deepEqual(failures, [])
} finally {
  await browser?.close()
  if (server) await new Promise((resolve) => server.httpServer.close(resolve))
}
