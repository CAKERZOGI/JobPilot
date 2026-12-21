module.exports=async function platformTests({page,cmd,rpc,profile,assert}){
 const demo=structuredClone(profile)
 demo.基本资料[0].户籍地='浙江省杭州市西湖区'
 demo.教育经历[1].学校名称='模拟大学'
 await rpc('save',{key:'profile',value:demo})
 const fixtures={
   MOKAH:['<div class="apply-block-x"><div class="blockTitle-a"><span class="text-a">教育经历</span></div><div class="apply-fields-x">','title-a','sd-Dropdown-dropdown-a','sd-Menu-content-item-a'],
   BEISEN:['<div class="ux-standard-form"><span id="abc_Recruitment_title">教育经历</span>','form-item__text-x','phoenix-selectList__list','phoenix-selectList__listItem-x'],
   ATSX:['<div class="resumeEditForm-item"><div class="createFormSection-title">教育经历</div>','atsx-form-item-label','atsx-select-dropdown','item'],
   HOTJOB:['<div class="form-cell-inner"><div class="tit">教育经历</div>','resume_info_title','ant-dropdown','ant-menu-item']
 }
 for(const [code,fixture] of Object.entries(fixtures)){
   const [p,id]=await page(code)
   await p.evaluate(([start,label,menu,option])=>{
     document.body.innerHTML=start+'<div><span class="'+label+'">学校名称</span><input role="combobox" placeholder="请选择"></div><div><span class="'+label+'">专业名称</span><input placeholder="请输入"></div></div>'
     const e=document.querySelector('input')
     e.oninput=()=>setTimeout(()=>{
       let box=document.createElement('div');box.className=menu
       for(let name of ['模拟大学滨海学院','模拟大学']){
         let item=document.createElement('li');if(menu==='atsx-select-dropdown')item.setAttribute('role','option');item.className=option;item.textContent=name
         item.onclick=()=>{e.value=name;e.dataset.confirmed=name;box.remove()}
         box.append(item)
       }
       document.body.append(box)
     },60)
   },fixture)
   const x=await cmd(id,'start')
   assert.equal(x.platform,code)
   await p.waitForTimeout(600)
   const end=await cmd(id,'state')
   assert.equal(await p.locator('input').first().getAttribute('data-confirmed'),'模拟大学',code+JSON.stringify(end.list))
   assert.equal(await p.locator('input').last().inputValue(),'金融')
   assert.equal(end.success,2)
   console.log('PASS platform',code)
   await p.close()
 }
 {
   const [p,id]=await page('district')
   await p.evaluate(()=>{
     document.body.innerHTML='<h2>个人资料</h2><div class="ud__select" role="combobox" aria-label="户籍地">请选择</div><input aria-label="邮箱"><input aria-label="手机号">'
     const e=document.querySelector('.ud__select')
     e.onclick=()=>{
       const menu=document.createElement('div');menu.className='ud__select__dropdown'
       document.body.append(menu)
       function level(i){
         const name=['浙江省','杭州市','西湖区'][i]
         menu.innerHTML='<div class="ud__select__list__item">'+name+'</div>'
         menu.firstChild.onclick=()=>{if(i<2)setTimeout(()=>level(i+1),35);else{e.textContent='浙江省 / 杭州市 / 西湖区';menu.remove()}}
       }
       level(0)
     }
   })
   await cmd(id,'start')
   await p.waitForTimeout(650)
   let state=await cmd(id,'state')
   assert.equal(state.success,3,JSON.stringify(state.list))
   await p.evaluate(()=>document.querySelector('input').value='')
   await p.waitForTimeout(350)
   state=await cmd(id,'state')
   assert.equal(state.failed,1,JSON.stringify(state.list))
   assert(state.list.some(f=>f.required&&f.label==='邮箱'))
   const retry=await cmd(id,'retry')
   assert.equal(retry.success,3)
   console.log('PASS asynchronous region, late rejection, retry')
   await p.close()
 }
 {
   const [p,id]=await page('semantic')
   await rpc('save',{key:'universal',value:{'教育经历|培养机构':{g:'教育经历',k:'学校名称'}}})
   await p.evaluate(()=>document.body.innerHTML='<h2>教育经历</h2><input placeholder="所在培养机构全称"><h2>家庭成员</h2><input placeholder="所在培养机构全称">')
   const state=await cmd(id,'start')
   assert.deepStrictEqual(await p.locator('input').evaluateAll(a=>a.map(e=>e.value)),['模拟大学',''])
   assert.equal(state.list.length,1)
   console.log('PASS variant learning and isolation')
   await p.close()
 }
 {
   const [p,id]=await page('duplicate')
   await p.evaluate(()=>{
     document.body.innerHTML='<h2>教育经历</h2><input aria-label="学校名称" role="combobox"><label>学历<select><option>请选择</option><option>硕士研究生</option><option>硕士</option></select></label>'
     const e=document.querySelector('input')
     e.oninput=()=>{
       if(!e.value)return
       const menu=document.createElement('div')
       menu.className='el-dropdown-menu'
       menu.innerHTML='<div class="el-dropdown-menu__item">模拟大学</div>'.repeat(2)
       menu.onclick=()=>e.dataset.clicked='yes'
       document.body.append(menu)
       e.onkeydown=ev=>{if(ev.key==='Escape')menu.remove()}
     }
   })
   await cmd(id,'start')
   await p.waitForTimeout(1750)
   const state=await cmd(id,'state')
   assert.equal(state.failed,1,JSON.stringify(state))
   assert.equal(state.success,1)
   assert.equal(await p.locator('input').inputValue(),'')
   assert.equal(await p.locator('input').getAttribute('data-clicked'),null)
   assert.equal(await p.locator('select').inputValue(),'硕士')
   assert.equal(await p.locator('.el-dropdown-menu').count(),0)
   console.log('PASS duplicate refused, menu closed, native exact preference')
   await p.close()
 }
 {
   const [p,id]=await page('calendar')
   await p.evaluate(()=>{
     document.body.innerHTML='<h2>基本信息</h2><label>出生日期<input class="ant-picker" readonly></label><input aria-label="姓名">'
     const e=document.querySelector('input')
     e.onclick=()=>{
       const box=document.createElement('div')
       box.className='ant-picker-dropdown'
       document.body.append(box)
       box.innerHTML='<button class="ant-picker-year-btn">2026</button>'
       const step=(type,value,next)=>{
         box.innerHTML='<table class="ant-picker-'+type+'-panel"><tbody><tr><td class="ant-picker-cell-in-view">'+value+'</td></tr></tbody></table>'
         box.querySelector('td').onclick=next
       }
       box.firstChild.onclick=()=>{
         box.innerHTML='<button class="ant-picker-header-super-prev-btn">上十年</button>'
         box.firstChild.onclick=()=>step('year',2000,()=>step('month','一月',()=>step('date',2,()=>{e.value='2000-01-02';box.remove()})))
         box.insertAdjacentHTML('beforeend','<table class="ant-picker-year-panel"><tbody><tr><td>2010</td></tr></tbody></table>')
       }
     }
   })
   await cmd(id,'start');await p.waitForTimeout(500)
   const state=await cmd(id,'state')
   assert.equal(state.success,2,JSON.stringify(state.list))
   console.log('PASS birthday across decade, month and day')
   await p.close()
 }
 await rpc('save',{key:'profile',value:profile})
}
