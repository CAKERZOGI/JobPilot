const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core')
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert')
;(async()=>{
 const ext=path.resolve('ext')
 const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'jp-merge-')),{channel:'msedge',headless:true,args:['--load-extension='+ext,'--disable-extensions-except='+ext]})
 try{
 const w=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker')
 await new Promise(r=>setTimeout(r,1200));const p=await ctx.newPage()
 const errors=[]
 p.on('dialog',async d=>{errors.push('popup');await d.dismiss()})
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(w.url().replace('worker.js','center.html'))
 await p.getByText('导入简历',{exact:true}).waitFor()
 const data=await p.evaluate(()=>{
   const pack={实习经历:[{公司名称:'甲公司',开始时间:'2026-11',结束时间:'2027-01',工作描述:'本机原文'}]}
   const ai={实习经历:[{公司名称:'甲公司',开始时间:'2026.11',结束时间:'2027.01',工作描述:'AI建议',所属部门:'审计部'}],技能证书:[{证书名称:'证书A'}]}
   window.review=()=>reviewImport([pack],ai)
   review()
   return importPlan([pack],ai).fields.filter(f=>f.conflict).map(f=>f.k)
 })
 assert.deepEqual(data,['工作描述'])
 assert(!(await p.locator('dialog').innerText()).includes('{"'))
 await p.getByText('关闭',{exact:true}).click()
 assert.equal(await p.evaluate(()=>profile.实习经历[0].公司名称),undefined)
 await p.evaluate(()=>review())
 await p.getByText('优先采用 AI 建议').click()
 await p.getByText('一次导入到资料表').click()
 const result=await p.evaluate(()=>profile)
 assert.equal(result.实习经历.length,1)
 assert.equal(result.实习经历[0].工作描述,'AI建议')
 assert.equal(result.实习经历[0].结束时间,'2027-01')
 assert.equal(result.实习经历[0].所属部门,'审计部')
 await p.evaluate(()=>review())
 await p.getByText('一次导入到资料表').click()
 assert.deepStrictEqual(await p.evaluate(()=>profile),result)
 if(process.env.REAL){
   const result=await p.evaluate(async()=>rpc('request',{kind:'import',text:'虚构测试。实习经历：甲公司，审计助理，2026.11 至 2027.01。台账核对：协助核对台账。证书：大学英语四级证书。'}))
   assert.equal(result.实习经历[0].公司名称,'甲公司')
   assert.equal(result.实习经历[0].结束时间,'2027-01')
   assert.ok(result.技能证书.length)
   console.log('PASS synthetic Codex import')
 }
 assert.deepStrictEqual(errors,[])
 console.log('PASS dates, preview, cancel, apply all, keep, duplicate, 0 popups')
 }finally{await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

