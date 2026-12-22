// End-to-end regression test against the real saved Pinduoduo (PDD) campus recruiting page.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os')

const ext = path.resolve('ext')
const htmlPath = path.resolve('真实网申测试页面/拼多多集团-PDD校园招聘官网.html')
if (!fs.existsSync(htmlPath)) {
  console.log('SKIP real_pdd.cjs: missing local fixture', htmlPath)
  process.exit(0)
}
const rawHtml = fs.readFileSync(htmlPath, 'utf-8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')

const testProfile = {
  基本资料: [{
    姓名: '测试甲', 性别: '男', 手机号: '13800000001', 邮箱: 'demo@example.test',
    出生日期: '2000-02-25', 民族: '汉族', 政治面貌: '共青团员', 国籍: '中国',
    证件类型: '身份证', 身份证号: '110101200002251234', 婚姻状况: '未婚',
    籍贯: '浙江省杭州市', 现居地: '上海市', 生源地: '浙江省杭州市',
    紧急联系人: '测试乙', 紧急联系电话: '13800000002', 微信号: 'wx_demo'
  }],
  教育经历: [
    { 学校名称: '测试硕士大学', 学院: '国际商学院', 专业名称: '金融', 学历: '研究生', 学位: '硕士', 入学时间: '2024-09', 毕业时间: '2026-06', GPA: '3.8', 专业排名: '前10%', 学习形式: '全日制' },
    { 学校名称: '测试本科大学', 学院: '经济管理学院', 专业名称: '金融学', 学历: '本科', 学位: '学士', 入学时间: '2020-09', 毕业时间: '2024-06', GPA: '3.7', 专业排名: '前20%', 学习形式: '全日制' }
  ],
  实习经历: [{ 公司名称: '第一测试企业', 职位名称: '产品实习生', 开始时间: '2025-11', 结束时间: '2026-01', 工作地点: '北京', 工作描述: '需求梳理：协助整理核心产品需求文档。' }],
  项目经历: [{ 项目名称: '量化财务专题研究', 项目角色: '核心成员', 开始时间: '2025-03', 结束时间: '2025-07', 项目描述: '数据整理：整合多期财报数据。' }],
  校园经历: [{ 组织名称: '金融协会', 职务: '社长', 开始时间: '2022-09', 结束时间: '2023-09', 活动描述: '活动组织：策划校园金融沙龙。' }],
  获奖经历: [{ 奖项名称: '优秀毕业生', 获奖时间: '2024-06', 奖项级别: '校级', 颁发单位: '测试本科大学' }],
  外语能力: [{ 语种: '英语', 考试名称: 'CET-6', 分数: '520', 熟练程度: '熟练' }],
  计算机技能: [{ 技能名称: 'Python', 掌握程度: '熟练' }],
  技能证书: [{ 证书名称: '证券从业资格证书', 取得时间: '2025-06' }],
  家庭成员: [{ 关系: '父亲', 姓名: '测试父', 手机号: '13800000003', 工作单位: '测试单位', 职务: '工程师' }],
  求职意向: [{ 期望城市: '上海市', 期望年薪: '20万', 是否服从调剂: '是', 是否有亲属任职: '否' }],
  个人陈述: [{ 自我评价: '具备扎实的金融与数据分析基础。' }],
  工作经历: [{}]
}

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html;charset=utf-8')
  res.end(rawHtml)
})

;(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jobpilot-pdd-'))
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

    // Simulate PDD's interactive React behaviors on the static saved DOM:
    // 1. Clicking "编辑" switches .ant-form-item rows from display:none to display:block
    // 2. Clicking .ant-select / .rocket-select opens matching dropdowns and commits selections
    // 3. Clicking .ant-calendar-picker-input opens an Ant v3 month panel
    await p.evaluate(() => {
      const editBtn = document.querySelector('.index_edit__tSrO1')
      if (editBtn) {
        editBtn.addEventListener('click', () => {
          document.querySelectorAll('.wrapper-base-info_wrapper__HQU9M .ant-row.ant-form-item').forEach(el => {
            el.style.display = 'block'
          })
          editBtn.style.display = 'none'
        })
      }

      const optMap = {
        '民族': ['汉族', '满族', '回族'],
        '证件类型': ['居民身份证', '护照'],
        '最高学历': ['本科', '硕士研究生', '博士研究生'],
        '现家庭住址': ['北京市', '上海市', '浙江省'],
        '毕业学校': ['测试本科大学', '测试硕士大学', '清华大学']
      }
      let activePopup = null
      const closePopup = () => { if (activePopup) { activePopup.remove(); activePopup = null } }

      document.addEventListener('click', ev => {
        const rocket = ev.target.closest('.rocket-select')
        if (rocket) {
          closePopup()
          const lab = rocket.closest('.ant-form-item')?.querySelector('label')?.textContent?.trim() || ''
          const items = optMap[lab] || []
          if (!items.length) return
          const inp = rocket.querySelector('.rocket-select-selection-search-input')
          if (inp) { inp.removeAttribute('readonly'); inp.style.opacity = '1' }
          const drop = document.createElement('div')
          drop.className = 'rocket-select-dropdown'
          drop.style.cssText = 'position:fixed;top:100px;left:100px;background:#fff;z-index:9999;padding:4px;'
          items.forEach(txt => {
            const o = document.createElement('div')
            o.className = 'rocket-select-item-option'
            o.setAttribute('role', 'option')
            o.innerHTML = `<div class="rocket-select-item-option-content">${txt}</div>`
            o.addEventListener('click', e => {
              e.stopPropagation()
              let valEl = rocket.querySelector('.rocket-select-selection-item')
              if (!valEl) {
                valEl = document.createElement('span')
                valEl.className = 'rocket-select-selection-item'
                rocket.querySelector('.rocket-select-selector').appendChild(valEl)
              }
              valEl.textContent = txt
              if (inp) inp.value = ''
              closePopup()
            })
            drop.appendChild(o)
          })
          document.body.appendChild(drop)
          activePopup = drop
          return
        }

        const antSel = ev.target.closest('.ant-select')
        if (antSel) {
          closePopup()
          const lab = antSel.closest('.ant-form-item')?.querySelector('label')?.textContent?.trim() || ''
          const items = optMap[lab] || []
          if (!items.length) return
          const drop = document.createElement('div')
          drop.className = 'ant-select-dropdown'
          drop.style.cssText = 'position:fixed;top:100px;left:100px;background:#fff;z-index:9999;padding:4px;'
          items.forEach(txt => {
            const o = document.createElement('div')
            o.className = 'ant-select-dropdown-menu-item'
            o.setAttribute('role', 'option')
            o.textContent = txt
            o.addEventListener('click', e => {
              e.stopPropagation()
              let valEl = antSel.querySelector('.ant-select-selection-selected-value')
              if (!valEl) {
                valEl = document.createElement('div')
                valEl.className = 'ant-select-selection-selected-value'
                antSel.querySelector('.ant-select-selection__rendered').appendChild(valEl)
              }
              valEl.textContent = txt
              closePopup()
            })
            drop.appendChild(o)
          })
          document.body.appendChild(drop)
          activePopup = drop
          return
        }

        const cal = ev.target.closest('.ant-calendar-picker-input')
        if (cal) {
          closePopup()
          const drop = document.createElement('div')
          drop.className = 'ant-calendar-picker-container'
          drop.style.cssText = 'position:fixed;top:100px;left:100px;background:#fff;z-index:9999;padding:8px;'
          let curYear = 2026
          const renderMonth = () => {
            drop.innerHTML = `<div class="ant-calendar-month-panel"><a class="ant-calendar-month-panel-year-select">${curYear}年</a><table><tbody><tr>` +
              ['一月', '二月', '三月'].map((m, idx) => `<td data-m="${idx + 1}"><a class="ant-calendar-month-panel-month">${m}</a></td>`).join('') +
              `</tr></tbody></table></div>`
            drop.querySelector('.ant-calendar-month-panel-year-select').addEventListener('click', e => {
              e.stopPropagation()
              renderYear()
            })
            drop.querySelectorAll('td[data-m]').forEach(td => {
              td.addEventListener('click', e => {
                e.stopPropagation()
                cal.value = `${curYear}-${String(td.dataset.m).padStart(2, '0')}`
                cal.dispatchEvent(new Event('change', { bubbles: true }))
                closePopup()
              })
            })
          }
          const renderYear = () => {
            const base = Math.floor(curYear / 10) * 10
            drop.innerHTML = `<div class="ant-calendar-year-panel"><a class="ant-calendar-year-panel-prev-decade-btn">&lt;&lt;</a><a class="ant-calendar-year-panel-next-decade-btn">&gt;&gt;</a><table><tbody><tr>` +
              Array.from({ length: 10 }, (_, i) => `<td><a>${base + i}</a></td>`).join('') +
              `</tr></tbody></table></div>`
            drop.querySelector('.ant-calendar-year-panel-prev-decade-btn').addEventListener('click', e => { e.stopPropagation(); curYear -= 10; renderYear() })
            drop.querySelector('.ant-calendar-year-panel-next-decade-btn').addEventListener('click', e => { e.stopPropagation(); curYear += 10; renderYear() })
            drop.querySelectorAll('td').forEach(td => {
              td.addEventListener('click', e => { e.stopPropagation(); curYear = parseInt(td.textContent, 10); renderMonth() })
            })
          }
          renderMonth()
          document.body.appendChild(drop)
          activePopup = drop
        }
      })
    })

    const tabs = await w.evaluate(() => chrome.tabs.query({}))
    const tabId = tabs.find(t => (t.url || t.pendingUrl || '').includes('127.0.0.1'))?.id || tabs[tabs.length - 1].id
    await p.waitForTimeout(400)
    await cmd(tabId, 'start')
    await p.waitForTimeout(4500)
    const st = await cmd(tabId, 'state')
    console.log('Platform:', st.platform, 'Scanned:', st.scanned, 'Written:', st.written, 'Success:', st.success, 'Issues:', st.list.length)
    console.log('--- ISSUES ---')
    for (const x of st.list) console.log(' ', x.id, '|', x.label, '->', x.why)

    const result = await p.evaluate(() => ({
      name: document.querySelector('#name')?.value || '',
      cardNo: document.querySelector('#cardNo')?.value || '',
      graduateCollege: document.querySelector('#graduateCollege')?.value || '',
      speciality: document.querySelector('#speciality')?.value || '',
      email: document.querySelector('#email')?.value || '',
      webChat: document.querySelector('#webChat')?.value || '',
      awards: document.querySelector('#awards')?.value || '',
      birth: document.querySelector('.ant-calendar-picker-input')?.value || '',
      genderMale: !!document.querySelector('input[type=radio][value="男"]')?.checked,
      school: document.querySelector('.rocket-select-selection-item')?.textContent?.trim() || '',
      antVals: Array.from(document.querySelectorAll('.ant-select-selection-selected-value')).map(e => e.textContent.trim())
    }))
    console.log('--- RESULT ---', JSON.stringify(result))

    const assert = (cond, msg) => { if (!cond) throw new Error('ASSERT FAILED: ' + msg) }
    assert(result.name === '测试甲', 'name')
    assert(result.cardNo === '110101200002251234', 'cardNo')
    assert(result.graduateCollege === '国际商学院', 'graduateCollege (highest degree)')
    assert(result.speciality === '金融', 'speciality (highest degree)')
    assert(result.email === 'demo@example.test', 'email')
    assert(result.webChat === 'wx_demo', 'webChat')
    assert(result.awards.includes('优秀毕业生'), 'awards textarea')
    assert(result.birth === '2000-02', 'birth month picker: ' + result.birth)
    assert(result.genderMale, 'gender radio')
    assert(result.school === '测试硕士大学', 'rocket-select school: ' + result.school)
    assert(result.antVals.includes('汉族'), 'nation select')
    assert(result.antVals.includes('居民身份证'), 'id type select')
    assert(result.antVals.includes('硕士研究生'), 'highest degree select')
    assert(result.antVals.includes('上海市'), 'address cascader select')
    assert(!st.list.some(x => /内推码/.test(x.label)), '内推码 should be skipped')
    console.log('PASS real_pdd.cjs')
  } finally {
    await ctx.close()
    server.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})().catch(e => { console.error(e); process.exit(1) })
