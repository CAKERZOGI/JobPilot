// End-to-end diagnostic & regression test against the real saved Hotjob (PetroChina) page.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), assert = require('assert')

const ext = path.resolve('ext')
const htmlPath = path.resolve('真实网申测试页面/中石油.html')
if (!fs.existsSync(htmlPath)) {
  console.log('SKIP real_hotjob.cjs: missing local fixture', htmlPath)
  process.exit(0)
}
const rawHtml = fs.readFileSync(htmlPath, 'utf-8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')

const testProfile = {
  基本资料: [{
    姓名: '测试甲', 性别: '男', 手机号: '13800000001', 邮箱: 'demo@example.test',
    出生日期: '2000-02-25', 民族: '汉族', 政治面貌: '共青团员', 国籍: '中国',
    证件类型: '身份证', 身份证号: '110101200002251234', 婚姻状况: '未婚',
    籍贯: '宁夏回族自治区银川市', 现居地: '天津市', 生源地: '宁夏回族自治区银川市',
    紧急联系人: '测试乙', 紧急联系电话: '13800000002'
  }],
  教育经历: [{ 学校名称: '测试硕士大学', 学院: '国际商学院', 专业名称: '金融', 学历: '硕士研究生', 学位: '硕士', 入学时间: '2024-09', 毕业时间: '2026-06' }],
  实习经历: [{ 公司名称: '第一测试企业', 职位名称: '审计实习生', 开始时间: '2025-11', 结束时间: '2026-01', 工作描述: '凭证核查：协助核查财务凭证。' }],
  家庭成员: [{ 关系: '父亲', 姓名: '测试父', 手机号: '13800000003', 工作单位: '测试单位', 职务: '工程师' }],
  外语能力: [{ 考试名称: 'CET-6', 成绩: '520' }],
  获奖经历: [{ 奖项名称: '优秀毕业生', 获奖时间: '2025-06' }],
  项目经历: [{}], 校园经历: [{}], 技能证书: [{}], 计算机技能: [{}], 求职意向: [{}], 个人陈述: [{}], 工作经历: [{}]
}

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html;charset=utf-8')
  res.end(rawHtml)
})

;(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jobpilot-hotjob-'))
  const ctx = await chromium.launchPersistentContext(tmp, {
    channel: 'msedge',
    headless: true,
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext, '--no-first-run'],
    viewport: { width: 1366, height: 900 }
  })
  try {
    const w = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 10000 })
    const rpc = (op, m = {}) => w.evaluate(async ([op, m]) => route({ op, ...m }, { url: chrome.runtime.getURL('panel.html') }), [op, m])
    const cmd = (id, op, p = {}) => w.evaluate(async ([id, op, p]) => send(id, { op, ...p }), [id, op, p]).then(r => { if (r?.error) throw Error(r.error); return r.value })
    await rpc('save', { key: 'profile', value: testProfile })

    const p = await ctx.newPage()
    await p.goto('http://127.0.0.1:' + server.address().port + '/')
    const tabs = await w.evaluate(() => chrome.tabs.query({}))
    const tabId = tabs.find(t => (t.url || t.pendingUrl || '').includes('127.0.0.1'))?.id || tabs[tabs.length - 1].id
    await p.waitForTimeout(400)
    await cmd(tabId, 'start')
    await p.waitForTimeout(2500)
    const st = await cmd(tabId, 'state')
    console.log('Platform:', st.platform, 'Scanned:', st.scanned, 'Written:', st.written, 'Success:', st.success, 'Issues:', st.list.length)
    console.log('--- ISSUES ---')
    for (const x of st.list) console.log(' ', x.id, '|', x.label, '->', x.why)
    const vals = await p.evaluate(() => Array.from(document.querySelectorAll('input:not([type=hidden]),textarea')).filter(e => e.value).map(e => (e.placeholder || e.name || '') + '=' + e.value))
    console.log('--- FILLED INPUTS (' + vals.length + ') ---')
    for (const v of vals.slice(0, 30)) console.log(' ', v)
  } finally {
    await ctx.close()
    server.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})().catch(e => { console.error(e); process.exit(1) })
