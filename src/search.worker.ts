import { search } from './core/search.ts'
import type { Bounds, Model } from './core/search.ts'
self.onmessage = (event: MessageEvent<{ model: Model; bounds: Bounds }>) => {
  const { model, bounds } = event.data
  const result = search(model, bounds, (explored) =>
    self.postMessage({ explored }),
  )
  self.postMessage({ result })
}
