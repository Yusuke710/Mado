class Capture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.buf = new Int16Array(1200)
    this.pos = this.length = this.quiet = 0
    this.pre = []
    this.port.onmessage = (e) => (this.limit = e.data)
  }
  process([channels]) {
    if (!channels.length) return true
    for (let i = 0; i < channels[0].length; i++) {
      let x = 0
      for (const c of channels) x += c[i] / channels.length
      this.buf[this.pos++] = Math.max(-32768, Math.min(32767, x * 32767))
      if (this.pos === 1200) {
        this.frame(this.buf.slice())
        this.pos = 0
      }
    }
    return true
  }
  frame(b) {
    const rms =
      Math.sqrt(b.reduce((sum, x) => sum + x * x, 0) / b.length) / 32768
    this.port.postMessage(rms)
    if (this.limit === -1) {
      this.port.postMessage(b.buffer)
      return
    }
    const voice = rms > 0.003
    if (!this.length && !voice) {
      this.pre.push(b)
      if (this.pre.length > 3) this.pre.shift()
      return
    }
    for (const p of this.pre) {
      this.port.postMessage(p.buffer)
      this.length++
    }
    this.pre = []
    this.port.postMessage(b.buffer)
    this.length++
    this.quiet = voice ? 0 : this.quiet + 1
    const max = this.limit || 64
    if (
      this.length >= max ||
      (this.length >= max * 0.72 && this.quiet >= 2) ||
      (this.length >= 12 && this.quiet >= 5)
    ) {
      this.port.postMessage('commit')
      this.length = this.quiet = 0
    }
  }
}
registerProcessor('capture', Capture)
