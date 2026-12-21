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
#player{position:relative;aspect-ratio:16/9;background:#0b0d13 url('/manzai.webp') center/cover no-repeat;border-radius:16px;overflow:hidden}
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
const local={},session=['?ready','?live'].includes(location.search)?{auth:{token:'preview-only',expires:Date.now()+3600000}}:{}
if(location.search==='?live')session.run={tabId:1,state:'live'}

window.chrome={action:{getUserSettings:async()=>({isOnToolbar:true})},tabs:{query:async()=>[{id:1}]},storage:{local:{get:async d=>({...d,...local})},session:{get:async()=>session},onChanged:{addListener(){}}},runtime:{sendMessage:async m=>{
if(m.type==='preview')parent.receive({type:'open',mode:'preview',rows:['え、登山は好きじゃないの？','You don’t like hiking?'],prefs:{size:'M',original:true,position:'low',...local}})
if(m.type==='prefs'){Object.assign(local,m.prefs);parent.receive(m)}
if(m.type==='login')return {error:'Preview only. Open the installed extension to sign in.'}
return {ok:true}
}}}
if(location.pathname==='/popup.html')window.close=()=>{}
</script>`
createServer((req, res) => {
  const path = req.url.slice(1).split('?')[0]
  const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.png': 'image/png',
    '.webp': 'image/webp',
  }
  res.setHeader(
    'Content-Type',
    (types[extname(path)] || 'text/html') + '; charset=utf-8',
  )
  if (!path) return res.end(page)
  if (path === 'live')
    return res.end(`<!doctype html><title>Mado · Live preview</title><style>body{margin:0;background:#13151c}iframe{border:0}</style><iframe width="366" height="490" src="/popup.html?live"></iframe>`)
  if (path === 'guide')
    return res.end(`<!doctype html><title>Mado · Install preview</title>
    <style>body{background:#eef6f4;margin:0}main{display:flex;width:1614px;margin:0 auto;gap:32px;padding:32px 0}iframe{border:0;display:block;border-radius:18px}</style>
    <main><iframe width="1200" height="710" src="/welcome.html"></iframe><iframe width="366" height="490" src="/popup.html?ready"></iframe></main>`)
  if (path === 'store')
    return res.end(readFileSync(new URL('./store.html', import.meta.url)))
  if (
    !/^((?:popup|welcome)\.(js|css|html)|manzai\.webp|settings\.mjs|icons\/48\.png|overlay\.js)$/.test(
      path,
    )
  )
    return res.writeHead(404).end()
  res.end(
    path.endsWith('.html')
      ? get(path)
          .toString()
          .replace('<script type="module"', shim + '<script type="module"')
      : get(path),
  )
}).listen(18774, '127.0.0.1', () =>
  console.log('Preview at http://127.0.0.1:18774'),
)
