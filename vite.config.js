import simulator from './OpenDGo/vite.config.js'
export default { ...simulator, build: { outDir: '../dist', emptyOutDir: true } }
