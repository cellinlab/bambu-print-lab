import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  resolve: { dedupe: ['three'] },
  optimizeDeps: {
    include: [
      'three',
      'three/examples/jsm/postprocessing/GTAOPass.js',
      'three/examples/jsm/postprocessing/OutputPass.js',
      'three/examples/jsm/loaders/STLLoader.js',
    ],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('three/build/three.core')) return 'geometry'
          if (id.includes('three/build/three.module')) return 'webgl'
          if (id.includes('node_modules/clipper-lib')) return 'slicing'
          if (id.includes('/react') || id.includes('/scheduler/')) return 'framework'
        },
      },
    },
  },
})
