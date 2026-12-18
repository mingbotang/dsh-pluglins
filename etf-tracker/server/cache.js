export class TtlCache {
  constructor() {
    this.entries = new Map()
    this.inflight = new Map()
  }

  get(key) {
    return this.entries.get(key)
  }

  set(key, value, ttl) {
    this.entries.set(key, { value, at: Date.now(), ttl })
  }

  /** Deduplicate concurrent work for the same key. */
  async dedupe(key, fn) {
    const running = this.inflight.get(key)
    if (running) return running
    const promise = Promise.resolve().then(fn).finally(() => {
      if (this.inflight.get(key) === promise) this.inflight.delete(key)
    })
    this.inflight.set(key, promise)
    return promise
  }

  clear() {
    this.entries.clear()
    this.inflight.clear()
  }
}
