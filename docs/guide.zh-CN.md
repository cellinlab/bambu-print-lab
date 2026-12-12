# Print Lab · 操作指南

[返回项目介绍](../README.zh-CN.md) · [English](../README.md)

在浏览器里拆开拓竹 A、P、X、H 系列的 14 款打印机，或跟着一个喷嘴观察从预热到收尾的过程。打印机、供料系统和内置打印件均按毫米用代码建模，切片、传动、送丝和挤出共用可回退的时间轴。所有运算在本机进行，无需拓竹账号，不连接打印机。

## 在线体验

使用支持 WebGL 2 并开启硬件加速的浏览器，打开 [A1 与 AMS lite](https://cellinlab.github.io/bambu-print-lab/) 或 [H3C 与 AMS 3H](https://cellinlab.github.io/bambu-print-lab/?machine=h3c)。默认先看成品，点播放从预热开始。右上角可切换机型、打开操作说明和全屏模式。切换机型会重载页面。通过「全部机型」选择时，会尽量保留当前内置样件。

也可以直接打开 [H2C 爆炸图](https://cellinlab.github.io/bambu-print-lab/?machine=h2c&model=koi&view=exploded)、[X1 Carbon 的微型激光雷达](https://cellinlab.github.io/bambu-print-lab/?machine=x1c&model=cube&view=exploded&part=core-head-optics)或 [H2S 开门视角](https://cellinlab.github.io/bambu-print-lab/?machine=h2s&model=vase-wide&view=cabinet)。要恢复打印，先从「部件拆解」切回「打印仿真」。

需要本地运行时，参看[本地运行说明](../README.zh-CN.md#本地运行)。下面的演示链接可保留从 `?` 开始的参数，改用本地地址 `http://127.0.0.1:5191/`。

## 直接观察一次切换

[P3C 粉色换黄色](https://cellinlab.github.io/bambu-print-lab/?machine=p3c&model=handoff&cycle=1)从机内左侧看旧头停靠、空车横移、取头和回程。[逐帧对照说明](fleet-comparison.md)收录全部 14 款机型的片源、对齐点、拆装记录和复算方法。

[普通多色小船](https://cellinlab.github.io/bambu-print-lab/?machine=p3c&model=benchy)会在最后一次换头前间歇垫高擦料塔，同层切换后只让接手的头去稳压。可对比[跳过稀疏塔层](https://cellinlab.github.io/bambu-print-lab/?machine=p3c&model=benchy&tower=compact&cycle=1)和[普通单色](https://cellinlab.github.io/bambu-print-lab/?machine=p3c&model=benchy-mono)。[塔访问明细](p3-video.md)区分了垫高塔身、稳压、机后机械擦嘴和冲刷排废。

[H3C 机内 6 → 2 换头](https://cellinlab.github.io/bambu-print-lab/?machine=h3c&model=handoff&cycle=1)会从停印前 0.22 秒开始以 1× 播放。要核对实际的进退与停留，参看[实拍对照说明及逐帧表](h3-comparison.md)。

播放中点进度条上方的「下一次换头」或按 N。数字下拉栏可按序号、时间、层数及新旧料号选择节点。单次任务可重播，左右按钮会循环。单色任务没有材料切换节点。右侧「全部」还可定位到某个动作，播放中会继续播放，暂停时则停在选中的位置。

| 系列 | 可选机型 | 观察重点 |
| --- | --- | --- |
| A | [A1](https://cellinlab.github.io/bambu-print-lab/?machine=a1)、[A1 mini](https://cellinlab.github.io/bambu-print-lab/?machine=a1mini)、[A2L](https://cellinlab.github.io/bambu-print-lab/?machine=a2l) | [动床、单柱与双柱](a-series.md)、AMS lite、冲刷和甩料 |
| P | [P1P](https://cellinlab.github.io/bambu-print-lab/?machine=p1p)、[P1S](https://cellinlab.github.io/bambu-print-lab/?machine=p1s)、[P2S](https://cellinlab.github.io/bambu-print-lab/?machine=p2s)、[P3C](https://cellinlab.github.io/bambu-print-lab/?machine=p3c&cycle=1) | 单嘴后槽排废、[P3C 选配七头快换](p3-frame.md)及 [AMS 3P 手动穿丝后的供料](p3-ams.md) |
| X | [X1 Carbon](https://cellinlab.github.io/bambu-print-lab/?machine=x1c)、[X1E](https://cellinlab.github.io/bambu-print-lab/?machine=x1e)、[X2D](https://cellinlab.github.io/bambu-print-lab/?machine=x2d&model=support-interface&cycle=1) | [CoreXY、腔体与双喷嘴](core-series.md)、[AMS 与外接料盘](box-ams.md) |
| H | [H2S](https://cellinlab.github.io/bambu-print-lab/?machine=h2s)、[H2D](https://cellinlab.github.io/bambu-print-lab/?machine=h2d)、[H2C](https://cellinlab.github.io/bambu-print-lab/?machine=h2c)、[H3C](https://cellinlab.github.io/bambu-print-lab/?machine=h3c) | [H2 系列三种供料方案与感应热端架](h2-series.md)、H3C 整头快换和独立预热 |

## 推荐观察顺序

| 想看什么 | 操作 |
| --- | --- |
| 断料后同料续打 | 选择 [A1 mini 连接架](https://cellinlab.github.io/bambu-print-lab/?machine=a1mini&model=refill&cycle=1)。点「排尽尾料」「备料送入」「甩料续打」查看末段。两卷同色，在同一层同一点继续。 |
| 双喷嘴与热端交接 | [X2D 双嘴接力](https://cellinlab.github.io/bambu-print-lab/?machine=x2d&model=support-interface&tower=off&cycle=1)可看前后两段擦拭。[H2C 的第九次切换](https://cellinlab.github.io/bambu-print-lab/?machine=h2c&model=koi&cycle=9)可看右侧 2 → 4 号热端。 |
| A1 完整换料 | 选择多色小船，点击「换料」再按播放。自动跟拍会在切料挡块、AMS lite、甩料器、擦料塔与模型之间切换。 |
| 废丝变色与离槽 | 点击「冲刷排废」看喷嘴下的卷丝和实时体积。从「关键步骤 → 全部」进入「熔融换色」「甩料传动」「废料落点」。甩料传动以 0.05× 慢放，移除上盖以便观察弹簧、齿条和双层齿轮。 |
| 单色何时用塔 | 选择单色 Benchy。常规打印有板边引料线，A1 另有开机排废。打开「工艺设置 → 平滑延时摄影」，应用后可看到摄影停靠和擦料塔路径。这里只模拟停靠，不录制延时视频。 |
| 异料支撑 | 选择「异料接触面」或「全异料支撑」。点击「隐藏支撑」检查托架底面，从「全部」定位支撑主体或接触面。用任一料盘强制单色时保留一层间隙。 |
| H2C 换热端 | 打开八色锦鲤。先从「全部」选择「归还热端」，再看空座换位和装入热端。左右切换、右侧更换热端、左侧共嘴换料会分别出现。 |
| H3C 首次装料 | 选择九色刻度环，勾选「工艺设置 → 模拟首次装料」。在「关键步骤 → 全部」点击「选料拨杆」或「首次装料」。观察线头在管内前进，8 号位单独走 TPU 旁路。默认九个打印头已经装料。 |
| H3C 换头 | 点击「整头切换」再按播放。观察九位架下降，抓手放回旧头、退开、横移并取走新头。可从「全部」进入归还和锁定的特写。各料盘下方显示对应喷嘴的估算温度。 |
| 逐段检查 | 点击时间轴右端层数，跳到指定层的第一条模型壁线。选择「跟随喷嘴」逐段前后移动，或按 5 毫秒和 50 毫秒微调。左上角「仅看打印件」可查看内部填充与顶底面。 |
| 查看独立部件 | 进入「部件拆解」，拖动滑块。点选机器或搜索目录，再点「单独查看」。组件包含相应子件，子件也可单选。 |
| 切换模型和颜色 | 打开模型下拉框，或导入本机 STL。点击料盘可换色、强制用任一料盘单色打印或恢复模型配色。改变显示颜色不会重算冲刷量。 |

左键旋转、右键平移、滚轮缩放，触屏支持单指和双指手势。空格播放或暂停，方向键前进或后退一秒，Shift 加左右键逐段移动，H 恢复整机，E 切换拆解。输入框及原生控件保留自己的按键行为。播放倍率改变观察速度，不改变计算出的机器进给速度。

## 模型和切片

- 内置多色和单色 Benchy、XYZ 校准方块、螺旋花瓶、围巾企鹅、桥接测试。另有配合间隙规、悬垂角度、双塔回抽、海岬灯塔、山海落日浮雕和两种悬臂支撑。新增[六格零件盒](https://cellinlab.github.io/bambu-print-lab/?machine=x1e&model=six-tray)、[综合校准台](https://cellinlab.github.io/bambu-print-lab/?machine=x1e&model=gauge)和[宽腹螺旋花瓶](https://cellinlab.github.io/bambu-print-lab/?machine=h2s&model=vase-wide)。P3C 提供七色刻度环和粉黄换头对照片，H2C 和 H3C 提供八色锦鲤，H3C 另有九色刻度环及 6 → 2 对照样件。模型由参数化截面生成。小船按公开尺寸重新绘制，曲面和细节有差异。
- STL 支持二进制及 ASCII，按毫米和 Z 向上读取。文件留在浏览器内。导入模型居中放置，最长边超过 100 mm 时会等比缩小，当前按单色切片。
- 为限制浏览器内存，STL 上限 16 MiB、26 万个三角形。切片还有截面和路径复杂度限制。网格需闭合，不自动修复或生成支撑。切片失败后保留原任务。
- 0.4 mm 喷嘴，0.42 mm 标称线宽，层高可选 0.12、0.16、0.20、0.24、0.28 mm。采用双壁、上下实心层和约 15% 交错填充。修改模型、层高或单色模式会重新切片。
- 全机、部件、热端和料盘均由程序建模。A1 的目录有 256 个可选节点，H3C 有 396 个。节点包含嵌套组件和单独列出的紧固件，数量不能直接与原厂物料清单比较。

## 仿真边界

已按公开规格和运动模板校对成型空间、耗材尺寸、主要运动方向及换色顺序。外壳轮廓、内部组件、传动、线缆弯曲、清洁站与电路板参考公开照片推算，未取得制造公差或逐件测量。拆解位移为方便观察而设。

路径由本项目计算。1× 表示按模拟秒播放，温度、冲刷量、废料落点、时间和用量属于估计。未复刻厂商固件、完整 Bambu Studio 策略、实际色彩冲刷矩阵、熔体流变、冷却翘曲或机械振动。项目不生成生产用 G-code，也不连接设备。详见[仿真方法与校核依据](simulation.md)。

[实机和拆机视频逐项对照](video-comparison.md)列出关键画面的时间点、能辨认的动作、对应的模型修改与无法单凭视频确定的量。工程说明按机构拆分为 [A1 机架与热床](chassis-evidence.md)、[A1 工具头和 AMS lite](head-evidence.md)、[H3C 机舱](h3-frame.md)、[H3C 九头挂架](h3-tools.md) 与 [AMS 3H](h3-ams.md)。

## 开发

```sh
npm test
npm run build
npm run preview
```

测试覆盖切片几何、STL 异常和孔洞、运动规划、时间定位、逐通道耗材守恒、喷嘴和热床对齐及废料轨迹。构建先做 TypeScript 检查，再由 Vite 输出静态文件到 dist。预览需要 HTTP 服务和 WebGL 2。

`npm run test:all` 依次运行单元测试、生产构建、A1 / H3C 回归、多机型切换和支撑对照、14 款浏览器冒烟测试。需要本地 Chrome。

已安装 Chrome 时，运行 `npm run test:browser` 可独立构建并启动本地临时服务器。Playwright 会检查拆解、AMS 换色、剖面、跳层、普通单色与平滑摄影、九头换位、首次装料、TPU 旁路、两机各一次从头到尾的 600× 回放、STL 导入与失败恢复，以及不同宽度下的布局。测试结束自动关闭浏览器与临时服务。

| 代码 | 作用 |
| --- | --- |
| [machine](../src/machine) | 参数化硬件、表面纹理、可动部件、PTFE、热端剖视 |
| [sim](../src/sim) | Web Worker 切片、规划、回放采样与挤出几何 |
| [studio.ts](../src/studio.ts) | 场景、照明、镜头、部件选择和拆解 |
| [app.tsx](../src/app.tsx) | 模型、耗材、时间轴和检查面板 |
| [tests](../tests) | 自动化几何与运动回归测试 |

本项目为独立研究与教学仿真。相关品牌、产品名与 #3DBenchy 名称归各自权利人所有。
