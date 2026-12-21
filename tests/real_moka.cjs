// End-to-end test against the real saved Moka (Sohu) campus recruiting page.
// Uses synthetic test data only; never submits or touches external networks.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), assert = require('assert')

const ext = path.resolve('ext')
const htmlPath = path.resolve('真实网申测试页面/搜狐 -校园招聘.html')
if (!fs.existsSync(htmlPath)) {
  console.log('SKIP real_moka.cjs: missing local fixture', htmlPath)
  process.exit(0)
}
const rawHtml = fs.readFileSync(htmlPath, 'utf-8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')

const testProfile = {
  基本资料: [{ 姓名: '测试甲', 性别: '男', 手机号: '13800000001', 邮箱: 'demo@example.test', 出生日期: '2004-02-25', 现居地: '天津市' }],
  教育经历: [{ 学校名称: '测试本科大学', 学历: '本科', 专业名称: '金融学', 入学时间: '2021-09', 毕业时间: '2025-06' }],
  实习经历: [{ 公司名称: '第一测试企业', 职位名称: '审计实习生', 开始时间: '2026-11', 结束时间: '2027-01', 工作地点: '北京', 工作描述: '凭证核查：协助核查财务凭证。' }],
  项目经历: [{ 项目名称: '量化财务专题研究', 项目角色: '核心成员', 开始时间: '2025-10', 结束时间: '2026-03', 项目描述: '数据整理：整合多期财报数据。' }],
  获奖经历: [{ 奖项名称: '优秀毕业生', 获奖时间: '2025-06' }],
  计算机技能: [
    { 技能名称: 'Python', 掌握程度: '熟练' },
    { 技能名称: 'SQL', 掌握程度: '精通' }
  ],
  校园经历: [{}], 技能证书: [{}], 家庭成员: [{}], 求职意向: [{}], 个人陈述: [{}], 工作经历: [{}], 外语能力: [{}]
}

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html;charset=utf-8')
  res.end(rawHtml)
})

;(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jobpilot-moka-'))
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
    await p.evaluate(() => {
      // Simulate Moka sd-Dropdown options: update .sd-Input-display-value (even when input.value stays empty)
      // AND auto-fill sibling 月 to "1" when selecting 年 (matching real live Moka behavior!)
      const years = Array.from({ length: 12 }, (_, i) => String(2019 + i))
      const months = Array.from({ length: 12 }, (_, i) => String(i + 1))
      const setDisplay = (inp, val) => {
        const disp = inp.closest('label')?.querySelector('[class*="sd-Input-display-value"]')
        if (disp) disp.textContent = val
        inp.value = val
      }
      for (const inp of document.querySelectorAll('.month-range-select input[placeholder="年"], .month-range-select input[placeholder="月"]')) {
        const isYear = inp.placeholder === '年'
        const opts = isYear ? years : months
        const box = inp.closest('[class*="sd-Select-container"]') || inp.parentElement
        box.addEventListener('click', () => {
          document.querySelectorAll('.jp-moka-pop').forEach(x => x.remove())
          const pop = document.createElement('div')
          pop.className = 'sd-Dropdown-dropdown-mock jp-moka-pop'
          pop.style.cssText = 'position:fixed;left:20px;top:20px;width:120px;background:#fff;z-index:9999;'
          for (const opt of opts) {
            const item = document.createElement('div')
            item.className = 'sd-Menu-content-item-mock'
            item.textContent = opt
            item.addEventListener('click', () => {
              setDisplay(inp, opt)
              if (isYear) {
                inp.removeAttribute('placeholder')
                const pair = inp.closest('[class*="item-"]')?.nextElementSibling
                const mInp = pair?.querySelector('input')
                if (mInp && !mInp.value) {
                  setDisplay(mInp, '1')
                  mInp.removeAttribute('placeholder')
                }
              }
              pop.remove()
            })
            pop.append(item)
          }
          document.body.append(pop)
        })
      }
      // Wire up 计算机技能 + 添加 button to clone its .apply-fields-* row
      for (const blk of document.querySelectorAll('[class^="apply-block-"]')) {
        const title = blk.querySelector('[class^="blockTitle"]')?.textContent?.trim() || ''
        if (title.startsWith('计算机技能')) {
          const btn = blk.querySelector('button')
          const fields = blk.querySelector('[class^="apply-fields-"]')
          if (btn && fields) {
            btn.addEventListener('click', () => {
              const clone = fields.cloneNode(true)
              clone.querySelectorAll('input').forEach(i => i.value = '')
              blk.append(clone)
            })
          }
        }
      }
    })

    const id = await w.evaluate(async () => (await chrome.tabs.query({ active: true }))[0].id)
    await cmd(id, 'start')
    for (let i = 0; i < 60; i++) {
      await p.waitForTimeout(250)
      const s = await cmd(id, 'state')
      if (!s.picking && !s.identifying && i > 6) break
    }
    const finalState = await cmd(id, 'state')
    const data = await p.evaluate(() => {
      const dates = [...document.querySelectorAll('.month-range-select')].map(el => {
        const t = el.closest('[class^="apply-field-"]')?.querySelector('[class^="title-"]')?.textContent?.trim()
        return t + ': [' + [...el.querySelectorAll('input[type=text]')].map(i => i.value).join(', ') + ']'
      })
      const projDuty = [...document.querySelectorAll('textarea[placeholder="项目中职责"]')].map(x => x.value)
      const compSkills = [...document.querySelectorAll('input[placeholder="技能类别"]')].map(x => x.value)
      return { dates, projDuty, compSkills }
    })

    console.log('Platform:', finalState.platform, 'Scanned:', finalState.scanned, 'Written:', finalState.written, 'Issues:', finalState.list.length)
    console.log('DATES:\n  ' + data.dates.join('\n  '))
    console.log('项目中职责:', data.projDuty)
    console.log('技能类别 rows:', data.compSkills)
    console.log('DATE/VALUE ISSUES:', finalState.list.filter(x => /2021|2025|2026|宁夏|天津|金融|本科|硕士|^1$|日期/.test(x.label)).map(x => x.label + ' -> ' + x.why))
    assert(!finalState.list.some(x => /^(1|2021|2025|2026)$/.test(x.label)), '值文本绝不能被误读成字段标签: ' + JSON.stringify(finalState.list.map(x => x.label)))

    assert(data.dates.some(d => d === '就读时间: [2021, 9, 2025, 6]'), '教育就读时间应为 2021-9 至 2025-6，实际: ' + data.dates.join(' | '))
    assert(data.dates.some(d => d === '起止时间: [2026, 11, 2027, 1]'), '实习起止时间应为 2026-11 至 2027-1')
    assert(data.dates.some(d => d === '起止时间: [2025, 10, 2026, 3]'), '项目起止时间应为 2025-10 至 2026-3')
    assert(data.dates.some(d => d === '获奖时间: [2025, 6]'), '获奖时间应为 2025-6')
    assert.equal(data.projDuty[0], '数据整理：整合多期财报数据。', '项目中职责未填充')
    assert(data.compSkills.length >= 2 && data.compSkills[0] === 'Python' && data.compSkills[1] === 'SQL', '计算机技能未自动点添加并填满两条: ' + JSON.stringify(data.compSkills))

    console.log('\nPASS ALL REAL MOKA (SOHU) PAGE CHECKS!')
    await p.close()
  } finally {
    await ctx.close()
    server.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})().catch(e => { console.error(e); process.exit(1) })
