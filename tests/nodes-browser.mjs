// Playback controls, support inspection and cycling in the built application.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
let browser
try {
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader'],
  })
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.setDefaultTimeout(14000)
  const click = (name) => p.getByText(name, { exact: true }).first().click()
  const ready = async () => {
    await p.locator('.toast').waitFor({ state: 'hidden' })
    await p.locator('.model-btn img').waitFor()
  }
  const waitPlaying = async () => {
    await p.locator('.play[title="暂停"]').waitFor()
    assert.equal(await p.getByLabel('播放速度').inputValue(), '1')
  }
  const shot = async (name) => {
    if (!process.env.SHOTS) return
    await mkdir(process.env.SHOTS, { recursive: true })
    await p.waitForTimeout(530)
    await p.screenshot({ path: process.env.SHOTS + '/' + name + '.jpg', quality: 94 })
  }
  const load = async (s) => {
    await p.goto(base + '?machine=' + s)
    await ready()
  }
  const time = async () => Number(await p.getByLabel('打印进度').inputValue())
  const phase = () => p.locator('.readout strong').innerText()
  await p.goto(base + '?machine=x1c&model=cube&view=exploded&part=core-head-optics')
  await p.locator('aside.inspect .details button[aria-pressed="true"]').waitFor()
  assert.match(await p.locator('.details strong').innerText(), /雷达|激光|LiDAR/i)
  await p.keyboard.press('e')
  await ready()
  await p.goto(base + '?machine=a2l&model=sunset&view=exploded&part=missing')
  await p.locator('aside.inspect .parts').waitFor()
  assert.equal(await p.locator('.details').count(), 0)
  await load('h2s&model=vase-wide&view=cabinet')
  assert.equal(await p.locator('.view-btn').innerText(), '开门观察')
  await load('p1p&model=vase&view=cabinet')
  assert.equal(await p.locator('.view-btn').innerText(), '整机视角')
  await load('p3c&model=benchy')
  await click('全部')
  await p.locator('.events').getByText('垫高塔身', { exact: true }).click()
  assert.match(await p.locator('.hint').innerText(), /塔底|垫高塔身/)
  await shot('foundation')
  await p.locator('.tune').click()
  await p.getByLabel('跳过稀疏塔层').check()
  await click('应用并重新切片')
  await ready()
  await click('全部')
  assert.equal(await p.locator('.events').getByText('垫高塔身', { exact: true }).count(), 0)
  await p.locator('.events').getByText('换头后稳压', { exact: true }).click()
  assert.match(await p.locator('.hint').innerText(), /换头后稳压/)
  await shot('compact')
  await load('p3c&model=handoff&cycle=1')
  await waitPlaying()
  assert.equal(await p.locator('.view-btn').innerText(), '实拍机位')
  assert.equal(await p.locator('.cycle-bar option').count(), 2)
  const coverage = await p.locator('.model-btn img').evaluate(async (img) => {
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const rgba = ctx.getImageData(0, 0, c.width, c.height).data
    return rgba.filter((alpha, i) => i % 4 === 3 && alpha > 0).length / (c.width * c.height)
  })
  assert.ok(coverage > 0.12, 'Offset specimen must be centred in its thumbnail: ' + coverage)
  await shot('p3-witness')
  await load('h3c&model=handoff&cycle=1')
  await waitPlaying()
  assert.equal(await p.locator('.view-btn').innerText(), '实拍机位')
  assert.equal(await p.locator('.cycle-bar option').count(), 2)
  await shot('witness')
  await p.locator('.play').click()
  assert.equal(await p.locator('.play').getAttribute('title'), '播放')
  await p.locator('.cycle-jump').click()
  await waitPlaying()
  await p.locator('.fleet-open').click()
  assert.equal(await p.locator('.fleet a').count(), 14)
  await shot('machines')
  await p.locator('.fleet a[href*="machine=x2d"]').click()
  await ready()
  assert.equal(await p.locator('.state').innerText(), '异料支撑')
  assert.match(await p.locator('.supports').innerText(), /5 号料只打接触面/)
  await p.getByText('隐藏支撑', { exact: true }).click()
  assert.equal(await p.locator('.view-btn').innerText(), '模型特写')
  await shot('without')
  await p.getByText('显示支撑', { exact: true }).click()
  await shot('with')
  await p.locator('.cycle-jump').click()
  await waitPlaying()
  const first = await time()
  await shot('switch')
  await p.keyboard.press('n')
  const next = await time()
  assert.ok(next > first + 1)
  await waitPlaying()
  await p.getByLabel('选择切换节点').selectOption('0')
  await waitPlaying()
  assert.ok((await time()) < next)
  await p.locator('.play').click()
  await p.getByText('全部', { exact: true }).click()
  await p.locator('.events').getByText('支撑接触面', { exact: true }).click()
  assert.equal(await phase(), '支撑接触面')
  await p.locator('.model-btn').click()
  await p.locator('.list').getByText('全异料支撑', { exact: true }).click()
  await ready()
  assert.match(await p.locator('.supports').innerText(), /打印整段支撑/)
  assert.ok((await p.locator('.cycle-bar option').count()) > 30)
  await p.getByTitle('设置料盘 1').click()
  await p.getByText('用此料盘单色打印', { exact: true }).click()
  await ready()
  assert.match(await p.locator('.supports').innerText(), /一层间隙/)
  assert.equal(await p.locator('.cycle-bar').count(), 0)
  await load('h2c')
  await p.locator('.cycle-jump').click()
  await waitPlaying()
  await p.locator('.play').click()
  await p.getByText('全部', { exact: true }).click()
  await p.locator('.events').getByText('装入热端', { exact: true }).click()
  assert.equal(await phase(), '装入热端')
  async function bankVisible() {
    await p.waitForTimeout(580)
    const url = 'data:image/png;base64,' + (await p.locator('.viewport canvas').screenshot()).toString('base64')
    const coverage = await p.evaluate(async (src) => {
      const img = new Image()
      img.src = src
      await img.decode()
      const c = document.createElement('canvas')
      c.width = 80
      c.height = 50
      const ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0, 80, 50)
      const pixels = ctx.getImageData(0, 0, 80, 50).data
      let lit = 0,
        mid = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] === 0 || pixels[i + 1] > 90) lit++
        if (pixels[i + 3] > 160 && pixels[i + 1] > 24 && pixels[i + 1] < 150) mid++
      }
      return [lit, mid]
    }, url)
    assert.ok(coverage[0] > 350 && coverage[1] > 200, 'The tool bank is obscured ' + coverage)
  }
  await bankVisible()
  await shot('vortek')
  for (const [width, height] of [
    [390, 844],
    [360, 780],
    [768, 980],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height })
    await bankVisible()
    await p.waitForTimeout(250)
    const bounds = await p.evaluate(() =>
      ['.cycle-bar', '.playback', '.machine-pick', 'nav'].map((s) => {
        const el = document.querySelector(s),
          b = el.getBoundingClientRect()
        return { s, x: b.x, y: b.y, right: b.right, bottom: b.bottom, overflow: el.scrollWidth - el.clientWidth }
      })
    )
    for (const b of bounds) assert.ok(b.x >= 0 && b.right <= width + 1 && b.overflow <= 2, JSON.stringify({ width, b }))
    assert.ok(bounds[0].bottom <= bounds[1].y && bounds[2].x >= bounds[3].right, JSON.stringify({ width, bounds }))
    if (width < 500) await shot('mobile' + width)
  }
  assert.deepEqual(errors, [])
  console.log('Verified playback shortcuts, direct links, support controls, solo fallback, Vortek and responsive UI.')
} finally {
  await browser?.close()
  await server.close()
}
