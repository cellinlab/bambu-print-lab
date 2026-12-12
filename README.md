<!-- bip:project:start -->
# Print Lab

**English** · [简体中文](README.zh-CN.md)

Watch a 3D printer change color from inside the chamber. Print Lab lets you follow the filament from spool to nozzle, pause a tool change and pull apart any of 14 Bambu Lab printers in your browser. The interface is in Chinese.

[Explore all 14 printers](#printer-gallery) · [Run locally](#run-locally) · [Video comparisons](docs/fleet-comparison.md)

![Exploded H2C simulation with two AMS units, separated spools and feeders, frame and chamber door](docs/screenshots/h2c-exploded.webp)

*H2C at 75% expansion. Press **E**, drag the slider, then select a part to inspect it on its own.*

## Run locally

Use Node.js 22 or 24 and a browser with WebGL 2 and hardware acceleration. No printer, account or API key is required.

```sh
git clone https://github.com/cellinlab/bambu-print-lab.git
cd bambu-print-lab
npm ci
npm run dev -- --port 5191
```

Open [Print Lab](http://127.0.0.1:5191/) to preview the finished part. Press **Space** to play or pause, **N** to jump to the next change, **E** for an exploded view and **H** to return to the whole machine. Drag to orbit and scroll to zoom.

## Printer gallery

Compare the first two color changes. The H3C parks the entire toolhead. In the H2C example, only the right hotend changes.

Click an image to enlarge it or **Printer** to see the whole machine. [Start the server](#run-locally) and choose **Run locally** to open a sample. Change sequences play automatically. Select close-ups and exploded views in the simulator.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/h3c-handoff.webp"><img src="docs/screenshots/h3c-handoff.webp" alt="H3C simulation. The empty carriage moves along the row of nine toolheads with its cable chain behind it" width="100%"></a><br>
      <strong>H3C</strong><br>
      Toolhead 6 → 2<br>
      <a href="docs/screenshots/h3c.jpg">Printer</a> · <a href="http://127.0.0.1:5191/?machine=h3c&amp;model=handoff&amp;cycle=1">Run locally</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/h2c-hotend.webp"><img src="docs/screenshots/h2c-hotend.webp" alt="H2C simulation. The right socket picks up hotend 4 at the exchange rack" width="100%"></a><br>
      <strong>H2C</strong><br>
      Hotend 2 → 4<br>
      <a href="docs/screenshots/h2c.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=h2c&amp;model=koi&amp;cycle=9">Run locally</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/a1-purge.webp"><img src="docs/screenshots/a1-purge.webp" alt="A1 simulation. Orange and cream filament coils on the purge wiper below the nozzle" width="100%"></a><br>
      <strong>A1</strong><br>
      Purge and flick<br>
      <a href="docs/screenshots/a1.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=a1&amp;model=benchy&amp;cycle=1">Run locally</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/p2s-chute.webp"><img src="docs/screenshots/p2s-chute.webp" alt="P2S simulation. A curl of orange filament rests on the flap above the rear chute" width="100%"></a><br>
      <strong>P2S</strong><br>
      Rear chute flap<br>
      <a href="docs/screenshots/p2s.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=p2s&amp;model=penguin&amp;cycle=1">Run locally</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/a1mini-refill.webp"><img src="docs/screenshots/a1mini-refill.webp" alt="A1 mini simulation. The empty spool and the replacement feed path on the AMS lite" width="100%"></a><br>
      <strong>A1 mini</strong><br>
      Backup spool<br>
      <a href="docs/screenshots/a1mini.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=a1mini&amp;model=refill&amp;cycle=1">Run locally</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/p1s-ams.webp"><img src="docs/screenshots/p1s-ams.webp" alt="P1S simulation. Open AMS with four spools and their feed rollers" width="100%"></a><br>
      <strong>P1S</strong><br>
      AMS spool change<br>
      <a href="docs/screenshots/p1s.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=p1s&amp;model=lighthouse&amp;cycle=1">Run locally</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/x2d-interface.webp"><img src="docs/screenshots/x2d-interface.webp" alt="X2D simulation. The auxiliary nozzle takes over for the layer where the support meets the part" width="100%"></a><br>
      <strong>X2D</strong><br>
      Support interface<br>
      <a href="docs/screenshots/x2d.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=x2d&amp;model=support-interface&amp;cycle=1">Run locally</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/h2d-nozzles.webp"><img src="docs/screenshots/h2d-nozzles.webp" alt="H2D simulation. Front view of the two nozzles switching between the part and its support" width="100%"></a><br>
      <strong>H2D</strong><br>
      Full support<br>
      <a href="docs/screenshots/h2d.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=h2d&amp;model=support-full&amp;cycle=73">Run locally</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/p3c.jpg"><img src="docs/screenshots/p3c.jpg" alt="P3C simulation. Overhead view of the tubes and cable chain as the carriage moves from pink to yellow" width="100%"></a><br>
      <strong>P3C</strong><br>
      Cable chain<br>
      <a href="docs/screenshots/p3c-overview.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=p3c&amp;model=handoff&amp;cycle=1">Run locally</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/a2l-exploded.webp"><img src="docs/screenshots/a2l-exploded.webp" alt="A2L simulation. Exploded view of the bed, uprights and separate spool holder" width="100%"></a><br>
      <strong>A2L</strong><br>
      Bed and gantry<br>
      <a href="docs/screenshots/a2l.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=a2l&amp;model=sunset">Run locally</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/x1c-lidar.webp"><img src="docs/screenshots/x1c-lidar.webp" alt="X1 Carbon simulation. Two optical windows on the underside of the isolated Micro LiDAR module" width="100%"></a><br>
      <strong>X1 Carbon</strong><br>
      Micro LiDAR<br>
      <a href="docs/screenshots/x1c.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=x1c&amp;model=cube">Run locally</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/x1e-heater.webp"><img src="docs/screenshots/x1e-heater.webp" alt="X1E simulation. The chamber heater fan with its grille pulled away" width="100%"></a><br>
      <strong>X1E</strong><br>
      Chamber heater<br>
      <a href="docs/screenshots/x1e.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=x1e&amp;model=six-tray">Run locally</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/p1p-frame.webp"><img src="docs/screenshots/p1p-frame.webp" alt="P1P simulation. The print bed and a teal spiral vase seen through the open frame" width="100%"></a><br>
      <strong>P1P</strong><br>
      Open frame<br>
      <a href="docs/screenshots/p1p.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=p1p&amp;model=vase">Run locally</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/h2s-chamber.webp"><img src="docs/screenshots/h2s-chamber.webp" alt="H2S simulation. View through the open doors of the nozzle above a wide orange vase" width="100%"></a><br>
      <strong>H2S</strong><br>
      Open chamber<br>
      <a href="docs/screenshots/h2s.webp">Printer</a> · <a href="http://127.0.0.1:5191/?machine=h2s&amp;model=vase-wide">Run locally</a>
    </td>
  </tr>
</table>

Choose a built-in part or use **导入 STL** for a single-color print. Binary and ASCII STL files are processed locally. Use a closed mesh in millimeters, up to 16 MiB and 260,000 triangles. Models over 100 mm on their longest side are scaled down.

## What the simulation measures

The simulator generates its own toolpaths. At 1×, one second of playback represents one simulated second. Motion is based on public specifications and selected video sequences. Internal dimensions, temperatures, purge volumes and timings are estimates. Print Lab is an independent educational project. It neither controls hardware nor produces production G-code.

The [user guide](docs/guide.zh-CN.md), [simulation notes](docs/simulation.md) and [video comparisons](docs/fleet-comparison.md) are in Chinese. The [H3C frame table](docs/h3c-6-to-2.csv) lists the source frames and timing data. Third-party footage is excluded.

## Development

```sh
npm test
npm run build
npm run preview
```

The production build writes static files to `dist/`. Use an HTTP server to preview them. Run `npm run test:all` with Chrome installed to include browser tests across all 14 machines.

To report a motion mismatch, [open an issue](https://github.com/cellinlab/bambu-print-lab/issues) with the machine, model, layer or change number and a timestamped reference if available.

## 造物矩阵 · 给 GitHub 朋友的礼物

如果你也在做 3D 打印、建模或其他有意思的小项目，欢迎来[造物矩阵](https://zaowujuzhen.com/about)分享作品和踩过的坑。

[领取一个月造物矩阵会员](https://zaowujuzhen.com/prime?plan=monthly&discount=GITHUB) · 兑换码 `GITHUB`，每个账号限领一次。
<!-- bip:project:end -->

<!-- bip:creator:start -->
## 关于作者

你好，我是 **Cell 细胞**。我写代码，也写文章，把好奇心做成作品，探索更自主的工作与生活。

- [个人站 · cellinlab.com](https://cellinlab.com/)：作品、文章与联系入口。
- [造物矩阵](https://zaowujuzhen.com/about)：连接正在创造的人、作品与实践；公开创作记录、会员内容与交流是其中的一部分。
- [X · @cellinlab](https://x.com/cellinlab)：公开探索和开发进展。

扫码加我微信，备注 **GitHub** 就行。点击图片可查看原图。

<table>
  <tr>
    <td align="center" width="33%"><a href="public/wetouch/wechat.webp"><img src="public/wetouch/wechat.webp" alt="Cell 细胞个人微信二维码" width="180"></a><br>个人微信</td>
    <td align="center" width="33%"><a href="public/wetouch/wechat-channels.webp"><img src="public/wetouch/wechat-channels.webp" alt="Cell 细胞视频号二维码" width="180"></a><br>视频号</td>
    <td align="center" width="33%"><a href="public/wetouch/wechat-official.webp"><img src="public/wetouch/wechat-official.webp" alt="Cell 细胞呀微信公众号二维码" width="180"></a><br>公众号 · Cell 细胞呀</td>
  </tr>
</table>

## 赞助

如果这些项目对你有帮助，也欢迎支持我的持续探索。

<table>
  <tr>
    <td align="center" width="50%"><img src="public/sponsor/zfb.webp" alt="支付宝赞助二维码" width="180"><br>支付宝</td>
    <td align="center" width="50%"><img src="public/sponsor/wx.webp" alt="微信赞赏二维码" width="180"><br>微信赞赏</td>
  </tr>
</table>
<!-- bip:creator:end -->

## License

[MIT](LICENSE) · Copyright (c) 2026 cell. Dependencies retain their own licenses. Bambu Lab, #3DBenchy and linked media belong to their respective owners.
