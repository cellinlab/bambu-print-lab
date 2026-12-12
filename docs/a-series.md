# A1 mini 与 A2L 的装配参照

所有坐标采用毫米。X 向右，Y 竖直，Z 指向正面。模拟器以打印板中心为水平原点。喷嘴位于 (x, bedY + z, 0)，打印板中心位于 (0, bedY, y)。横梁、相机、甩料器一起升降。切料挡块固定在电机罩上。

| 项目 | A1 mini | A2L | 依据 |
| --- | --- | --- | --- |
| 官方机身尺寸 | 347 × 315 × 365 | 544 × 529 × 505 | 快速手册规格，未把外挂耗材和运动空间算入机身 |
| 成型体积 | 180 × 180 × 180 | 330 × 320 × 325 | Bambu Studio 打印机配置 |
| 热床标高 | 80 | 95 | 按手册正视图与机高换算，取整 |
| Z 轴 | 右侧单柱，前置直线导轨 | 两立柱、顶梁、后部两侧斜撑 | 装配图与产品图可见 |
| 触摸屏 | 2.4 英寸，嵌入右侧机座 | 3.5 英寸，右前方有转轴 | 装配图与开机画面 |
| AMS lite 接口 | 右侧面 | 后面 | 手册与实拍 |
| 盘 1、2 / 盘 3、4 导管长度 | 580 / 700 | 850 / 958 | mini 见装箱清单，A2L 长度按管路跨度估计 |
| 甩料 X | −103.5 | −213 | mini 来自换料模板，A2L 由手册正面图估计 |
| 压到切料终点的 X | 90 | 182 | 模拟取值，mini 参考换料前的 X180，A2L 参考右侧挡块位置 |

## 官方资料与画面对照

- [A1 mini Combo 快速手册](https://cdn1.bambulab.com/documentation/Quick%20Start%20Guide%20for%20A1%20mini%20Combo.pdf) 的 PDF 第 3、6、7、12、13、22、23 页，分别核对导管长度、热床安装、甩料器安装、悬臂升降机构、连接器和整机参数。第 12 页机高约 700 图像像素时，热床高约 154 像素，得到约 80 mm。参考[正面照片](https://store.bblcdn.com/s7/default/062e0a7dc31a4393b26943f599d2db8c/A1_mini.jpg)。
- [A1 mini 官方演示](https://store.bblcdn.com/s7/default/bce765e3d6c34c17999b2516c7b91a8b/A1_mini_30s.mp4) 的 00:17–00:19 可见工具头面板拆下后的热端快拆区域。00:20.5 可见右侧线束低位回弯、右侧面插头和固定斜面触屏。该段含延时画面，未据此反推速度。
- [A2L Combo 快速手册](https://csm.bblcdn.com/hub/4efdb4e04ab34111a8da112e81028430.pdf) 的印刷页 5–7、14、18–21、25–29、33，核对独立斜撑、底座双导轨、Y 轴盖板、机背电源、热床、甩料器、屏幕展开和双长短管布局。第 33 页正视图中机身高约 674 像素，热床标高约 127 像素，得到约 95 mm。另参照[正视图](https://store.bblcdn.com/s7/default/98fcc354dba84a078a80b6063365e852/3.jpg)与[侧视图](https://store.bblcdn.com/s7/default/36f1a4be70bd45bda3b748d9c715e935/4.jpg)。
- [A2L 官方演示](https://store.bblcdn.com/s7/default/bc8009fb9d8e438798eea72d9e75f6eb/tvc0602.mp4) 的 00:35.6 可见进度面板、四个底部入口和触屏下的状态灯。01:06.2 可见打印板上的中心标记、左侧纵向字样与右前触屏。
- Bambu Studio 的 [mini 机型](https://github.com/bambulab/BambuStudio/blob/master/resources/profiles/BBL/machine/Bambu%20Lab%20A1%20mini%200.4%20nozzle.json)与[换料模板](https://github.com/bambulab/BambuStudio/blob/master/resources/profiles/BBL/machine/Bambu%20Lab%20A1%20mini%200.4%20nozzle%20template%20change_filament_gcode.json)可核对 X−13.5 ↔ −3.5 的 10 mm 短行程。换料前的 X180 是模板的显式停靠点，固件内部刀片接触时的绝对坐标仍不明。[A2L 机型](https://github.com/bambulab/BambuStudio/blob/master/resources/profiles/BBL/machine/Bambu%20Lab%20A2L%200.4%20nozzle.json)与[换料模板](https://github.com/bambulab/BambuStudio/blob/master/resources/profiles/BBL/machine/Bambu%20Lab%20A2L%200.4%20nozzle%20template%20change_filament_gcode.json)未公开完整的固件换料路径。

## 验证范围

运行 `npx tsx --test tests/a-series.test.ts`，在实际 Three.js 装配层级上检测每台机器的 129 组升降和移床位置，包括两端切料与甩料坐标。检查四卷料盘的保守圆柱包络与两束活动线的采样间隙、线长变化、喷嘴与打印板的相对位置。画布绘制在该测试中被替代，外观另用浏览器核对。

机壳内部的电路、丝杆导程、电机传动、线束曲率、料管与铰链尺寸按图估算。外接单元的位置和开盖角为观察编排。公开图像不足以验证所有装配公差、切料力度和三维碰撞，场景仅用于仿真观察。
