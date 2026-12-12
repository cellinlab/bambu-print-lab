<!-- bip:project:start -->
# Print Lab · 拓竹打印仿真

[English](README.md) · **简体中文** · [完整操作指南](docs/guide.zh-CN.md)

打印到一半换颜色，旧料去了哪里？换头那几秒，料管和拖链怎么动？在 Print Lab 里，可以把镜头放进机舱，跟着喷嘴看完一次切换，也可以拆开 14 款拓竹打印机，单独查看每个部件。

![P3C 仿真从粉色切换到黄色，机内视角可看到停靠的打印头、拖链和料管](docs/screenshots/p3c.jpg)

## 本地运行

准备 Node.js 22 或 24，以及开启硬件加速、支持 WebGL 2 的浏览器。无需打印机、拓竹账号或 API 密钥。

```sh
git clone https://github.com/cellinlab/bambu-print-lab.git
cd bambu-print-lab
npm ci
npm run dev -- --port 5191
```

打开 [Print Lab](http://127.0.0.1:5191/)，先看打印成品。按 **空格** 播放或暂停，按 **N** 跳到下一次切换，按 **E** 拆解部件，按 **H** 回到整机视角。拖动鼠标旋转，滚轮缩放。

## 从一次换料开始看

本地服务启动后，下面的链接可以直接跳到相应动作。

| 机型 | 推荐观察的动作 |
| --- | --- |
| A1、A1 mini、A2L | [A1 mini 同料续打](http://127.0.0.1:5191/?machine=a1mini&model=refill&cycle=1) · 旧料用完，备料送入，喷嘴回到断料位置继续打印。 |
| P1P、P1S、P2S、P3C | [P3C 粉色换黄色](http://127.0.0.1:5191/?machine=p3c&model=handoff&cycle=1) · 旧头停靠后，跟着空车横移，观察它怎样取走新头。 |
| X1 Carbon、X1E、X2D | [X2D 异料接触面](http://127.0.0.1:5191/?machine=x2d&model=support-interface&cycle=1) · 在支撑与模型相接的地方，看第二个喷嘴怎样铺上另一种材料。 |
| H2S、H2D、H2C、H3C | 对比 [H2C 换热端](http://127.0.0.1:5191/?machine=h2c&model=koi&cycle=9)和 [H3C 换整头](http://127.0.0.1:5191/?machine=h3c&model=handoff&cycle=1)，看看两台机器分别把哪些部件留在了挂架上。 |

![H3C 仿真整机、九个料盘与打印板上的多色刻度环](docs/screenshots/h3c.jpg)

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
