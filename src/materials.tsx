import { Droplet, Gauge, Thermometer, Crosshair, Check } from 'lucide-react'
import { colorSet, type Frame, type Job } from './sim/motion'
import type { Profile } from './sim/profiles'
import { Metric, grams } from './workflow'
const palette = [...colorSet, '#e3343e', '#dc6099', '#803dbc', '#265ff0', '#91d741', '#ffc419', '#8e5534', '#202124']

type Panel = { cfg: Profile; frame?: Frame; colors: string[] }
export function MaterialPanel({
  cfg,
  frame,
  multi,
  support,
  colors,
  spools,
  onLayers,
  onSpool,
}: Panel & { multi: boolean; support: boolean; spools: string[]; onLayers: () => void; onSpool: (n: number) => void }) {
  const { id: machine, ams: amsName, h3 } = cfg
  return (
    <>
      {' '}
      <section className="filament">
        <div className="row">
          <h2>{amsName}</h2>
          <span className="state">
            <i />
            {multi ? (support ? '异料支撑' : '多色') : '单色'}
          </span>
        </div>
        <div
          className={
            h3
              ? 'spools nine'
              : cfg.p3
              ? 'spools nine seven'
              : machine === 'h2c'
              ? 'spools nine eight'
              : cfg.two
              ? 'spools five'
              : 'spools'
          }
        >
          {colors.map((s, i) => (
            <button
              key={i}
              title={'设置料盘 ' + (i + 1)}
              onClick={() => onSpool(i)}
              className={
                (cfg.swap && frame?.phase !== 'load' ? frame?.attached : frame?.slot) === i
                  ? 'active'
                  : cfg.swap && frame?.targets[i]
                  ? 'warming'
                  : ''
              }
            >
              {spools[i] && <img src={spools[i]} alt={s} />}
              <span>{i + 1}</span>
              {cfg.swap && <small>{Math.round(frame?.temps[i] ?? 22)}°</small>}
            </button>
          ))}
        </div>
      </section>
      <section className="metrics">
        <div className="row">
          <h2>实时参数</h2>
          {frame && (
            <button className="link" onClick={() => onLayers()}>
              <Crosshair />
              坐标
            </button>
          )}
        </div>
        <div className="values">
          <Metric
            label={cfg.swap && frame ? frame.slot + 1 + ' 号热端' : '热端'}
            icon={<Thermometer />}
            value={Math.round(frame?.nozzle ?? 22)}
            unit="°C"
          />
          <Metric
            label="热床"
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                <path d="M2 17h20l-2 4H4zM6 3c-4 5 4 6 0 11M12 3c-4 5 4 6 0 11M18 3c-4 5 4 6 0 11" />
              </svg>
            }
            value={Math.round(frame?.bed ?? 22)}
            unit="°C"
          />
          <Metric label="速度" icon={<Gauge />} value={Math.round(frame?.speed ?? 0)} unit="mm/s" />
          <Metric label="流量" icon={<Droplet />} value={(frame?.flow ?? 0).toFixed(1)} unit="mm³/s" />
        </div>
      </section>
    </>
  )
}
export function SpoolDialog({
  cfg,
  job,
  frame,
  number,
  colors,
  defaults,
  recolor,
  onMono,
  preload,
}: Panel & {
  job?: Job
  number: number
  defaults: string[]
  recolor: (n: number, s: string) => void
  onMono: (n?: number) => void
  preload?: boolean
}) {
  const { h3 } = cfg
  return (
    <>
      <div className="swatches">
        {palette.map((c) => (
          <button key={c} title={c} style={{ background: c }} onClick={() => recolor(number, c)}>
            {colors[number] === c && <Check />}
          </button>
        ))}
      </div>
      <div className="row">
        <label>
          自定义颜色 <input type="color" value={colors[number]} onChange={(e) => recolor(number, e.target.value)} />
        </label>
        <button className="link" onClick={() => recolor(number, defaults[number])}>
          还原颜色
        </button>
      </div>
      <p>
        该料盘预计用料 {((job?.used[number] ?? 0) / 1000).toFixed(2)} m，约{' '}
        {grams(number, job?.used[number] ?? 0, h3).toFixed(1)} g。
      </p>
      {cfg.p3 && <p>AMS 3P · 选配七头，开始前已手动穿丝。</p>}
      {h3 && (
        <p>
          {number === 7 ? '手动旁路 · 从线盘底部放丝' : '自动送料'} ·{' '}
          {frame?.targets[number] ? '目标 ' + frame.targets[number] + ' °C' : '待机'} ·{' '}
          {Math.round((frame?.preload[number] ?? (preload ? 0 : 1)) * 100)}% 已装入
        </p>
      )}
      <p>调整颜色会同步更新线盘、导管和模型。选择单色打印会重新切片。</p>
      <div className="row">
        <button className="outline" onClick={() => onMono(number)}>
          用此料盘单色打印
        </button>
        <button className="outline" onClick={() => onMono()}>
          恢复模型配色
        </button>
      </div>
    </>
  )
}
export function Help({ cfg }: { cfg: Profile }) {
  const { h3 } = cfg
  return (
    <>
      <p>拖动旋转，滚轮或双指缩放，右键拖动平移。左上角切换机位。点播放键从预热开始，点击层数跳层或逐段查看。</p>
      <p>
        {h3
          ? '点击整头切换，再按播放，观察打印头归位、空车横移和取头。工艺设置中可打开首次装料，8 号为手动 TPU 旁路，其余料位为 PLA。'
          : cfg.p3
          ? '这里采用选配七头版，七个 PLA 打印头已手动装入耗材。AMS 3P 随打印推进送丝。'
          : cfg.core
          ? '从关键步骤查看后槽排废。双喷嘴可分别保持装料状态，只有共用同一熔融通道换料时才会冲刷。'
          : '点击换料后按播放，连续观察切料、退料、进料、冲刷和甩料。挤出剖面可查看熔融区示意，甩料传动会移除外盖。'}
      </p>
      <p>
        关键步骤按实际轨迹显示，重复点击跳到下一次。普通单色任务没有擦料塔，工艺设置中可模拟平滑延时摄影的逐层停靠。
      </p>
      <p>
        按 N 播放下一次切换，或从进度条上方选指定层的节点。使用空格播放或暂停，方向键前后移动一秒，按住 Shift
        逐段移动。H 回到整机，E 切换拆解。
      </p>
      <p>
        本地仿真使用近似结构和运动参数。耗时、温度、流量和换色用量为估算。仅供观察，不连接打印机。STL
        按毫米读取，最长边大于 100 mm 时等比缩小至 100 mm，暂不生成支撑。
      </p>
    </>
  )
}
