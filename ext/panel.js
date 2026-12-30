let id,cur,jdChanged=false,draftKey='',logs=[],retriedUid=''
bindThemeBtn($('themeBtn'))
async function cmd(op,p={}){
 const opt=cur?.doc?{documentId:cur.doc}:{frameId:0}
 const res=await chrome.tabs.sendMessage(id,{op,...p},opt)
 if(res.error)throw Error(res.error)
 return res.value
}
async function update(){
 let tasks=Object.entries(await chrome.storage.session.get(null)).filter(([k])=>k.startsWith('task')).map(([,v])=>v)
 $('tasks').replaceChildren();$('count').textContent=tasks.filter(t=>t.active).length+' 个运行记录'
 for(let t of tasks.filter(t=>t.active)){
    let b=btn(t.title||t.url,()=>rpc('show',{id:t.id}),'task')
    b.append(el('small',t.state+' · 已填或已一致 '+t.success+' 项 · 未填或异常 '+(t.list?.length??t.failed)))
    $('tasks').append(b)
 }
}
function draw(x){
 if(!x)return
 cur=x
 if(!jdChanged&&document.activeElement!==$('jd')){$('jd').value=x.jd;syncGenerateBtn()}
 const needs=x.list.filter(f=>f.required),other=x.list.filter(f=>!f.required)
 let target=$('current')
 const running=x.active&&!x.paused&&(x.busy||x.identifying||x.picking)
 const pillText=x.error?'出错：'+x.error
  :x.paused?'已暂停'
  :!x.active?'就绪'
  :x.busy?'AI 定制文案中…'
  :x.identifying?'AI 识别字段中…（耗时与所选模型有关）'
  :x.picking?'操作下拉与日期中…'
  :x.list.length?'已完成 · 剩 '+x.list.length+' 项'
  :'全部填完'
 const pillCls='status-inline '+(x.error?'st-err':x.paused||!x.active?'st-idle':running?'st-run':x.list.length?'st-warn':'st-done')
 const titleEl=el('div',x.title||x.url,'page-title')
 titleEl.title=x.title||x.url
 const pillEl=el('div','',pillCls+(running?' wave-inline':''))
 if(running)waveText(pillEl,pillText)
 else pillEl.textContent=pillText
 target.replaceChildren(titleEl,pillEl)
 const pendingDrafts=(x.items||[]).filter(it=>it.status==='待确认'||it.status==='尚未写入').length
 const reqAtt=(x.attachments||[]).filter(a=>a.required).length
 const missingReq=needs.filter(f=>f.why==='资料缺失').length
 const emptyProfile=x.active&&!running&&(x.success??0)===0&&x.list.filter(f=>f.why==='资料缺失').length>=3
 const noForm=x.active&&!running&&(x.success??0)===0&&(x.scanned??0)<=2
 const nextStep=x.error?{t:'卡点排查',d:'可点下方「去切换模型」切到 Codex 或其他可用模型，切好后直接点「继续重试」接着填（已填好的内容会保留）。',cls:'warn'}
  :x.paused?{t:'已暂停',d:'已暂停自动填写。可点下方「继续填写」恢复，或手动改完网页后直接提交。',cls:''}
  :!x.active?{t:'推荐流程（二选一，无需重复点）',d:'① 先在下方粘贴岗位 JD，再点「按当前 JD 开始填写」（自动先填基础资料，再按岗定制经历与开放题）；② 不需要定制时，直接点「一键填写」即可。',cls:''}
  :x.picking?{t:'第 1 步 · 正在填写',d:'正在自动操作下拉框与日期控件，请稍候（暂时别手动点击网页，以免打断）。',cls:'run'}
  :x.identifying?{t:'第 2 步 · AI 识别冷门字段',d:'基础资料已秒填，AI 正在分析剩余未识别字段（通常 5–20 秒，耗时取决于所选模型）。',cls:'run'}
  :x.busy?{t:'第 3 步 · AI 按岗定制文案',d:'基础资料已就绪，AI 正在生成经历/开放题定制文案（通常 10–30 秒；若超时会自动提示重试）。',cls:'run'}
  :noForm?{t:'未检测到编辑表单（仅扫描到 '+(x.scanned??0)+' 个输入框）',d:'当前页可能是简历预览态（或表单在弹窗/子框架里）。请先点网页上的「修改」「编辑」或「添加」打开表单，再点下方「重新扫描并填写」。',cls:'warn'}
  :emptyProfile?{t:'卡点 · 资料库尚未完善',d:'检测到多项「资料缺失」，请先到「管理中心 → 我的资料」导入简历或补充基础信息，回来再点「一键填写」。',cls:'warn'}
  :pendingDrafts?{t:'下一步 · 核对开放题草稿',d:'AI 已生成 '+pendingDrafts+' 份草稿，请核对下方「按岗定制」卡片，满意点「采纳并填入」，不满意可点「对话修改」。',cls:'run'}
  :x.failed&&retriedUid===x.uid?{t:'已重试 · 仍有 '+x.failed+' 项需手动填写',d:'这几项控件无法自动匹配或受网页限制，无需再点重试。请点下方「定位」手填一次（插件会自动学习，下次遇到将自动填）。',cls:'warn'}
  :x.failed?{t:'卡点 · 有 '+x.failed+' 项控件填写未确认',d:'可能是页面动态加载或切换卡片打断了下拉/日期控件，点下方「重试失败项」通常可直接补齐；若仍未填上再点「定位」手填。',cls:'warn'}
  :missingReq&&missingReq===needs.length?{t:'卡点 · 资料库缺少 '+missingReq+' 项必填信息',d:'这些字段插件已识别，但你的资料库里为空。可点下方「去补充资料」补齐后回来点「一键填写」，或直接点「定位」手填。',cls:'warn'}
  :needs.length?{t:'卡点 · 还有 '+needs.length+' 项必填未填',d:'无需重点「一键填写」。点下方「定位」手填一次（插件会自动学会），或点「指定」绑定资料库字段。',cls:'warn'}
  :reqAtt?{t:'下一步 · 手动上传必填附件',d:'文字项已全部就绪！点下方「待上传附件 → 定位」选文件上传，核对后直接点网页「提交」。',cls:'good'}
  :{t:'✓ 全部就绪',d:'无需再点「一键填写」。核对网页信息无误后，直接点网页「提交」按钮即可（将自动归档投递记录）。',cls:'good'}
 const guideEl=el('div','','step-guide '+(nextStep.cls||''))
 guideEl.append(el('b',nextStep.t),el('span',nextStep.d))
 if(x.error){
   const acts=el('div','','guide-acts')
   acts.append(
     btn('继续重试',guard(async()=>{
       const res=await cmd('resumeRetry',{jd:$('jd').value||x.jd||''})
       draw(res)
       toast('已继续重试剩余项与 AI 定制…')
     }),'primary'),
     btn('去切换模型',()=>rpc('center'),'ghost')
   )
   guideEl.append(acts)
 }else if(x.active&&!x.paused&&x.identifying){
   const acts=el('div','','guide-acts')
   acts.append(btn('跳过 AI 识别',guard(async()=>draw(await cmd('skipInfer'))),'ghost'))
   guideEl.append(acts)
 }else if(x.paused){
   const acts=el('div','','guide-acts')
   acts.append(btn('继续填写',guard(async()=>draw(await cmd('pause'))),'primary'))
   guideEl.append(acts)
 }else if(noForm){
   const acts=el('div','','guide-acts')
   acts.append(
     btn('重新扫描并填写',guard(async()=>{
       const savedTask=(await chrome.storage.session.get('task'+id))['task'+id]
       if(savedTask?.doc)cur=savedTask
       const res=await cmd('start')
       draw(res)
       toast('已重新扫描当前页面及子框架…')
     }),'primary')
   )
   guideEl.append(acts)
 }else if(emptyProfile||(x.active&&!running&&!pendingDrafts&&!x.failed&&missingReq&&missingReq===needs.length)){
   const acts=el('div','','guide-acts')
   acts.append(btn('去补充资料',()=>rpc('center'),'primary'))
   guideEl.append(acts)
 }else if(x.active&&!running&&pendingDrafts){
   const acts=el('div','','guide-acts')
   acts.append(btn('查看待确认草稿 ↓',()=>$('drafts').scrollIntoView({behavior:'smooth',block:'start'}),'primary'))
   guideEl.append(acts)
 }else if(x.active&&!running&&x.failed){
   const acts=el('div','','guide-acts')
   if(retriedUid===x.uid){
     const firstFail=needs[0]||x.list[0]
     if(firstFail)acts.append(btn('定位第 1 项去手填',()=>cmd('locate',{id:firstFail.id}),'primary'))
     acts.append(btn('再试一次',guard(async()=>{
       const res=await cmd('retry')
       draw(res)
       toast('正在再次重试…')
     }),'ghost'))
   }else{
     acts.append(
       btn('重试失败项',guard(async()=>{
         retriedUid=x.uid
         const res=await cmd('retry')
         draw(res)
         toast('正在重试 '+x.failed+' 项未确认控件…')
       }),'primary')
     )
   }
   guideEl.append(acts)
 }
 target.append(guideEl)
 if(x.active){
   const stats=el('div','','stats')
   const mk=(num,lab,cls)=>{const s=el('div','','stat '+(cls||''));s.append(el('b',String(num)),el('span',lab));return s}
   stats.append(mk(x.written??0,'已写入','good'),mk(Math.max(0,(x.success??0)-(x.written??0)),'已一致',''),mk(x.list.length,'待处理',x.list.length?'warn':'good'))
   target.append(stats)
   const meta=el('div','','meta-line')
   meta.append(el('span',(x.platform||'通用')+' · 扫描 '+(x.scanned??0)+' · 可定制 '+x.fields.length),el('span',x.first!=null?x.first+' ms':''))
   target.append(meta)
 }
 if(x.saved)target.append(el('p','已点击栏目保存 '+x.saved+' 次，请以网站结果为准'))
 if(x.learnedCount)target.append(el('p','已自动学习 '+x.learnedCount+' 项：'+(x.learnedRecent?.join('、')||'下次遇到将自动填写'),'good'))
 if(x.activity?.length){
   const feed=el('div','','feed')
   for(const ev of x.activity){
     const rowEl=el('div','','feed-row '+(ev.kind||'info'))
     rowEl.append(el('span',ev.time,'feed-t'),el('span',ev.text))
     feed.append(rowEl)
   }
   target.append(feed)
 }
 if(x.matchNote)target.append(el('p',x.matchNote))
 if(logs.some(l=>l.url===x.url&&l.title===x.title&&l.uid!==x.uid))target.append(el('p','有相同页面的投递记录，请核对是否重复。','warn'))
 $('pause').textContent=x.paused?'继续':'暂停'
 const issues=$('issues');issues.replaceChildren()
 if(x.list.length){
   let box=el('section','','pane-sec')
   const hdr=el('div','','sec-bar')
   hdr.append(el('span','待处理 · '+x.list.length,'sec-kicker'))
   if(x.failed)hdr.append(btn('重试失败项',async()=>draw(await cmd('retry')),'link-btn'))
   box.append(hdr)
   const reasons=new Map()
   for(const f of x.list)reasons.set(f.why,(reasons.get(f.why)||0)+1)
   box.append(el('div',[...reasons].map(([why,n])=>why+' '+n).join(' · '),'sub-meta'))
   if(needs.length)box.append(el('div','必填 · '+needs.length,'sub-head'))
   const extra=el('details')
   extra.append(el('summary','其他未填 · '+other.length))
   for(let f of [...needs,...other]){
     let line=el('div','','issue-row')
     let infoBox=el('div','','issue-info')
     infoBox.append(el('b',f.label),el('span',f.why))
     let acts=el('div','','issue-acts')
     acts.append(btn('定位',()=>cmd('locate',{id:f.id}),'row-btn'),btn('指定',()=>map(f),'row-btn'))
     line.append(infoBox,acts)
     ;(f.required?box:extra).append(line)
   }
   if(other.length)box.append(extra)
   issues.append(box)
 }
 if(x.attachments?.length){
   const aBox=el('section','','pane-sec')
   const reqAtt=x.attachments.filter(a=>a.required),optAtt=x.attachments.filter(a=>!a.required)
   const ahdr=el('div','','sec-bar')
   ahdr.append(el('span','待上传附件 · '+x.attachments.length,'sec-kicker'),el('span','需手动选择文件','sec-hint'))
   aBox.append(ahdr)
   for(const a of [...reqAtt,...optAtt]){
     const line=el('div','','attach-row'+(a.required?'':' opt'))
     const txt=el('div','','issue-info')
     txt.append(el('b',(a.required?'* ':'')+a.label),el('span',(a.required?'必填 · ':'选填 · ')+a.hint))
     line.append(txt,btn('定位',()=>cmd('locateAttach',{id:a.id}),'row-btn'))
     aBox.append(line)
   }
   issues.append(aBox)
 }
 let key=JSON.stringify([x.uid,x.version,x.items.map(({status,...item})=>item),x.question])
 for(const [i,box] of Array.from($('drafts').children).entries()){
   const item=x.items[i]
   if(!item)continue
   const h=box.querySelector('h3'),b=box.querySelector('.apply-btn'),ta=box.querySelector('textarea')
   if(h)h.textContent=item.label+' · '+(item.status||'尚未写入')+(item.note?' · '+item.note:'')
   if(b&&ta){
     const applied=item.status==='已写入网页'&&ta.value===item.text
     b.textContent=applied?'已填入 ✓':item.status==='写入失败'?'重新匹配并填入':'采纳并填入'
     b.className='apply-btn '+(applied?'applied':'primary')
   }
 }
 if(draftKey===key)return
 draftKey=key;$('drafts').replaceChildren()
 if(x.question){
   const note=area('','可跳过，回答仅用于此次生成',2)
   $('drafts').append(el('p',x.question),note,btn('补充后重写',()=>cmd('generateNow',{jd:x.jd+'\n本人补充事实：'+note.value})))
 }
 for(let item of x.items){
   let box=el('div','','line'),text=area(item.text,'',5)
   const statusText=(item.status||'尚未写入')+(item.note?' · '+item.note:'')
   const applied=item.status==='已写入网页'
   const applyBtn=btn(applied?'已填入 ✓':item.status==='写入失败'?'重新匹配并填入':'采纳并填入',async()=>{
     if(!text.value.trim())return
     draw(await cmd('apply',{version:x.version,id:item.id,text:text.value}))
   },'apply-btn '+(applied?'applied':'primary'))
   text.addEventListener('input',()=>{
     if(text.value!==item.text){applyBtn.textContent='更新并填入';applyBtn.className='apply-btn primary'}
   })
   box.append(el('h3',item.label+' · '+statusText),text,row(btn('对话修改',()=>rewrite(text,item,x)),applyBtn))
   $('drafts').append(box)
 }
}
async function map(f){
 let p=await load('profile')||initProfile(),g=select(groups),k=select([]),idx=select([])
 function options(){k.replaceChildren(...[...new Set([...forms[g.value],...Object.keys(p[g.value]?.[0]||{})])].map(x=>new Option(x,x)))
 idx.replaceChildren(...(p[g.value]||[]).map((r,i)=>new Option('第 '+(i+1)+' 条',i)))}
 g.onchange=options;options()
 let d=dialog('指定资料 · '+f.label,g,k,idx,btn('填入当前字段',async()=>{draw(await cmd('map',{id:f.id,g:g.value,k:k.value,index:+idx.value}));d.close()},'primary'))
}
function rewrite(text,item,x){
 const start=text.selectionStart,end=text.selectionEnd,selected=start!==end
 let a=area(selected?text.value.slice(start,end):text.value,'',6),hint=area('','告诉 AI 希望怎么改，可连续修改',3),prev=[],tools=row(),status=el('p')
 for(let action of ['精简','更具体','减少 AI 腔','突出岗位','四字标题','限 100 字','保留原意'])tools.append(btn(action,()=>hint.value+=action+' '))
 let d=dialog('修改'+(selected?'选中部分':item.label),a,tools,hint,status,row(btn('撤回',()=>{if(prev.length)a.value=prev.pop()}),btn('发送',async()=>{
   status.className='wave-inline'
   waveText(status,'AI 正在改写中…')
   try{
    let r=await rpc('request',{kind:'rewrite',text:JSON.stringify({jd:x.jd,field:item.label,draft:a.value,request:hint.value})})
    if(!r.text)throw Error('未收到改稿')
    prev.push(a.value);a.value=r.text;hint.value='';status.className='';status.textContent='请核实改写内容'
   }catch(e){status.className='';status.textContent=e.message}
 }),btn('放入草稿',()=>{if(selected)text.setRangeText(a.value,start,end);else text.value=a.value;d.close()},'primary')))
}
function syncGenerateBtn(){
 const has=$('jd').value.trim().length>0
 $('generate').className=(has?'primary':'ghost')+' full-btn'
}
$('jd').oninput=()=>{jdChanged=true;syncGenerateBtn();chrome.storage.session.set({['jd'+id]:$('jd').value})}
$('center').onclick=()=>rpc('center')
for(let op of ['pause','undo'])$(op).onclick=guard(async()=>draw(await cmd(op)))
$('start').onclick=guard(async()=>{
 retriedUid=''
 const x=await cmd('start');draw(x)
 toast(x.identifying||x.picking?'正在匹配和选择选项…':'已填或已一致 '+x.success+' 项，未填或异常 '+x.list.length+' 项')
})
async function customize(tab,uid,jd){
 if(id!==tab||cur?.uid!==uid||!uid)throw Error('请在网申页面打开侧栏')
 toast('正在填写资料并匹配岗位…')
 const result=await cmd('generateNow',{jd,uid})
 if(id!==tab||cur?.uid!==uid||!result)return
 draw(result);jdChanged=false
 toast(result.busy?(result.fields.some(f=>f.auto)?'正在生成定制内容…':'正在生成文案…'):'已执行基础填写')
}
function handleJDInput(ev){
 // Pasting JD only stores the text; user explicitly clicks the button to start filling.
}
$('jd').addEventListener('input',handleJDInput)
$('generate').onclick=guard(()=>customize(id,cur?.uid,$('jd').value))
$('refresh').onclick=guard(async()=>draw(await cmd('start')))
$('archive').onclick=guard(async()=>{
 let x=await cmd('snapshot')
 await rpc('archive',{id:x.uid,value:{uid:x.uid,title:x.title,url:x.url,jd:x.jd,items:x.items,state:'待提交',time:Date.now()}})
 toast('已记录本页可读取的长文本，可在管理中心查看')
})
async function trust(){
 let list=(await chrome.storage.local.get('trust')).trust||[]
 $('trust').textContent=list.includes(cur.scope)?'撤销信任':'信任此页'
}
$('trust').onclick=guard(async()=>{
 if(!cur)return
 let add=$('trust').textContent==='信任此页'
 if(add&&!confirm('以后自动更新该页面的资料（含证件、地址和家庭信息）。网站可能即时保存。请确认这是专属招聘入口，勿授权共享人才库。\n'+cur.scope))return
 await rpc('trust',{scope:cur.scope,add});trust()
})
async function init(){
 id=Number(new URLSearchParams(location.search).get('tab'))||(await chrome.tabs.query({active:true,currentWindow:true}))[0].id
 await update()
 const savedTask=(await chrome.storage.session.get('task'+id))['task'+id]
 if(savedTask?.doc)cur=savedTask
 try{
   draw(await cmd('state'));await trust()
   let v=(await chrome.storage.session.get('jd'+id))['jd'+id];if(v&&v!==cur.jd){$('jd').value=v;jdChanged=true}
   syncGenerateBtn()
   logs=await rpc('records');draw(await cmd('state'))
 }catch(e){
   const g=el('div','','step-guide warn')
   g.append(el('b','当前页面尚未连接插件'),el('span','如果这是在刷新或更新扩展前打开的网申页面，点下方「刷新并重连」即可恢复；如果当前不是网申页，请先切换到网申标签页。'))
   const acts=el('div','','guide-acts')
   acts.append(
     btn('刷新并重连',async()=>{
       await chrome.tabs.reload(id)
       setTimeout(init,1500)
     },'primary'),
     btn('直接重连',()=>init(),'ghost')
   )
   g.append(acts)
   $('current').replaceChildren(g)
 }
}
chrome.storage.onChanged.addListener((changes,area)=>{
 if(area!=='session')return
 update()
 if(changes['task'+id]?.newValue)draw(changes['task'+id].newValue)
})
init()


if(!location.search)chrome.tabs.onActivated.addListener(async active=>{
 if(active.windowId!==(await chrome.windows.getCurrent()).id)return
 jdChanged=false;cur=null;draftKey='';$('jd').value=''
 for(let k of ['drafts','issues','current'])$(k).replaceChildren()
 await init()
})
