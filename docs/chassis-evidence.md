# A1 机身实拍对照

下表时间从各视频片头起算，机构均按完整尺寸 A1 建模。拆解所得为可见形状和运动关系。零件尺寸、间隙与弹性响应仍用画面估算。

| 实拍位置 | 观察与改动 |
| --- | --- |
| [拓竹 Y 轴润滑视频](https://public-cdn.bblmw.com/wiki/A1/maintenance/lubricate-y-axis.mp4) 00:24、00:29、01:14，与 [Y 轴组件拆装照片](https://wiki.bambulab.com/en/a1/maintenance/y-axis) | 掀盖后可见中间黑带、宽金属型材、后方横置电机。将原来两股并排的带改成上部去程、下部回程，电机轴和前端惰轮轴转为横向。增补前端白色轮座、槽口、两排孔和导轨外沿圆杆。 |
| [大鱼 DIY 拆解](https://www.bilibili.com/video/BV1Ex421m7hK/?t=650) 10:50，参照 [Y 轴组件更换图](https://wiki.bambulab.com/en/a1/maintenance/guide-for-Replacing-y-axis-components) | 双 X 形加强筋与深色侧片坐在型材上。滑架已移至防尘盖下方，通过两条窄槽托住热床。四只轮随床位移反向成对转动。 |
| [同一拆解](https://www.bilibili.com/video/BV1Ex421m7hK/?t=508) 08:28，参照 [Z 轴维护图](https://wiki.bambulab.com/en/a1/maintenance/z-axis) | 横跨底部的同步带在一端绕到偏置电机，旁边有张紧滑块。按两根丝杆、驱动轮和反向张紧轮的公切线重算四段带路，轮速由同一 Z 位移换算。弹簧只展示结构。 |
| [热床背面](https://www.bilibili.com/video/BV1Ex421m7hK/?t=570) 09:30、09:50、10:30，与 [新版线束](https://www.bilibili.com/video/BV1Ux4y187cs/?t=110) 01:50、03:10、04:30 | 背面有金属纵梁、两根横筋、线夹和传感器接头。模型增加独立框架、线束和端子。电热元件内部路径保留简化。 |
| [拓竹热床拆装照片](https://wiki.bambulab.com/en/a1/maintenance/heatbed) | 去除弹簧钢板后露出银色金属面、四处安装孔和条形磁吸区。补充孔位、警告和后缘擦嘴区。胶条各列在喷嘴接近时依局部高度压缩，刷毛的挠度是视觉近似。 |
| [拓竹 X 轴维护图](https://wiki.bambulab.com/en/a1/maintenance/x-axis)、[底盖拆装图](https://wiki.bambulab.com/en/a1/maintenance/bottom-base)、[显示屏拆装图](https://wiki.bambulab.com/en/a1/maintenance/touchscreen-replacement-guide) | 每侧横梁支座改为三点固定。增加机底检修口、连接排、加强筋、底面紧固件和屏幕后方柔性排线。触屏同步显示模拟数据，菜单为简化绘制。 |

按镜头推定的尺寸不能用于零件加工。传动用刚体位移和无滑移约束求角度，未测量皮带预紧力、轮径误差、丝杆回差和实际受力。机身和线束综合多台样机，无法区分所有批次差异。

### 行程检查

按 1 mm 间隔从后端归零位 −128 扫到擦嘴位 +134，核对四只滚轮的 1,052 个轴心位置。沿场景纵轴的接触点范围为 −127 至 +177 mm，落在两侧圆杆的 −132 至 +180 mm 范围内。滑架中心相对打印板中心前移 22 mm，为后方横置电机让位。喷嘴高度 0.6 mm 且位于胶垫中心时，中列凸点高度缩至约 46%。这是渲染模型的行程与位置检查，未测量实机胶条变形。
