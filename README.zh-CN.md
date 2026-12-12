<!-- bip:project:start -->
# Print Lab · 拓竹打印仿真

[English](README.md) · **简体中文** · [完整操作指南](docs/guide.zh-CN.md)

打印到一半换颜色，旧料去了哪里？换头那几秒，料管和拖链怎么动？在 Print Lab 里，可以把镜头放进机舱，跟着喷嘴看完一次切换，也可以拆开 14 款拓竹打印机，单独查看每个部件。

[浏览 14 款机型](#机型图册) · [本地运行](#本地运行) · [逐机对照记录](docs/fleet-comparison.md)

![H2C 仿真爆炸图，两套 AMS 的料盘、送料机构、顶盖、机架和舱门依次展开](docs/screenshots/h2c-exploded.webp)

*H2C 爆炸图，展开程度 75%。按 **E** 进入拆解模式，拖动滑块，再点一个部件单独查看。*

## 本地运行

准备 Node.js 22 或 24，以及开启硬件加速、支持 WebGL 2 的浏览器。无需打印机、拓竹账号或 API 密钥。

```sh
git clone https://github.com/cellinlab/bambu-print-lab.git
cd bambu-print-lab
npm ci
npm run dev -- --port 5191
```

打开 [Print Lab](http://127.0.0.1:5191/)，先看打印成品。按 **空格** 播放或暂停，按 **N** 跳到下一次切换，按 **E** 拆解部件，按 **H** 回到整机视角。拖动鼠标旋转，滚轮缩放。

## 机型图册

同样是换颜色，机器把什么留在了架子上？对比第一排的两段演示，H3C 放回整个打印头，H2C 这次只换右侧热端。

点图放大，点「整机图」看全貌。[启动本地服务](#本地运行)后，点「本地演示」打开对应样件。带切换节点的演示会自动播放，拆解和特写视角可手动选择。

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/h3c-handoff.webp"><img src="docs/screenshots/h3c-handoff.webp" alt="H3C 仿真，空车沿九个打印头的挂架横移，拖链在后方弯曲" width="100%"></a><br>
      <strong>H3C</strong> · 整头 6 → 2<br>
      <a href="docs/screenshots/h3c.jpg">整机图</a> · <a href="http://127.0.0.1:5191/?machine=h3c&amp;model=handoff&amp;cycle=1">本地演示</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/h2c-hotend.webp"><img src="docs/screenshots/h2c-hotend.webp" alt="H2C 仿真，右侧热端座对准交换架上的 4 号热端" width="100%"></a><br>
      <strong>H2C</strong> · 热端 2 → 4<br>
      <a href="docs/screenshots/h2c.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=h2c&amp;model=koi&amp;cycle=9">本地演示</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/a1-purge.webp"><img src="docs/screenshots/a1-purge.webp" alt="A1 仿真，橙色和米白色的废料在喷嘴下方的甩料板上盘成圈" width="100%"></a><br>
      <strong>A1</strong> · 排废与甩料<br>
      <a href="docs/screenshots/a1.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=a1&amp;model=benchy&amp;cycle=1">本地演示</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/p2s-chute.webp"><img src="docs/screenshots/p2s-chute.webp" alt="P2S 仿真，橙色废料停在后方清料槽的挡板上" width="100%"></a><br>
      <strong>P2S</strong> · 清料挡板<br>
      <a href="docs/screenshots/p2s.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=p2s&amp;model=penguin&amp;cycle=1">本地演示</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/a1mini-refill.webp"><img src="docs/screenshots/a1mini-refill.webp" alt="A1 mini 仿真，AMS lite 的空料盘和正在接替送料的备用料路" width="100%"></a><br>
      <strong>A1 mini</strong> · 同料续打<br>
      <a href="docs/screenshots/a1mini.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=a1mini&amp;model=refill&amp;cycle=1">本地演示</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/p1s-ams.webp"><img src="docs/screenshots/p1s-ams.webp" alt="P1S 仿真，打开上盖的 AMS，能看到四个料盘及下方的送料机构" width="100%"></a><br>
      <strong>P1S</strong> · AMS 换盘<br>
      <a href="docs/screenshots/p1s.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=p1s&amp;model=lighthouse&amp;cycle=1">本地演示</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/x2d-interface.webp"><img src="docs/screenshots/x2d-interface.webp" alt="X2D 仿真，副喷嘴切入，准备在支撑与打印件相接处铺上另一种材料" width="100%"></a><br>
      <strong>X2D</strong> · 异料接触面<br>
      <a href="docs/screenshots/x2d.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=x2d&amp;model=support-interface&amp;cycle=1">本地演示</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/h2d-nozzles.webp"><img src="docs/screenshots/h2d-nozzles.webp" alt="H2D 仿真，从正面看双喷嘴在模型和异料支撑之间切换" width="100%"></a><br>
      <strong>H2D</strong> · 全异料支撑<br>
      <a href="docs/screenshots/h2d.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=h2d&amp;model=support-full&amp;cycle=73">本地演示</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/p3c.jpg"><img src="docs/screenshots/p3c.jpg" alt="P3C 仿真，从舱内俯看粉色换黄色时的料管、拖链和停靠的打印头" width="100%"></a><br>
      <strong>P3C</strong> · 换头时的拖链<br>
      <a href="docs/screenshots/p3c-overview.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=p3c&amp;model=handoff&amp;cycle=1">本地演示</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/a2l-exploded.webp"><img src="docs/screenshots/a2l-exploded.webp" alt="A2L 仿真，斜上方看展开的热床、双立柱和侧面的料架" width="100%"></a><br>
      <strong>A2L</strong> · 热床与龙门架<br>
      <a href="docs/screenshots/a2l.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=a2l&amp;model=sunset">本地演示</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/x1c-lidar.webp"><img src="docs/screenshots/x1c-lidar.webp" alt="X1 Carbon 仿真，单独查看微型激光雷达模块底部的两个光窗" width="100%"></a><br>
      <strong>X1 Carbon</strong> · 光窗<br>
      <a href="docs/screenshots/x1c.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=x1c&amp;model=cube">本地演示</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/x1e-heater.webp"><img src="docs/screenshots/x1e-heater.webp" alt="X1E 仿真，从侧面观察分离的腔体加热风扇与格栅" width="100%"></a><br>
      <strong>X1E</strong> · 腔体加热器<br>
      <a href="docs/screenshots/x1e.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=x1e&amp;model=six-tray">本地演示</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/p1p-frame.webp"><img src="docs/screenshots/p1p-frame.webp" alt="P1P 仿真，透过开放机架看到的打印平台和青色螺旋花瓶" width="100%"></a><br>
      <strong>P1P</strong> · 开放式机架<br>
      <a href="docs/screenshots/p1p.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=p1p&amp;model=vase">本地演示</a>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/h2s-chamber.webp"><img src="docs/screenshots/h2s-chamber.webp" alt="H2S 仿真，打开舱门，喷嘴下方是橙色的宽腹螺旋花瓶" width="100%"></a><br>
      <strong>H2S</strong> · 开门看机舱<br>
      <a href="docs/screenshots/h2s.webp">整机图</a> · <a href="http://127.0.0.1:5191/?machine=h2s&amp;model=vase-wide">本地演示</a>
    </td>
  </tr>
</table>

可以选择内置样件，也可以点「导入 STL」做单色切片。二进制和 ASCII 格式都支持，文件留在浏览器内。请使用以毫米为单位的闭合网格，文件上限 16 MiB、26 万个三角形，最长边超过 100 mm 会等比缩小。

## 怎么对照实机

仿真器自行计算路径，1× 下播放一秒对应一秒仿真时间。动作参考公开规格与部分实拍片段，内部尺寸、温度、冲刷量和用时均有估算。项目用于独立研究与教学，不连接设备，也不生成生产用 G-code。

[仿真方法](docs/simulation.md)和[逐机对照记录](docs/fleet-comparison.md)列出了依据及误差。核对一次具体动作，可以从 [H3C 逐帧表](docs/h3c-6-to-2.csv)或 [P3C 擦料塔访问明细](docs/p3-video.md)开始。仓库不含第三方视频。

## 开发与反馈

```sh
npm test
npm run build
npm run preview
```

构建结果在 `dist/`，通过 HTTP 服务预览。装有 Chrome 时可运行 `npm run test:all`，包含 14 款机型的浏览器测试。

如果你发现某个动作和实机不一样，欢迎[提一个 Issue](https://github.com/cellinlab/bambu-print-lab/issues)，写上机型、样件和层号或切换序号。有对照视频的话，附上链接和时间点就更好了。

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

## 许可证

[MIT](LICENSE) · Copyright (c) 2026 cell。第三方依赖沿用各自许可证。拓竹、#3DBenchy 等名称及引用的外部媒体归各自权利人所有。
