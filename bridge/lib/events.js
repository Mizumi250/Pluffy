// One shared event line. Studio and every phone read from it, so they always show the same thing.
// Each event gets a number. A screen asks "what happened after number N?" and waits for the next one.
const MAX = 3000

export class Bus {
  constructor() { this.seq = 0; this.list = []; this.waiters = new Set() }

  publish(evt) {
    const e = { ...evt, seq: ++this.seq, at: Date.now() }
    this.list.push(e)
    if (this.list.length > MAX) this.list.splice(0, this.list.length - MAX)
    for (const w of [...this.waiters]) w()
    return e
  }

  // events after `since`. reset=true means the caller missed too many and must reload everything.
  async read(since, ms, aborted = () => false) {
    const oldest = this.list.length ? this.list[0].seq : this.seq + 1
    if (since > this.seq) since = 0                                   // the laptop restarted
    if (since && since < oldest - 1) return { reset: true, seq: this.seq, events: [] }
    const take = () => this.list.filter((e) => e.seq > since)
    let out = take()
    if (!out.length && ms > 0) {
      await new Promise((res) => {
        const done = () => { clearTimeout(timer); this.waiters.delete(done); res() }
        const timer = setTimeout(done, ms)
        this.waiters.add(done)
      })
      if (aborted()) return { seq: this.seq, events: [] }
      out = take()
    }
    return { seq: this.seq, events: out.slice(0, 400) }
  }
}
