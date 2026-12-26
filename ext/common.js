const $=id=>document.getElementById(id)
function el(tag,text,cls){
 const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n
}
function waveText(node,text){
 const wrap=document.createElement('span')
 wrap.className='wave-wrap'
 wrap.append(...Array.from(String(text||'')).map((ch,idx)=>{
  const sp=document.createElement('span')
  sp.className='wave-ch'
  sp.style.setProperty('--i',idx)
  sp.textContent=ch===' '?'\u00A0':ch
  return sp
 }))
 node.replaceChildren(wrap)
 return node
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
function mountPixelCanvas(host,size){
 const dpr=Math.min(window.devicePixelRatio||1,2)
 const cv=document.createElement('canvas')
 cv.width=size*dpr;cv.height=size*dpr
 cv.style.width=size+'px';cv.style.height=size+'px'
 const ctx=cv.getContext('2d')
 // 13x13 pixel-art bitmaps for Crescent Moon (+stars) and Sun (+rays)
 const moonMap=[
  '.............',
  '........#....',
  '....##....#..',
  '...###.......',
  '..####.......',
  '..####.......',
  '..#####......',
  '..######.....',
  '...########..',
  '....#######..',
  '.....#####...',
  '.............',
  '.............'
 ]
 const sunMap=[
  '......#......',
  '......#......',
  '..#.......#..',
  '.....###.....',
  '....#####....',
  '##..#####..##',
  '....#####....',
  '....#####....',
  '.....###.....',
  '..#.......#..',
  '......#......',
  '......#......',
  '.............'
 ]
 const pts=map=>{
  const out=[]
  for(let y=0;y<map.length;y++)for(let x=0;x<map[y].length;x++)if(map[y][x]==='#')out.push([x,y])
  return out
 }
 const mp=pts(moonMap),sp=pts(sunMap),N=Math.max(mp.length,sp.length)
 const particles=Array.from({length:N},(_,i)=>{
  const a=mp[i%mp.length],b=sp[i%sp.length]
  const ang=((i*137.5)%360)*Math.PI/180
  const rad=2.4+(i%5)*0.95
  return {mx:a[0],my:a[1],sx:b[0],sy:b[1],dx:Math.cos(ang)*rad,dy:Math.sin(ang)*rad,ph:(i%7)*0.03}
 })
 let progress=document.documentElement.dataset.theme==='dark'?0:1
 let target=progress,raf=0,lastT=0
 const drawFrame=p=>{
  ctx.save();ctx.scale(dpr,dpr);ctx.clearRect(0,0,size,size)
  const pad=size*0.17,cell=(size-pad*2)/13,dot=Math.max(1.2,cell*0.78)
  const c=Math.round(255*(1-p)+28*p)
  const alphaGlow=(1-p)*0.55
  for(const pt of particles){
   const t=Math.max(0,Math.min(1,(p-pt.ph*0.5)/(1-pt.ph*0.5)))
   const e=t<0.5?2*t*t:1-Math.pow(-2*t+2,2)/2
   const sc=Math.sin(e*Math.PI)
   const gx=pt.mx+(pt.sx-pt.mx)*e+pt.dx*sc
   const gy=pt.my+(pt.sy-pt.my)*e+pt.dy*sc
   const x=pad+gx*cell,y=pad+gy*cell
   ctx.fillStyle=`rgba(${c},${c},${Math.min(255,c+(1-p)*12)},${0.94-sc*0.2})`
   if(alphaGlow>0.12&&sc<0.6){ctx.shadowColor='rgba(165,180,255,'+alphaGlow+')';ctx.shadowBlur=3}
   else ctx.shadowBlur=0
   ctx.fillRect(x,y,dot,dot)
  }
  ctx.restore()
 }
 const step=now=>{
  if(!lastT)lastT=now
  const dt=Math.min(40,now-lastT);lastT=now
  const speed=dt/460
  if(progress<target)progress=Math.min(target,progress+speed)
  else if(progress>target)progress=Math.max(target,progress-speed)
  drawFrame(progress)
  if(Math.abs(progress-target)>0.001)raf=requestAnimationFrame(step)
  else{raf=0;lastT=0}
 }
 drawFrame(progress)
 host.append(cv)
 return isLight=>{
  target=isLight?1:0
  if(!raf){lastT=0;raf=requestAnimationFrame(step)}
 }
}
function attachPixelToggle(b,compact){
 b.classList.add('px-toggle')
 if(compact)b.classList.add('compact')
 b.innerHTML='<span class="px-track"><span class="px-thumb"></span></span>'
 const thumb=b.querySelector('.px-thumb')
 const animate=mountPixelCanvas(thumb,compact?20:28)
 const sync=(mode,resolved)=>{
  const isLight=resolved!=='dark'
  b.dataset.light=isLight?'1':'0'
  b.title=(isLight?'浅色':'深色')+(mode==='system'?'（跟随系统）':'')+' · 点击切换'
  b.setAttribute('aria-label',b.title)
  animate(isLight)
 }
 b.onclick=()=>{
  const resolved=document.documentElement.dataset.theme==='dark'?'dark':'light'
  const next=resolved==='dark'?'light':'dark'
  setTheme(next)
 }
 themeListeners.add(sync)
 sync(currentTheme,document.documentElement.dataset.theme||(themeMQ.matches?'dark':'light'))
}
function themeSwitch(){
 const wrap=el('div','','theme-bar')
 const tog=el('button','','px-toggle');tog.type='button'
 attachPixelToggle(tog,false)
 const sys=el('button','跟随系统','theme-sys');sys.type='button'
 sys.onclick=()=>setTheme('system')
 const sync=m=>{sys.className='theme-sys'+(m==='system'?' on':'')}
 themeListeners.add(sync);sync(currentTheme)
 wrap.append(tog,sys)
 return wrap
}
function bindThemeBtn(b){
 if(!b)return
 attachPixelToggle(b,true)
}
chrome.storage.local.get('theme').then(r=>applyTheme(r.theme||'system')).catch(()=>applyTheme('system'))
chrome.storage.onChanged.addListener((c,area)=>{if(area==='local'&&c.theme)applyTheme(c.theme.newValue||'system')})
themeMQ.addEventListener('change',()=>{if(currentTheme==='system')applyTheme('system')})

