module.exports=async function({page,cmd,rpc,profile,assert}){
 const data=structuredClone(profile)
 data.校园经历=[{组织名称:'协会',活动描述:'宣传'}]
 data.实习经历=[{公司名称:'第一企业',职位名称:'审计实习生',开始时间:'2026-11',结束时间:'2027-01',工作描述:'协助核查凭证'},{公司名称:'第二企业',职位名称:'风控实习生',开始时间:'2026-03',结束时间:'2026-05',工作描述:'协助风险排查'}]
 data.项目经历=[{项目名称:'研究项目',项目角色:'核心成员',项目描述:'汇总数据'}]
 await rpc('save',{key:'profile',value:data})
 const [p,id]=await page('tencent')
 await p.evaluate(()=>{
   const block='<div><span>公司名称*</span><div><input placeholder="请输入实习公司"></div><span>工作职位*</span><div><input placeholder="请输入职位"></div><div><span>实习时间*</span><div><input placeholder="请选择开始时间"><input placeholder="请选择结束时间"></div></div><span>工作描述</span><textarea placeholder="请输入工作描述"></textarea></div>'
   document.body.innerHTML='<div><h6>其他关键信息</h6></div><textarea placeholder="请输入自我评价或其他补充信息"></textarea><div><h6>实习经历</h6><label><input type="checkbox">无实习经历</label></div><div id="jobs">'+block+'</div><button id="more">添加实习经历</button><div><h6>项目经历</h6></div><input aria-label="项目名称"><input aria-label="承担角色"><textarea aria-label="项目描述"></textarea><button id="submit">提交简历</button>'
   window.added=0
   document.querySelector('#more').onclick=()=>{window.added++;setTimeout(()=>document.querySelector('#jobs').insertAdjacentHTML('beforeend',block),500)}
   document.querySelector('#submit').onclick=()=>window.submitted=true
 })
 const first=await cmd(id,'start')
 const f=first.fields.find(x=>x.ref==='实习经历0')
 assert(f,JSON.stringify(first.fields))
 assert.equal(await p.locator('#jobs textarea').first().inputValue(),data.实习经历[0].工作描述)
 assert.equal(await p.locator('textarea').first().inputValue(),'')
 assert.equal(await p.locator('textarea').last().inputValue(),data.项目经历[0].项目描述)
 assert(!first.fields.some(x=>x.ref.startsWith('校园经历')))
 assert(!first.fields.some(x=>x.auto&&x.ref==='基本资料0'))
 const items=[{...f,text:'凭证核查：协助核查凭证。'}]
 await cmd(id,'draft',{version:first.version,items})
 await p.waitForTimeout(1100)
 const second=(await cmd(id,'state')).fields.find(x=>x.ref==='实习经历1')
 assert(second)
 items.push({...second,text:'风险排查：协助风险排查。'})
 await cmd(id,'draft',{version:first.version,items:[items[1]]})
 const values=await p.locator('#jobs input,#jobs textarea').evaluateAll(es=>es.map(e=>e.value))
 assert.deepStrictEqual(values,['第一企业','审计实习生','2026-11','2027-01',items[0].text,'第二企业','风控实习生','2026-03','2026-05',items[1].text])
 assert.equal(await p.locator('[aria-label=承担角色]').inputValue(),'核心成员')
 assert.deepStrictEqual(await p.evaluate(()=>[window.added,!!window.submitted]),[1,false])
 assert.deepStrictEqual((await cmd(id,'state')).items.map(x=>x.status),['已写入网页','已写入网页'])
 await p.evaluate(()=>document.querySelector('#jobs textarea').value='')
 assert.equal((await cmd(id,'state')).items[0].status,'写入失败')
 await cmd(id,'retry')
 assert.equal(await p.locator('#jobs textarea').first().inputValue(),items[0].text)
 console.log('PASS Tencent layout, 2 internships + late draft binding + rejection + retry, no submit')
 await p.close()
 if(process.env.REAL){
   const [q,j]=await page('intern-only')
   await q.evaluate(()=>{document.body.innerHTML='<h6>实习经历</h6><div><input placeholder="请输入实习公司"><textarea placeholder="请输入工作描述"></textarea></div><button id="more">添加实习经历</button>'
    document.querySelector('button').onclick=()=>setTimeout(()=>document.querySelector('div').insertAdjacentHTML('afterend','<div><input placeholder="请输入实习公司"><textarea placeholder="请输入工作描述"></textarea></div>'),400)
   })
   await cmd(j,'generateNow',{jd:'审计助理，核查凭证和排查风险。'})
   let result
   for(let k=0;k<100;k++){
     await q.waitForTimeout(1000)
     result=await cmd(j,'state')
     if(!result.busy&&result.items.length===2)break
     if(result.error)throw Error(result.error)
   }
   assert.deepStrictEqual(result.items.map(a=>a.ref).sort(),['实习经历0','实习经历1'])
   assert(result.items.every(x=>x.status==='已写入网页'),JSON.stringify(result.items))
   console.log('PASS real Codex delayed internship only; no campus or project cards')
   await q.close()
 }
 await rpc('save',{key:'profile',value:profile})
}
