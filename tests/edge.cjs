const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core')
const path=require('path'),fs=require('fs'),http=require('http'),assert=require('assert')
const ext=path.resolve('ext'),url='http://127.0.0.1:',tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'jobpilot-'))
const basic=['姓名','性别','手机号','邮箱','出生日期','民族','政治面貌','国籍','身份证号','籍贯','户籍地','生源地','现居地','详细地址','邮编','微信号','紧急联系人','紧急联系电话','婚姻状况','身高','体重','证件类型']
const input=k=>'<label>'+k+'<input></label>'
const more=['期望城市','期望薪资','到岗时间','是否服从调剂','是否接受基层工作','是否有亲属任职']
const profile={基本资料:[{...Object.fromEntries(basic.map((k,i)=>[k,'测试'+i])),姓名:'测试甲',性别:'男',手机号:'13800000001',邮箱:'demo@example.test',出生日期:'2000-01-02'}],求职意向:[Object.fromEntries(more.map((k,i)=>[k,'意向'+i]))],教育经历:[{学校名称:'测试本科',学历:'本科',专业名称:'经济'},{学校名称:'测试硕士',学历:'硕士',专业名称:'金融'}],实习经历:[{公司名称:'模拟企业',工作描述:'协助整理业务台账，对照原始材料检查缺漏，汇总疑问供同事复核。'}],家庭成员:[{姓名:'测试乙',手机号:'13800000002'}]}
const simple=[...basic,...more,'确认邮箱','英文名'].slice(0,29).map(input).join('')+'<label>电子邮箱<input></label>'
const mixed='<section><h2>基本信息</h2>'+input('姓名')+input('本人手机')+'<label>邮箱<input value="old@bad"></label><label>性别<select><option>请选择</option><option>男</option></select></label><label>出生日期<input type=date></label></section><section><h2>教育经历</h2>'+input('学校名称')+input('专业名称')+input('学校名称')+input('专业名称')+'</section><section><h2>家庭成员</h2>'+input('姓名')+input('手机号')+'</section><label hidden>身份证号<input></label><section><h2>实习经历</h2>'+input('公司名称')+'<label>工作描述<textarea></textarea></label></section><section><h2>个人陈述</h2><label>自我评价<textarea></textarea></label></section>'
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end('<!doctype html><title>网申测试 '+req.url+'</title><h1>招聘申请</h1>'+(req.url.startsWith('/simple')?simple:mixed))})
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 let base=url+server.address().port
 const ctx=await chromium.launchPersistentContext(tmp,{channel:'msedge',headless:!process.env.VISIBLE,args:['--disable-extensions-except='+ext,'--load-extension='+ext,'--no-first-run'],viewport:{width:1250,height:870}})
 try{
 const w=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:8000})
 console.log(w.url(),ctx.browser()?.version())
 const rpc=(op,m={})=>w.evaluate(async ([op,m])=>route({op,...m},{url:chrome.runtime.getURL('panel.html')}),[op,m])
 const cmd=(id,op,p={})=>w.evaluate(async ([id,op,p])=>send(id,{op,...p}),[id,op,p]).then(r=>{if(r?.error)throw Error(r.error);return r.value})
 await rpc('save',{key:'profile',value:profile})
 assert.deepStrictEqual(await rpc('load',{key:'profile'}),profile)
 console.log('native storage OK')
 const page=async name=>{
   const p=await ctx.newPage();p.on('pageerror',e=>console.log(e.message))
   await p.goto(base+'/'+name)
   const id=await w.evaluate(async url=>(await chrome.tabs.query({active:true}))[0].id,p.url())
   return [p,id]
 }
 await require('./tencent.cjs')({page,cmd,rpc,profile,assert})
 await require('./platform.cjs')({page,cmd,rpc,profile,assert})
 if(process.env.ONLY_PLATFORMS)return
 {
   const [p,id]=await page('kingdee')
   await p.evaluate(()=>document.body.innerHTML='<div><b>个人信息</b></div><input placeholder="出生日期 (年龄)"><div><span>性别</span><div><select><option>请选择</option><option>男</option></select></div></div><div><b>工作经历</b><span>＋ 添加</span></div><input placeholder="公司名称"><div><b>实习经历</b><span>＋ 添加</span></div><input placeholder="公司名称"><div><div>工作职责</div><div><textarea placeholder="请输入"></textarea></div></div><div>自我描述</div><div contenteditable="true" style="min-height:50px"></div>')
   const x=await cmd(id,'start')
   assert.deepStrictEqual(await p.locator('input,select').evaluateAll(es=>es.map(e=>e.value)),['2000-01-02','男','','模拟企业'])
   assert.deepStrictEqual(x.fields.map(f=>f.ref),['实习经历0','个人陈述0'])
   await cmd(id,'draft',{version:x.version,items:x.fields.map(f=>({...f,text:'核对台账：模拟描述'}))})
   assert.equal(await p.locator('textarea').inputValue(),'核对台账：模拟描述')
   assert.equal(await p.locator('[contenteditable]').innerText(),'')
   await cmd(id,'apply',{id:x.fields[1].id,version:x.version,text:'测试评价'})
   assert.equal(await p.locator('[contenteditable]').innerText(),'测试评价')
   console.log('PASS kingdee layout')
   await p.close()
 }
 {
   const [p,id]=await page('parts')
   const demo=structuredClone(profile)
   demo.基本资料[0].现居地='甲城市'
   demo.实习经历=[{公司名称:'甲',开始时间:'2025-01-02',结束时间:'2025-03-04'},{公司名称:'乙',开始时间:'2026-05-06',结束时间:'2026-07-08'}]
   demo.教育经历[1].入学时间='2023-09'
   demo.教育经历[1].毕业时间='2026-06'
   await rpc('save',{key:'profile',value:demo})
   const split=t=>[...t].map(k=>'<input placeholder="'+k+'">').join('')
   const sel=t=>[...t].map(k=>'<select><option>'+k+'</option>'+(k==='年'?[2023,2026]:[6,9]).map(v=>'<option>'+v+k+'</option>').join('')+'</select>').join('')
   await p.evaluate(html=>document.body.innerHTML=html,'<h2>基本信息</h2>'+['最高学历','所在地','最近公司','城市别称'].map(input).join('')+'<div><span>出生日期</span><div>'+split('年月日')+'</div></div><h2>教育背景</h2>'+sel('年月年月')+'<h2>实习经历</h2>'+split('年月日年月日')+split('年月日年月日'))
   const x=await cmd(id,'start')
   const values=()=>p.locator('input,select').evaluateAll(es=>es.map(e=>e.value))
   assert.deepStrictEqual(await values(),['硕士','甲城市','乙','','2000','01','02','2023年','9月','2026年','6月','2025','01','02','2025','03','04','2026','05','06','2026','07','08'])
   await cmd(id,'map',{id:x.list.find(v=>v.label==='城市别称').id,g:'基本资料',k:'现居地',index:0})
   assert.equal((await values())[3],'甲城市')
   const next=await ctx.newPage()
   await next.goto(base.replace('127.0.0.1','localhost')+'/other')
   const nid=await w.evaluate(async()=>(await chrome.tabs.query({active:true}))[0].id)
   await next.evaluate(()=>document.body.innerHTML='<h2>个人资料</h2><label>城市别称<input></label><h2>家庭成员</h2><label>城市别称<input></label>')
   await cmd(nid,'start')
   assert.deepStrictEqual(await next.locator('input').evaluateAll(es=>es.map(e=>e.value)),['甲城市',''])
   await next.evaluate(()=>document.body.innerHTML='<h2>个人信息</h2><label>常驻城区<input></label><label>生日<input></label>')
   await cmd(nid,'start')
   assert.equal(await next.locator('input').last().inputValue(),'2000-01-02')
   await next.locator('input').first().fill('甲城市')
   await next.locator('input').first().press('Tab')
   for(let t=0;t<15;t++){
      if((await rpc('load',{key:'universal'}))?.['基本资料|常驻城区'])break
      await next.waitForTimeout(120)
   }
   assert.equal((await rpc('load',{key:'universal'}))['基本资料|常驻城区'].k,'现居地')
   console.log('PASS automatic learning from ordinary correction')
   await p.evaluate(()=>{
     document.body.innerHTML='<h2>实习经历</h2><div>起止时间</div><input readonly role="combobox" placeholder="年"><input readonly role="combobox" placeholder="年">'
     for(const e of document.querySelectorAll('input'))e.onclick=()=>{
       const pop=document.createElement('div');pop.setAttribute('role','listbox')
       pop.innerHTML='<div role="option">2026年</div><div role="option">2025年</div>'
       pop.onclick=ev=>{e.value=ev.target.innerText;pop.remove()}
       document.body.append(pop)
     }
   })
   await cmd(id,'start')
   await p.waitForFunction(()=>Array.from(document.querySelectorAll('input')).every(e=>e.value==='2025年'),null,{timeout:3000})
   console.log('PASS custom year pickers')
   await rpc('save',{key:'profile',value:profile})
   await next.close();await p.close()
   console.log('PASS dates, repeated internship ranges, summaries and cross-origin memory')
 }
 if(process.env.COPY_TEST){
   const [p,id]=await page('copy')
   const custom=structuredClone(profile)
   custom.教育经历[1].毕业时间='2026-07'
   await rpc('save',{key:'profile',value:custom})
   await p.evaluate(()=>document.body.innerHTML='<input placeholder="姓名"><input placeholder="邮箱"><h2>教育经历</h2><div><span>离校日期</span><div><input placeholder="年"><input placeholder="月"></div></div><input placeholder="就读高校全称">')
   const panel=await ctx.newPage()
   await panel.goto(w.url().replace('worker.js','panel.html?tab='+id))
   await panel.locator('#current p').first().waitFor()

   await panel.locator('#jd').fill('企业软件实施助理，协助核对业务台账并记录问题。')
   await panel.evaluate(()=>handleJDInput({inputType:'insertFromPaste',isTrusted:true}))
   await panel.waitForTimeout(450)
   assert.equal(await panel.locator('#drafts textarea').count(),0)
   assert.equal((await cmd(id,'state')).items.length,0)
   assert.equal(await p.locator('input').first().inputValue(),'测试甲')
   await p.waitForFunction(()=>document.querySelectorAll('input')[4].value&&document.querySelectorAll('input')[2].value,null,{timeout:90000})
   assert.deepStrictEqual(await p.locator('input').evaluateAll(es=>es.slice(2).map(e=>e.value)),['2026','07','测试硕士'])
   await rpc('save',{key:'profile',value:profile})
   console.log('PASS real Codex: date and school field inference')
   console.log('PASS no unrelated drafts for education page')
   await panel.close();await p.close()
 }
 let runs=[],firstTimes=[]
 for(let i=0;i<10;i++){
   const [p,id]=await page('simple'+i)
   const t=Date.now(),x=await cmd(id,'start')
   const values=await p.locator('input').evaluateAll(es=>es.map(e=>e.value))
   const elapsed=Date.now()-t
   assert.deepStrictEqual(values,[...Object.values(profile.基本资料[0]),...Object.values(profile.求职意向[0]),profile.基本资料[0].邮箱,profile.基本资料[0].邮箱])
   firstTimes.push(x.first);runs.push(elapsed);await p.close()
 }
 console.log('30 fields x10',runs,'first',firstTimes)
 const [a,i]=await page('A'),[b,j]=await page('B')
 for(const pp of [a,b])await (await ctx.newCDPSession(pp)).send('Emulation.setFocusEmulationEnabled',{enabled:false})
 await b.bringToFront()
 await b.waitForTimeout(200)
 console.log('A hidden',await a.evaluate(()=>document.hidden))
 let [x,y]=await Promise.all([cmd(i,'start'),cmd(j,'start')])
 const values=p=>p.locator('input,select,textarea').evaluateAll(es=>es.map(e=>e.value))
 const want=['测试甲','13800000001','demo@example.test','男','2000-01-02','测试硕士','金融','测试本科','经济','测试乙','13800000002','','模拟企业',profile.实习经历[0].工作描述,'']
 console.log(await values(a),x.fields)
 assert.deepStrictEqual(await values(a),want)
 assert.deepStrictEqual(await values(b),want)
 await b.locator('input').first().fill('手改')
 await a.evaluate(()=>setTimeout(()=>document.querySelector('section').insertAdjacentHTML('beforeend','<label>详细地址<input></label>'),300))
 await a.waitForFunction(()=>document.querySelector('section input:last-of-type')&&[...document.querySelectorAll('input')].some(e=>e.value==='测试13'),null,{polling:150,timeout:6500})
 assert.equal((await values(b))[0],'手改')
 console.log('delayed hidden field OK',await a.evaluate(()=>document.hidden))
 if(process.env.AGY){
   const ui=await ctx.newPage()
   await ui.goto(w.url().replace('worker.js','center.html'))
   await ui.getByText('模型设置',{exact:true}).click()
   const service=ui.locator('select').first()
   await service.waitFor()
   assert.equal(await service.inputValue(),'Codex')
   await ui.waitForFunction(()=>document.querySelectorAll('select')[1].options.length>1)
   const depth=ui.locator('select').nth(2)
   await ui.locator('select').nth(1).selectOption({index:1})
   await depth.selectOption('medium')
   await ui.getByText('保存并测试',{exact:true}).click()
   await ui.waitForFunction(()=>!document.querySelector('select').disabled,null,{timeout:150000})
   const codexResult=await ui.locator('section>p').last().textContent()
   console.log('Codex test',codexResult)
   assert.ok(codexResult.includes('请求成功'))
   await service.selectOption('Antigravity')
   const model=ui.locator('select').nth(1)
   assert.equal(await model.inputValue(),'')
   assert.equal(await ui.locator('input[type=password]').count(),0)
   await ui.getByText('保存并测试',{exact:true}).click()
   await ui.waitForFunction(()=>!document.querySelector('select').disabled)
   console.log('default result',await ui.locator('section>p').last().textContent())
   assert.equal((await rpc('load',{key:'prefs'})).provider,'Antigravity')
   assert.equal(await model.inputValue(),'')

   await ui.waitForFunction(()=>document.querySelectorAll('select')[1].options.length>1)
   console.log('models',await model.locator('option').count()-1)
   await model.selectOption('claude-sonnet-5-5')
   await depth.selectOption('low')
   await ui.getByText('保存设置',{exact:true}).click()
   await ui.waitForFunction(()=>!document.querySelector('select').disabled)
   await ui.close()
 }
 if(process.env.REAL||process.env.AGY){
   const autopanel=await ctx.newPage()
   await autopanel.goto(w.url().replace('worker.js','panel.html?tab='+i))
   await autopanel.locator('#current p').first().waitFor()
   await autopanel.locator('#jd').fill('测试甲公司审计岗，需要核对台账和整理疑问。')
   await autopanel.evaluate(()=>handleJDInput({inputType:'insertFromPaste',isTrusted:true}))
   await b.bringToFront()
   await autopanel.close()
   for(let n=0;n<100;n++){
     await new Promise(r=>setTimeout(r,1500))
     x=await cmd(i,'state')
     if(!x.busy)break
   }
   console.log('real',x.error,x.items,await a.locator('textarea').first().inputValue())
   assert.ok(!x.busy&&!x.error)
   assert.ok(x.items.length>=1)
   assert.ok((await a.locator('textarea').first().inputValue()).includes('：'))
   assert.equal(await a.locator('textarea').last().inputValue(),'')
   assert.equal(await b.locator('textarea').first().inputValue(),profile.实习经历[0].工作描述)
 }
 require('fs').writeFileSync('tests/timing.json',JSON.stringify(runs))
 // Dynamic sections, delayed failures, manual retry, undo and manual next.
 const [d,k]=await page('dynamic')
 await d.evaluate(()=>{
   document.body.innerHTML='<h1>招聘申请</h1><section><h2>教育经历</h2><article><label>学校名称<input></label><label>专业名称<input></label></article><button type="button">新增教育经历</button></section><section><h2>基本信息</h2><label>姓名<input></label><label>邮箱<input></label><button type="button">保存本栏</button></section><button>下一步</button>'
   window.counts=[0,0,0,0]
   const [add,save,next]=document.querySelectorAll('button')
   add.onclick=()=>{counts[0]++;add.before(document.querySelector('article').cloneNode(true));add.previousElementSibling.querySelectorAll('input').forEach(e=>e.value='')}
   save.onclick=()=>counts[1]++
   next.onclick=()=>counts[2]++
   let mail=document.querySelectorAll('section')[1].querySelectorAll('input')[1]
   mail.oninput=()=>{counts[3]++;if(counts[3]===1)mail.value=''}
 })
 await cmd(k,'start');await d.waitForTimeout(1400)
 assert.deepStrictEqual(await d.evaluate(()=>counts),[1,0,0,1])
 assert.equal((await cmd(k,'state')).failed,1)
 await cmd(k,'retry');await d.waitForTimeout(1300)
 assert.deepStrictEqual(await d.evaluate(()=>counts),[1,1,0,2])
 assert.deepStrictEqual(await values(d),['测试硕士','金融','测试本科','经济','测试甲','demo@example.test'])
 await d.locator('input').last().fill('typo@example.test')
 await d.waitForTimeout(400)
 assert.ok((await cmd(k,'state')).list.some(x=>x.why.includes('不一致')))
 await cmd(k,'undo')
 assert.equal((await values(d)).at(-1),'typo@example.test')
 console.log('PASS education add, single attempt, retry, save, no next, email mismatch, undo protection')
 const [q,qi]=await page('pause')
 await cmd(qi,'start');await cmd(qi,'pause')
 await q.evaluate(()=>document.querySelector('section').insertAdjacentHTML('beforeend','<label>详细地址<input></label>'))
 await q.waitForTimeout(500)
 assert(!(await values(q)).includes('测试13'));await cmd(qi,'pause')
 assert((await values(q)).includes('测试13'))
 console.log('PASS pause/continue')
 const panel=await ctx.newPage()
 panel.on('pageerror',e=>console.error('panel',e.message))
 await panel.setViewportSize({width:395,height:910})
 await panel.goto(w.url().replace('worker.js','panel.html?tab='+qi))
 await panel.locator('#current p').first().waitFor({timeout:3500})
 await panel.waitForTimeout(500)
 await panel.screenshot({path:'tests/panel.png',fullPage:true})
 assert((await panel.locator('.task').count())>=2)
 await panel.locator('#archive').click();await panel.waitForTimeout(1000)
 assert.equal((await rpc('records')).length,1)
 console.log('PASS panel, multi-task, archived record')

 const [v,vi]=await page('special')
 await v.evaluate(()=>{
   document.body.innerHTML='<h1>招聘申请</h1><section><h2>基本信息</h2><label>民族<select><option>请选择</option></select></label><label>邮箱<input aria-autocomplete=list></label><label>姓名<input></label><label>身份证号<input type=hidden></label><label>密码<input type=password></label></section><fieldset><legend>性别</legend><label><input type=radio name=gender value=m>男</label><label><input type=radio name=gender value=f>女</label></fieldset><section><h2>紧急联系人</h2><label>姓名<input></label><label>电话<input></label></section><section><h2>推荐人</h2><label>姓名<input></label></section>'
   setTimeout(()=>document.querySelector('select').add(new Option('测试5')),500)
 })
 let special=await cmd(vi,'start')
 assert.equal((await values(v))[2],'测试甲')
 await v.waitForTimeout(1500)
 console.log('special',await values(v))
 assert.deepStrictEqual(await values(v),['测试5','','测试甲','','','m','f','测试16','测试17',''])
 assert.equal(await v.locator('input:checked').count(),1)
 assert.equal(await v.locator('input:checked').inputValue(),'m')
 console.log('PASS async select, radio, hidden, search, contact isolation')
 const [trusted,tt]=await page('trusted')
 let state=await cmd(tt,'state')
 await rpc('trust',{scope:state.scope,add:true})
 await trusted.reload()
 await trusted.waitForFunction(()=>document.querySelector('input').value==='测试甲',null,{timeout:4000,polling:100})
 const [other,ot]=await page('different')
 await other.waitForTimeout(400)
 assert.equal((await values(other))[0],'')
 await rpc('trust',{scope:state.scope,add:false})
 console.log('PASS trust scope')
 if(fs.existsSync('ext/center.html')){
   const c=await ctx.newPage();c.on('pageerror',console.log)
   await c.goto(w.url().replace('worker.js','center.html'));await c.waitForTimeout(900)
   await c.screenshot({path:'tests/center.png'})
   assert.equal(await c.locator('input').first().inputValue(),'测试甲')
   assert.ok((await c.evaluate(()=>getComputedStyle(document.body).fontFamily)).includes('system-ui'))
   await c.getByText('模型设置',{exact:true}).click()
   await c.locator('select').first().waitFor({timeout:3000})
   assert.equal(await c.locator('select').first().locator('option').count(),9)
   console.log('PASS center UI & fonts, nine provider choices')
 }
 }finally{await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())


