const $=id=>document.getElementById(id)
function el(tag,text,cls){
 const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n
}
const row=(...nodes)=>{const n=el('div','','row');n.append(...nodes);return n}
function toast(msg){$('toast').hidden=false;$('toast').textContent=msg;clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').hidden=true,4600)}
const guard=fn=>async ev=>{let b=ev?.currentTarget;if(b)b.disabled=true;try{return await fn(ev)}catch(e){toast(e.message)}finally{if(b)b.disabled=false}}
const btn=(text,click,cls)=>{let n=el('button',text,cls);n.onclick=guard(click);return n}
const rpc=async(op,m={})=>{let r=await chrome.runtime.sendMessage({op,...m});if(r?.error)throw Error(r.error);return r?.value}
const load=key=>rpc('load',{key}),save=(key,value)=>rpc('save',{key,value})
function dialog(title,...content){let d=$('dialog');d.replaceChildren(row(el('h2',title),btn('关闭',()=>d.close())),...content);if(!d.open)d.showModal();return d}
function area(value='',hint='',lines=4){let n=el('textarea');n.value=value;n.placeholder=hint;n.rows=lines;return n}
function input(value='',hint='',type='text'){let n=el('input');n.type=type;n.value=value;n.placeholder=hint;n.autocomplete='off';return n}
function field(label,widget){let n=el('label',label);n.append(widget);return n}
const select=(options,value)=>{let n=el('select');options.forEach(x=>n.add(new Option(x,x)));if(value)n.value=value;return n}
window.onunhandledrejection=e=>toast(e.reason.message)
const THEME_MODES=[['light','浅色'],['dark','深色'],['system','跟随系统']]
const THEME_ICONS={
 light:'<svg viewBox="0 0 20 20" width="15" height="15"><circle cx="10" cy="10" r="3.6"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4"/></svg>',
 dark:'<svg viewBox="0 0 20 20" width="15" height="15"><path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2a6.6 6.6 0 1 0 8.4 8.4Z"/></svg>',
 system:'<svg viewBox="0 0 20 20" width="15" height="15"><rect x="2.5" y="3.5" width="15" height="10" rx="2"/><path d="M7 16.5h6M10 13.5v3"/></svg>'
}
const themeMQ=window.matchMedia('(prefers-color-scheme: dark)')
let currentTheme='system'
const themeListeners=new Set()
function applyTheme(mode){
 currentTheme=THEME_MODES.some(([k])=>k===mode)?mode:'system'
 const resolved=currentTheme==='system'?(themeMQ.matches?'dark':'light'):currentTheme
 document.documentElement.dataset.theme=resolved
 document.documentElement.dataset.themeMode=currentTheme
 themeListeners.forEach(fn=>fn(currentTheme,resolved))
}
function setTheme(mode){
 applyTheme(mode)
 chrome.storage.local.set({theme:currentTheme})
}
function themeSwitch(){
 const wrap=el('div','','theme-seg')
 const btns=THEME_MODES.map(([k,label])=>{
  const b=el('button',label);b.type='button';b.dataset.mode=k
  b.onclick=()=>setTheme(k)
  wrap.append(b);return b
 })
 const sync=m=>btns.forEach(b=>b.className=b.dataset.mode===m?'on':'')
 themeListeners.add(sync);sync(currentTheme)
 return wrap
}
function bindThemeBtn(b){
 if(!b)return
 const order=['light','dark','system']
 const labels={light:'浅色',dark:'深色',system:'跟随系统'}
 const sync=m=>{b.innerHTML=THEME_ICONS[m];b.title='外观：'+labels[m]+'（点击切换）';b.setAttribute('aria-label',b.title)}
 b.onclick=()=>{const next=order[(order.indexOf(currentTheme)+1)%order.length];setTheme(next);toast('外观已切换为：'+labels[next])}
 themeListeners.add(sync);sync(currentTheme)
}
chrome.storage.local.get('theme').then(r=>applyTheme(r.theme||'system')).catch(()=>applyTheme('system'))
chrome.storage.onChanged.addListener((c,area)=>{if(area==='local'&&c.theme)applyTheme(c.theme.newValue||'system')})
themeMQ.addEventListener('change',()=>{if(currentTheme==='system')applyTheme('system')})

