// End-to-end test against the real saved Beisen (Hello Inc / 哈啰) Phoenix UI application page.
// Uses synthetic test data only; never submits or touches external networks.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const path = require('path'), fs = require('fs'), http = require('http'), assert = require('assert')

const ext = path.resolve('ext')
const htmlPath = path.resolve('真实网申测试页面/上海哈啰普惠科技有限公司.html')
const filesDir = path.resolve('真实网申测试页面/上海哈啰普惠科技有限公司_files')
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'jobpilot-bs-'))

if (!fs.existsSync(htmlPath)) {
  console.error('Missing real Beisen HTML:', htmlPath)
  process.exit(1)
}

const rawHtml = fs.readFileSync(htmlPath, 'utf-8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')

const testProfile = {
  基本资料: [{
    姓名: '测试甲',
    性别: '男',
    出生日期: '2000-02-25',
    手机号: '13800000001',
    邮箱: 'demo@example.test',
    身份证号: '110101200002251234'
  }],
  求职意向: [{
    期望城市: '上海',
    期望年薪: '20万'
  }],
  教育经历: [
    { 学校名称: '测试本科大学', 学院: '经济管理学院', 专业名称: '金融学', 学历: '本科', 学位: '学士', 入学时间: '2020-09-01', 毕业时间: '2024-06-30' },
    { 学校名称: '测试硕士大学', 学院: '国际商学院', 专业名称: '金融', 学历: '硕士', 学位: '硕士', 入学时间: '2024-09-01', 毕业时间: '2026-06-30' }
  ],
  实习经历: [
    { 公司名称: '第一测试企业', 职位名称: '审计实习生', 开始时间: '2025-11-01', 结束时间: '2026-01-31', 工作描述: '凭证核查：协助核查财务凭证。' },
    { 公司名称: '第二测试企业', 职位名称: '风控实习生', 开始时间: '2025-03-01', 结束时间: '2025-05-31', 工作描述: '风险排查：协助开展合规审核。' }
  ],
  项目经历: [{}], 校园经历: [{}], 获奖经历: [{}], 技能证书: [{}], 家庭成员: [{}], 个人陈述: [{}], 工作经历: [{}], 外语能力: [{}], 计算机技能: [{}]
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0])
  if (urlPath === '/' || urlPath === '/beisen') {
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
    await p.goto(base + '/beisen')

    await p.evaluate(() => {
      // Clear pre-filled values
      for (const el of document.querySelectorAll('input,textarea')) {
        if (el.type === 'file') continue
        el.value = ''
      }
      for (const ph of document.querySelectorAll('.phoenix-select__placeHolder')) ph.textContent = '请选择'
      for (const tip of document.querySelectorAll('.phoenix-select__tipWrapper--visible,.phoenix-select__tagItem')) tip.remove()

      // Wire Beisen .phoenix-radio-group click behavior
      for (const grp of document.querySelectorAll('.phoenix-radio-group')) {
        for (const r of grp.querySelectorAll('.phoenix-radio')) {
          r.addEventListener('click', () => {
            grp.querySelectorAll('.phoenix-radio').forEach(x => x.classList.remove('phoenix-radio--checked'))
            r.classList.add('phoenix-radio--checked')
          })
        }
      }

      // Wire Beisen .phoenix-select dropdowns
      function attachSelect(host, opts) {
        const inp = host.querySelector('input')
        const open = () => {
          document.querySelectorAll('.jp-bs-pop').forEach(x => x.remove())
          const pop = document.createElement('div')
          pop.className = 'common-unmodeled-layer jp-bs-pop'
          pop.style.cssText = 'position:fixed;left:20px;top:20px;background:#fff;z-index:9999;'
          const ul = document.createElement('ul')
          ul.className = 'phoenix-selectList__list'
          for (const opt of opts) {
            const li = document.createElement('li')
            li.className = 'phoenix-selectList__listItem'
            li.textContent = opt
            li.addEventListener('click', () => {
              if (inp) inp.value = opt
              const ph = host.querySelector('.phoenix-select__placeHolder')
              if (ph) ph.textContent = opt
              pop.remove()
            })
            ul.append(li)
          }
          pop.append(ul)
          document.body.append(pop)
        }
        host.addEventListener('click', open)
      }

      // Wire Beisen .phoenix-calendar month-only picker (closes immediately on month click!)
      function attachMonthCalendar(host) {
        const inp = host.querySelector('input')
        const open = () => {
          document.querySelectorAll('.jp-bs-pop').forEach(x => x.remove())
          const pop = document.createElement('div')
          pop.className = 'phoenix-calendar-picker-container jp-bs-pop'
          pop.style.cssText = 'position:fixed;left:20px;top:20px;width:280px;height:260px;background:#fff;z-index:9999;'
          let curY = 2026
          function renderMonth() {
            pop.innerHTML = `<div class="phoenix-calendar"><div class="phoenix-calendar-month-panel">
              <div class="phoenix-calendar-month-panel-header"><a class="phoenix-calendar-month-panel-year-select">${curY}</a></div>
              <table class="phoenix-calendar-month-panel-table"><tbody><tr>
                ${Array.from({ length: 12 }, (_, i) => `<td class="phoenix-calendar-month-panel-cell"><a class="phoenix-calendar-month-panel-month">${i + 1}月</a></td>`).join('')}
              </tr></tbody></table>
            </div></div>`
            pop.querySelector('.phoenix-calendar-month-panel-year-select').addEventListener('click', renderYear)
            pop.querySelectorAll('.phoenix-calendar-month-panel-cell').forEach((td, i) => {
              td.addEventListener('click', () => {
                const v = `${curY}-${String(i + 1).padStart(2, '0')}`
                if (inp) inp.value = v
                const ph = host.querySelector('.phoenix-select__placeHolder')
                if (ph) ph.textContent = v
                pop.remove()
              })
            })
          }
          function renderYear() {
            const base = Math.floor(curY / 10) * 10
            pop.innerHTML = `<div class="phoenix-calendar"><div class="phoenix-calendar-year-panel">
              <div class="phoenix-calendar-year-panel-header">
                <a class="phoenix-calendar-year-panel-prev-decade-btn">&lt;&lt;</a>
                <a class="phoenix-calendar-year-panel-next-decade-btn">&gt;&gt;</a>
              </div>
              <table><tbody><tr>
                ${Array.from({ length: 10 }, (_, i) => `<td class="phoenix-calendar-year-panel-cell">${base + i}</td>`).join('')}
              </tr></tbody></table>
            </div></div>`
            pop.querySelector('.phoenix-calendar-year-panel-prev-decade-btn').addEventListener('click', () => { curY -= 10; renderYear() })
            pop.querySelector('.phoenix-calendar-year-panel-next-decade-btn').addEventListener('click', () => { curY += 10; renderYear() })
            pop.querySelectorAll('.phoenix-calendar-year-panel-cell').forEach(td => {
              td.addEventListener('click', () => { curY = parseInt(td.textContent, 10); renderMonth() })
            })
          }
          renderMonth()
          document.body.append(pop)
        }
        host.addEventListener('click', open)
      }

      for (const item of document.querySelectorAll('.form-item--phoenix')) {
        const lab = item.querySelector('.form-item__text')?.textContent?.trim() || ''
        const sel = item.querySelector('.phoenix-select')
        if (!sel) continue
        if (lab === '学历') attachSelect(sel, ['大专', '本科', '研究生', '博士'])
        else if (lab === '学位') attachSelect(sel, ['无', '学士', '硕士', '博士'])
        else if (lab === '期望工作城市') {
          // Simulate real Beisen .area-selector-container with .icon-container > svg + .area-footer-button .phoenix-button__wraper--primary
          const inp = sel.querySelector('input')
          sel.addEventListener('click', () => {
            document.querySelectorAll('.jp-bs-pop').forEach(x => x.remove())
            const pop = document.createElement('div')
            pop.className = 'common-unmodeled-layer jp-bs-pop'
            pop.style.cssText = 'position:fixed;left:20px;top:20px;width:420px;background:#fff;z-index:9999;'
            let selected = ''
            pop.innerHTML = `<div class="area-selector-container">
              <div class="area-data-container">
                ${['北京市', '天津市', '上海市'].map(city => `
                  <div class="area-item-name">
                    <span class="icon-container"><svg width="14" height="14"></svg></span>
                    <span class="area-text-label">${city}</span>
                    <span class="area-icon-right">&gt;</span>
                  </div>`).join('')}
              </div>
              <div class="area-footer-button">
                <div class="phoenix-button__wraper--normal">取消</div>
                <div class="phoenix-button__wraper--primary">确定</div>
              </div>
            </div>`
            pop.querySelectorAll('.area-item-name').forEach(item => {
              const city = item.querySelector('.area-text-label').textContent.trim()
              // Only clicking .icon-container > svg selects the city (just like real Beisen!)
              item.querySelector('.icon-container > svg').addEventListener('click', () => { selected = city })
            })
            pop.querySelector('.phoenix-button__wraper--primary').addEventListener('click', () => {
              if (selected && inp) inp.value = selected
              pop.remove()
            })
            document.body.append(pop)
          })
        }
        else if (/时间|出生日期/.test(lab)) attachMonthCalendar(sel)
      }
    })

    const id = await w.evaluate(async () => (await chrome.tabs.query({ active: true }))[0].id)
    await cmd(id, 'start')
    for (let i = 0; i < 40; i++) {
      await p.waitForTimeout(250)
      const s = await cmd(id, 'state')
      if (!s.picking && !s.identifying) break
    }
    const finalState = await cmd(id, 'state')

    const summary = await p.evaluate(() => {
      const out = []
      for (const item of document.querySelectorAll('.form-item--phoenix')) {
        const lab = item.querySelector('.form-item__text')?.textContent?.trim() || '-'
        const rg = item.querySelector('.phoenix-radio-group')
        if (rg) {
          const checked = rg.querySelector('.phoenix-radio--checked .phoenix-radio__radio-text')?.textContent?.trim() || ''
          out.push(`${lab}: [radio:${checked}]`)
          continue
        }
        const inp = item.querySelector('input:not([type=file]),textarea')
        if (inp) out.push(`${lab}: ${JSON.stringify(inp.value)}`)
      }
      return out
    })

    console.log('Platform:', finalState.platform, 'Scanned:', finalState.scanned, 'Success:', finalState.success, 'Issues:', finalState.list.length)
    for (const line of summary) console.log(' ', line)
    if (finalState.list.length) {
      console.log('--- ISSUES ---')
      for (const x of finalState.list) console.log(' ', x.label, '->', x.why)
    }

    const joined = summary.join('\n')
    assert(joined.includes('姓名: "测试甲"'), '姓名未填')
    assert(joined.includes('性别: [radio:男]'), 'Beisen 性别 div 单选未选')
    assert(joined.includes('出生日期: "2000-02"'), '出生日期未选')
    assert(joined.includes('证件号码: "110101200002251234"'), '证件号码未填')
    assert(joined.includes('学历: "研究生"'), '硕士学历未选')
    assert(joined.includes('学历: "本科"'), '本科学历未选')
    assert(joined.includes('学位: "硕士"') && joined.includes('学位: "学士"'), '学位未选')
    assert(joined.includes('开始时间: "2024-09"') && joined.includes('结束时间: "2026-06"'), '硕士起止时间未选')
    assert(joined.includes('开始时间: "2020-09"') && joined.includes('结束时间: "2024-06"'), '本科起止时间未选')
    assert(joined.includes('期望工作城市: "上海市"'), '期望工作城市未选')
    assert(joined.includes('期望年薪(税前): "20万"'), '期望年薪(税前)未填')
    assert(joined.includes('开始时间: "2025-11"') && joined.includes('结束时间: "2026-01"'), '实习1时间未选')
    assert(joined.includes('开始时间: "2025-03"') && joined.includes('结束时间: "2025-05"'), '实习2时间未选')

    // Verify passive learning (求职方舟-style): user fills an unknown field (招聘信息来源),
    // clicks 暂存 / waits, then on a fresh page it auto-fills!
    await p.evaluate(() => {
      for (const item of document.querySelectorAll('.form-item--phoenix')) {
        if (item.querySelector('.form-item__text')?.textContent?.trim() === '招聘信息来源') {
          const inp = item.querySelector('input')
          if (inp) inp.value = '招聘官网'
        }
      }
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === '暂存')
      if (btn) btn.click()
    })
    // Wait up to 5s for passiveLearn (triggered on 4s interval)
    for (let t = 0; t < 25; t++) {
      const u = await rpc('load', { key: 'universal' })
      if (u?.['基本资料|招聘信息来源']?.val === '招聘官网') break
      await p.waitForTimeout(250)
    }
    const rules = await rpc('load', { key: 'universal' })
    assert.equal(rules?.['基本资料|招聘信息来源']?.val, '招聘官网', '被动学习未记住 招聘信息来源')

    // Open a second fresh page and verify 招聘信息来源 auto-fills from learned memory!
    const p2 = await ctx.newPage()
    await p2.goto(base + '/beisen')
    await p2.evaluate(() => {
      for (const el of document.querySelectorAll('input,textarea')) if (el.type !== 'file') el.value = ''
      for (const item of document.querySelectorAll('.form-item--phoenix')) {
        if (item.querySelector('.form-item__text')?.textContent?.trim() === '招聘信息来源') {
          const sel = item.querySelector('.phoenix-select')
          if (!sel) continue
          const inp = sel.querySelector('input')
          sel.addEventListener('click', () => {
            document.querySelectorAll('.jp-bs-pop').forEach(x => x.remove())
            const pop = document.createElement('div')
            pop.className = 'common-unmodeled-layer jp-bs-pop'
            pop.style.cssText = 'position:fixed;left:20px;top:20px;background:#fff;z-index:9999;'
            const ul = document.createElement('ul')
            ul.className = 'phoenix-selectList__list'
            for (const opt of ['猎聘', '招聘官网', '校园宣讲']) {
              const li = document.createElement('li')
              li.className = 'phoenix-selectList__listItem'
              li.textContent = opt
              li.addEventListener('click', () => { if (inp) inp.value = opt; pop.remove() })
              ul.append(li)
            }
            pop.append(ul); document.body.append(pop)
          })
        }
      }
    })
    const id2 = await w.evaluate(async () => (await chrome.tabs.query({ active: true }))[0].id)
    await cmd(id2, 'start')
    for (let i = 0; i < 30; i++) {
      await p2.waitForTimeout(200)
      const val = await p2.evaluate(() => {
        for (const item of document.querySelectorAll('.form-item--phoenix')) {
          if (item.querySelector('.form-item__text')?.textContent?.trim() === '招聘信息来源') return item.querySelector('input')?.value || ''
        }
        return ''
      })
      if (val === '招聘官网') break
    }
    const learnedVal = await p2.evaluate(() => {
      for (const item of document.querySelectorAll('.form-item--phoenix')) {
        if (item.querySelector('.form-item__text')?.textContent?.trim() === '招聘信息来源') return item.querySelector('input')?.value || ''
      }
      return ''
    })
    assert.equal(learnedVal, '招聘官网', '新页面未自动复现已学习的 招聘信息来源')
    await p2.close()

    console.log('\nPASS ALL REAL BEISEN PAGE CHECKS + PASSIVE LEARNING!')
    await p.close()
  } finally {
    await ctx.close()
    server.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})().catch(e => { console.error(e); process.exit(1) })
