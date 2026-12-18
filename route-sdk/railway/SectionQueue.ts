import type { Group } from 'three'

// Never leave a gap beside the cab after a teleport. Spread more distant
// track, vegetation and building batches across successive animation frames.
export function sectionQueue(build: (key: number) => Generator<void, Group>, install: (key: number, group: Group) => void) {
  const jobs = new Map<number, Generator<void, Group>>()
  function advance(key: number, job: Generator<void, Group>, deadline: number) {
    do {
      const result = job.next()
      if (result.done) {
        install(key, result.value)
        jobs.delete(key)
        return
      }
    } while (performance.now() < deadline)
  }
  return {
    retain(visible: (key: number) => boolean) {
      for (const key of jobs.keys()) if (!visible(key)) jobs.delete(key)
    },
    request(key: number, immediate: boolean) {
      const job = jobs.get(key) ?? build(key)
      if (immediate) {
        window.dispatchEvent(new Event('opendgo-chunk'))
        advance(key, job, Infinity)
      } else jobs.set(key, job)
    },
    update() {
      if (!jobs.size) return
      window.dispatchEvent(new Event('opendgo-chunk'))
      const deadline = performance.now() + 2
      for (const [key, job] of jobs) {
        advance(key, job, deadline)
        if (performance.now() >= deadline) break
      }
    },
  }
}
