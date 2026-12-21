function cliControls(service,cfg,more,status){
 const codex=service==='Codex'
 const name=codex?'Codex':'反重力'
 const list=select([]),effort=select([]),hint=el('p'),loginCard=el('div','','login-guide')
 loginCard.hidden=true
 const cmdText=codex?'codex login':'agy login'
 const showLoginGuide=()=>{
   loginCard.replaceChildren(
     el('h3','首次使用需先登录本机 '+name+' CLI'),
     el('p',codex?'本机 Codex CLI 尚未登录，首次使用需授权登录 ChatGPT 账号（只需登录一次，后续自动复用）。':'Antigravity CLI 与桌面客户端登录状态独立，首次使用需单独授权一次（只需登录一次，后续自动复用）。'),
     row(
       el('code',cmdText,'cmd-chip'),
       btn('打开终端登录',async()=>{
         const msg=await rpc('cliLogin',{provider:service})
         toast(msg)
       },'primary'),
       btn('复制命令',async()=>{
         await navigator.clipboard.writeText(cmdText)
         toast('已复制命令：'+cmdText)
       },'ghost')
     ),
     el('small','在弹出的浏览器中完成账号授权后，回到这里点击「刷新模型列表」即可自动加载模型。')
   )
   loginCard.hidden=false
 }
 const depths={none:'关闭',minimal:'最低',low:'低',medium:'中',high:'高',xhigh:'更高',max:'最大',ultra:'超高',persistent:'持续'}
 let families=new Map()
 const split=id=>{
   const match=!codex&&id?.match(/^(.+)-(low|medium|high|xhigh|max|none)$/)
   return match?[match[1],match[2]]:[id||'','']
 }
 function showEfforts(keep){
   const record=families.get(list.value)
   const choices=record?.efforts||[]
   const variants=record?.variants
   const prev=keep?(cfg.effort||split(cfg.model)[1]):''
   effort.replaceChildren()
   if(!variants)effort.add(new Option('跟随默认'+(record?.default?' · '+(depths[record.default]||record.default):''),''))
   for(const k of choices)effort.add(new Option((depths[k]||k)+' · '+k,k))
   if(prev&&!choices.includes(prev)&&keep)effort.add(new Option(prev+'（上次选择）',prev))
   if(prev)effort.value=prev
   else if(variants)effort.value=choices.includes('medium')?'medium':choices[0]
   effort.disabled=effort.options.length<=1
 }
 function sync(){
   const variant=families.get(list.value)?.variants
   cfg.model=variant?variant[effort.value]:list.value
   cfg.effort=effort.value
   status.textContent=''
 }
 function refresh(entries){
   families=new Map()
   for(const m of entries){
     const [id,level]=split(m.id)
     if(!level){families.set(id,m);continue}
     if(!families.has(id))families.set(id,{title:m.title.replace(/\s*\([^)]*\)$/,''),efforts:[],variants:{}})
     const f=families.get(id)
     if(!f.variants){families.set(m.id,m);continue}
     f.variants[level]=m.id;f.efforts.push(level)
   }
   let saved=split(cfg.model)[0]
   list.replaceChildren(new Option('跟随'+name+'默认模型',''))
   for(const [id,m] of families)list.add(new Option(m.title,id))
   if(saved&&!families.has(saved)){
     saved=cfg.model
     list.add(new Option(saved+'（上次选择）',saved))
   }
   list.value=saved
   showEfforts(true)
 }
 list.onchange=()=>{showEfforts(false);sync()}
 effort.onchange=sync
 refresh([])
 const read=async()=>{
   hint.className=''
   hint.textContent='正在读取本机 '+name+' 模型…'
   loginCard.hidden=true
   reload.disabled=true
   try{
     const items=await rpc(codex?'codexModels':'agyModels')
     if(!items?.length)throw Error('未获取到模型，请在 Edge 扩展页重新加载 JobPilot。')
     refresh(items)
     hint.className='good'
     hint.textContent='已读取 '+families.size+' 个模型。选择具体模型后，可切换其支持的思考程度。'
   }catch(e){
     hint.className='warn'
     hint.textContent=e.message
     if(/登录|授权|login|auth/i.test(e.message))showLoginGuide()
   }
   finally{reload.disabled=false}
 }
 const reload=btn('刷新模型列表',read)
 more.append(field(name+' 模型',list),field('思考程度',effort),hint,loginCard,reload,el('p','复用本机 CLI 登录，无需 API Key。保存并测试会发送简短测试消息，不含个人简历，可能消耗额度。失败不会自动更换模型。'))
 read()
}
