import { importSTL } from './models'
import { library } from './library'
import { plan, type PrintSettings } from './motion'

export type Request = PrintSettings & { id: string; height: number; mono?: number; file?: File }
self.onmessage = async ({ data }: { data: Request }) => {
  try {
    const model = data.file
      ? importSTL(await data.file.arrayBuffer(), data.file.name)
      : library(data.machine ?? 'a1').find((m) => m.id === data.id)
    if (!model) throw Error('未找到模型')
    const { slice, ...meta } = model
    const job = plan(slice(data.height, data.mono), data.height, data.mono, data)
    self.postMessage({ job, meta }, { transfer: [job.data.buffer] })
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : '切片失败' })
  }
}
