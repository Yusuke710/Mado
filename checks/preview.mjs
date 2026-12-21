// Static UI fixture. Uses the production popup and content script against an
// in-memory Chrome API fixture. No real credentials, network or media capture.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
const get = (path) =>
  readFileSync(new URL('../extension/' + path, import.meta.url))
const page = `<!doctype html><title>Mado · Preview</title>
<style>
body{background:#0a0b0e;color:white;margin:0;font:15px system-ui}
main{display:grid;grid-template-columns:1fr 366px;gap:24px;padding:24px;max-width:1320px;margin:auto}
iframe{width:366px;height:490px;border:none;border-radius:18px}
#player{position:relative;aspect-ratio:16/9;background:url('/scene.svg') center/cover;border-radius:16px;overflow:hidden}
#player:fullscreen{width:100%;height:100%}
button{background:#ffffff30;border:1px solid #ffffff50;border-radius:8px;color:white;padding:10px;margin:8px;cursor:pointer}
</style>
<main><section><div id="player"><button onclick="document.querySelector('#player').requestFullscreen()">Fullscreen</button></div></section>
<iframe src="/popup.html"></iframe></main>
<script>
let handler
window.chrome={runtime:{id:'fixture',onMessage:{addListener(fn){handler=fn},removeListener(){handler=null}}}}
window.receive=(m)=>{
 if(!handler&&m.type==='open'){
 const script=document.createElement('script')
 script.src='/overlay.js';script.onload=()=>window.receive(m);document.body.append(script);return
 }
 handler?.({to:'overlay',...m},null,()=>{})}
const measure=player.getBoundingClientRect.bind(player)
const select=document.documentElement.querySelectorAll.bind(document.documentElement)
document.documentElement.querySelectorAll=selector=>selector==='video'?[{readyState:4,getBoundingClientRect:measure}]:select(selector)
</script><script src="/overlay.js"></script>`
const shim = `<script>
const local={},session={}
window.chrome={tabs:{query:async()=>[{id:1}]},storage:{local:{get:async d=>({...d,...local})},session:{get:async()=>session},onChanged:{addListener(){}}},runtime:{openOptionsPage:()=>window.open('/options.html','_blank'),sendMessage:async m=>{
if(m.type==='preview')parent.receive({type:'open',mode:'preview',rows:['もう少し、ここにいよう。','Let’s stay a little longer.'],prefs:{size:'M',original:true,position:'low',...local}})
if(m.type==='prefs'){Object.assign(local,m.prefs);parent.receive(m)}
if(m.type==='credentials'||m.type==='forget')return {error:'Preview only. Do not enter keys here.'}
return {ok:true}
}}}
if(location.pathname==='/popup.html')window.close=()=>{}
</script>`
createServer((req, res) => {
  const path = req.url.slice(1)
  const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
  }
  res.setHeader(
    'Content-Type',
    (types[extname(path)] || 'text/html') + '; charset=utf-8',
  )
  if (!path) return res.end(page)
  if (
    !/^((popup|options)\.(js|css|html)|scene\.svg|settings\.mjs|icons\/48\.png|overlay\.js)$/.test(
      path,
    )
  )
    return res.writeHead(404).end()
  res.end(
    path.endsWith('.html')
      ? get(path)
          .toString()
          .replace('<script type="module"', shim + '<script type="module"')
          .replaceAll(
            'placeholder="Paste key"',
            'disabled placeholder="Disabled in preview"',
          )
      : get(path),
  )
}).listen(18774, '127.0.0.1', () =>
  console.log('Preview at http://127.0.0.1:18774'),
)
