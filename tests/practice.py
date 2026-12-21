"""Loopback-only practice page. No form submission, logging, or external resources."""
from http.server import BaseHTTPRequestHandler, HTTPServer
from time import monotonic
class Practice(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        if self.path!='/':
            self.send_error(404);return
        self.send_response(200)
        self.send_header('Content-Type','text/html;charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write("""<!doctype html><meta charset=utf-8><title>网申填写练习 · 本机</title>
        <style>body{font:16px system-ui;max-width:720px;margin:50px auto;background:#f6f8fb;color:#1a2435}section{padding:24px;background:white;border-radius:16px;margin:18px 0}input,textarea{display:block;width:100%;box-sizing:border-box;border:1px solid #cbd5e2;border-radius:8px;padding:10px;font:inherit;margin:6px 0 16px}h2{margin:0 0 16px;font-size:19px}</style>
        <h1>网申填写练习</h1><p>本机测试页，没有提交按钮。请使用虚构资料。点击右侧快填，检查姓名和联系方式。</p>
        <section><h2>基本信息</h2><label>姓名<input autocomplete=off></label><label>手机号码<input autocomplete=off></label><label>电子邮箱<input autocomplete=off></label></section>
        <section><h2>教育经历</h2><label>学校名称<input></label><label>专业名称<input></label></section>
        <section><h2>实习经历</h2><label>公司名称<input></label><label>工作描述<textarea rows=4></textarea></label></section>""".encode())
if __name__=='__main__':
    with HTTPServer(('127.0.0.1',0),Practice) as server:
        print('http://127.0.0.1:%d/'%server.server_port,flush=True)
        server.timeout=2
        until=monotonic()+1800
        while monotonic()<until:server.handle_request()
