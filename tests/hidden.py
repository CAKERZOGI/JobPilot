"""Standalone Edge test, without Playwright focus emulation. Only synthetic data."""
import http.server, tempfile, subprocess, shutil, time
from pathlib import Path
results=set()
class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith('/pass/'):
            results.add(self.path)
        self.send_response(200)
        self.send_header('Content-Type','text/html;charset=utf-8')
        self.end_headers()
        self.wfile.write("""<title>招聘申请测试</title><h1>招聘申请</h1><section><h2>基本信息</h2>
        <label>姓名<input id="who"></label><label>邮箱<input id="mail"></label></section>
        <script>
        let hidden=document.hidden, added=false
        document.addEventListener('visibilitychange',()=>hidden=hidden&&document.hidden)
        let timer=setInterval(()=>{
          if(who.value!=='模拟姓名'||mail.value!=='example@example.test')return
          if(!added){added=true;document.querySelector('section').insertAdjacentHTML('beforeend','<label>手机号<input id="tel"></label>');return}
          if(tel.value==='13800000001'){
            clearInterval(timer)
            fetch('/pass'+location.pathname+'/'+hidden+'/'+document.hidden)
          }
        },120)
        </script>""".encode())
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp,http.server.HTTPServer(('127.0.0.1',0),Handler) as server:
    root=Path(tmp)
    ext=shutil.copytree(Path(__file__).resolve().parents[1]/'ext',root/'ext')
    with (ext/'worker.js').open('a',encoding='utf8') as f:
        f.write("""
chrome.runtime.onInstalled.addListener(async()=>{
 await save('profile',{...initProfile(),基本资料:[{姓名:'模拟姓名',手机号:'13800000001',邮箱:'example@example.test'}]})
 const pages=[]
 for(const key of ['A','B'])pages.push(await chrome.tabs.create({url:'http://127.0.0.1:PORT/'+key,active:key==='B'}))
 await new Promise(r=>setTimeout(r,1500))
 await chrome.tabs.update(pages[1].id,{active:true})
 await Promise.all(pages.map(p=>send(p.id,{op:'start'})))
})
""".replace('PORT',str(server.server_port)))
    server.timeout=.4
    p=subprocess.Popen([r'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','--headless=new','--no-first-run','--no-default-browser-check','--user-data-dir='+str(root/'profile'),'--disable-extensions-except='+str(ext),'--load-extension='+str(ext),'about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        end=time.monotonic()+18
        while len(results)<2 and time.monotonic()<end: server.handle_request()
        assert results=={'/pass/A/true/true','/pass/B/false/false'},results
        print('PASS hidden A + foreground B including delayed field')
    finally:
        p.terminate()
        p.wait(timeout=10)
