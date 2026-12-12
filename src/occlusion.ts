import * as T from 'three'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

// Reuse the beauty pass depth buffer, so every deposited bead is drawn only once.
// In three r180 setSize/dispose still expect an internal normal render target,
// even when reconstructing normals from external depth. Set the G-buffer second.
export function occlusion(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
  const depth = new T.DepthTexture(1, 1)
  const color = new T.WebGLRenderTarget(1, 1, { samples: 4, type: T.HalfFloatType, depthTexture: depth })
  const shaded = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const pass = new GTAOPass(scene, camera, 1, 1)
  pass.setGBuffer(depth)
  pass.updateGtaoMaterial({ samples: 12, scale: 1.25, distanceExponent: 1.5 })
  pass.updatePdMaterial({ samples: 8, radius: 5, depthPhi: 4, normalPhi: 3 })
  pass.blendIntensity = 0.87
  const output = new OutputPass()
  output.renderToScreen = true
  return {
    resize() {
      const { width, height } = renderer.domElement
      color.setSize(width, height)
      shaded.setSize(width, height)
      pass.setSize(width, height)
    },
    render(distance: number) {
      const radius = T.MathUtils.clamp(0.047 * distance, 2, 45)
      pass.updateGtaoMaterial({ radius, thickness: radius * 1.2 })
      renderer.setRenderTarget(color)
      renderer.render(scene, camera)
      pass.render(renderer, shaded, color, 0, false)
      output.render(renderer, color, shaded, 0, false)
    },
    dispose() {
      pass.dispose()
      pass.gtaoMaterial.dispose()
      pass.blendMaterial.dispose()
      color.dispose()
      shaded.dispose()
      output.dispose()
    },
  }
}
