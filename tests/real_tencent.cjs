// End-to-end test against the real saved Tencent TDesign application page.
// Uses synthetic test data only; never submits or touches external networks.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const path = require('path'), fs = require('fs'), http = require('http'), assert = require('assert')

const ext = path.resolve('ext')
const htmlPath = path.resolve('真实网申测试页面/腾讯网申页面.html')
const filesDir = path.resolve('真实网申测试页面/腾讯网申页面_files')
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'jobpilot-tx-'))

if (!fs.existsSync(htmlPath)) {
  console.error('Missing real Tencent HTML:', htmlPath)
  process.exit(1)
}

const rawHtml = fs.readFileSync(htmlPath, 'utf-8')
  // Strip bundled SPA scripts so static saved DOM doesn't try to call Tencent APIs
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')

const testProfile = {
  基本资料: [{
    姓名: '测试甲',
    性别: '男',
    证件类型: '身份证',
    身份证号: '110101200001021234',
    手机号: '13800000001',
    邮箱: 'demo@example.test',
    现居地: '天津',
    QQ: '10000001',
    微信号: 'wx_demo',
    紧急联系人: '测试乙',
    紧急联系电话: '13800000002'
  }],
  求职意向: [{
    期望城市: '上海',
    是否服从调剂: '是',
    到岗时间: '2026-07-01'
  }],
  教育经历: [
    { 学校名称: '测试本科大学', 学院: '经济管理学院', 专业名称: '金融学', 学历: '本科', 入学时间: '2020-09', 毕业时间: '2024-06', 专业排名: '前10%' },
    { 学校名称: '测试硕士大学', 学院: '国际商学院', 专业名称: '金融', 学历: '硕士', 入学时间: '2024-09', 毕业时间: '2026-06', 专业排名: '前5%' }
  ],
  实习经历: [
    { 公司名称: '第一测试企业', 职位名称: '审计实习生', 开始时间: '2025-11', 结束时间: '2026-01', 工作描述: '凭证核查：协助核查财务凭证与原始单据。\n底稿编制：协助整理审计底稿并复核数据。' },
    { 公司名称: '第二测试企业', 职位名称: '风控实习生', 开始时间: '2025-03', 结束时间: '2025-05', 工作描述: '风险排查：协助开展企业合规审核与风险排查。\n报告撰写：协助整理风控复核纪要。' }
  ],
  项目经历: [
    { 项目名称: '量化财务研究项目', 项目角色: '核心成员', 开始时间: '2025-01-01', 结束时间: '2025-06-30', 项目描述: '负责数据采集与指标构建。' }
  ],
  获奖经历: [
    { 奖项名称: '优秀毕业生', 获奖时间: '2024-06-01', 奖项级别: '校级' }
  ],
  外语能力: [
    { 语种: '英语', 考试名称: '大学英语六级', 分数: '520' }
  ],
  计算机技能: [
    { 技能名称: 'Python', 掌握程度: '熟练' }
  ],
  个人陈述: [
    { 自我评价: '具备金融专业背景与数据分析能力。' }
  ],
  校园经历: [{ 组织名称: '测试社团', 活动描述: '不应在腾讯页生成' }],
  技能证书: [{}],
  家庭成员: [{}],
  工作经历: [{}]
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0])
  if (urlPath === '/' || urlPath === '/tencent') {
    res.setHeader('Content-Type', 'text/html;charset=utf-8')
    return res.end(rawHtml)
  }
  const file = path.join(filesDir, path.basename(urlPath))
  if (fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.setHeader('Content-Type', file.endsWith('.css') ? 'text/css;charset=utf-8' : 'application/octet-stream')
    return res.end(fs.readFileSync(file))
  }
  res.statusCode = 404
  res.end('not found')
})

;(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const base = 'http://127.0.0.1:' + server.address().port
  const ctx = await chromium.launchPersistentContext(tmp, {
    channel: 'msedge',
    headless: !process.env.VISIBLE,
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext, '--no-first-run'],
    viewport: { width: 1366, height: 900 }
  })
  try {
    const w = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 8000 })
    const rpc = (op, m = {}) => w.evaluate(async ([op, m]) => route({ op, ...m }, { url: chrome.runtime.getURL('panel.html') }), [op, m])
    const cmd = (id, op, p = {}) => w.evaluate(async ([id, op, p]) => send(id, { op, ...p }), [id, op, p]).then(r => { if (r?.error) throw Error(r.error); return r.value })

    await rpc('save', { key: 'profile', value: testProfile })
    const p = await ctx.newPage()
    p.on('pageerror', e => console.log('PAGEERROR:', e.message))
    await p.goto(base + '/tencent')

    // Clear saved real values & wire up minimal TDesign popup interactions on the static DOM
    await p.evaluate(() => {
      // Clear all inputs/textareas except +86 country code
      for (const el of document.querySelectorAll('input,textarea')) {
        if (el.type === 'radio' || el.type === 'checkbox') { el.checked = false; continue }
        if (el.type === 'file') continue
        if (el.closest('.t-popup')) continue
        if (el.value === '+86') continue
        el.value = ''
      }
      // Hide modal dialogs (绑定手机号 / 验证码) just like on live page
      for (const d of document.querySelectorAll('.t-dialog__ctx')) d.style.display = 'none'

      // Helper to open a dynamic TDesign select dropdown (async toggle, like real Vue3 TDesign)
      function attachSelect(input, options, keepParent = false) {
        let openPop = null
        const toggle = ev => {
          ev.stopPropagation()
          if (openPop && openPop.isConnected) { openPop.remove(); openPop = null; return }
          document.querySelectorAll(keepParent ? '.jp-sim-subpopup' : '.jp-sim-popup').forEach(x => x.remove())
          setTimeout(() => {
            const pop = document.createElement('div')
            pop.className = 't-popup t-select__dropdown ' + (keepParent ? 'jp-sim-subpopup' : 'jp-sim-popup')
            pop.style.cssText = 'position:fixed;left:20px;top:20px;background:#fff;z-index:9999;display:block;'
            for (const opt of options) {
              const item = document.createElement('div')
              item.className = 't-select-option'
              item.textContent = opt
              item.addEventListener('click', e2 => {
                e2.stopPropagation()
                input.value = opt
                input.dispatchEvent(new Event('input', { bubbles: true }))
                input.dispatchEvent(new Event('change', { bubbles: true }))
                pop.remove()
                openPop = null
              })
              pop.append(item)
            }
            openPop = pop
            document.body.append(pop)
          }, 15)
        }
        input.addEventListener('click', toggle)
      }

      // Helper to open a real TDesign date picker popup (using the exact DOM structure from the page)
      function attachDatePicker(input) {
        input.addEventListener('click', () => {
          document.querySelectorAll('.jp-sim-popup').forEach(x => x.remove())
          const pop = document.createElement('div')
          pop.className = 't-popup t-date-picker__panel-container jp-sim-popup'
          pop.style.cssText = 'position:fixed;left:20px;top:20px;background:#fff;z-index:9999;display:block;'
          let curY = 2026, curM = 12
          pop.innerHTML = `
            <div class="t-date-picker__panel"><div class="t-date-picker__panel-content"><div class="t-date-picker__panel-date">
              <div class="t-date-picker__header"><div class="t-date-picker__header-controller">
                <div class="t-select__wrap t-date-picker__header-controller-month"><input class="t-input__inner" readonly value="${curM} 月"></div>
                <div class="t-select__wrap t-date-picker__header-controller-year"><input class="t-input__inner" readonly value="${curY}"></div>
              </div></div>
              <div class="t-date-picker__table"><table><tbody>
                <tr>${Array.from({ length: 31 }, (_, i) => `<td class="t-date-picker__cell" type="current-month"><div class="t-date-picker__cell-inner">${i + 1}</div></td>`).join('')}</tr>
              </tbody></table></div>
            </div></div></div>`
          const yInp = pop.querySelector('.t-date-picker__header-controller-year input')
          const mInp = pop.querySelector('.t-date-picker__header-controller-month input')
          attachSelect(yInp, ['2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027'], true)
          attachSelect(mInp, Array.from({ length: 12 }, (_, i) => `${i + 1} 月`), true)
          pop.querySelectorAll('.t-date-picker__cell').forEach(cell => {
            cell.addEventListener('click', () => {
              const y = parseInt(yInp.value, 10)
              const m = String(parseInt(mInp.value, 10)).padStart(2, '0')
              const d = String(parseInt(cell.textContent.trim(), 10)).padStart(2, '0')
              input.value = `${y}-${m}-${d}`
              input.dispatchEvent(new Event('input', { bubbles: true }))
              input.dispatchEvent(new Event('change', { bubbles: true }))
              pop.remove()
            })
          })
          document.body.append(pop)
        })
      }

      // Wire selects and date pickers on the real Tencent DOM
      for (const item of document.querySelectorAll('.t-form__item')) {
        const lab = item.querySelector('.t-form__label')?.textContent || ''
        for (const inp of item.querySelectorAll('input[readonly], .t-select-input input')) {
          if (inp.value === '+86') continue
          const ph = inp.placeholder || ''
          if (/证件类型/.test(lab)) attachSelect(inp, ['中国居民身份证', '护照', '港澳通行证'])
          else if (/期望工作省/.test(lab)) attachSelect(inp, ['北京', '上海', '深圳', '天津'])
          else if (/学历/.test(lab)) attachSelect(inp, ['本科', '硕士研究生', '博士研究生', '大专'])
          else if (/成绩排名/.test(lab)) attachSelect(inp, ['前5%', '前10%', '前20%', '前50%'])
          else if (/获奖类型/.test(lab)) attachSelect(inp, ['国家级', '省级', '校级', '院级'])
          else if (/语言考试类型/.test(ph)) attachSelect(inp, ['CET-4', 'CET-6', 'TOEFL', 'IELTS'])
          else if (/开发语言/.test(lab)) attachSelect(inp, ['C++', 'Java', 'Python', 'JavaScript'])
          else if (/时间/.test(lab) || /时间/.test(ph)) attachDatePicker(inp)
        }
      }

      // Wire "添加实习经历" button to clone the real Tencent internship block
      const addInternBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === '添加实习经历')
      if (addInternBtn) {
        addInternBtn.addEventListener('click', () => {
          const prevBlock = addInternBtn.previousElementSibling
          if (!prevBlock) return
          const clone = prevBlock.cloneNode(true)
          clone.querySelectorAll('input,textarea').forEach(el => {
            if (el.type === 'checkbox') el.checked = false
            else el.value = ''
          })
          clone.querySelectorAll('input[readonly]').forEach(inp => {
            if (/时间/.test(inp.placeholder || '')) attachDatePicker(inp)
          })
          addInternBtn.before(clone)
        })
      }
    })

    const id = await w.evaluate(async () => (await chrome.tabs.query({ active: true }))[0].id)
    const state1 = await cmd(id, 'start')

    // Wait for serial widget queue (dropdowns & date pickers) and dynamic internship row addition to finish
    for (let i = 0; i < 40; i++) {
      await p.waitForTimeout(300)
      const s = await cmd(id, 'state')
      if (!s.picking && !s.identifying) break
    }
    const finalState = await cmd(id, 'state')

    // Collect filled values from the real DOM
    const summary = await p.evaluate(() => {
      const out = []
      for (const item of document.querySelectorAll('.t-form__item')) {
        if (item.closest('.t-dialog__ctx')) continue
        const lab = item.querySelector('.t-form__label')?.textContent?.trim() || '(无标签)'
        const vals = Array.from(item.querySelectorAll('input:not([type=file]),textarea')).map(e => {
          if (e.type === 'radio') return e.checked ? `[radio:${e.value}]` : null
          if (e.type === 'checkbox') return e.checked ? '[cb:checked]' : null
          return `${e.placeholder || e.type}=${JSON.stringify(e.value)}`
        }).filter(Boolean)
        out.push(`${lab}: ${vals.join(' | ')}`)
      }
      return out
    })

    console.log('Platform detected:', finalState.platform)
    console.log('Scanned:', finalState.scanned, 'Success:', finalState.success, 'Written:', finalState.written, 'Issues:', finalState.list.length)
    console.log('--- REAL TENCENT PAGE FIELDS ---')
    for (const line of summary) console.log(' ', line)
    if (finalState.list.length) {
      console.log('--- REMAINING ISSUES ---')
      for (const iss of finalState.list) console.log(' ', iss.label, '->', iss.why)
    }

    // Core assertions on the real Tencent page
    const joined = summary.join('\n')
    assert(joined.includes('"测试甲"'), '姓名未填')
    assert(joined.includes('[radio:男]'), '性别单选未选')
    assert(joined.includes('"中国居民身份证"'), '证件类型下拉未选')
    assert(joined.includes('"110101200001021234"'), '证件号码未填')
    assert(joined.includes('"13800000001"'), '手机号码未填')
    assert(joined.includes('"+86"'), '国家区号 +86 被误覆盖')
    assert(joined.includes('"demo@example.test"'), '邮箱未填')
    assert(joined.includes('"天津"'), '当前居住地未填')
    assert(joined.includes('"上海"'), '期望工作省/市未填')
    assert(joined.includes('[radio:true]'), '是否服从调剂未选')
    assert(joined.includes('"2026-07-01"'), '最早可入职时间日历未选')
    assert(joined.includes('"第一测试企业"'), '第一段实习公司未填')
    assert(joined.includes('"第二测试企业"'), '第二段实习未自动新增并填写')
    assert(joined.includes('"审计实习生"') && joined.includes('"风控实习生"'), '实习职位未填')
    assert(joined.includes('"2025-11-01"') && joined.includes('"2026-01-01"'), '第一段实习起止日期未选')
    assert(joined.includes('"2025-03-01"') && joined.includes('"2025-05-01"'), '第二段实习起止日期未选')
    assert(joined.includes('凭证核查：'), '第一段实习描述未填')
    assert(joined.includes('风险排查：'), '第二段实习描述未填')
    assert(joined.includes('"量化财务研究项目"') && joined.includes('"核心成员"'), '项目经历未填')
    assert(joined.includes('"测试硕士大学"') && joined.includes('"硕士研究生"'), '硕士教育经历未填')
    assert(joined.includes('"测试本科大学"') && joined.includes('"本科"'), '本科教育经历未填')
    assert(joined.includes('"优秀毕业生"') && joined.includes('"校级"'), '获奖信息未填')
    assert(joined.includes('"CET-6"') && joined.includes('"520"'), '语言能力未填')
    assert(joined.includes('"Python"'), '开发语言未填')
    assert(!finalState.fields.some(f => f.ref.startsWith('校园经历')), '不应为网页不存在的校园经历生成草稿')

    // Optional: test real Codex tailoring on the real Tencent page
    if (process.env.REAL) {
      console.log('\n--- Testing REAL Codex JD tailoring on real Tencent page ---')
      await cmd(id, 'generateNow', { jd: '金融审计与风控实习生：负责财务凭证核查、审计底稿编制及企业风险排查。' })
      let r
      for (let i = 0; i < 100; i++) {
        await p.waitForTimeout(1000)
        r = await cmd(id, 'state')
        if (!r.busy && !r.identifying && r.items.length >= 2) break
        if (r.error) throw Error('Codex error: ' + r.error)
      }
      console.log('Codex items:', r.items.map(x => `${x.label} -> ${x.status}${x.note ? ' (' + x.note + ')' : ''}`))
      const expItems = r.items.filter(x => x.ref.startsWith('实习经历'))
      assert(expItems.length === 2, '应生成两段实习描述')
      assert(expItems.every(x => x.status === '已写入网页'), '实习描述应直接写入网页: ' + JSON.stringify(expItems))
      const selfEval = r.items.find(x => x.ref === '个人陈述0')
      if (selfEval) assert.equal(selfEval.status, '待确认', '自我评价应先预览待确认')
      console.log('PASS REAL Codex tailoring on real Tencent page!')
    }

    console.log('\nPASS ALL REAL TENCENT PAGE CHECKS!')
    await p.close()
  } finally {
    await ctx.close()
    server.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})().catch(e => { console.error(e); process.exit(1) })
