# 仿真方法与校核依据

资料核对日期为 2026-12-12。几何和动作按本项目的毫米坐标系重建。下列资料用于确定尺度、零件关系与动作顺序，未在应用内分发产品照片或打印配置。

## 依据和适用范围

| 资料 | 采用信息 | 限制 |
| --- | --- | --- |
| [拓竹 A1 Combo 快速入门指南，中文，第 30 页](https://cdn1.bambulab.com/documentation/quick-start-b5f1a684f77/A1-%E5%8D%95%E6%9C%BA-%E5%A5%97%E8%A3%85%E5%BF%AB%E9%80%9F%E5%85%A5%E9%97%A8V0%28%E4%B8%AD%E6%96%87%29.pdf#page=30) 和 [英文版](https://cdn1.bambulab.com/documentation/quick-start-f507128172bdf/Quick%20start%20guide%20-%20A1%20combo-EN.pdf#page=30) | 256 × 256 × 256 mm 成型空间，0.4 mm 喷嘴，1.75 mm 线料，最大标称工具头速度 500 mm/s，3.5 英寸 320 × 240 显示屏 | 两版表格分别列出 465 和 385 mm 宽度。两者都列出 410 mm 深度、430 mm 高度。采用 430 mm 框架高度，框架宽度约 380 mm，横梁两端外伸。没有把不同宽度强行当作同一测量基准。 |
| [A1 正面](https://wiki.bambulab.com/a1/a1_%287%29.png)、[侧后方](https://wiki.bambulab.com/glossary/a1_glossary_side_view.jpg)、[工具头](https://wiki.bambulab.com/glossary/a1_series_glossary_-_toolhead.jpg)、[X 轴](https://wiki.bambulab.com/a1/maintenance/printer/x_axis.jpg)、[甩料器](https://wiki.bambulab.com/a1m/replace-purge-wiper/a1_purge_wiper.jpg) | 门架、运动件、清洁机构、显示面板、线束和耗材接口关系 | 不能据此外推完整内部 CAD、螺纹规格、线束长度或制造装配顺序。 |
| [Bambu Studio A1 0.4 配置](https://github.com/bambulab/BambuStudio/blob/master/resources/profiles/BBL/machine/Bambu%20Lab%20A1%200.4%20nozzle.json)、[起始模板](https://github.com/bambulab/BambuStudio/blob/master/resources/profiles/BBL/machine/Bambu%20Lab%20A1%200.4%20nozzle%20template%20machine_start_gcode.json)、[换料模板](https://github.com/bambulab/BambuStudio/blob/master/resources/profiles/BBL/machine/Bambu%20Lab%20A1%200.4%20nozzle%20template%20change_filament_gcode.json)、[结束模板](https://github.com/bambulab/BambuStudio/blob/master/resources/profiles/BBL/machine/Bambu%20Lab%20A1%200.4%20nozzle%20template%20machine_end_gcode.json) | 归零、擦嘴、调平、切料、冲刷和停靠顺序。换料起始的右端 X267，左侧往返 X−48.2 到 X−38.2，换色抬升 3 mm | 核对时，换料模板标注 2025-10-31，起始和结束模板标注 2026-05-13。链接指向可变化的 master。只参考了部分动作，固件指令没有逐条执行。 |
| [AMS lite 结构参考](https://csm.bblcdn.com/hub/0f7d57180a9b462d9c2bf4fa8aeb5958.pdf#page=48)、[Combo 整机照片](https://3d.nice-cdn.com/upload/image/product/large/default/47083_59cd2505.768x768.png) | 四卷装载，前低后高，四根 PTFE 管接入工具头 | 摆放角度、料卷充填程度、管路走向随环境变化。 |
| [#3DBenchy 测量图](https://www.3dbenchy.com/dimensions/) | 60 × 31 × 48 mm 船体包络、烟囱、驾驶舱与测试特征 | 曲面、刻字、窗框、分色等未逐项还原原作网格。 |

## 空间与运动

世界 Y 向上，世界 Z 指向观察者。规划器的 XY 在打印板上，原点位于板中心。屏幕读数将 XY 加 128 mm，转换为左前角原点。打印板表面高度设为 76 mm。对打印坐标 (x, y, z)，喷嘴世界位置为 (x, 76 + z, 0)，挤出线在打印板上的局部位置为 (x, z − h/2, −y)。床体沿世界 Z 移动 y，线段终点因此始终在喷嘴正下方。废料脱离机器后继续在世界坐标运动。

运动规划先由相邻线段方向变化限制接缝速度，再反向计算制动距离，正向约束起步加速。短段使用三角速度曲线，较长段包含匀速区。默认空移 300 mm/s，Z 轴上限 25 mm/s，首层 35 mm/s，壁线 85 mm/s，表面 100 mm/s，稀疏填充 145 mm/s，挤出体积流量上限 18 mm³/s。带轮、丝杆、挤出轮和料卷由位移或送丝量驱动。未实现闭环传感反馈、输入整形、皮带弹性或碰撞求解。

## 材料、换色与观察

线宽 w、层高 h 对应的挤出截面积近似为 h × (w − h × (1 − π/4))。再用挤出体积除以直径 1.75 mm 丝材的截面积，得到送丝长度。用量采用假定 PLA 密度 1.24 g/cm³。轨迹显示使用椭圆截面短柱，端点略有重叠以减少转角缝隙。显示几何的体积与计量模型存在小差异。

多色同层优先继续使用当前料盘。换色时先抬高、右移切断、退出旧料，再移动到左侧加载新料。冲刷时有短暂低速脉冲，随后经过四次往复。擦料塔用于恢复出料稳定，沿层堆叠至最后一次换色。冲刷料和擦料塔分开计量。进退料的 36 mm 行程、冲刷量和温度曲线为演示参数。冲刷量按预设槽位估算，自定义颜色只改变渲染和混色显示。

废料曲线从送丝量逐段显现。离开摆臂后按 9810 mm/s² 重力加速度下落，以预定散布和邻近废料高度估算堆积。熔体变形、混色、摩擦与弹跳没有做连续介质或刚体接触模拟。剖面上的横线用于显示送料方向。

## 数值复核

以默认 0.20 mm 多色小船为例，本机切片得到 240 层，52,741 段挤出，192 次换色，另有一次开机冲刷。总时长约 2 小时 39 分钟。这些是当前项目的计算结果，不能用来承诺实机耗时。可从仓库根目录复核。

```sh
npm test
npx tsx -e "import {models} from './src/sim/models'; import {plan} from './src/sim/motion'; const j=plan(models[0].slice(.2),.2); console.log(j.layers.length,j.count,j.marks.filter(m=>m.phase==='purge'&&m.layer>0).length,j.duration)"
```

更接近特定实机还需要相同机型与版本的零件测量、切片输出和带时间标记的多视角录像。适合优先比较的量包括喷嘴相对板面的偏差、单次切换时间、冲刷质量和单层耗时。
