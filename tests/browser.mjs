// Exercise the built app over HTTP, including the actual module worker and WebGL scene.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { BoxGeometry, Mesh } from 'three'
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js'

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
let browser
try {
  browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader'],
    channel: process.env.CHROME_CHANNEL || 'chrome',
  })
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const click = (name) => p.getByText(name, { exact: true }).first().click()
  const title = (name) => p.getByTitle(name, { exact: true }).first().click()
  const ready = async () => {
    await p.locator('.toast').waitFor({ state: 'hidden' })
    await p.locator('.model-btn img').waitFor()
  }
  const event = async (name) => {
    await click('全部')
    await p.locator('.events').getByText(name, { exact: true }).click()
  }
  const configure = async (name) => {
    await p.locator('.tune').click()
    await p.getByLabel(name, { exact: true }).click()
    await click('应用并重新切片')
    await ready()
  }
  const phase = async (name) => assert.equal(await p.locator('.readout strong').innerText(), name)
  await p.goto('http://127.0.0.1:' + server.httpServer.address().port + '/')
  await ready()
  await phase('成品预览')
  await click('部件拆解')
  const parts = await p.locator('.parts button').evaluateAll((els) => els.map((el) => el.id))
  assert.equal(new Set(parts).size, parts.length)
  assert.equal(parts.length, 256)
  await p.getByLabel('拆解程度').press('End')
  await p.getByPlaceholder('搜索部件').fill('热端')
  await click('快拆热端 · 0.4 mm')
  await click('单独查看')
  await click('显示全部')
  await click('合拢')
  await title('取消选择')
  await click('打印仿真')
  await click('换料')
  await phase('切料')
  await click('冲刷排废')
  await phase('冲刷排废')
  await p.locator('.view-btn').click()
  await p.locator('.views').getByText('挤出剖面').click()
  await p.getByText('流道与熔融区示意').waitFor()
  await click('擦料塔')
  await phase('擦料塔')
  await event('甩料传动')
  await phase('甩料')
  assert.equal(await p.getByLabel('播放速度').inputValue(), '0.05')
  assert.equal(await p.locator('.view-btn').innerText(), '甩料传动')
  await title('跳转层或逐段查看')
  const instant = async () => parseFloat(await p.locator('.step-row output').innerText())
  const atBlade = await instant()
  await click('+5 ms')
  assert.equal(Math.round(((await instant()) - atBlade) * 1000), 5)
  await click('−5 ms')
  assert.equal(await instant(), atBlade)
  await title('关闭')
  await event('内部填充')
  await phase('内部填充')
  await title('跳转层或逐段查看')
  await p.getByRole('spinbutton').fill('152')
  await click('跳转')
  await phase('打印外壁')
  assert.match(await p.locator('.layer').innerText(), /152\s*\/\s*240/)
  await click('跟随喷嘴')
  await click('上一段')
  await click('下一段')
  await title('关闭')
  await title('从头开始')
  await p.locator('.view-btn').click()
  await p.locator('.views').getByText('整机视角').click()
  await p.getByLabel('播放速度').selectOption('600')
  await title('播放')
  await p.locator('.readout strong').getByText('已完成').waitFor({ timeout: 120000 })
  assert.match(await p.locator('.layer').innerText(), /240\s*\/\s*240/)
  console.log('Verified 256 parts, AMS changes, layer seeking and a complete four-color print.')

  const stl = new STLExporter().parse(new Mesh(new BoxGeometry(32, 26, 14)), { binary: true })
  const upload = (buffer) =>
    p.locator('input[type=file]').setInputFiles({
      name: 'sample.stl',
      mimeType: 'application/octet-stream',
      buffer,
    })
  await upload(Buffer.from(stl.buffer))
  await ready()
  assert.equal(await p.locator('.model-btn strong').innerText(), 'sample')
  assert.equal(await p.locator('.state').innerText(), '单色')
  const checkMono = async () => {
    assert.equal(await p.getByText('擦料塔', { exact: true }).count(), 0)
    await click('全部')
    assert.doesNotMatch(await p.locator('.dialog').innerText(), /擦料塔|冲刷排废|整头切换/)
    await title('关闭')
    await p.locator('.view-btn').click()
    assert.equal(await p.locator('.views').getByText('擦料塔').count(), 0)
    await p.keyboard.press('Escape')
  }
  await checkMono()
  await configure('平滑延时摄影')
  await click('擦料塔')
  await phase('擦料塔')
  await event('摄影停靠')
  await phase('延时摄影停靠')
  await configure('平滑延时摄影')
  await checkMono()
  await upload(Buffer.from('invalid STL'))
  await p.getByRole('alert').waitFor()
  await p.locator('.toast button').click()
  assert.equal(await p.locator('.model-btn strong').innerText(), 'sample')
  const responsive = async () => {
    for (const [width, height] of [
      [1280, 720],
      [820, 1180],
      [390, 844],
      [360, 740],
    ]) {
      await p.setViewportSize({ width, height })
      await p.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      )
      const fits = await p.evaluate(() =>
        ['body', 'header', 'aside', '.playback', '.scene'].every((s) => {
          const el = document.querySelector(s)
          return el.scrollWidth <= el.clientWidth
        })
      )
      assert(fits, 'Horizontal overflow at width ' + width)
    }
  }
  await responsive()
  console.log('Verified STL import, error recovery, smooth timelapse and responsive layouts.')
  await p.setViewportSize({ width: 1440, height: 900 })
  await click('H3C')
  await p.waitForURL('**/?machine=h3c')
  await ready()
  await phase('成品预览')
  assert.equal(await p.locator('.spools button').count(), 9)
  assert.equal(await p.locator('.model-btn strong').innerText(), '九色刻度环')
  await click('部件拆解')
  const h3parts = await p.locator('.parts button').evaluateAll((els) => els.map((el) => el.id))
  assert.equal(new Set(h3parts).size, h3parts.length)
  assert.equal(h3parts.length, 396)
  await p.locator('#part-h3-tool-hotend-8').click()
  await click('单独查看')
  await click('显示全部')
  await title('取消选择')
  await click('打印仿真')
  await click('整头切换')
  await phase('挂架下降')
  assert.equal(await p.locator('.nine .active').count(), 1)
  await click('空车换位')
  await phase('空车换位')
  assert.equal(await p.locator('.nine .active').count(), 0)
  await event('锁定打印头')
  await phase('锁定打印头')
  await click('擦料塔')
  await phase('擦料塔')
  await configure('按需生成擦料塔')
  assert.equal(await p.getByText('擦料塔', { exact: true }).count(), 0)
  await configure('模拟首次装料')
  await event('首次装料')
  await phase('进料')
  assert.match(await p.locator('.hint').innerText(), /自动进料/)
  await event('选料拨杆')
  await phase('进料')
  await p.keyboard.press('h')
  await title('从头开始')
  await p.getByLabel('播放速度').selectOption('600')
  await title('播放')
  await p.locator('.readout strong').getByText('已完成').waitFor({ timeout: 120000 })
  assert.match(await p.locator('.layer').innerText(), /13\s*\/\s*13/)
  await title('设置料盘 8')
  assert.match(await p.locator('.dialog h2').innerText(), /TPU 2.85 mm/)
  await click('用此料盘单色打印')
  await ready()
  await checkMono()
  await event('首次装料')
  await phase('进料')
  assert.match(await p.locator('.hint').innerText(), /手动旁路/)
  await responsive()
  assert.deepEqual(errors, [])
  console.log(
    'Verified H3C 396 parts, 9 channels, swap and preload, TPU bypass, tower off, full 600× replay and responsive layouts.'
  )
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
