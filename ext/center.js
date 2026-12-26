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
const FIELD_HINTS={
 姓名:'如 张三',性别:'填 男 或 女',手机号:'11 位手机号，如 13800138000',邮箱:'常用投递邮箱，如 name@example.com',
 出生日期:'如 2002-05-18（建议精确到日）',民族:'如 汉族',政治面貌:'如 共青团员 / 中共党员 / 群众',
 国籍:'如 中国',证件类型:'如 身份证',身份证号:'18 位证件号（仅加密存于本机）',
 籍贯:'建议「省+市」，如 浙江省杭州市',户籍地:'建议「省+市」，如 浙江省杭州市',
 生源地:'高考所在地，建议「省+市」，如 浙江省杭州市',现居地:'当前居住省市，如 上海市',
 详细地址:'省市区+街道门牌号',邮编:'6 位邮政编码',微信号:'微信号（非昵称）',
 紧急联系人:'如 父亲或母亲姓名',紧急联系电话:'11 位手机号',婚姻状况:'如 未婚 / 已婚',
 身高:'仅填数字(cm)，如 175',体重:'仅填数字(kg)，如 65',健康状况:'如 良好 / 健康',
 兵役情况:'如 未服兵役',驾驶证:'如 C1 / 无',血型:'如 A / B / O / AB',
 外语等级:'如 CET-6 / CET-4 / 雅思 7.0',计算机等级:'如 全国计算机二级',专业技术职称:'如 无 / 初级会计师 / 助理工程师',第一次工作时间:'如 2026-07（应届生可留空）',工作年限:'仅填数字，应届生填 0',QQ:'QQ 号（选填）',固定电话:'区号-号码，如 010-12345678（无则留空）',
 学校名称:'学校官方全称，如 复旦大学',学历:'如 高中 / 本科 / 硕士 / 博士',学位:'如 学士 / 硕士 / 博士',
 专业名称:'官方专业全称，如 计算机科学与技术',学院:'学院全称，如 信息工程学院',
 入学时间:'如 2023-09',毕业时间:'如 2026-06（在读填预计毕业年月）',
 GPA:'如 3.8 或 3.8/4.0',专业排名:'如 前10% 或 5/120',主修课程:'用顿号分隔核心课程',
 学习形式:'如 全日制',研究方向:'如 机器学习 / 绿色金融（无则留空）',是否海外教育:'填 是 或 否',辅修专业:'无辅修请留空',毕业论文:'论文题目（未发表可留空）',导师姓名:'导师姓名（选填）',学号:'在校学号（选填）',
 公司名称:'公司全称',职位名称:'如 产品实习生',所属部门:'如 产品部',工作地点:'如 北京市',
 开始时间:'如 2025-11',结束时间:'如 2026-01（在职可填 至今）',
 实习成果:'如 独立产出 3 份分析报告，提升复核效率 20%',工作成果:'写清可量化的核心产出与业绩',单位类型:'如 国企 / 民企 / 外企 / 事业单位 / 事务所',所属行业:'如 互联网 / 金融 / 审计 / 制造业',职位类别:'如 实习生 / 职能 / 技术 / 产品',离职原因:'如 实习期满 / 个人发展',
 项目名称:'项目完整名称',项目角色:'如 负责人 / 核心成员',组织名称:'如 学生会 / 金融协会 / 社会实践团队',
 期望城市:'如 上海市（多城用顿号分隔）',期望年薪:'如 20万',期望月薪:'如 15K',期望薪资:'如 20万/年',
 到岗时间:'如 2026-07-01 或 随时到岗',是否服从调剂:'填 是 或 否',是否接受基层工作:'填 是 或 否',是否有亲属任职:'填 否 或 是（如实填写）',
 奖项名称:'如 优秀毕业生 / 国家励志奖学金',获奖时间:'如 2025-06',奖项级别:'如 国家级 / 省级 / 校级 / 院级',颁发单位:'如 学校名称或主办方',
 语种:'如 英语 / 日语',考试名称:'如 CET-6 / 雅思 / 托福',考试时间:'如 2024-06',分数:'如 520 / 7.0',熟练程度:'如 入门 / 一般 / 良好 / 熟练 / 精通',听说能力:'如 一般 / 良好 / 熟练 / 精通',读写能力:'如 一般 / 良好 / 熟练 / 精通',
 技能名称:'如 Python / SQL / Excel',掌握程度:'如 入门 / 了解 / 熟悉 / 熟练 / 精通',证书名称:'如 证券从业资格证书 / 计算机二级',取得时间:'如 2024-09',成绩:'如 520 / 合格 / 二级甲等（无则留空）',证书编号:'证书上的官方编号（选填）',
 关系:'如 父亲 / 母亲',工作单位:'单位名称（个体户可填 个体户）',职务:'如 工程师 / 教师 / 职员',
 证明人姓名:'直属主管或导师姓名（选填）',证明人职位:'如 部门经理 / 项目负责人',经历类型:'如 社团活动 / 社会实践 / 志愿服务',
 工作描述:'写清真实动作、对象和结果，按岗定制会基于此提炼（不必提前润色）',
 项目描述:'写清项目背景、你的分工与可量化结果（不必提前润色）',
 活动描述:'写清你的角色与实际成果（不必提前润色）',
 自我评价:'写 3–5 条真实优势与经历支撑，按岗定制会自动贴合 JD',
 求职动机:'说明为什么选择目标行业/岗位，结合自身经历举例',
 职业规划:'简述 1–3 年内的成长目标与岗位深耕方向',
 兴趣爱好:'如 羽毛球、阅读、数据分析，可附带体现的协作或坚持特质',
 个人优势:'列出 2–3 项核心竞争力（如专业功底、工具能力、推进力）',
 个人不足:'写 1 项真实可改进的不足，以及你当前的改善做法',
 其他素材:'可补充作品亮点、额外技能或未归类的背景素材'
}
function summary(){
 let entries=groups.flatMap(g=>profile[g].flatMap(r=>forms[g].map(k=>r[k])))
 let n=entries.filter(Boolean).length,pc=Math.round(n/entries.length*100)
 let box=el('section','','hero'),ring=el('div','','meter'),txt=el('div')
 ring.style.background='conic-gradient(var(--blue) '+pc+'%,var(--surface-2) 0)';ring.append(el('b',pc+'%'))
 txt.append(el('h2',profile.基本资料[0].姓名||'完善你的网申资料'),el('p','已填写 '+n+' / '+entries.length+' 项 · 资料越完整规范，网申本地秒填命中率越高（非适用项可留空）。'))
 let missing=['姓名','手机号','邮箱'].filter(k=>!profile.基本资料[0][k])
 txt.append(el('small',missing.length?'优先补充 '+missing.join('、'):'本人联系方式已录入 · 填写前请核对'))
 box.append(ring,txt);body.append(box)
}
const PROFILE_TAB_ORDER=[0,-1,1,8,2,3,11,5,6,12,4,9,7,10]
const tabs=()=>{let n=el('div','','tabs')
 const order=active===1?[2,3,4]:PROFILE_TAB_ORDER
 for(const i of order){
   if(i===-1)n.append(btn('个人记忆',()=>{groupIndex=-1;render()},groupIndex===-1?'on':''))
   else n.append(btn(groups[i],()=>{groupIndex=i;render()},i===groupIndex?'on':''))
 }
 body.append(n)}
function editMemory(){
 let box=el('section')
 const file=input('','','file');file.accept='.md,.txt,text/markdown,text/plain';file.style.display='none'
 const copyPrompt=btn('复制提取提示词',async()=>{
   await navigator.clipboard.writeText(MEMORY_EXTRACT_PROMPT)
   toast('已复制提示词，发给最了解你、最常用的 AI 即可生成个人记忆')
 })
 const importBtn=btn('导入 .md / .txt',()=>file.click())
 const countEl=el('small','','helper-note')
 const updateCount=()=>{
   const len=(profile._memory||'').trim().length
   countEl.textContent='当前 '+len+' / 6000 字 · 仅在本机加密保存，不影响本地秒填速度；AI 推导非标问题（如是否保研、考证进度、外派意愿）或按岗定制时自动参考。'
 }
 const memArea=area(profile._memory||'','点击右上角「复制提取提示词」，发给最了解你、最常用的 AI 生成个人背景档案后粘回这里，或直接导入 .md / .txt 文件。\n\n例：\n- 升学方式：统考考研（非保研）\n- 考证进度：CPA 备考中，已通过 0 科\n- 求职意愿：接受调剂与短期出差，暂不接受长期海外外派',14)
 memArea.maxLength=6000
 memArea.oninput=()=>{profile._memory=memArea.value;dirty=true;updateCount()}
 file.onchange=async()=>{
   const f=file.files?.[0];if(!f)return
   if(f.size>500000){toast('文件过大（限 500 KB）');file.value='';return}
   const text=(await f.text()).slice(0,6000)
   memArea.value=text;profile._memory=text;dirty=true;updateCount()
   toast('已导入「'+f.name+'」，点击右上角「保存资料」生效')
   file.value=''
 }
 updateCount()
 const guide=el('div','','mem-guide')
 const p1=el('p'),p2=el('p')
 p1.append(el('strong','强烈建议补充：','mem-em'),'网申常会出现结构化简历表覆盖不到的非标问题（如是否保研、考证进度、外派/调剂意愿、跨专业原因、职业规划等）。上传这份个人背景记忆后，AI 推导空缺字段与按岗定制写开放题时能直接找到真实依据，大幅提高自动填写命中率、减少手动补填。')
 p2.append(el('strong','30 秒快速生成：','mem-sub'),'点右上角「复制提取提示词」，发给最了解你、最常用的 AI，把生成的个人档案粘回下方或导入 .md / .txt 文件，最后点右上角「保存资料」即可。')
 guide.append(
   p1,
   p2,
   el('small','不影响第一步本地毫秒秒填速度；仅在本机加密保存，调用 AI 前仍会自动遮蔽姓名、手机号、邮箱与证件号。')
 )
 box.append(
   row(el('h2','个人背景记忆'),row(copyPrompt,importBtn)),
   guide,
   file,memArea,countEl
 )
 body.append(box)
}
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
    let hint=FIELD_HINTS[k]||(big?'填写原始素材，不必提前润色':'填写'+k)
    let widget=big?area(r[k]||'',hint,5):input(r[k]||'',hint)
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
       status.className='wave-inline';waveText(status,'正在整理经历…')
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
 const pArea=area(prefs.customPrompt||DEFAULT_TAILOR_PROMPT,'输入自定义经历定制提示词…',7)
 pArea.oninput=()=>{const v=pArea.value.trim();prefs.customPrompt=(!v||v===DEFAULT_TAILOR_PROMPT)?'':v}
 pBox.append(
   row(el('h2','经历定制提示词'),btn('恢复默认',()=>{pArea.value=DEFAULT_TAILOR_PROMPT;prefs.customPrompt='';toast('已恢复默认经历提示词，点击右上角「保存设置」生效')},'ghost')),
   el('p','控制「工作 / 实习 / 项目 / 校园经历」按岗定制与对话修改时的写法与格式（默认四字真言、简洁高信息量），点击右上角「保存设置」生效。'),
   pArea
 )
 body.append(pBox)
 let oBox=el('section')
 const oArea=area(prefs.openPrompt||DEFAULT_OPEN_PROMPT,'输入自定义开放题提示词…',6)
 oArea.oninput=()=>{const v=oArea.value.trim();prefs.openPrompt=(!v||v===DEFAULT_OPEN_PROMPT)?'':v}
 oBox.append(
   row(el('h2','开放题提示词'),btn('恢复默认',()=>{oArea.value=DEFAULT_OPEN_PROMPT;prefs.openPrompt='';toast('已恢复默认开放题提示词，点击右上角「保存设置」生效')},'ghost')),
   el('p','控制「自我评价 / 职业规划 / 求职动机 / 个人优势」等开放性问题的写法与风格（默认同样采用四字真言、简洁高信息量，可自由改为段落等风格），点击右上角「保存设置」生效。'),
   oArea
 )
 body.append(oBox)
 const store=async test=>{
   const service=provider.value
   const cfg=prefs.models[service]||{}
   const model=(cfg.model||'默认模型')+(cfg.effort?' · '+cfg.effort:'')
   box.inert=true;pBox.inert=true;oBox.inert=true;provider.disabled=true;actions.inert=true
   status.className='status-pill st-run wave-loading'
   waveText(status,test?'正在保存并测试 '+service+' 连接…':'正在保存设置…')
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
   finally{provider.disabled=false;box.inert=false;pBox.inert=false;oBox.inert=false;actions.inert=false}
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
 const copyDiag=btn('复制诊断报告',async()=>{
  const prefs=await load('prefs')||{}
  const rules=await load('universal')||{}
  const mask=(k,v)=>{
   const s=String(v||'')
   if(!s)return ''
   if(/姓名|联系人/.test(k))return '[姓名:'+s.length+'字]'
   if(/手机|电话/.test(k))return '[手机:'+s.length+'位]'
   if(/邮箱/.test(k))return '[邮箱]'
   if(/身份证|证件号/.test(k))return '[证件:'+s.length+'位]'
   if(/详细地址|微信号|QQ/.test(k))return '[已填:'+s.length+'字]'
   return s.length>40?s.slice(0,36)+'…('+s.length+'字)':s
  }
  const summaryProfile={}
  for(const g of groups){
   const list=(profile[g]||[]).map(r=>Object.fromEntries(Object.entries(r).filter(([,v])=>v).map(([k,v])=>[k,mask(k,v)]))).filter(o=>Object.keys(o).length)
   if(list.length)summaryProfile[g]=list
  }
  const report={
   version:chrome.runtime.getManifest().version,
   provider:prefs.provider||'Codex',
   model:prefs.models?.[prefs.provider||'Codex']?.model||'默认',
   profile:summaryProfile,
   universalRules:rules
  }
  await navigator.clipboard.writeText(JSON.stringify(report,null,2))
  toast('已复制诊断报告（自动隐藏姓名/手机/邮箱/证件号）')
 })
 const btnGrp=el('div','','btn-group')
 btnGrp.append(exportPortable,exportLocal)
 const restoreBar=el('div','','restore-bar')
 restoreBar.append(file,restoreBtn)
 b.append(btnGrp,el('small','跨设备备份采用 AES-256 加密，换机可用；本机备份仅当前 Windows 账号可解密。','sub-cap'),el('div','','sub-divider'),el('h3','从备份还原'),restoreBar)
 body.append(b)
 const diagCard=el('section','','diag-card')
 const diagInfo=el('div','','diag-info')
 diagInfo.append(el('h2','排错与诊断'),el('p','遇到漏填、填错或提交 Issue 时，一键复制脱敏诊断报告（仅含字段结构与通用记忆，自动隐藏姓名、手机、邮箱与证件号）。'))
 diagCard.append(diagInfo,copyDiag)
 body.append(diagCard)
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
   if(!active)summary();tabs();if(groupIndex===-1)editMemory();else editGroup()
 }else await [records,settings,backup][active-2]()
}
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}}
load('profile').then(p=>{if(p)profile={...profile,...p};return render()}).catch(e=>body.textContent='无法打开本地资料。请检查本机助手安装。'+e.message)

