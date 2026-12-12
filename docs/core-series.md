# P1、X1、P2S 与 X2D 的机械模型

[机身入口](../src/machine/core-series.ts)连接外壳、热床和打印头。表中尺寸按厂商标称的宽 × 深 × 高列出，单位为 mm。模型用这些数字约束机身和顶部安装面。触屏、把手、背部接头、活动门和 AMS 会超出该范围，不能用画面包围盒计算安装净空。

| 机型及尺寸来源 | 标称外形 | 模型中可检查的差别 |
| --- | --- | --- |
| [P1P](https://cdn1.bambulab.com/documentation/quick-start-1914c3e1ea03c/P1P/Chinese%20version-Quick%20Start%20Guide%20for%20P1P.pdf#page=13) | 386 × 389 × 458 | 开放框架、裸露顶线、按键屏 |
| [P1S](https://cdn1.bambulab.com/documentation/quick-start-2024-01-17/Quick-Start-P1S_en.pdf#page=14) | 389 × 389 × 458 | 深色封闭侧板、前门、拖链、按键屏 |
| [X1 Carbon](https://cdn1.bambulab.com/documentation/quick-start-2024-01-17/Quick-Start-X1%26X1C_en.pdf#page=14) | 389 × 389 × 457 | 银色围板、触屏、侧置激光雷达和床边校准片 |
| [X1E](https://cdn1.bambulab.com/x1e/spec/X1E%20Spec%28EN%29.pdf#page=3) | 389 × 389 × 457 | 深灰围板、激光雷达、腔体加热模块和网口 |
| [P2S](https://store.bblcdn.com/s7/default/2d1a01cd2dca425eb071ccc28c26c9fa/spec.pdf) | 392 × 406 × 478 | 新式风道、金属横杆、快拆热端、大直径前风扇 |
| [X2D](https://store.bblcdn.com/s1/default/51cfa300ccf54616a32c8de18065851d/X2D_spec.pdf) | 392 × 406 × 478 | 上部侧窗、背部独立挤出机、双料管、双热端、挡料片 |

外观与部件位置参考 [P1 官方结构图](https://wiki.bambulab.com/en/p1/manual/intro-p1p)、[X1 官方结构图](https://wiki.bambulab.com/en/x1/manual/intro-x1)、[P2S 用户手册 PDF 第 12–15 页](https://csm.bblcdn.com/hub/9425242c00344b0e801b6179f9a243aa.pdf#page=12) 和 [X2D 用户手册 PDF 第 13–17 页](https://csm.bblcdn.com/hub/7c58718aaa2e40edab56efb87419a96a.pdf#page=13)。机内保留三点 Z 升降、前后移动的横梁、横向滑车和机后滑道。查看机舱时前门左铰链打开，喷嘴、切料和换嘴镜头暂时隐藏外罩。屏幕显示仿真值，光学检测器只表现外形。

## 坐标和运动的依据

- 热床中心为打印坐标原点，X 向右、Y 向后。场景中喷嘴位置为 `(x, bedY, -y)`，热床表面位于 `bedY - z`。P1 与 X1 的 `bedY` 取 326，P2S 和 X2D 取 342。这两组高度及背部 PTFE 锚点均为装配估计。
- [Bambu Studio 机型配置](https://github.com/bambulab/BambuStudio/tree/master/resources/profiles/BBL/machine) 中，P1S 等机型的换料指令包含 X70、Y265 和往返 X100。扣除床心偏移 128 后，排料点为 `(-58,137)`，末轮冲刷后按模板停留 3 秒，经过 X70、X100 的反复擦拭，再向 X165 离开。P2S 另有三次短行程拨动，X2D 则有独立的擦拭垫和切换拨块。单头前左切料点 `(-128,-131)`、X2D 机后切料和换嘴的滑车中心 `(-20,137)` 与 `(7,137)` 也按示意估计。塔位 `(84,84)` 由本项目选择。
- [X2D 0.4 mm 配置](https://github.com/bambulab/BambuStudio/blob/master/resources/profiles/BBL/machine/Bambu%20Lab%20X2D%200.4%20nozzle.json) 列出近程、远程挤出和 7 mm 高度差，副嘴可用区起于 X20.5。模型据此采用 20.5 mm 的嘴距。切换过程中滑车中心保持在挡块处，工作喷嘴坐标平移。实机由副热端上下移动，本模型以当前沉积平面为基准，将两嘴的相对高度分别表现为工作高度和抬高 7 mm。该简化不能用于测量拨杆或副热端的实际行程。主嘴标称范围为 256 × 256 × 260，副嘴和双嘴共用范围为 235.5 × 256 × 256。
- 拖链在右侧回弯。管路按拖链采样点、夹持位置和端点重建，机后预留弯曲余量。封闭机型按主路约 451 mm、副路约 504 mm 估计机内走管。X2D 的两路按上下错层引入，折返处内收，拖链在导管入口后方 21 mm 处连接滑车。风道、主板、齿轮、丝杆导程、皮带走向和滑道翻板属于可视化推定，未取得拆机尺寸或传感器日志。

[几何测试](../tests/core-series.test.ts)检查打印面和喷嘴对齐、拖链矩阵、进料端点、门与特写镜头、部件编号以及 X2D 双向切换的滑车位置。回放时，主、副两个通道按当前帧各自的装料号显示芯线，空通道保留管套。

用 `X2D_DENSE=1 npx tsx --test tests/core-series.test.ts` 可对滑车中心 X 从 −117.75 到 138.25、场景 Z 从 −137 到 131 的区域做 111 × 111 网格检查。根据每圈顶点的均值还原中心线，逐段求两管之间的最短距离。本次 12,321 个姿态中最小中心距约 4.752 mm，减去模型外径 4.16 mm 后约余 0.592 mm。检查也覆盖顶盖净空和双管长度变化。这些值描述模型离散姿态下的几何关系，不代表实机间隙。未求解变形接触力或对全部夹具进行连续碰撞检测。
