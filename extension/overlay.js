// Injected into the isolated world of the tab the viewer chose.
;(() => {
  if (globalThis.__mado) return
  const host = document.createElement('div')
  const root = host.attachShadow({ mode: 'closed' })
  const css = document.createElement('style')
  css.textContent = `
 :host{all:initial!important;display:block!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;background:none!important}
 #stage{position:absolute;overflow:hidden;display:flex;justify-content:center;align-items:flex-end;text-align:center;font:600 var(--size)/1.24 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:white;letter-spacing:normal}
 #box{width:fit-content;max-width:88%;background:rgba(7,10,15,.81);border-radius:.32em;padding:.22em .58em;text-shadow:0 1px 4px #000;white-space:pre-line;overflow-wrap:anywhere;text-wrap:balance}
 #ja{color:#abf6d6;font-size:.68em;line-height:1.45;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 #ja:empty,#box:empty,[hidden]{display:none!important}
 #box.hint{font:500 15px/1.45 system-ui;padding:.58em 1em;border-radius:12px;max-width:80%}
 `
  const stage = document.createElement('div'),
    box = document.createElement('div')
  stage.id = 'stage'
  box.id = 'box'
  const ja = document.createElement('div'),
    en = document.createElement('div')
  ja.id = 'ja'
  en.lang = 'en'
  ja.lang = 'ja'
  box.append(ja, en)
  stage.append(box)
  root.append(css, stage)
  let prefs,
    rows = [],
    tip = '',
    timer,
    placement,
    previous = '',
    mode
  function layout() {
    const full = document.fullscreenElement
    const native = full?.matches('video,iframe')
    const parent = full && !native ? full : document.documentElement
    if (host.parentNode !== parent) parent.append(host)
    // A manual popover puts subtitles above a fullscreen video in Chrome's top layer.
    if (native && host.showPopover && !host.matches(':popover-open')) {
      host.popover = 'manual'
      host.style.cssText =
        'margin:0!important;border:0!important;padding:0!important;width:auto!important;height:auto!important;max-width:none!important;max-height:none!important'
      try {
        host.showPopover()
      } catch {}
    } else if (!native && host.hasAttribute('popover')) {
      host.hidePopover()
      host.removeAttribute('popover')
    }
    const area = (r) =>
      Math.max(0, Math.min(innerWidth, r.right) - Math.max(0, r.left)) *
      Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top))
    const videos = [...parent.querySelectorAll('video')].filter(
      (v) => v.readyState && v.getBoundingClientRect().width >= 180,
    )
    const rect = videos
      .map((v) => v.getBoundingClientRect())
      .sort((a, b) => area(b) - area(a))[0]
    const bounds =
      full || !rect
        ? { x: 0, y: 0, width: innerWidth, height: innerHeight }
        : rect
    const { x, y, width: w, height: h } = bounds
    const size = Math.max(
      15,
      Math.min(
        52,
        Math.min(w * 0.029, h * 0.048) * { S: 0.78, M: 1, L: 1.23 }[prefs.size],
      ),
    )
    const top = prefs.position === 'top'
    const next = [x, y, w, h, size, prefs.position].join(',')
    if (next === previous) return
    previous = next
    stage.style.cssText =
      'left:' +
      x +
      'px;top:' +
      y +
      'px;width:' +
      w +
      'px;height:' +
      h +
      'px;--size:' +
      size +
      'px;align-items:' +
      (top ? 'flex-start' : 'flex-end')
    box.style.margin = top
      ? 'max(14px, ' + h * 0.085 + 'px) 0 0'
      : '0 0 ' +
        Math.max(16, h * (prefs.position === 'high' ? 0.23 : 0.09)) +
        'px'
  }
  function draw() {
    box.classList.toggle('hint', !!tip)
    ja.textContent = !tip && prefs.original ? rows[0] || '' : ''
    en.textContent = tip || rows[1] || ''
    box.hidden = !ja.textContent && !en.textContent
  }
  function leave() {
    if (mode === 'live')
      chrome.runtime
        .sendMessage({ to: 'worker', type: 'leaving' })
        .catch(() => {})
    clear()
  }
  window.addEventListener('pagehide', leave, { once: true })
  function clear() {
    window.removeEventListener('pagehide', leave)
    clearTimeout(timer)
    clearInterval(placement)
    host.remove()
    for (const name of ['resize', 'scroll', 'fullscreenchange'])
      window.removeEventListener(name, layout, true)
    chrome.runtime.onMessage.removeListener(handle)
    delete globalThis.__mado
  }
  function handle(m, sender, reply) {
    if (m.to !== 'overlay') return
    if (m.type === 'close') {
      clear()
      reply(true)
      return
    }
    if (m.prefs) prefs = m.prefs
    if (m.type === 'open') {
      mode = m.mode
      if (!placement) {
        for (const name of ['resize', 'scroll', 'fullscreenchange'])
          window.addEventListener(name, layout, true)
        placement = setInterval(() => {
          if (!chrome.runtime.id) clear()
          else layout()
        }, 600)
      }
    }
    if (!prefs) return
    if (m.type === 'open' || m.type === 'line') {
      rows = m.rows || []
      tip = m.tip || ''
      clearTimeout(timer)
      timer = setTimeout(
        () => {
          if (mode === 'preview' || m.end) clear()
          else {
            rows = []
            tip = ''
            draw()
          }
        },
        mode === 'preview' ? 12000 : 6500,
      )
    }
    layout()
    draw()
    reply(true)
  }
  chrome.runtime.onMessage.addListener(handle)
  globalThis.__mado = true
})()
