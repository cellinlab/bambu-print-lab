// Exercise the built app over HTTP, including the actual module worker and WebGL scene.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { BoxGeometry, Mesh } from 'three'
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js'

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
let browser
try {
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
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
  const phase = async (name) => assert.equal(await p.locator('.readout strong').innerText(), name)
  await p.goto('http://127.0.0.1:' + server.httpServer.address().port + '/')
  await ready()
  await phase('成品预览')
  await click('部件拆解')
  const parts = await p.locator('.parts button').evaluateAll((els) => els.map((el) => el.id))
  assert.equal(new Set(parts).size, parts.length)
  assert.equal(parts.length, 192)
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
  console.log('Verified 192 parts, AMS changes, layer seeking and a complete four-color print.')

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
  await upload(Buffer.from('invalid STL'))
  await p.getByRole('alert').waitFor()
  await p.locator('.toast button').click()
  assert.equal(await p.locator('.model-btn strong').innerText(), 'sample')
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
      ['body', 'aside', '.playback', '.scene'].every((s) => {
        const el = document.querySelector(s)
        return el.scrollWidth <= el.clientWidth
      })
    )
    assert(fits, 'Horizontal overflow at width ' + width)
  }
  assert.deepEqual(errors, [])
  console.log('Verified STL import, error recovery and responsive layouts.')
} finally {
  await browser?.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
