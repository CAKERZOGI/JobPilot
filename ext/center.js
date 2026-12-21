const body=$('body'),actions=$('actions')
if($('ver')){
 $('ver').before(themeSwitch())
 $('ver').textContent='本机工作空间 · '+chrome.runtime.getManifest().version
}
let profile=initProfile(),active=0,groupIndex=0,dirty=false
const pages=['我的资料','经历素材','投递记录','模型设置','数据与授权']
const icons=[
 '<circle cx="12" cy="8.5" r="3.5" fill="currentColor" fill-opacity=".15"/><path d="M5.2 19.5c.8-3.2 3.3-5 6.8-5s6 1.8 6.8 5" fill="currentColor" fill-opacity=".12"/><circle cx="12" cy="8.5" r="3.5"/><path d="M5.2 19.5c.8-3.2 3.3-5 6.8-5s6 1.8 6.8 5"/>',
 '<rect x="3.5" y="7" width="17" height="12.5" rx="3" fill="currentColor" fill-opacity=".14"/><path d="M8.5 7V5.2A1.7 1.7 0 0 1 10.2 3.5h3.6a1.7 1.7 0 0 1 1.7 1.7V7M3.5 11.5h17M10.5 11.5v1.6a1.5 1.5 0 0 0 3 0v-1.6"/>',
 '<circle cx="12.5" cy="12" r="7.5" fill="currentColor" fill-opacity=".12" stroke="none"/><path d="M5.3 9.5A7.5 7.5 0 1 1 6 16.2M5 5.5v4.2h4.2M12.5 8.2V12l2.8 1.7"/>',
 '<path d="M4 7h4m6 0h6M4 17h10m6 0h0" /><circle cx="11" cy="7" r="2.6" fill="currentColor" fill-opacity=".18"/><circle cx="17" cy="17" r="2.6" fill="currentColor" fill-opacity=".18"/><path d="M19.6 17H20"/>',
 '<path d="M12 3 19.5 6v5.6c0 4.6-3.1 7.9-7.5 9.4-4.4-1.5-7.5-4.8-7.5-9.4V6L12 3Z" fill="currentColor" fill-opacity=".14"/><path d="m8.8 12.2 2.2 2.2 4.4-4.6"/>'
]
pages.forEach((name,i)=>{
 let b=btn(name,()=>{active=i;groupIndex=i===1?2:0;return render()})
 b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24">'+icons[i]+'</svg>');$('nav').append(b)
})
const persist=async()=>{
 await save('profile',profile);dirty=false;toast('资料已加密保存到本机');render()
}
function summary(){
 let entries=groups.flatMap(g=>profile[g].flatMap(r=>forms[g].map(k=>r[k])))
 let n=entries.filter(Boolean).length,pc=Math.round(n/entries.length*100)
 let box=el('section','','hero'),ring=el('div','','meter'),txt=el('div')
 ring.style.background='conic-gradient(#0ea5e9 '+pc+'%,var(--line-strong) 0)';ring.append(el('b',pc+'%'))
 txt.append(el('h2',profile.基本资料[0].姓名||'完善你的网申资料'),el('p','已填写 '+n+' / '+entries.length+' 项，非适用项可以留空。'))
 let missing=['姓名','手机号','邮箱'].filter(k=>!profile.基本资料[0][k])
 txt.append(el('small',missing.length?'优先补充 '+missing.join('、'):'本人联系方式已录入 · 填写前请核对'))
 box.append(ring,txt);body.append(box)
}
const tabs=()=>{let n=el('div','','tabs');groups.forEach((g,i)=>{
 if(active===1&&![2,3,4].includes(i))return
 n.append(btn(g,()=>{groupIndex=i;render()},i===groupIndex?'on':''))
});body.append(n)}
function editGroup(){
 let g=groups[groupIndex]
 profile[g].forEach((r,i)=>{
 let box=el('section'),tools=row(),grid=el('div','','grid')
 if([2,3,4].includes(groupIndex))tools.append(btn('挖掘这段经历',async()=>{
   const note=area(r[desc[groupIndex-2]],'补充实际工作细节',6),q=el('pre','正在整理问题…')
   let d=dialog('完善经历',q,note,row(btn('更新到表单',()=>{r[desc[groupIndex-2]]=note.value;dirty=true;d.close();render()},'primary')))
   try{q.textContent=(await rpc('request',{kind:'ask',text:JSON.stringify(r)})).text}catch(e){q.textContent=e.message}
 }))
 if(i)tools.append(btn('移除',()=>{if(confirm('从表单移除本段？保存后生效。')){profile[g].splice(i,1);dirty=true;render()}}))
 box.append(row(el('h2',g+(repeat.includes(g)?'  '+(i+1):'')),tools))
 for(const k of [...new Set([...forms[g],...Object.keys(r)])]){
    let big=desc.includes(k)||g==='个人陈述'||k==='主修课程'
    let widget=big?area(r[k]||'','填写原始素材，不必提前润色',5):input(r[k]||'','填写'+k)
    widget.oninput=()=>{r[k]=widget.value.trim();dirty=true}
    let label=field(k,widget);if(big)label.className='wide'
    grid.append(label)
 }
 let start=r.开始时间||r.入学时间,end=r.结束时间||r.毕业时间
 if(start&&end&&Date.parse(start)>Date.parse(end))box.append(el('p','请核对起止日期','warn'))
 box.append(grid);body.append(box)
 })
 let bottom=row(btn('＋ 自定义字段',()=>{let key=prompt('字段名称');if(key&&!(key in profile[g][0])&&!forms[g].includes(key)){profile[g][0][key]='';dirty=true;render()}}))
 if(repeat.includes(g))bottom.append(btn('＋ 新增'+g,()=>{profile[g].push({});dirty=true;render();window.scrollTo(0,document.body.scrollHeight)}))
 body.append(bottom)
}
function imports(){
 const file=input('','','file')
 file.accept='.pdf,.docx';file.multiple=true
 const msg=el('p','选好文件后自动读取。扫描件会在本机识别，可能需要数十秒。')
 msg.setAttribute('role','status')
 const preview=el('div'),buttons=row(),packs=[]
 const choose=btn('选择简历',()=>file.click(),'primary')
 const apply=btn('导入到资料表',()=>{
   if(!packs.length)return
   reviewImport(packs)
 },'primary')
 const d=dialog('导入简历',el('p','支持 PDF 和 DOCX，可多选。直接导入仅在本机处理，无需填写文字。'),file,msg,preview,buttons)
 buttons.append(choose)
 let batch=0
 file.onchange=async()=>{
   const files=[...file.files],seq=++batch
   packs.length=0;buttons.replaceChildren();preview.replaceChildren()
   if(!files.length){buttons.append(choose);return}
   const texts=[],errors=[]
   for(const [i,f] of files.entries()){
     if(seq!==batch||!d.open)return
     msg.className=''
     msg.textContent='正在读取 '+(i+1)+' / '+files.length+' · '+f.name+'，如无文字层将自动识别…'
     try{
       if(f.size>20e6)throw Error('单份文件限 20 MB')
       if(!/\.(pdf|docx)$/i.test(f.name))throw Error('请选择 PDF 或 DOCX')
       const reader=new FileReader()
       const data=await new Promise((ok,no)=>{reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=()=>no(Error('文件无法读取'));reader.readAsDataURL(f)})
       const r=await rpc('extract',{data})
       if(seq!==batch||!d.open)return
       if(!r?.text)throw Error('请重新加载扩展后再试')
       texts.push(r.text)
       const card=el('div','','line')
       card.append(el('h3',f.name+(r.ocr?' · 本机 OCR '+r.ocr+' 页':'')))
       const groupsFound=Object.entries(r.profile||{})
       if(groupsFound.length){
         packs.push(r.profile)
         for(const [g,records] of groupsFound){
           let detail=el('details')
           detail.append(el('summary',g+' · '+records.length+' 条'))
           if(g==='基本资料')detail.open=true
           for(const record of records)detail.append(el('pre',Object.entries(record).map(([k,v])=>k+'　'+v).join('\n')))
           card.append(detail)
         }
       }
       const source=el('details')
       source.append(el('summary','查看识别原文'),el('pre',r.text))
       card.append(source);preview.append(card)
     }catch(e){errors.push(f.name+' · '+e.message)}
   }
   if(seq!==batch||!d.open)return
   msg.textContent=[packs.length?'已就绪，请核对后导入。识别可能有误，特别是数字和邮箱。':texts.length?'已读出文字，未能分栏。可用 AI 整理。':'读取失败，请重新选择。',...errors].join(' ')
   msg.className=errors.length?'warn':'good'
   if(packs.length)buttons.append(apply)
   if(texts.length)buttons.append(btn('AI 补充识别',()=>{
     const raw=area(texts.join('\n').replace(/[\w.+-]+@[\w.-]+|\d{11,18}X?/gi,'[已遮蔽]'),'待发送的文字',9)
     const status=el('p','AI 会从原文补找漏掉的学校、经历、奖项和证书，不按岗位改写。以下文字会发给所选模型，请检查隐私信息。')
     dialog('AI 整理经历',status,raw,btn('发送并整理',async()=>{
       if(!raw.value.trim()){status.textContent='没有可发送的文字';return}
       status.textContent='正在整理经历…'
       try{
         const data=await rpc('request',{kind:'import',text:raw.value})
         if(d.open&&seq===batch)reviewImport(packs,data)
       }catch(e){status.textContent=e.message}
     },'primary'))
   }))
   if(!texts.length)buttons.append(choose)
   file.value=''
 }
 d.addEventListener('close',()=>{batch++},{once:true})
}
async function records(){
 const logs=await rpc('records');logs.sort((a,b)=>b.time-a.time)
 if(!logs.length){
  body.append(el('section','填写或提交网申后会自动记录到这里，也可在侧栏点击「记录本次网申」手动保存快照。'))
 }else{
  const counts={'全部':logs.length,'待提交':0,'已投递':0,'笔试':0,'面试':0,'录用':0,'已结束':0}
  for(const l of logs)counts[l.state]=(counts[l.state]||0)+1
  const statsBar=el('section','','stats-card')
  const grid=el('div','','rec-stats')
  for(const [label,num,cls] of [['总计',counts['全部'],''],['待提交',counts['待提交'],'warn'],['已投递',counts['已投递'],'run'],['笔试/面试',counts['笔试']+counts['面试'],''],['录用',counts['录用'],'good']]){
   const card=el('div','','stat '+cls);card.append(el('b',String(num)),el('span',label));grid.append(card)
  }
  const kw=input('','搜索岗位、公司或网址…'),st=select(['全部','待提交','已投递','笔试','面试','录用','已结束'],'全部')
  kw.className='rec-kw';st.className='rec-st'
  const filterRow=el('div','','rec-filter');filterRow.append(kw,st)
  const listWrap=el('div')
  const drawList=()=>{
   listWrap.replaceChildren()
   const q=kw.value.trim().toLowerCase(),sVal=st.value
   const shown=logs.filter(l=>(sVal==='全部'||l.state===sVal)&&(!q||(l.title+' '+l.url+' '+(l.jd||'')).toLowerCase().includes(q)))
   if(!shown.length){listWrap.append(el('section','没有符合筛选条件的记录。'));return}
   for(let log of shown){
    let box=el('section'),s=select(['待提交','已投递','笔试','面试','录用','已结束'],log.state)
    s.onchange=async()=>{await rpc('archive',{id:log.uid,value:{...log,state:s.value}});log.state=s.value;render()}
    box.append(row(el('h2',log.title),row(btn('查看快照',()=>dialog(log.title,el('pre',[log.jd,...(log.items||[]).map(x=>x.label+'\n'+x.text)].join('\n\n')))),btn('删除',async()=>{if(confirm('删除这条投递记录？')){await rpc('deleteRecord',{id:log.uid});render()}},'ghost'))),el('p',new Date(log.time).toLocaleString()+' · '+log.url),s)
    listWrap.append(box)
   }
  }
  kw.oninput=drawList;st.onchange=drawList
  statsBar.append(grid,filterRow);body.append(statsBar,listWrap);drawList()
 }
 actions.append(btn('导出 CSV',()=>{
   let a=el('a');a.href=URL.createObjectURL(new Blob(['\ufeff时间,岗位,网址,进度\r\n'+logs.map(x=>[new Date(x.time).toLocaleString(),x.title,x.url,x.state].map(s=>'"'+String(s).replace(/^[=+\-@]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));a.download='投递记录.csv';a.click()
 }))
}
async function settings(){
 const prefs=await load('prefs')||{provider:'Codex',models:{}}
 const provider=select(['Codex','Antigravity','DeepSeek','智谱','MiniMax','OpenAI API','Claude','Gemini','Ollama'],prefs.provider)
 let box=el('section'),more=el('div'),status=el('p')
 box.append(field('默认模型服务',provider),more,status)
 function change(){
   status.textContent='';status.className='';more.replaceChildren();prefs.provider=provider.value
   const cfg=prefs.models[prefs.provider]??={}
   if(['Codex','Antigravity'].includes(provider.value))return cliControls(provider.value,cfg,more,status)
   const key=input(cfg.key||'','仅加密保存在本机，直连官方接口','password'),model=input(cfg.model||'','提供商的模型标识')
   key.oninput=()=>cfg.key=key.value.trim();model.oninput=()=>cfg.model=model.value.trim()
   more.append(field('模型名',model))
   if(prefs.provider!=='Ollama'){
     more.append(field('API Key',key),el('small','安全说明：API Key 仅使用当前 Windows 账号加密保存在本机，请求由本机直连官方接口，不经过任何第三方或开发者服务器，也不会写入导出的备份文件。','helper-note'))
   }else{
     more.append(el('small','安全说明：请求仅发往本机 Ollama 服务（127.0.0.1），数据不离开你的电脑。','helper-note'))
   }
 }
 provider.onchange=change;change()
 body.append(box)
 let pBox=el('section')
 const pArea=area(prefs.customPrompt||DEFAULT_TAILOR_PROMPT,'输入自定义按岗定制提示词…',7)
 pArea.oninput=()=>{const v=pArea.value.trim();prefs.customPrompt=(!v||v===DEFAULT_TAILOR_PROMPT)?'':v}
 pBox.append(
   row(el('h2','按岗定制提示词'),btn('恢复默认',()=>{pArea.value=DEFAULT_TAILOR_PROMPT;prefs.customPrompt='';toast('已恢复默认提示词，点击右上角「保存设置」生效')},'ghost')),
   el('p','控制「按岗定制」与「对话修改」时的写法、重点与排版格式。系统会自动保留隐私脱敏与 JSON 输出约束，点击右上角「保存设置」生效。'),
   pArea
 )
 body.append(pBox)
 const store=async test=>{
   const service=provider.value
   const cfg=prefs.models[service]||{}
   const model=(cfg.model||'默认模型')+(cfg.effort?' · '+cfg.effort:'')
   box.inert=true;pBox.inert=true;provider.disabled=true;actions.inert=true
   status.className='status-pill st-run'
   status.textContent=test?'正在保存并测试 '+service+' 连接…':'正在保存设置…'
   try{
     await save('prefs',prefs)
     if(test){
       const okMsg=await rpc('check')+(['Codex','Antigravity'].includes(service)?' · '+model:'')
       status.className='status-pill st-done'
       status.textContent='✓ 测试成功：'+okMsg
       toast('✓ 测试成功：'+okMsg)
     }else{
       status.className='status-pill st-done'
       status.textContent='✓ 已保存 '+service+' 及提示词设置'
       toast('已保存 '+service+' 及提示词设置')
     }
   }catch(e){
     status.className='status-pill st-err'
     status.textContent='✕ '+(test?'测试失败：':'保存失败：')+e.message
     toast((test?'测试失败：':'保存失败：')+e.message)
   }
   finally{provider.disabled=false;box.inert=false;pBox.inert=false;actions.inert=false}
 }
 actions.append(btn('保存设置',()=>store(false)),btn('保存并测试',()=>store(true),'primary'))
}
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)))
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
async function portableSeal(obj,pass){
 const enc=new TextEncoder(),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const base=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey'])
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:120000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt'])
 const buf=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(obj)))
 return {format:'jobpilot-portable-v1',salt:b64(salt),iv:b64(iv),data:b64(buf)}
}
async function portableOpen(pack,pass){
 const salt=unb64(pack.salt),iv=unb64(pack.iv),cipher=unb64(pack.data)
 const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey'])
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:120000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt'])
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,cipher).catch(()=>{throw Error('密码错误或备份文件已损坏')})
 return JSON.parse(new TextDecoder().decode(plain))
}
async function backup(){
 let b=el('section');b.append(el('h2','数据备份与迁移'),el('p','完整包含：个人资料、投递记录、通用填写记忆与自定义提示词（均不含 API Key 或网站授权）。'))
 let file=input('','','file');file.accept='.json'
 const dl=(obj,name)=>{let a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));a.download=name;a.click()}
 const exportLocal=btn('下载本机备份（DPAPI）',async()=>{
  dl(await rpc('exportLocal'),'JobPilot-local.json')
  toast('已导出本机加密备份（仅当前 Windows 账号可还原）')
 })
 const exportPortable=btn('设密码导出（跨设备）',async()=>{
  const p1=input('','请输入至少 6 位备份密码','password'),p2=input('','再次输入密码确认','password')
  const d=dialog('设密码导出跨设备备份',el('p','使用 AES-256 加密，换电脑或重装系统均可凭此密码还原。请牢记密码，遗失无法找回。'),field('备份密码',p1),field('确认密码',p2),row(btn('生成并下载',async()=>{
   if(p1.value.length<6)throw Error('密码至少 6 位')
   if(p1.value!==p2.value)throw Error('两次输入的密码不一致')
   const payload=await rpc('exportPortable')
   dl(await portableSeal(payload,p1.value),'JobPilot-portable.json')
   d.close();toast('已导出跨设备加密备份')
  },'primary')))
 },'primary')
 const restoreBtn=btn('还原所选备份',async()=>{
  if(!file.files[0])throw Error('请先选择备份 JSON 文件')
  let parsed=JSON.parse(await file.files[0].text())
  if(parsed?.format==='jobpilot-portable-v1'){
   const pw=input('','请输入导出时设置的备份密码','password')
   const d=dialog('输入备份密码以还原',field('备份密码',pw),row(btn('解密并还原',async()=>{
    const data=await portableOpen(parsed,pw.value)
    if(!data.profile||Object.keys(data).some(k=>!/^profile$|^universal$|^prefs$|^log[\w-]+$/.test(k)))throw Error('备份内容格式错误')
    if(!confirm('还原将覆盖个人资料、填写记忆、自定义提示词及同名记录（保留当前 API Key），继续？'))return
    await rpc('restore',{data,plain:true});d.close();location.reload()
   },'primary')))
   return
  }
  if(!parsed.profile||Object.keys(parsed).some(k=>!/^profile$|^universal$|^prefs$|^log[\w-]+$/.test(k))||!confirm('还原将覆盖当前个人资料、填写记忆及同名记录（保留当前 API Key），继续？'))return
  await rpc('restore',{data:parsed});location.reload()
 })
 b.append(row(exportPortable,exportLocal),el('div','','helper-note').appendChild(document.createTextNode('跨设备备份采用 AES-256 加密，换机可用；本机备份仅当前 Windows 账号可解密。')).parentNode,file,restoreBtn)
 body.append(b)
 let rules=await load('universal')||{},mem=el('section')
 mem.append(el('h2','通用填写记忆 · '+Object.keys(rules).length),el('p','所有网申共用。保存字段对应关系，填写时读取最新资料。'))
 for(let [key,v] of Object.entries(rules))mem.append(row(el('p',key.replace('|',' · ')+' → '+(v.val!=null?'记住答案「'+v.val+'」':v.g+' · '+v.k)),btn('删除',async()=>{await rpc('forget',{key});render()})))
 body.append(mem)
 let t=el('section');t.append(el('h2','已信任的网申页面'))
 for(let s of (await chrome.storage.local.get('trust')).trust||[])t.append(row(el('p',s),btn('撤销',async()=>{await rpc('trust',{scope:s,add:false});render()})))
 body.append(t)
}
async function render(){
 $('title').textContent=pages[active];$('eyebrow').textContent=['个人档案','按岗定制','申请历史','模型连接','隐私设置'][active]
 Array.from($('nav').children).forEach((n,i)=>n.className=i===active?'on':'')
 body.replaceChildren();actions.replaceChildren()
 if(active<2){
   actions.append(btn('导入简历',imports),btn('保存资料',persist,'primary'))
   if(!active)summary();tabs();editGroup()
 }else await [records,settings,backup][active-2]()
}
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}}
load('profile').then(p=>{if(p)profile={...profile,...p};return render()}).catch(e=>body.textContent='无法打开本地资料。请检查本机助手安装。'+e.message)

