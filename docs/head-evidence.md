# A1 工具头和 AMS lite 核对记录

在「爆炸」视图里分别选中挤出减速大齿轮、切料片、双轮送料组和送料马达，再拖动换色时间轴，可以区分切料、退料、进料与排废时各组零件的运动。下表时间为原视频播放位置。

| 片源与时间 | 可见细节 | 模型调整 |
| --- | --- | --- |
| [A1 拆机，02:44–02:56](https://www.bilibili.com/video/BV1Ex421m7hK/?t=164) | 右侧长拨杆从下方支点向外摆出 | 拨杆绕右下销轴回转，刀片单独沿导槽移动。过去刀片会随拨杆一起倾斜。拨杆顶端随工具头抵达横梁右侧挡块而内收。 |
| [同片，03:42–04:06](https://www.bilibili.com/video/BV1Ex421m7hK/?t=222) | 黑色送丝轮同黄色大齿轮共轴，04:06 字幕给出 9 比 63 | 改为黄色减速轮、较小的电机齿轮和压轮，电机轴与大齿轮反转，角速度比按该视频取 7。 |
| [硬核拆解，12:10、12:30–12:36](https://www.bilibili.com/video/BV1Tf421S7dA/?t=730) | 前面板黑色指示盘独立取下，后方能辨认小齿轮、压轮摆臂和左侧弹簧 | 区分前端指示盘和后部传动，补充弹簧、端帽与调节螺钉，修正罩壳卡扣。 |
| [硬核拆解，05:36、05:48、06:01、06:25](https://www.bilibili.com/video/BV1Tf421S7dA/?t=336) | 送料轮中部有金属滚花，两端有橙色齿轮。黄色入料组件、复位弹簧、检测板和马达尾部码盘分开拆出 | 四组送料器均可分拆到双轮、进料口、马达、测速盘与灯盖。两轮按各自通道的送退料长度反向转动。 |
| [A1 多色打印，00:25–00:27、01:04.75](https://www.bilibili.com/video/BV1mp4y1d7Xe/?t=25) | 送料器顶部有白色三角指示灯，前排主体标有 2、3 | 修正旧版绿色圆点，自动进退料时白光脉动，已装料待机时常亮。前排 2、3，后排 1、4。 |
| [同片，01:22.30、01:26.05–01:26.65](https://www.bilibili.com/video/BV1mp4y1d7Xe/?t=82) | 废料在黑色挡片附近卷曲，之后工具头向右离开 | 该视角有风道遮挡，不能据此确定工具头与甩料机构相碰的具体面。 |

另以拓竹官方的[切料拨杆拆换图](https://wiki.bambulab.com/en/a1/maintenance/filament_cutter_lever_replacement)、[A1 系列挤出机拆解](https://wiki.bambulab.com/en/a1-mini/troubleshooting/extruder-clog)和[开盖运转动图](https://wiki.bambulab.com/ams/ams-lite/troubleshooting/%E6%A3%80%E6%9F%A5%E6%8C%A4%E5%87%BA%E7%94%B5%E6%9C%BA1.gif)交叉检查拨杆轮廓及传动关系。系列共用资料只用于核对局部组件。

AMS lite 参照[结构说明](https://wiki.bambulab.com/en/ams-lite/manual/intro-ams-lite)、[送料器](https://wiki.bambulab.com/en/ams/maintenance/ams-lite-feeder)、[进料口组件](https://wiki.bambulab.com/en/ams/maintenance/ams-lite-filament-funnel)、[指示灯定义](https://wiki.bambulab.com/en/ams-lite/manual/led-status)和[回卷动图](https://public-cdn.bblmw.com/wiki/new/a1/refresh_assets/img_66519db6.gif)。线盘角度按送退料长度和余料半径求算，尚未仿真弹簧扭矩、打滑或耗材拉伸。

模型里的刀片行程约 4.8 mm、换色管内端头往返约 36 mm、AMS 齿数与测速盘槽数、灯光周期均为可视化估值。齿轮轮廓做了简化，马达测速盘只示意转动方向。视频提供了相对位置和动作证据，不能用于制造尺寸或固件参数的校验。
