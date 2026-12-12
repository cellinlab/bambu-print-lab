# Print Lab

## 目标

让没有实机的使用者也能观察 3D 打印机内部的运动，分辨一次切换究竟换了耗材、喷嘴、热端还是整只打印头。使用者可以在同一任务里反复定位到一个动作，从不同角度检查部件、耗材和模型的状态。

## 可复现的场景

- 在 A1 mini 的同料续打任务中，跟踪尾料和备料，检查重新出丝的位置。
- 在 P3C 上对比普通单色、多色与跳过稀疏塔层的任务，区分擦料塔垫高、稳压、擦嘴和排废。
- 在 X2D 上隐藏支撑，检查异料接触面。对比 H2C 的热端交接与 H3C 的整头交接，前后拖动时间轴检查挂架占用。
- 在部件拆解中搜索并单独查看组件。导入本地闭合 STL，切换层高，检查路径与层数。无效网格应提示错误并保留原任务。

[操作指南](../docs/guide.zh-CN.md)收录机型与入口。[逐机对照记录](../docs/fleet-comparison.md)记录实拍来源、可辨认的动作和仍需估算的量。

## 实现与边界

React 和 TypeScript 管理交互，Three.js 渲染参数化部件，Web Worker 处理切片，clipper-lib 处理多边形。运动、材料消耗与画面共用仿真时间轴。几何单位为毫米。详见[仿真方法](../docs/simulation.md)。

项目独立运行，保留公开资料的引用和测量记录。实拍帧与离线对照视频由使用者在仓库外准备。内部尺寸、材料行为、固件时序存在估算，不承担制造校验、机器控制或生产 G-code 输出。

## 运行与验证

使用 Node.js 22 或 24、npm、支持 WebGL 2 的浏览器。运行 `npm ci` 和 `npm run dev -- --port 5191`，无需密钥或云端服务。

- `npm test` 检查切片、运动、时间定位与材料消耗。
- `npm run build` 执行 TypeScript 检查并用 Vite 生成 `dist/`，可通过 `npm run preview` 本地预览。
- `npm run test:all` 需要 Chrome，包含构建、Playwright 交互测试及 14 款机型的浏览器检查。
- Python 3.10+ 可运行 `python3 scripts/check_template.py --project` 和 `python3 -m unittest discover -s tests -v`，检查文档、许可证与模板作者资产。

交付为可本地运行的开源代码。浏览器回归只检验仿真器行为，实机对照需另看具体型号和片段。
