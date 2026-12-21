import {defaults,preferences} from './settings.mjs'
const $=id=>document.getElementById(id)
const send=async(type,data={})=>{
 const res=await chrome.runtime.sendMessage({to:'worker',type,tabId,...data})
 if(res?.error)throw Error(res.error)
}
const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
const tabId=tab?.id
let config=await chrome.storage.local.get({...defaults,router:'',eleven:''})
let prefs=preferences(config)
let run
const configured=()=>!!(config.eleven&&config.router)
function note(text=''){
 $('notice').hidden=!text
 $('notice').textContent=text
}
function render(){
 document.body.classList.toggle('live',!!run)
 $('action').textContent=run?'Stop subtitles':configured()?'Start subtitles':'Set up subtitles'
 $('status').textContent=run?(run.tabId===tabId?({starting:'Starting',listening:'Waiting for sound',connecting:'Connecting',live:'Live'})[run.state]:'Live in another tab'):configured()?'Ready':'Setup'
 $('preview').hidden=!!run
 $('foot').textContent=run?.englishMs!=null?'Last line · Speech '+run.speechMs+' ms · English '+run.englishMs+' ms':run?'Only the selected tab is being captioned':configured()?'Tab audio → ElevenLabs · Text → OpenRouter':'Try on tab for free · No keys or audio needed'
 $('original').checked=prefs.original
 $('caption').firstElementChild.hidden=!prefs.original
 $('caption').style.fontSize=({S:14,M:17,L:20})[prefs.size]+'px'
 $('caption').style.bottom=({low:9,high:24,top:57})[prefs.position]+'%'
 $('preview').style.top=prefs.position==='top'?'auto':'9px'
 $('preview').style.bottom=prefs.position==='top'?'9px':'auto'
 for(const id of ['size','position'])for(const b of $(id).children)b.setAttribute('aria-pressed',String(b.dataset.value===prefs[id]))
}
function setup(open){
 if(open&&run){note('Stop subtitles to edit API keys and models.');return}
 $('setup').hidden=!open;$('home').hidden=open
 $('settings').setAttribute('aria-expanded',String(open))
 if(open){
 for(const id of ['eleven','router','speech','translator'])$(id).value=config[id]
 $('forget').hidden=!configured()
 }
}
async function refresh(){
 const state=await chrome.storage.session.get(['run','error'])
 run=state.run
 note(state.error)
 render()
}
async function task(button,fn){
 button.disabled=true;note()
 try{await fn()}catch(e){setup(false);note(e.message)}
 finally{button.disabled=false}
}
$('action').onclick=()=>task($('action'),async()=>{
 if(!run&&!configured())return setup(true)
 await send(run?'stop':'start')
 await refresh()
})
$('preview').onclick=()=>task($('preview'),async()=>{
 await send('preview')
 window.close()
})
$('settings').onclick=()=>setup($('setup').hidden)
$('back').onclick=()=>setup(false)
$('setup').onsubmit=e=>{
 e.preventDefault()
 task($('save'),async()=>{
 const keys={}
 for(const id of ['eleven','router','speech','translator']){
 keys[id]=$(id).value.trim()
 if(!keys[id]){$(id).focus();return}
 }
 await send('credentials',{config:keys})
 Object.assign(config,keys);setup(false);await refresh()
 })
}
$('forget').onclick=()=>task($('forget'),async()=>{
 await send('forget')
 config.router=config.eleven=$('router').value=$('eleven').value=''
 setup(false);await refresh()
})
function change(key,value){
 prefs[key]=value;render();send('prefs',{prefs}).catch(e=>note(e.message))
}
$('original').onchange=e=>change('original',e.target.checked)
for(const key of ['position','size'])$(key).onclick=e=>{if(e.target.dataset.value)change(key,e.target.dataset.value)}
chrome.storage.onChanged.addListener((_,area)=>{if(area==='session')refresh()})
await refresh()
