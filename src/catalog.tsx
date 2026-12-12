import { useState } from 'react'
import { Search, Focus, Eye, EyeOff, ChevronRight, X } from 'lucide-react'
import type { PartInfo } from './machine/kit'
const groupName = (id: string) =>
  id.startsWith('bolt-')
    ? '紧固件'
    : id.startsWith('p3-ams-')
    ? 'AMS 3P'
    : id.startsWith('p3-bed-')
    ? '热床'
    : id.startsWith('p3-')
    ? '机舱与传动'
    : id.startsWith('box-')
    ? '供料系统'
    : /^(core|h2)-bed/.test(id)
    ? '热床'
    : /^core-(drive|cable|xy|y-|motor|bowden)|^h2-xy/.test(id)
    ? '运动系统'
    : /^(h2-waste|core-(chute|exit|wiper))/.test(id)
    ? '清料机构'
    : /^(h2-(tool|feed|tip|bank)|core-(cutter|extruder|head|hotend|latch|guide|plug|slider|ptfe|sock|switch))/.test(id)
    ? '工具头与进料'
    : /^(h2|core)-/.test(id)
    ? '机舱与控制'
    : id.startsWith('h3-ams-')
    ? 'AMS 3H'
    : id.startsWith('h3-rack-')
    ? '打印头挂架'
    : id.startsWith('h3-tool-')
    ? '打印头与取放机构'
    : id.startsWith('h3-bed-')
    ? '热床'
    : /^h3-(drive|xy)-/.test(id)
    ? '运动系统'
    : id.startsWith('h3-')
    ? '机舱与控制'
    : id.startsWith('ams-')
    ? 'AMS lite'
    : id.startsWith('head-')
    ? '工具头'
    : /^(gantry|tower-|lead-|cap-|bridge|x-|camera|wiper|cut-stop)/.test(id)
    ? '龙门与传动'
    : /^(bed|plate|heater)/.test(id)
    ? '热床'
    : '底座与控制'
export function PartsCatalog({
  parts,
  selected,
  solo,
  choose,
}: {
  parts: PartInfo[]
  selected?: PartInfo
  solo: boolean
  choose: (id: string, only?: boolean) => void
}) {
  const [search, setSearch] = useState('')
  return (
    <>
      <div className="row">
        <h2>部件目录</h2>
        <small>{parts.length} 个部件</small>
      </div>
      <div className="search">
        <Search />
        <input placeholder="搜索部件" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {selected ? (
        <div className="details">
          <div className="row">
            <strong>{selected.title}</strong>
            <button title="取消选择" onClick={() => choose('')}>
              <X />
            </button>
          </div>
          <p>{selected.desc}</p>
          <div className="row">
            <button className="outline" onClick={() => choose(selected.id)}>
              <Focus />
              聚焦
            </button>
            <button className="outline" aria-pressed={solo} onClick={() => choose(selected.id, !solo)}>
              {solo ? <Eye /> : <EyeOff />}
              {solo ? '显示全部' : '单独查看'}
            </button>
          </div>
        </div>
      ) : (
        <p>点击机器或目录中的部件查看细节。拖动下方滑块调整展开程度。</p>
      )}
      <div className="parts">
        {[...new Set(parts.map((p) => groupName(p.id)))]
          .sort((a, b) => Number(a === '紧固件') - Number(b === '紧固件'))
          .map((g) => {
            const matched = parts.filter(
              (p) =>
                groupName(p.id) === g && (p.title + p.id + p.desc).toLowerCase().includes(search.trim().toLowerCase())
            )
            return matched.length ? (
              <div key={g}>
                <h3>
                  {g} <span>{matched.length}</span>
                </h3>
                {matched.map((p) => (
                  <button
                    id={'part-' + p.id}
                    aria-pressed={selected?.id === p.id}
                    key={p.id}
                    onClick={() => choose(p.id)}
                  >
                    {p.title}
                    <ChevronRight />
                  </button>
                ))}
              </div>
            ) : null
          })}
      </div>
    </>
  )
}
