const fs=require('fs'),http=require('http'),path=require('path'),assert=require('assert'),{spawn}=require('child_process')
const temp=fs.mkdtempSync(path.join(require('os').tmpdir(),'jp-background-'))
const ext=path.resolve('ext')
const endpoint='chrome-extension://dibjhlanaafdddcghhenoebfhoibdnep/'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const server=http.createServer((req,res)=>{
 res.setHeader('Content-Type','text/html;charset=utf-8')
 res.end('<!doctype html><title>网申 '+req.url+'</title><h1>招聘 '+req.url+'</h1><section><h2>基本信息</h2><label>姓名<input></label><label>邮箱<input></label></section><section><h2>实习经历</h2><label>工作描述<textarea></textarea></label></section><script>let changes=[];document.addEventListener("input",e=>changes.push({value:e.target.value,hidden:document.hidden}));</script>')
})
async function connect(url){
 let ws=new WebSocket(url),idx=0,pending={}
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j})
 ws.onmessage=e=>{let m=JSON.parse(e.data);if(m.id)pending[m.id](m)}
 const send=async(method,params={})=>{
   let id=++idx,m=await new Promise(res=>{pending[id]=res;ws.send(JSON.stringify({id,method,params}))})
   if(m.error)throw Error(m.error.message)
   return m.result
 }
 return async expression=>{
   let r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
   if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
   return r.result.value
 }
}
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 let base='http://127.0.0.1:'+server.address().port
 const child=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--no-first-run','--no-default-browser-check','--load-extension='+ext,'--user-data-dir='+temp,'--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','about:blank'],{stdio:'ignore'})
 let data=path.join(temp,'DevToolsActivePort')
 for(let n=0;n<80&&!fs.existsSync(data);n++)await sleep(150)
 let [port,uri]=fs.readFileSync(data,'utf8').split(/\r?\n/)
 const targets=()=>fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json())
 try{
   await sleep(1700)
   let ts=await targets()
   
   let home=ts.find(t=>t.url===endpoint+'center.html')
   assert.ok(home,'management center did not open')
   let homeEval=await connect(home.webSocketDebuggerUrl)
   console.log('management',await homeEval('document.title'))
   assert.equal(await homeEval('typeof rpc'),'function')
   let center=await connect(ts.find(t=>t.url===endpoint+'worker.js').webSocketDebuggerUrl)
   await center("globalThis.rpc=(op,p)=>route({op,...p},{url:chrome.runtime.getURL('center.html')});true")
   await center("rpc('save',{key:'profile',value:{基本资料:[{姓名:'虚构测试',邮箱:'qa@example.test',手机号:'13800000000'}],实习经历:[{工作描述:'协助整理台账，对照原始材料核查缺漏，汇总疑问供同事复核。'}]}})")
   let ids=[]
   for(let k of ['A','B','C'])ids.push(await center("chrome.tabs.create({active:true,url:'"+base+'/'+k+"'}).then(x=>x.id)"))
   await sleep(700)
   ts=await targets()
   const pages=await Promise.all(['A','B','C'].map(k=>connect(ts.find(t=>t.url===base+'/'+k).webSocketDebuggerUrl)))
   const check=expr=>Promise.all(pages.map(fn=>fn(expr)))
   const hidden=await check('document.hidden')
   console.log({hidden});assert.deepEqual(hidden,[true,true,false])
   let send=(id,op,extra={})=>center('chrome.tabs.sendMessage('+id+','+JSON.stringify({op,...extra})+').then(x=>x.value)')
   let start=Date.now()
   await Promise.all(ids.map(i=>send(i,'start')))
   console.log('concurrent',Date.now()-start)
   await check('setTimeout(()=>document.querySelector("section").insertAdjacentHTML("beforeend","<label>手机号<input></label>"),400);true')
   let startAI=Date.now()
   if(process.env.REAL)await Promise.all([
      send(ids[0],'generateNow',{jd:'A 审计实习生，侧重核对台账和原始材料，检查缺漏。'}),
      send(ids[1],'generateNow',{jd:'B 业务支持，侧重汇总疑问，交同事复核。'})
   ])
   await sleep(3700)
   if(process.env.REAL){
     let x
     for(let n=0;n<85;n++){
       x=await send(ids[0],'state')
       if(!x.busy&&!(await send(ids[1],'state')).busy)break
       await sleep(2000)
     }
     console.log('codex',Date.now()-startAI,x.error,x.items)
     let y=await send(ids[1],'state')
     console.log('second Codex',y.error,y.items)
     assert.ok(x.items.length&&y.items.length)
     console.log('JD order',/台账|材料|缺漏/.test(x.items[0].text.split('\n')[0]),/疑问|复核/.test(y.items[0].text.split('\n')[0]))
     assert.ok(x.jd.startsWith('A ')&&y.jd.startsWith('B '))
     assert.equal(await pages[0]('document.querySelector("textarea").value'),x.items[0].text)
     assert.equal(await pages[1]('document.querySelector("textarea").value'),y.items[0].text)
   }
   let values=await check('changes')
   console.log(JSON.stringify(values))
   values.forEach((a,i)=>{
     assert.deepStrictEqual(a.slice(0,3).map(e=>e.value),['虚构测试','qa@example.test','13800000000'])
     assert(a.every(e=>e.hidden===(i!==2)))
     assert.equal(a.length,process.env.REAL&&i<2?4:3)
   })
   assert.equal(await center("typeof chrome.sidePanel?.open"),'function')
   console.log('PASS')
 }finally{
   let ws=new WebSocket('ws://127.0.0.1:'+port+uri);ws.onopen=()=>ws.send(JSON.stringify({id:1,method:'Browser.close'}))
 }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())


