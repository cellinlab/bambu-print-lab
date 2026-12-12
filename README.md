<!-- bip:project:start -->
# Print Lab

**English** · [简体中文](README.zh-CN.md)

Watch a 3D printer change color from inside the chamber. Print Lab lets you follow the filament from spool to nozzle, pause a tool change and pull apart any of 14 Bambu Lab printers in your browser. The interface is in Chinese.

![P3C simulation showing the parked heads, cable chain and filament tubes during a change from pink to yellow](docs/screenshots/p3c.jpg)

## Run locally

Use Node.js 22 or 24 and a browser with WebGL 2 and hardware acceleration. No printer, account or API key is required.

```sh
git clone https://github.com/cellinlab/bambu-print-lab.git
cd bambu-print-lab
npm ci
npm run dev -- --port 5191
```

Open [Print Lab](http://127.0.0.1:5191/) to preview the finished part. Press **Space** to play or pause, **N** to jump to the next change, **E** for an exploded view and **H** to return to the whole machine. Drag to orbit and scroll to zoom.

## Try a print

These links open the local server after you start it. Each example jumps straight to the action.

| Printers | What to watch |
| --- | --- |
| A1, A1 mini, A2L | [A1 mini spool change](http://127.0.0.1:5191/?machine=a1mini&model=refill&cycle=1) · Watch the last strand run out, the next spool feed in and the print resume. |
| P1P, P1S, P2S, P3C | [P3C tool change](http://127.0.0.1:5191/?machine=p3c&model=handoff&cycle=1) · Follow the empty carriage as it moves between docks. |
| X1 Carbon, X1E, X2D | [X2D support interface](http://127.0.0.1:5191/?machine=x2d&model=support-interface&cycle=1) · See a second nozzle lay down a different material where the support meets the part. |
| H2S, H2D, H2C, H3C | Compare an [H2C hotend swap](http://127.0.0.1:5191/?machine=h2c&model=koi&cycle=9) with an [H3C full toolhead change](http://127.0.0.1:5191/?machine=h3c&model=handoff&cycle=1). |

![H3C simulation with nine spools and a multicolor test ring on the build plate](docs/screenshots/h3c.jpg)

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
