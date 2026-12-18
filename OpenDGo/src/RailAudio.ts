import type { Service } from './PhysicsEngine'

export class RailAudio {
  private context?: AudioContext
  private master?: GainNode
  private wheel?: AudioBufferSourceNode
  private volume?: GainNode
  private clips = new Map<string, AudioBuffer>()
  private lastDwell = 0
  private releasing = false
  private lastTime = -1
  private enabled = true
  constructor(button: HTMLElement) {
    const unlock = () => {
      if (!this.enabled || !window.AudioContext) return
      if (!this.context) {
        const ctx = (this.context = new AudioContext())
        this.master = ctx.createGain()
        this.master.connect(ctx.destination)
        for (const key of ['rolling', 'door', 'air']) {
          void fetch('./audio/' + key + '.mp3')
            .then((r) => r.arrayBuffer())
            .then((b) => ctx.decodeAudioData(b))
            .then((buffer) => {
              this.clips.set(key, buffer)
              if (key !== 'rolling') return
              const src = (this.wheel = ctx.createBufferSource())
              src.buffer = buffer
              src.loop = true
              const gain = (this.volume = ctx.createGain())
              gain.gain.value = 0
              src.connect(gain).connect(this.master!)
              src.start()
            })
            .catch((err) => console.warn('Audio unavailable', key, err))
        }
      }
      if (this.context.state === 'suspended') void this.context.resume()
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    button.onclick = () => {
      this.enabled = !this.enabled
      button.textContent = this.enabled ? '音效 · 开' : '音效 · 关'
      button.setAttribute('aria-pressed', String(this.enabled))
      unlock()
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.master) this.master.gain.value = 0
    })
  }
  private play(key: string, gain: number) {
    const ctx = this.context,
      buffer = this.clips.get(key)
    if (!ctx || !buffer || !this.master) return
    const src = ctx.createBufferSource(),
      mix = ctx.createGain()
    src.buffer = buffer
    mix.gain.value = gain
    src.connect(mix).connect(this.master)
    src.start()
  }
  update(game: Service, paused: boolean, cover: number) {
    const ctx = this.context
    if (!ctx || !this.master) return
    const live = this.enabled && !paused && !document.hidden
    this.master.gain.setTargetAtTime(live ? 1 : 0, ctx.currentTime, 0.025)
    const t = game.train,
      speed = t.speed
    const dwell = game.phase === 'dwell' ? game.dwell : 0
    const continuous = game.time >= this.lastTime && game.time - this.lastTime < 0.5
    if (live && continuous) {
      if (!game.target.signalOnly && this.lastDwell > 1.85 && dwell <= 1.85 && dwell > 0)
        this.play('door', 0.25)
      if (
        (this.lastDwell > 0 && game.phase === 'run') ||
        (!this.releasing && t.notch >= 0 && t.pressure > 100 && speed < 3)
      )
        this.play('air', 0.45)
    }
    this.releasing = t.notch >= 0
    this.lastTime = game.time
    this.lastDwell = dwell
    this.volume?.gain.setTargetAtTime(
      Math.min(0.42, speed * 0.008) * (1 + cover * 0.32),
      ctx.currentTime,
      0.09,
    )
    this.wheel?.playbackRate.setTargetAtTime(0.46 + speed * 0.013, ctx.currentTime, 0.09)
  }
}
