(() => {
  const call = async m => {
    const r = await chrome.runtime.sendMessage(m)
    if (r?.error) throw Error(r.error)
    return r?.value
  }
  const all = (sel, root = document) => Array.from(root.querySelectorAll(sel))
  let scanData

  const area = '.apply-module,.resume-module,.form-block,fieldset,section,[role=group],.form-section,.resume-section,.block,.group,.t-form'
  const labelSel = 'legend,h1,h2,h3,h4,h5,h6,.section-title,.group-title,.module-title,.block-title,.section-header,[role=heading]'
  const ctrl = [
    'input[type=search][role=combobox]',
    '.ant-select input[type=search]',
    '.el-select input[type=search]',
    'input:not([type=search],[type=range],[type=color],[type=hidden],[type=password],[type=checkbox],[type=file],[type=button],[type=submit],[type=image],[type=reset])',
    'textarea',
    'select',
    '[contenteditable="true"]',
    '[contenteditable="plaintext-only"]'
  ].join(',')

  const vis = e => {
    const target = e.type === 'radio' ? (e.closest('.t-radio,.el-radio,.ant-radio-wrapper,label') || e) : e
    const r = target.getBoundingClientRect()
    if (r.width <= 1 || r.height <= 1 || r.right <= 0) return false
    if (target.closest('[hidden],[inert],[aria-hidden=true]')) return false
    const cs = getComputedStyle(target)
    return cs.visibility === 'visible' && cs.opacity !== '0'
  }

  const since = Date.now()
  let uid = crypto.randomUUID()
  let profile, active = false, paused = false, version = 0, busy = false
  let jd = '', question = '', error = '', items = [], ms = 0, first = null, start = 0
  const pageUrl = () => location.origin + location.pathname + (location.hash.startsWith('#/') ? location.hash.split('?')[0] : '')
  let timer, scope, url = pageUrl(), additions = new WeakMap(), autoRetried = false

  const touched = new WeakSet()
  const locked = new Set()
  const attempts = new Map()
  const changed = new Map()
  const mapped = new Map()
  let fields = [], rows = [], todo = [], issues = [], saved = 0, learnedCount = 0
  const learnedSent = new Set(), learnedRecent = [], activity = []
  function logEvent(text, kind = 'info') {
    const d = new Date()
    const time = [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':')
    if (activity[0]?.text === text) return
    activity.unshift({ time, text, kind })
    if (activity.length > 20) activity.length = 20
  }

  function labelText(l) {
    if (!l) return ''
    if (l.matches?.('[class*="sd-Input-container"],[class*="sd-Select-container"]')) return ''
    const copy = l.cloneNode(true)
    copy.querySelectorAll('input,select,textarea,.remarkShow,[class*="sd-Input-display-value"],.ant-select-selection-item,.ant-select-selection-selected-value,.el-select__selected-item,.phoenix-select__tipWrapper,.t-select__single,.ud__select__selector__selectItem').forEach(n => n.remove())
    return copy.textContent.trim().replace(/([*＊])?[?？]+$/, '$1')
  }

  const rich = e => e.isContentEditable
  const generic = t => !t || /^[-—\s]*(请选择|请输入|请填写|选择|年|月|日|开始|结束|至|[-—]|select|number picker|date picker|search|input)([.。…\-—\s]*)$/i.test(t.trim()) || /^[-—\s]*(请选择|请输入|请填写|please\s+(select|enter|input))/i.test(t.trim())
  const titles = /^(个人信息|个人资料|基本信息|基础信息|求职意向|工作经历|工作经验|实习\/工作经历|工作\/实习经历|实习\/项目经历|工作实习经历|教育背景|教育经历|教育情况|学历信息|实习经历|实习经验|社会实践经历|校内实践经历|校内经历|实践经历|项目经验|项目经历|科研项目经历|科研经历|校园经历|学生干部任职情况|家庭成员|家庭成员情况|家庭成员信息|亲属关系|自我描述|自我评价|自我评价及其他|其他关键信息|获奖信息|获奖经历|获奖及证书情况|奖励情况|竞赛\/奖项|奖励与荣誉|荣誉奖励|语言能力|语言水平|语言\/证书\/技能|外语能力|技能证书|技能及证书|个人证书|资格证书|开发语言|专业技能|计算机技能|计算机能力|其他信息|紧急联系人|证明人|资料证明人|推荐人)$/

  // Map controls to section headings in document order.
  function experienceSections(controls) {
    const map = new WeakMap(), pool = new Set(controls)
    let title = ''
    const headingSelector = labelSel + ',.title,.table-title,.ant-card-head-title,.ant-modal-title,.el-dialog__title,.t-dialog__header,.hc-dialog-title,.rec-profile-block-title,.text-h6,[class*=Title],[class*=title],strong,b'
    const standard = /^(?:实习经历|实习经验|社会实践经历|校内实践经历|校内经历|实践经历|工作实习经历|实习\/工作经历|工作\/实习经历|实习\/项目经历|工作经历|项目经历|项目经验|科研项目经历|科研经历|教育经历|教育背景|教育情况|学历信息|获奖信息|获奖经历|获奖及证书情况|奖励情况|竞赛\/奖项|奖励与荣誉|荣誉奖励|校园经历|学生干部任职情况|家庭成员|家庭成员情况|家庭成员信息|亲属关系|语言能力|语言水平|语言\/证书\/技能|外语能力|技能证书|技能及证书|个人证书|资格证书|自我评价|自我评价及其他|自我描述|基础信息|基本信息|个人资料|个人信息|资料证明人|其他关键信息|作品或其他附件)$/
    for (const e of all(headingSelector + ',' + ctrl)) {
      if (pool.has(e)) {
        if (title) map.set(e, title)
        continue
      }
      if (e.closest('nav,aside,a,[role=navigation],[class*="anchor"],[class*="sidebar"],[class*="toc"],.t-popup,.t-dialog__ctx') || !e.matches(headingSelector)) continue
      const cleanTitle = node => node.textContent
        .replace(/\s|[*＊]/g, '')
        .replace(/[（(][^）)]*[）)]/g, '')
        .replace(/无(实习经历|项目经历|获奖信息).*$/, '')
        .replace(/[+＋]?(新增|添加|编辑|删除).*$/, '')
      const rawText = cleanTitle(e)
      const firstText = e.firstElementChild && vis(e.firstElementChild) ? cleanTitle(e.firstElementChild) : ''
      const text = standard.test(rawText) ? rawText : (standard.test(firstText) ? firstText : rawText)
      if (standard.test(text) && vis(e)) title = text
      else if (e.matches('h1,h2,h3,h4,h5,h6,legend,[role=heading]') && vis(e) && text.length < 40 && text && !/第.{1,3}段/.test(text)) title = ''
    }
    // Anchor nearby fields when internship company prompt is explicit.
    for (let i = 0; i < controls.length; i++) {
      const e = controls[i]
      if (!/^(请输入)?实习(公司|单位)(名称)?$/.test(e.placeholder || '')) continue
      map.set(e, '实习经历')
      for (let j = i + 1; j < Math.min(i + 12, controls.length); j++) {
        const next = controls[j], hint = next.placeholder || ''
        if (/项目名称|学校名称|实习公司|教育经历/.test(hint) || (map.get(next) && map.get(next) !== '实习经历')) break
        if (/职位|岗位|时间|日期|描述|职责|工作内容|部门|实习|^年$|^月$/.test(hint)) map.set(next, '实习经历')
        if (/描述|职责|工作内容/.test(hint)) break
      }
    }
    return map
  }

  function section(e) {
    const dlg = e.closest?.('.ant-modal-content,.el-dialog,.t-dialog,.hc-dialog-window,[role=dialog]')
    if (dlg) {
      const dlgTitle = dlg.querySelector('.ant-modal-title,.el-dialog__title,.t-dialog__header,.hc-dialog-title,[role=heading]')?.textContent?.trim()
      if (dlgTitle) return dlgTitle.slice(0, 60)
    }
    for (let n = e; n && n !== document.body; n = n.parentElement) {
      if (n.matches(area) && n.getAttribute('aria-label')) return n.getAttribute('aria-label')
      for (let prev = n.previousElementSibling; prev; prev = prev.previousElementSibling) {
        if (prev.matches(labelSel)) return prev.textContent.trim().slice(0, 60)
        if (prev.childElementCount > 10 || prev.querySelector(ctrl)) continue
        const t = prev.textContent.replace(/\s/g, '').replace(/[+＋]?(新增|添加|编辑|删除).*$/, '').replace(/^[*＊]/, '')
        if (titles.test(t)) return t
      }
    }
    return ''
  }

  function name(e, title) {
    const wrapper = e.closest(jpPlatform.wrappers)
    const hint = (e.placeholder || e.getAttribute('data-placeholder') || '').trim()

    // When a single form item contains multiple non-radio inputs (e.g. "学习时间" start+end, "语言考试/等级" exam+score),
    // prefer the control's own specific placeholder over the shared wrapper label.
    if (wrapper && e.type !== 'radio') {
      const peers = all('input:not([type=hidden],[type=radio],[type=checkbox],[type=file]),textarea,select', wrapper).filter(vis)
      if (peers.length > 1 && hint && !generic(hint) && hint.length < 30) {
        const cleaned = hint.replace(/^请(选择|输入|填写)/, '')
        if (cleaned.length >= 2) return cleaned
      }
    }

    const explicit = [
      e.getAttribute('data-form-field-i18n-name'),
      e.closest?.('[data-form-field-i18n-name]')?.getAttribute('data-form-field-i18n-name'),
      e.getAttribute('aria-label'),
      scanData?.names.get(e),
      labelText(e.labels?.[0]),
      (e.getAttribute('aria-labelledby') || '').split(/\s+/).map(id => document.getElementById(id)?.textContent || '').join(' ').trim(),
      wrapper?.querySelector(jpPlatform.labelSelectors)?.textContent
    ]
    let label = explicit.find(t => !generic(t))
    if (!label && !generic(hint) && hint.length < 30 && !/^请/.test(hint)) label = hint
    for (let n = e, i = 0; !label && n && n !== document.body && i < 6; i++, n = n.parentElement) {
      const prev = n.previousElementSibling
      if (!prev) continue
      if (prev.matches(ctrl) || prev.querySelector(ctrl)) break
      const t = prev.textContent.trim()
      if (!generic(t) && t.length < 35 && !titles.test(t) && !prev.matches(labelSel)) label = t
    }
    if (!label && /^(工作经历|实习经历|项目经历)$/.test(title) && e.tagName === 'TEXTAREA' && hint === '内容') {
      label = title === '项目经历' ? '项目描述' : '工作描述'
    }
    if (!label && /^(自我描述|其他关键信息)$/.test(title) && (rich(e) || e.tagName === 'TEXTAREA')) {
      label = hint && /自我评价|补充信息/.test(hint) ? '自我评价' : title
    }
    return (label || hint || e.name || e.id || '未命名文本框').trim().replace(/([*＊])?[?？]+$/, '$1').slice(0, 120)
  }

  function group(title) {
    return groups.find((g, i) => new RegExp(sectionNames[i], 'i').test(title)) || groups[0]
  }

  const degreeRank = s => {
    const t = String(s || '')
    if (/博士/.test(t)) return 6
    if (/硕士|研究生/.test(t)) return 5
    if (/本科|学士/.test(t)) return 4
    if (/大专|专科/.test(t)) return 3
    if (/中专|职高|技校/.test(t)) return 2
    if (/高中|中学/.test(t)) return 1
    if (/初中|小学/.test(t)) return 0
    return -1
  }

  function education(list, title) {
    const high = r => /高中|中学|中专/.test(r.学历 || r.学校名称)
    return list
      .filter(({ r }) => /高中|中学|中专/.test(title) || !high(r))
      .filter(({ r }) => !/(从本科|本科起)/.test(title) || degreeRank(r.学历) >= 4)
      .sort((a, b) => (/正序|先后|从早|由早|升序|从高中|高中起|高中阶段开始/.test(title) ? 1 : -1) * (degreeRank(a.r.学历) - degreeRank(b.r.学历) || String(a.r.入学时间).localeCompare(String(b.r.入学时间))))
  }

  function profileRows(g, title, hasInternSection = false) {
    let list = (profile[g] || []).map((r, i) => ({ r, i })).filter(({ r }) => Object.values(r).some(Boolean))
    if (g === '工作经历' && !list.length && (/实践|实习/.test(title || '') || !hasInternSection)) {
      list = (profile['实习经历'] || []).map((r, i) => ({ r, i })).filter(({ r }) => Object.values(r).some(Boolean))
    }
    return g === groups[1] ? education(list, title) : list
  }

  function choice(e) {
    const wrap = e.closest('label,.t-radio,.el-radio,.ant-radio-wrapper')
    if (wrap) {
      const t = labelText(wrap)
      if (t) return t
    }
    return labelText(e.labels?.[0]) || e.value
  }

  const read = e => {
    if (e.type === 'radio') return e.checked
    if (rich(e)) return e.innerText
    if (e.matches(jpPlatform.custom)) return jpPlatform.value(e)
    return e.value
  }

  function normalized(e, v, key) {
    const s = String(v).trim()
    if (e.type === 'month' || e.type === 'date') {
      const m = s.match(/^(\d{4})[-./年](\d\d?)(?:[-./月](\d\d?))?[日月]?$/)
      if (!m || (e.type === 'date' && !m[3])) return null
      return m[1] + '-' + m[2].padStart(2, '0') + (e.type === 'date' ? '-' + m[3].padStart(2, '0') : '')
    }
    if (e.tagName === 'SELECT') {
      const opts = Array.from(e.options).filter(o => !o.disabled && (o.text.trim() === s || jobPilotAlias(key, o.text.trim(), s)))
      const exact = opts.filter(o => o.text.trim() === s)
      if (exact.length === 1) return exact[0].value
      return opts.length === 1 ? opts[0].value : null
    }
    if (e.tagName === 'INPUT' && /[\r\n]/.test(s)) {
      return s.replace(/([。；;！!？?])\s*[\r\n]+\s*/g, '$1 ').replace(/\s*[\r\n]+\s*/g, '；')
    }
    return s
  }

  function set(e, v, noBlur = false) {
    if (rich(e)) {
      e.innerText = v
      e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: v }))
      e.dispatchEvent(new Event('change', { bubbles: true }))
      return
    }
    if (e.type === 'radio') {
      if (!e.checked) {
        const box = e.closest('.t-radio,.el-radio,.ant-radio-wrapper')
        if (box) {
          box.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
          box.click()
        } else {
          e.click()
        }
      }
      return
    }
    const proto = e instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : e instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype
    const prev = e.value
    const tracker = e._valueTracker
    if (tracker) tracker.setValue(prev === v ? '' : prev)
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(e, v)
    e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: String(v) }))
    e.dispatchEvent(new Event('change', { bubbles: true }))
    if (!noBlur && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA')) {
      e.dispatchEvent(new FocusEvent('blur', { bubbles: true }))
    }
  }

  const semantic = t => compact(t.normalize('NFKC')).replace(/^\d+[.、]/, '').replace(/\((必填项|选填项|非必填)\)$/, '')

  function memoryKey(context, label) {
    const t = semantic(label).replace(/[()（）?？,，、。·]/g, '')
    if (generic(t) || !/^[\p{Script=Han}a-z0-9/]{2,80}$/u.test(t) || /未命名|密码|验证码|推荐人|证明人|上传|附件/.test(t)) return ''
    return context + '|' + t
  }

  function summaryField(context, label, e, title) {
    const t = semantic(label)
    if (['基本资料', '教育经历'].includes(context)) {
      const level = t.match(/本科|硕士|博士|大专|专科/) || title.match(/^(本科|硕士|博士|大专|专科)(?:阶段|教育|经历|$)/)
      const k = /学院$|院系$/.test(t) ? '学院'
        : /专业/.test(t) ? '专业名称'
          : /学校|院校|高校|培养单位|教育机构/.test(t) ? '学校名称'
            : forms.教育经历.find(x => isMatch(label, x))
      if (k && level) {
        const matches = profileRows('教育经历', '').filter(({ r }) => r.学历?.includes(level[0]))
        return { g: '教育经历', k, row: matches.length === 1 ? matches[0] : null }
      }
      if (k === '学校名称' && /目前|当前|在读|取得最高学位|第一学历/.test(t)) {
        let list = profileRows('教育经历', '')
        const now = new Date().toISOString().slice(0, 7)
        if (/目前|当前|在读/.test(t)) {
          list = list.filter(({ r }) => r.入学时间 && r.入学时间.slice(0, 7) <= now && (/至今|在读/.test(r.毕业时间) || r.毕业时间?.slice(0, 7) >= now))
        } else if (/取得最高学位/.test(t)) {
          list = list.filter(({ r }) => r.学位 && /^\d{4}-\d\d/.test(r.毕业时间) && r.毕业时间.slice(0, 7) < now).slice(0, 1)
        } else {
          list = []
        }
        return { g: '教育经历', k, row: list.length === 1 ? list[0] : null }
      }
    }
    if (/^(技能及证书|技能证书|专业技能及证书)$/.test(t) && e.tagName === 'TEXTAREA') {
      const certs = profileRows('技能证书', '').map(({ r }) => [r.取得时间, r.证书名称, r.成绩].filter(Boolean).join(' ')).filter(Boolean)
      const skills = profileRows('计算机技能', '').map(({ r }) => [r.技能名称, r.掌握程度].filter(Boolean).join('（') + (r.掌握程度 ? '）' : '')).filter(Boolean)
      const allItems = [...certs, ...skills]
      if (allItems.length) {
        const limit = e.maxLength > 0 && e.maxLength < 100000 ? e.maxLength : 500
        let text = ''
        for (const a of allItems) {
          const next = text ? text + '；' + a : a
          if (next.length > limit) break
          text = next
        }
        return { g: '技能证书', k: '证书名称', row: { r: { 证书名称: text }, i: 0 } }
      }
    }
    if (context !== '获奖经历' && /评奖评优|竞赛获奖|获奖情况|荣誉奖励|奖励与荣誉|获奖经历/.test(t) && e.tagName === 'TEXTAREA') {
      const awards = profileRows('获奖经历', '').map(({ r }) => {
        const parts = [r.获奖时间, r.奖项名称, r.奖项级别 ? `（${r.奖项级别}）` : ''].filter(Boolean)
        return parts.join(' ').replace(/\s+（/g, '（')
      }).filter(Boolean)
      if (awards.length) {
        const limit = e.maxLength > 0 && e.maxLength < 100000 ? e.maxLength : 500
        let text = ''
        for (const a of awards) {
          const next = text ? text + '；' + a : a
          if (next.length > limit) break
          text = next
        }
        return { g: '获奖经历', k: '奖项名称', row: { r: { 奖项名称: text }, i: 0 } }
      }
    }
    if (context !== '基本资料') return
    if (t === '职业资格证书') {
      const names = profileRows('技能证书', '').map(x => x.r.证书名称).filter(v => v && /资格|从业|执业|注册/.test(v))
      return { g: '技能证书', k: '证书名称', row: { r: { 证书名称: names.join('、') }, i: 0 } }
    }
    if (/^(本人)?最高(学历|学位|学历院校|学历毕业院校|学历专业)$/.test(t)) {
      const row = profileRows('教育经历', '').filter(x => degreeRank(x.r.学历) >= 0).sort((a, b) => degreeRank(b.r.学历) - degreeRank(a.r.学历))[0]
      return { g: '教育经历', k: t.endsWith('学位') ? '学位' : t.endsWith('院校') ? '学校名称' : t.endsWith('专业') ? '专业名称' : '学历', row }
    }
    if (/^(最近|最近一家|上一家|上家)(公司|单位)(名称)?$|^最近一段(实习|实践)所在(机构|单位)$/.test(t)) {
      const date = x => {
        if (/至今|现在/.test(x.r.结束时间)) return Infinity
        const m = String(x.r.结束时间 || x.r.开始时间 || '').match(/^(\d{4})(?:[-./年](\d{1,2}))?/)
        return m ? Number(m[1]) * 100 + Number(m[2] || 0) : 0
      }
      const groupName = !/实习|实践/.test(t) && profileRows('工作经历', '').length ? '工作经历' : '实习经历'
      const list = profileRows(groupName, '').filter(x => x.r.公司名称).sort((a, b) => date(b) - date(a))
      return { g: groupName, k: '公司名称', row: list.length === 1 || (list.length > 1 && date(list[0]) > date(list[1])) ? list[0] : null }
    }
    if (/^(所在地|目前所在地|当前所在地|现居住城市)$/.test(t)) return { g: context, k: '现居地', row: { r: profile[context][0], i: 0 } }
    if (/^(现?家庭住址|家庭地址|居住地址|现居住地址)$/.test(t) && (e.tagName === 'SELECT' || picker(e))) {
      const p0 = profile[context][0] || {}
      const areaVal = p0.现居地 || p0.户籍地 || p0.籍贯 || ''
      return { g: context, k: '现居地', row: { r: { 现居地: areaVal }, i: 0 } }
    }
    if (t === '身份证' && (e.tagName === 'SELECT' || picker(e))) return { g: context, k: '证件类型', row: { r: profile[context][0], i: 0 } }
  }

  // ---- AI Hybrid Field Mapping & Direct Derivation (Phase 2) ----
  let inferred = new Map(), derived = new Map(), identifying = false, matchNote = ''
  const considered = new Set()
  let inferLater, aiEnabled = false

  function startMatching() {
    aiEnabled = true
    considered.clear()
    clearTimeout(inferLater)
    if (!identifying) infer()
  }

  function aiHints(f) {
    const options = f.e.tagName === 'SELECT'
      ? Array.from(f.e.options || []).map(o => o.text.trim()).filter(t => t && !generic(t)).slice(0, 12)
      : f.e.type === 'radio'
        ? all(`input[type=radio][name="${CSS.escape(f.e.name || '')}"]`).map(choice).filter(Boolean).slice(0, 8)
        : []
    const near = [...new Set(rows.filter(x => x.context === f.context && x.n === f.n && forms[x.context]?.includes(x.k)).map(x => x.k))].slice(0, 10)
    const placeholder = (f.e.placeholder || '').trim().slice(0, 40)
    return { near, options, placeholder }
  }

  async function infer() {
    if (!aiEnabled || identifying || paused || !active || considered.size >= 200) return
    const labels = [], keys = [], fieldIds = []
    for (const f of rows) {
      if (labels.length >= 60) break
      if (f.k || !f.inferKey || considered.has(f.inferKey) || keys.includes(f.inferKey) || touched.has(f.e)) continue
      if (f.context === '家庭成员') continue
      if (read(f.e) && !f.part && !generic(String(read(f.e)))) continue

      if (f.part) {
        const { clue, index, total, layout } = f.part
        if (clue && !/电话|身份证|地址|证件|家庭|联系人/.test(clue) && ['教育经历', '工作经历', '实习经历', '校园经历', '项目经历', '基本资料', '求职意向'].includes(f.context)) {
          keys.push(f.inferKey)
          fieldIds.push(f.id)
          labels.push({ g: f.context, label: clue, index, total, layout, record: f.n + 1, kind: 'date', noAnswer: true })
        }
        continue
      }

      const rawLabel = f.label.replace(/[*＊]/g, '').trim()
      if (!rawLabel || rawLabel.length > 110 || /密码|验证码|推荐人|证明人|内推|邀请码|银行卡/.test(rawLabel)) continue
      if (/家属|父亲|母亲|亲属/.test(rawLabel) && !/任职|关系|血亲|姻亲|夫妻/.test(rawLabel)) continue

      const noAnswer = repeat.includes(f.context) && !f.standalone && ['教育经历', '实习经历', '工作经历', '项目经历', '校园经历', '获奖经历'].includes(f.context)
      keys.push(f.inferKey)
      fieldIds.push(f.id)
      labels.push({
        g: f.context,
        label: rawLabel,
        record: f.n + 1,
        control: f.e.tagName === 'TEXTAREA' ? 'textarea' : (f.e.type || f.e.getAttribute('role') || 'text'),
        ...(noAnswer ? { noAnswer: true } : {}),
        ...aiHints(f)
      })
    }
    if (!labels.length) return
    keys.forEach(k => considered.add(k))
    const v = version
    identifying = true
    logEvent('AI 正在分析 ' + labels.length + ' 个未识别字段…', 'run')
    report()
    try {
      let inferTo
      const res = await Promise.race([
        call({ op: 'infer', labels }),
        new Promise((_, rej) => { inferTo = setTimeout(() => rej(Error('模型响应超时（超过 60 秒），请检查当前模型额度或切换其他模型')), 60000) })
      ]).finally(() => clearTimeout(inferTo))
      if (v !== version || url !== pageUrl() || paused) return
      const matches = Array.isArray(res) ? res : (Array.isArray(res?.matches) ? res.matches : [])
      const answers = Array.isArray(res?.answers) ? res.answers : []
      for (const { i, g, k } of matches) {
        if (keys[i]) inferred.set(keys[i], { g: g || labels[i].g, k })
      }
      for (const a of answers) {
        if (!fieldIds[a.i] || !a.val || labels[a.i]?.noAnswer) continue
        derived.set(fieldIds[a.i], { val: a.val, reason: a.reason || '' })
        logEvent('AI 推导：' + (labels[a.i]?.label || '') + ' → ' + a.val + (a.reason ? '（' + a.reason + '）' : ''), 'good')
      }
      const total = matches.length + answers.length
      if (answers.length && matches.length) logEvent('AI 完成：映射 ' + matches.length + ' 项，直答推导 ' + answers.length + ' 项', 'good')
      else if (matches.length) logEvent('AI 识别完成，新增匹配 ' + matches.length + ' 项', 'good')
      else if (!total) logEvent('AI 识别完成，暂未发现可匹配或可推导项', 'info')
    } catch (e) {
      if (v === version) {
        aiEnabled = false
        const reason = e?.message || '模型调用失败'
        error = 'AI 补充识别失败：' + reason
        matchNote = 'AI 补充识别未完成（' + reason + '），已保留本地填写结果'
        logEvent('AI 补充识别失败：' + reason, 'warn')
      }
    } finally {
      if (v === version) {
        identifying = false
        run()
        report()
      }
    }
  }

  // ---- Split Date Parts ----
  function unitOf(e) {
    if (!['INPUT', 'SELECT'].includes(e.tagName) || ['date', 'month', 'radio', 'datetime-local'].includes(e.type)) return ''
    if (e.matches?.('.ant-calendar-picker-input') || e.closest?.('.ant-calendar-picker,.ant-picker,.el-date-editor,.t-date-picker,.phoenix-date-picker')) return ''
    // Moka .month-range-select puts [年, 月] pairs inside span > div[class*="item-"] wrappers;
    // detect unit reliably by position even after Moka auto-fills "1" or hides placeholder.
    const mrs = e.closest?.('.month-range-select')
    if (mrs && e.tagName === 'INPUT') {
      const ph = compact(e.placeholder || '')
      if (/^(年|yyyy|year)$/.test(ph)) return '年'
      if (/^(月|mm|month)$/.test(ph)) return '月'
      const item = e.closest('[class*="item-"]')
      if (item && item.parentElement) {
        const siblings = Array.from(item.parentElement.children).filter(c => c.matches('[class*="item-"]'))
        const idx = siblings.indexOf(item)
        if (idx === 0) return '年'
        if (idx === 1) return '月'
      }
    }
    const firstOpt = e.options?.[0]?.text
    for (const x of [e.placeholder, e.getAttribute('aria-label'), firstOpt, e.name, e.id, labelText(e.labels?.[0])]) {
      if (!x || /生日$|年月|月日|yyyy.*mm|year.*month|holiday|today/i.test(x)) continue
      const m = compact(x).match(/(年份?|月份?|日|yyyy|mm|dd|year|month|day)$/)
      if (m) return /^(年|year|yyyy)/.test(m[1]) ? '年' : /^(月|month|mm)/.test(m[1]) ? '月' : '日'
    }
    if (e.tagName === 'SELECT' && Array.from(e.options).filter(o => /^(19|20)\d\d年?$/.test(o.text.trim())).length > 2) return '年'
    return ''
  }

  function dateParts(controls, sections) {
    const result = new Map(), units = controls.map(unitOf)
    for (let i = 0; i < controls.length;) {
      const g = group(sections.get(controls[i]))
      if (!units[i]) { i++; continue }
      let end = i + 1
      while (end < controls.length && units[end] && group(sections.get(controls[end])) === g) end++
      const slots = []
      for (let n = i; n < end; n++) {
        if (n === i || units[n] === '年' || slots.at(-1).some(j => units[n] === units[j])) slots.push([])
        slots.at(-1).push(n)
      }
      const range = g === '教育经历' ? ['入学时间', '毕业时间']
        : ['实习经历', '工作经历', '项目经历', '校园经历'].includes(g) ? ['开始时间', '结束时间'] : null
      slots.forEach((slot, index) => {
        const e = controls[slot[0]]
        const hint = [name(e, sections.get(e)), e.name, e.id, e.getAttribute('aria-label'), labelText(e.labels?.[0])].join(' ')
        let k
        if (range) {
          if (/结束|终止|截止|离职|毕业|end|finish|graduat/i.test(hint)) k = range[1]
          else if (/开始|起始|入职|入学|start|begin|enroll/i.test(hint)) k = range[0]
          else if (slots.length % 2 === 0 && slot.map(j => units[j]).join('') === slots[index ^ 1].map(j => units[j]).join('')) k = range[index % 2]
        } else if (g === '获奖经历') k = '获奖时间'
        else if (g === '技能证书' && !/有效|到期/.test(hint)) k = '取得时间'
        else if (g === '基本资料' && /出生|生日|birth/i.test(hint)) k = '出生日期'
        else if (g === '求职意向' && /到岗|入职/.test(hint)) k = '到岗时间'
        const clue = hint.match(/[\u4e00-\u9fff]{2,16}/)?.[0] || ''
        for (const j of slot) result.set(controls[j], { k, unit: units[j], clue, index, total: slots.length, layout: units.slice(i, end).join('') })
      })
      i = end
    }
    return result
  }

  function partValue(e, value, unit) {
    const m = String(value || '').trim().match(/^(\d{4})(?:[-./年 ]?(\d{1,2})(?:[-./月 ]?(\d{1,2}))?)?[年月日]?$/)
    const part = m?.['年月日'.indexOf(unit) + 1]
    if (!part || Number(part) < 1 || (unit === '月' && +part > 12) || (unit === '日' && +part > 31)) return ''
    if (e.tagName === 'SELECT') {
      const options = Array.from(e.options).filter(o => !o.disabled && Number(o.text.trim().replace(unit, '')) === Number(part))
      if (options.length === 1) return options[0].text.trim()
    }
    if (unit === '年') return part
    if (e.closest?.('.month-range-select,[class*="sd-Select-"]')) return String(Number(part))
    return part.padStart(2, '0')
  }

  // ---- Page Inspection (Phase 1) ----
  function inspect() {
    fields = []; rows = []; todo = []; issues = []
    const counts = {}, sets = new Map()
    scanData = jpPlatform.scan(ctrl, vis)
    const { controls } = scanData
    const semanticSections = experienceSections(controls)
    const sections = new Map(controls.map(e => {
      const nearby = section(e), signal = semanticSections.get(e)
      const inModal = !!e.closest?.('.ant-modal-content,.el-dialog,.t-dialog,.hc-dialog-window,[role=dialog]')
      const fixed = /^(?:请输入)?实习(公司|单位)(名称)?$/.test(e.placeholder || '')
      const title = (fixed || (signal === '实习经历' && /^(?:请输入|请选择)?(?:工作描述|职位|工作职位|开始时间|结束时间)$/.test(e.placeholder || '')))
        ? '实习经历'
        : (inModal && nearby)
          ? nearby
          : scanData.sections.get(e)
            || ((titles.test(nearby) || /证明人|紧急联系人|个人陈述|自我描述|自我评价|其他关键信息/.test(nearby)) ? nearby : (signal || nearby))
      return [e, title]
    }))

    const parts = dateParts(controls, sections)
    const hasIntern = [...sections.values()].some(t => /实习/.test(t))

    for (const e of controls) {
      if (e.matches('[autocomplete=one-time-code]') || e.closest('[class*="--hidden--"]')) continue

      // Skip phone country-code dropdown (+86) when a sibling phone input exists or inside a dedicated country-code selector
      if (e.closest('.cpo-phone-select-inner,.form_item_phone_code')) continue
      const dispHost = e.parentElement?.closest(jpPlatform.hosts) || e.closest(jpPlatform.hosts)
      const dispVal = (e.value || jpPlatform.value(dispHost) || jpPlatform.value(e) || '').trim()
      if ((e.tagName === 'INPUT' || e.matches(jpPlatform.custom)) && (/^(?:中国(?:大陆)?\s*)?\+\d{1,4}(?:\s*中国(?:大陆)?)?$|^中国大陆$/.test(dispVal) || !!e.closest('[class^="code-"],.el-input-group__prepend'))) {
        const w = e.closest(jpPlatform.wrappers)
        if ((w && all('input:not([type=hidden])', w).filter(vis).length > 1) || e.closest('.cpo-phone-select')) continue
      }

      let title = sections.get(e), g = group(title), label = name(e, title)
      if (hasIntern && g === '工作经历' && !profileRows(g, title, hasIntern).length && !e.required && !e.matches('[aria-required=true]') && !scanData.required.has(e) && !/[*＊]/.test(label) && !e.closest('.is-required,.required,.ant-form-item-required,.t-form__item--required')) continue
      if (rich(e) && !desc.some(k => isMatch(label, k)) && !isMatch(label, '自我评价') && !/描述|职责|介绍|评价|动机|经历|为什么/.test(label)) continue

      if (e.type === 'radio') {
        const w = e.closest(jpPlatform.wrappers + ',[role=radiogroup],fieldset')
        label = w?.querySelector(jpPlatform.labelSelectors + ',legend')?.textContent?.trim() || e.name
      }

      if (!label || /验证码|密码|推荐码|邀请码|内推码|内推人|搜索|附件上传|fileMark|priPhotoUrl|captcha|password|otp/i.test(label)) continue
      if (/紧急联系人/.test(title) && !label.includes('紧急')) label = /电话|手机/.test(label) ? '紧急联系电话' : /姓名/.test(label) ? '紧急联系人' : label
      if (/推荐人|担保人|证明人|联系人信息|配偶|父亲|母亲|监护人|推荐关系|介绍人/.test(title) && !title.includes('紧急')) continue
      if (/紧急联系人/.test(label) || label === '紧急联系电话') g = groups[0]

      if (/^(实习经历|工作经历|项目经历|教育经历)$/.test(g) && /^(请选择|请输入)?(开始|结束)时间$/.test(e.placeholder || '')) {
        label = e.placeholder.replace(/^请(选择|输入)/, '')
      }
      const fieldWrap = e.closest(jpPlatform.wrappers)
      if (fieldWrap && /^(实习经历|工作经历|项目经历|教育经历|校园经历)$/.test(g) && /^(起止时间|起止年月|起止日期|就读时间|在校时间|实习时间|工作时间|项目时间|时间)$/.test(semantic(label))) {
        const datePeers = all('input:not([type=hidden],[type=radio],[type=checkbox],[type=file])', fieldWrap).filter(vis)
        if (datePeers.length === 2) {
          const idx = datePeers.indexOf(e)
          if (idx === 0) label = g === '教育经历' ? '入学时间' : '开始时间'
          else if (idx === 1) label = g === '教育经历' ? '毕业时间' : '结束时间'
        }
      }
      if (fieldWrap && g === '基本资料' && (e.closest('.form_item_identification_code') || /^(个人证件|证件|证件信息|证件号码|身份证号)/.test(semantic(label)))) {
        const idPeers = all('input:not([type=hidden],[type=radio],[type=checkbox],[type=file]),' + jpPlatform.custom, fieldWrap).filter(vis)
        if (e.closest('.form_item_identification_code') || (idPeers.length > 1 && (e.matches(jpPlatform.custom) || !!e.closest('.ud__select,.ant-select,.el-select,.t-select,.next-select,.mtd-select')))) {
          label = '证件类型'
        }
      }
      if (g === '基本资料' && /建议(使用|填写).*邮箱/.test(label)) label = '邮箱'

      let k = forms[g].find(x => isMatch(label, x))
      if (!k && semantic(label) === '描述') {
        if (g === '实习经历' || g === '工作经历') k = '工作描述'
        else if (g === '项目经历') k = '项目描述'
        else if (g === '校园经历') k = '活动描述'
      }
      if (!k && g === '实习经历' && /实习公司/.test(e.placeholder || '')) k = '公司名称'
      if (!k && g === '实习经历' && /职位|岗位/.test(e.placeholder || '')) k = '职位名称'
      if (!k && ['实习经历', '工作经历'].includes(g) && /工作描述|实习描述|工作职责/.test(e.placeholder || '')) k = '工作描述'
      if (g === '教育经历' && semantic(label) === '单位名称') k = '学校名称'
      if (g === '家庭成员' && semantic(label) === '单位名称') k = '工作单位'
      const cleanLab = semantic(label)
      if (!k && profile[g]?.[0]) {
        const customKey = Object.keys(profile[g][0]).find(ck => !['__proto__', 'constructor', 'prototype'].includes(ck) && semantic(ck) === cleanLab && profile[g][0][ck])
        if (customKey) k = customKey
      }
      if (!k && (g === '基本资料' || g === '求职意向')) {
        for (const other of ['基本资料', '求职意向']) {
          if (other === g || !profile[other]?.[0]) continue
          const customKey = Object.keys(profile[other][0]).find(ck => !['__proto__', 'constructor', 'prototype'].includes(ck) && semantic(ck) === cleanLab && profile[other][0][ck])
          if (customKey) { g = other; k = customKey; break }
        }
      }
      if (!k && g === '家庭成员' && /^(家属单位|成员工作单位|所在单位|单位|公司)$/.test(label)) k = '工作单位'
      if (!k && g === '家庭成员' && /^(家庭成员姓名|家属姓名)$/.test(label)) k = '姓名'
      if (!k && g === '家庭成员' && /^(家庭成员电话|家属电话)$/.test(label)) k = '手机号'

      // Cross-group fallback for common single-row groups placed inside 基本资料 or 语言能力
      if (!k && g === groups[0]) {
        for (const other of ['求职意向', '个人陈述']) {
          k = forms[other].find(x => isMatch(label, x))
          if (k) { g = other; break }
        }
      }
      if (!k && g === '外语能力') {
        const ck = forms['计算机技能'].find(x => isMatch(label, x))
        if (ck) { g = '计算机技能'; k = ck }
      }
      if (!k && g === '教育经历' && isMatch(label, '语种')) { g = '外语能力'; k = '语种' }
      let basicEduSummary = false
      if (!k && g === groups[0]) {
        const candidates = repeat.filter(other => other !== '家庭成员').flatMap(other => forms[other].filter(x => isMatch(label, x)).map(x => [other, x]))
        if (candidates.length === 1 && !['公司名称', '职位名称', '工作地点', '所属部门', '职务'].includes(candidates[0][1])) {
          ;[g, k] = candidates[0]
          if (g === '教育经历') basicEduSummary = true
        }
      }

      const context = group(title), part = parts.get(e)
      const rule = part ? '' : memoryKey(context, label)
      const inferKey = part
        ? JSON.stringify([context, part.layout, part.index, part.clue])
        : JSON.stringify([context, semantic(label) || label, e.placeholder || '', e.type || e.getAttribute('role') || '', e.options?.length || 0])
      const coreIdentity = g === '基本资料' && ['手机号', '邮箱', '姓名', '身份证号', '出生日期'].includes(k)
      const learned = !coreIdentity && rule && (profile._rules?.[rule] || (!k && jpLearned(profile._rules, context, label, rule)))
      const summary = summaryField(context, label, e, title)

      if (!k && g === context && context !== '家庭成员' && !/亲属|家属|父亲|母亲|联系人|推荐人|证明人/.test(label)) {
        const hints = [e.name, e.id, e.placeholder].filter(Boolean).map(semantic)
        const options = forms[context].filter(x => hints.some(t => isMatch(t, x)) && !/身份证|证件|地址|联系人|电话/.test(x))
        if (options.length === 1) k = options[0]
      }
      if (summary) { g = summary.g; k = summary.k }
      if (part) { g = context; k = part.k }
      const auto = learned || (!k && inferred.get(inferKey))
      const validAuto = auto?.g && (forms[auto.g]?.includes(auto.k) || (profile?.[auto.g]?.[0] && Object.hasOwn(profile[auto.g][0], auto.k)))
      if (validAuto && (!repeat.includes(auto.g) || auto.g === context || auto.g === '计算机技能')) {
        g = auto.g; k = auto.k
      }
      const learnedVal = (!k && learned?.val) ? learned.val : undefined

      const override = mapped.get(e)
      const isBasicEdu = context === '基本资料' && g === '教育经历' && !summary && !override
      const standalone = (!!summary || isBasicEdu) && !override
      if (override) { g = override.g; k = override.k }

      const smartAns = (() => {
        const t = semantic(label)
        const intent = profile?.求职意向?.[0] || {}
        if (/何种途径|招聘渠道|(了解|获知).*(招聘|校招|社招)|信息来源/.test(t)) return '官网'
        if (/夫妻关系|直系血亲|旁系血亲|近姻亲|亲属.*任职|亲友.*任职/.test(t)) return intent.是否有亲属任职 || ''
        if (/接受.*调剂|服从调剂/.test(t)) return intent.是否服从调剂 || ''
        if (/接受基层/.test(t)) return intent.是否接受基层工作 || ''
        if (/是否.*全日制/.test(t)) return profileRows('教育经历', '').some(x => /全日制/.test(x.r.学习形式 || '')) ? '是' : '否'
        if (/辅修|双学位/.test(t)) return profileRows('教育经历', '').some(x => x.r.辅修专业) ? '是' : '否'
        if (/海外教育|海外交换|交换生/.test(t)) return profileRows('教育经历', '').some(x => /是/.test(x.r.是否海外教育 || '')) ? '是' : '否'
        if (/是否获得国家奖学金/.test(t)) return profileRows('获奖经历', '').some(x => /国家奖学金/.test(x.r.奖项名称 || '')) ? '是' : '否'
        if (/教育经历类别/.test(t)) return profileRows('教育经历', '').some(x => /是/.test(x.r.是否海外教育 || '')) ? '' : '国内教育经历'
        if (/是否.*支教|参加过?支教/.test(t)) return profileRows('校园经历', '').some(x => /支教/.test(JSON.stringify(x.r))) ? '是' : '否'
        if (/有无论文|论文或成果/.test(t)) return profileRows('教育经历', '').some(x => x.r.毕业论文) ? '是' : '否'
        return ''
      })()

      if (e.type === 'radio') {
        const wantedVal = (k && !repeat.includes(g) ? profile[g]?.[0]?.[k] : undefined) || smartAns || learnedVal
        const cLabel = choice(e)
        const yesSet = /^(是|接受|愿意|服从|同意|有)(?:[,，、]|$)/, noSet = /^(否|无|不接受|不愿意|没有|不存在|不服从|不调剂)(?:[,，、]|$)/
        const radioMatch = (opt, want) => {
          const a = compact(opt), b = compact(want)
          if (!a || !b) return false
          if (a === b || jobPilotAlias(k, opt, want) || jobPilotAlias(k, e.value, want)) return true
          if (yesSet.test(b) && yesSet.test(a)) return true
          if (noSet.test(b) && noSet.test(a)) return true
          if ((b === '官网' && a.includes('官网')) || (b === '国内教育经历' && a.includes('国内教育经历'))) return true
          return false
        }
        const matchedRadio = wantedVal != null && wantedVal !== '' && radioMatch(cLabel, wantedVal)
        if (!matchedRadio) continue
      }

      if (part) label = g + ' · ' + (k || part.clue || '日期') + ' · ' + part.unit
      const key = (standalone ? '摘要' + semantic(label) : g) + '|' + (k || label) + (part ? part.unit : '')
      let n = counts[key] || 0
      counts[key] = n + 1
      let id = key + '|' + n

      const root = e.closest(area + (scanData.areas ? ',' + scanData.areas : ''))
      const blockWrap = root?.closest?.('[class^="apply-block-"]') || root
      const record = e.closest(jpPlatform.record) || (e.closest('tr')?.querySelectorAll(ctrl).length > 1 ? e.closest('tr') : null)
      if (record && repeat.includes(g) && record.parentElement) {
        const peers = Array.from(record.parentElement.children).filter(s => s.tagName === record.tagName && (s.matches(jpPlatform.record) || s.tagName === 'TR') && s.querySelector(ctrl) && vis(s))
        if (peers.length > 1) { n = peers.indexOf(record); id = key + '|' + n }
      } else if (repeat.includes(g) && e.closest('[class^="apply-block-"]') && !standalone) {
        // On Moka, count repeat rows within the enclosing apply-block so sibling blocks sharing one profile group
        // (e.g. 专业技能 & 计算机技能) or dual fields sharing one key (e.g. 项目描述 + 项目中职责) stay aligned.
        const mokaBlock = e.closest('[class^="apply-block-"]')
        const multiRows = all('[class^="apply-fields-"]', mokaBlock).filter(vis)
        const myRow = e.closest('[class^="apply-fields-"]')
        if (multiRows.length > 1 && myRow) {
          n = multiRows.indexOf(myRow)
          id = key + '|' + title + '|' + n
        } else {
          n = 0
          id = key + '|' + title + '|0'
        }
      }

      const formCell = e.closest('.form-cell')
      const list = profileRows(g, title + ' ' + (root?.querySelector('small,p,.hint')?.textContent || '') + ' ' + (formCell?.querySelector('.tit-wrap,.tit,p')?.textContent || ''), hasIntern)
      let row = override ? { r: profile[g][override.index], i: override.index } : list[n]
      if (!repeat.includes(g)) row = { r: profile[g]?.[0], i: 0 }
      if (repeat.includes(g) && root && !standalone) {
        const setKey = root.closest?.('[class^="apply-block-"]') || root
        if (!sets.has(setKey)) sets.set(setKey, { g, list, count: 0, root: setKey })
        const block = sets.get(setKey)
        block.count = Math.max(block.count, n + 1)
      }
      if (standalone) {
        if (summary) row = summary.row
        else if (isBasicEdu) {
          row = profileRows('教育经历', '').filter(x => degreeRank(x.r.学历) >= 0).sort((a, b) => degreeRank(b.r.学历) - degreeRank(a.r.学历))[0] || profileRows('教育经历', '')[0]
        }
      }
      if (part && repeat.includes(g)) label = label.replace(' · ', ' 第' + (n + 1) + '段 · ')
      const derivedEntry = !k && !learnedVal ? derived.get(id) : undefined
      const derivedVal = derivedEntry?.val || (!k && !learnedVal && smartAns ? smartAns : undefined)

      const f = {
        uid, e, id, label, k, g, n, row, context, rule, inferKey, part, standalone, learnedVal, derivedVal,
        required: scanData.required.has(e) || e.required || e.getAttribute('aria-required') === 'true' || /[*＊]/.test(label) ||
          !!e.closest('.is-required,.ant-form-item-required,.required,.t-form__item--required') ||
          !!e.closest(jpPlatform.wrappers)?.querySelector('.ant-form-item-required,.required,[class*=required-mark],.t-form__label--required,.form-item__required,.icon-cus-bitian')
      }
      rows.push(f)
    }

    const savedSectionText = (el, excludeForms = [], g = '') => {
      const dlg = el.closest?.('.ant-modal-content,.el-dialog,.t-dialog,.hc-dialog-window,[role=dialog]')
      let box = el
      if (dlg && g) {
        const secRe = new RegExp(sectionNames[groups.indexOf(g)] || '', 'i')
        const bgCard = all('.ant-card,section,fieldset,.form-section,.form-cell,.resume-module,.apply-module,[class*="my-resume-"]').find(c => {
          if (dlg.contains(c) || c.contains(dlg)) return false
          const h = c.querySelector('.ant-card-head-title,.rec-profile-block-title,.tit-wrap,.tit,.table-title,h1,h2,h3,h4,legend,[role=heading]')?.textContent?.trim() || ''
          return h && secRe.test(h)
        })
        if (bgCard) box = bgCard
      } else {
        for (let up = 0; up < 5 && box && box.parentElement && box.parentElement !== document.body; up++) {
          const p = box.parentElement
          if (p.matches('section,fieldset,.form-section,.form-cell,[class*="wrapper"],[class*="module"],[class*="content"],main')) { box = p; break }
          box = p
        }
      }
      if (!box) return ''
      const skip = new Set(excludeForms.filter(Boolean))
      const parts = []
      const walk = node => {
        if (!node || skip.has(node) || node.matches?.('form,.ant-form,nav,aside,script,style,.jobpilot-bar,.jobpilot-tip')) return
        if (node.querySelector?.('input:not([type=hidden]),textarea,select')) {
          for (const c of node.children) walk(c)
          return
        }
        if (vis(node)) parts.push(node.textContent || '')
      }
      walk(box)
      return parts.join('\n')
    }

    // Anchor repeated records to existing school/company/person before falling back to order.
    for (const g of repeat) {
      const block = rows.filter(f => f.g === g && !f.standalone && !mapped.has(f.e))
      const anchor = forms[g][0], used = new Set(), order = new Map()
      for (const f of block.filter(f => f.k === anchor && f.e.value)) {
        const val = f.e.tagName === 'SELECT' ? f.e.selectedOptions[0]?.text.trim() : f.e.value.trim()
        let matches = (profile[g] || []).map((r, i) => ({ r, i })).filter(x => x.r[anchor] === val)
        if (matches.length > 1) {
          const disambiguate = { 教育经历: '学历', 实习经历: '职位名称', 工作经历: '职位名称', 外语能力: '考试名称', 家庭成员: '关系' }[g]
          const e2 = block.find(a => a.n === f.n && a.k === disambiguate)?.e
          const hint = e2?.selectedOptions?.[0]?.text?.trim() || e2?.value?.trim()
          if (hint) {
            const subset = matches.filter(x => x.r[disambiguate] === hint || jobPilotAlias(disambiguate, x.r[disambiguate], hint))
            if (subset.length) matches = subset
          }
          if (matches.length > 1 && g === '外语能力') continue
        }
        if (matches.length === 1 && !used.has(matches[0].i)) { order.set(f.n, matches[0]); used.add(matches[0].i) }
        else if (matches.length) order.set(f.n, null)
      }
      // Relay deduplication: skip records already rendered as saved display cards (works across all repeatable groups & modals)
      const dedupKey = anchor === '语种' ? '考试名称' : anchor
      if (block.length && dedupKey) {
        const openForms = block.map(f => f.e.closest('form,.ant-form')).filter(Boolean)
        const savedText = savedSectionText(block[0].e, openForms, g)
        if (savedText) {
          const allRows = (profile[g] || []).map((r, i) => ({ r, i }))
          for (const x of allRows) {
            const av = String(x.r?.[dedupKey] || '').trim()
            if (av.length < 2 || !savedText.includes(av)) continue
            const sameAnchor = allRows.filter(y => String(y.r?.[dedupKey] || '').trim() === av).length > 1
            if (sameAnchor && g === '教育经历') {
              const yr = String(x.r?.入学时间 || '').slice(0, 4)
              const deg = String(x.r?.学历 || '').slice(0, 2)
              if ((yr && savedText.includes(yr)) || (deg && savedText.includes(deg))) used.add(x.i)
            } else {
              used.add(x.i)
            }
          }
        }
      }
      const restTitle = block.length
        ? sections.get(block[0].e) + ' ' + (block[0].e.closest(area)?.querySelector('small,p,.hint')?.textContent || '') + ' ' + (block[0].e.closest('.form-cell')?.querySelector('.tit-wrap,.tit,p')?.textContent || '')
        : ''
      const rest = profileRows(g, restTitle, hasIntern).filter(x => !used.has(x.i))
      for (const f of block) {
        if (!order.has(f.n)) order.set(f.n, rest.shift())
        f.row = order.get(f.n)
      }
    }

    for (const f of rows) {
      const { e, k, g, id, row, label } = f
      if (locked.has(id) || touched.has(e) || (e === document.activeElement && document.hasFocus())) continue
      let val = k ? row?.r?.[k] : (f.learnedVal ?? f.derivedVal)
      if ((val == null || val === '') && k) {
        // Fallback: if built-in field is empty, check if user saved a custom field with the same semantic name in 基本资料/求职意向
        for (const grp of ['基本资料', '求职意向']) {
          const hit = profile?.[grp]?.[0] && Object.entries(profile[grp][0]).find(([ck, cv]) => cv && (ck === k || semantic(ck) === semantic(label)))
          if (hit) { val = hit[1]; break }
        }
        if ((val == null || val === '') && k === '生源地') {
          val = profile?.基本资料?.[0]?.籍贯 || profile?.基本资料?.[0]?.户籍地 || ''
        }
        if ((val == null || val === '') && k === '期望年薪' && profile?.求职意向?.[0]?.期望薪资 && !/月/.test(profile.求职意向[0].期望薪资)) {
          val = profile.求职意向[0].期望薪资
        }
      }
      // If 籍贯/生源地/户籍地 only has a bare province (e.g. "浙江") or bare city (e.g. "杭州"),
      // cross-complement with sibling origin fields so two-box province+city pickers fill both halves.
      if (val && /^(籍贯|生源地|户籍地)$/.test(k)) {
        const b0 = profile?.基本资料?.[0] || {}
        const provRe = /^(北京|天津|上海|重庆|河北|山西|辽宁|吉林|黑龙江|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|海南|四川|贵州|云南|陕西|甘肃|青海|台湾|内蒙古|广西|西藏|宁夏|新疆)(?:省|市|自治区|壮族自治区|回族自治区|维吾尔自治区|特别行政区)?$/
        const s = String(val).trim()
        if (!/[省市区县州盟/-]/.test(s) || provRe.test(s)) {
          const peers = [b0.籍贯, b0.生源地, b0.户籍地].map(x => String(x || '').trim()).filter(x => x && x !== s)
          if (provRe.test(s) && !/^(北京|天津|上海|重庆)/.test(s)) {
            const city = peers.find(x => !provRe.test(x) && x.length <= 8)
            if (city) val = s + '/' + city
          } else if (!provRe.test(s) && s.length <= 8) {
            const prov = peers.find(x => provRe.test(x))
            if (prov) val = prov + '/' + s
          }
        }
      }
      if (!k && /^(应聘职位|应聘岗位|投递岗位|申请职位)$/.test(semantic(label)) && jd) {
        val = jd.match(/(?:^|\n)\s*(?:岗位名称|职位名称|招聘岗位|应聘职位|岗位|职位)\s*[:：]\s*([^\n]{2,48})/u)?.[1]?.trim()
      }
      if (f.part) val = partValue(e, val, f.part.unit)
      if (k === '证件类型' && picker(e) && !val && row?.r?.身份证号) val = '身份证'
      if (k === '证件类型' && !val && row?.r?.身份证号 && e.tagName === 'SELECT') {
        val = Array.from(e.options).find(o => /^(居民)?身份证$/.test(o.text.trim()))?.text.trim()
      }
      if (rich(e) && k && !desc.includes(k) && g !== '个人陈述') continue

      if (desc.includes(k) || g === '个人陈述' || (!k && (rich(e) || e.tagName === 'TEXTAREA') && /如何|为什么|谈谈|动机|自我评价|个人优势|职业规划|应聘理由/.test(label))) {
        if (desc.includes(k) && (!row || !repeat.includes(g))) {
          issues.push({ id, label, why: '请在管理中心补充' + g })
          continue
        }
        const detectLimit = () => {
          if (e.maxLength > 0 && e.maxLength < 100000) return e.maxLength
          const parseText = s => {
            if (!s) return 0
            const m = s.match(/(?:^|\D)\d+\s*\/\s*(\d{2,5})(?:\D|$)/)
              || s.match(/(?:最多|不超过|限|限制|上限|还可输入|≤|<=)\s*(\d{2,5})\s*(?:个?字|字符)?/)
              || s.match(/(\d{2,5})\s*(?:个?字|字符)\s*(?:以内|以下)/)
              || s.match(/\d+\s*[-~～至到]\s*(\d{2,5})\s*(?:个?字|字符)/)
            const n = m ? Number(m[1]) : 0
            return (n >= 20 && n <= 50000) ? n : 0
          }
          const fromHint = parseText(e.placeholder) || parseText(label)
          if (fromHint) return fromHint
          const wrap = e.closest(jpPlatform.wrappers) || e.parentElement
          if (wrap) {
            const counter = Array.from(wrap.querySelectorAll('span,div,p,small')).find(el => {
              const t = el.textContent?.trim() || ''
              return t.length <= 24 && /\d+\s*\/\s*\d{2,5}|(?:最多|不超过|以内|还可输入)\s*\d{2,5}/.test(t)
            })
            if (counter) { const n = parseText(counter.textContent.trim()); if (n) return n }
          }
          return 0
        }
        const field = {
          id,
          label: desc.includes(k) ? g + ' ' + (row.i + 1) + ' · ' + label : label,
          ref: g + (repeat.includes(g) ? row?.i ?? '缺失' : 0),
          limit: detectLimit(),
          auto: desc.includes(k)
        }
        fields.push(field)
        const x = items.find(v => v.id === id && v.ref === field.ref)
        if (x && (x.auto || x.ok)) {
          val = x.text
        } else {
          if (x) issues.push({ id, label, why: '定制稿待确认' })
          if (!field.auto || !val || g !== f.context || !forms[g].includes(k) || (read(e) && read(e) !== val) || (field.limit && val.length > field.limit)) {
            if (!x && !read(e)) issues.push({ id, label, why: field.auto ? '暂无可填描述或超出字数' : '待生成或填写' })
            continue
          }
        }
      }

      if (val == null || val === '') {
        if (!read(e) || generic(String(read(e))) || (e.tagName === 'SELECT' && generic(e.selectedOptions[0]?.text))) {
          issues.push({ id, label, why: k ? '资料缺失' : '未识别' })
        }
        continue
      }
      const rangeEnd = (e.closest?.('.next-range-picker-trigger') && (k === '入学时间' || k === '开始时间'))
        ? (row?.r?.[g === '教育经历' ? '毕业时间' : '结束时间'] || '')
        : ''
      todo.push({ ...f, val, ...(rangeEnd ? { rangeEnd } : {}) })
    }
    return sets
  }

  // ---- Execution & Verification ----
  const selectWait = new WeakMap()
  let failedEls = new WeakSet()
  function failure(f, why) { attempts.set(f.id, { e: f.e, why, label: f.label }); if (f.e) failedEls.add(f.e) }

  const { choose, picker, pendingPickers } = jobPilotWidgets({
    all, vis, compact, set,
    live: f => active && !paused && f.uid === uid && pageUrl() === url && f.e.isConnected && !touched.has(f.e) && !locked.has(f.id) && rows.some(r => r.id === f.id && r.e === f.e),
    finish(f, current, written) {
      if (first === null) first = Math.round(performance.now() - start)
      attempts.set(f.id, { e: f.e, want: current(), label: f.label, current, written })
      const override = mapped.get(f.e)
      if (f.rule && override && override.k === f.k && override.g === f.g) {
        const target = { g: f.g, k: f.k }
        call({ op: 'learn', key: f.rule, target }).then(() => { if (profile?._rules) profile._rules[f.rule] = target }).catch(() => {})
      }
    },
    fail: failure,
    report: () => { if (active && !paused) { verify(); report(); deferChecks() } }
  })

  function write(f) {
    const { id, e, val } = f, old = attempts.get(id)
    if (old?.why || failedEls.has(e) || old?.e === e || !e.isConnected || (e === document.activeElement && document.hasFocus()) || touched.has(e)) return
    if (picker(e) && !rich(e)) {
      if (f.k || f.part || f.learnedVal || f.derivedVal) choose(f)
      else failure(f, '未识别的下拉选项')
      return
    }
    if (e.matches('[role=combobox],[aria-autocomplete=list]') && e.tagName !== 'SELECT') {
      failure(f, '请手动确认搜索选项')
      return
    }
    const want = e.type === 'radio' ? true : normalized(e, val, f.k)
    if (want === null && e.tagName === 'SELECT' && e.options.length <= 1) {
      if (!selectWait.has(e)) {
        selectWait.set(e, performance.now())
        setTimeout(() => { if (e.isConnected && active && !paused) run() }, 2600)
      }
      if (performance.now() - selectWait.get(e) < 2500) {
        issues.push({ id, label: f.label, why: '选项加载中' })
        return
      }
    }
    if (want === null || (e.maxLength > 0 && String(want).length > e.maxLength)) {
      failure(f, '选项、日期或长度不匹配')
      return
    }
    const before = read(e)
    const hasErr = !!e.closest('.is-error,.ant-form-item-has-error,.has-error,.t-is-error,.form-item--error')
    if (before !== want || hasErr) {
      if (!changed.has(e)) changed.set(e, { before, id })
      try { set(e, want) } catch { failure(f, '控件拒绝写入'); return }
      changed.get(e).after = want
    }
    const asyncRadio = e.type === 'radio' && !!e.closest('.t-radio,.el-radio,.ant-radio-wrapper')
    if ((!asyncRadio && read(e) !== want) || (e.validity && !e.validity.valid)) {
      failure(f, '网页校验失败')
      return
    }
    if (first === null) first = Math.round(performance.now() - start)
    attempts.set(id, { e, want, label: f.label, written: before !== want })
  }

  function verify() {
    for (const [id, a] of attempts) {
      if (a.why || locked.has(id)) continue
      if (
        !a.e.isConnected ||
        a.e.closest('.is-error,.ant-form-item-has-error,.has-error,.t-is-error,[aria-invalid=true]') ||
        (a.current ? a.current() : read(a.e)) !== a.want ||
        a.e.getAttribute('aria-invalid') === 'true' ||
        (a.e.validity && !a.e.validity.valid)
      ) {
        a.why = '未保留或校验失败'
      }
    }
    issues = issues.filter(x => x.why !== '与本人资料不一致')
    for (const f of rows) {
      if (f.g !== groups[0] || !['手机号', '邮箱'].includes(f.k) || !profile?.基本资料[0]?.[f.k]) continue
      const normPhone = v => { const s = String(v ?? ''); return f.k === '手机号' ? s.replace(/[\s-]/g, '').replace(/^\+86/, '') : s.trim() }
      if (normPhone(read(f.e)) !== normPhone(profile.基本资料[0][f.k])) {
        if (!issues.some(x => x.id === f.id)) issues.push({ id: f.id, label: f.label, why: '与本人资料不一致' })
      }
    }
  }

  const requested = new Map(), openedEdits = new WeakSet()
  function add(sets) {
    if (rows.some(f => pendingPickers.has(f.e))) return false
    // Never click additional "添加/编辑" buttons while a form modal is already open (prevents stacked modals on bank/AntD/HCM sites)
    if (all('.ant-modal-content,.el-dialog,.t-dialog,.hc-dialog-window,[role=dialog]').some(m => vis(m) && m.querySelector('input,textarea,select'))) return false
    // Auto-open view-mode resume sections (e.g. PDD 基本信息 with an "编辑" button hiding .ant-form-item rows)
    for (const b of all('button,[role=button],a,span,div')) {
      if (openedEdits.has(b) || b.querySelector('input,textarea,select,div')) continue
      if (b.textContent.replace(/\s/g, '') !== '编辑') continue
      const btn = b.closest('button,[role=button],a') || b
      if (openedEdits.has(btn) || !vis(btn) || btn.disabled || btn.getAttribute('aria-disabled') === 'true') continue
      let sec = btn.parentElement, hiddenCount = 0
      for (let up = 0; up < 5 && sec && sec !== document.body; up++, sec = sec.parentElement) {
        hiddenCount = all('.ant-form-item,.el-form-item,.t-form__item', sec).filter(el => !vis(el)).length
        if (hiddenCount >= 2) break
      }
      if (hiddenCount >= 2) {
        openedEdits.add(b)
        openedEdits.add(btn)
        btn.click()
        schedule(450)
        return true
      }
    }
    // Also auto-check recruiting channel checkboxes ("官网") if none selected yet
    for (const wrap of all(jpPlatform.wrappers)) {
      const lab = wrap.querySelector(jpPlatform.labelSelectors)?.textContent || ''
      if (!/何种途径|招聘渠道|了解.*招聘|信息来源/.test(lab)) continue
      const cbs = all('input[type=checkbox]', wrap).filter(c => vis(c.closest('label,.ant-checkbox-wrapper,.el-checkbox,.t-checkbox') || c))
      if (!cbs.length || cbs.some(c => c.checked)) continue
      const hit = cbs.find(c => /官网/.test((c.closest('label,.ant-checkbox-wrapper,.el-checkbox,.t-checkbox') || c.parentElement)?.textContent || ''))
      if (hit && !touched.has(hit)) {
        touched.add(hit)
        hit.click()
      }
    }
    const hasInternPage = all('.tit-wrap,.tit,.applyFormModuleWrapper-text,h1,h2,h3,h4,legend').some(h => /实习经历|实习经验/.test(h.textContent || ''))
    // Auto-uncheck "没有实习经历" / "无实习经历" toggles when the user's profile actually has entries for that section
    for (const cb of all('input[type=checkbox]:checked')) {
      if (openedEdits.has(cb) || touched.has(cb)) continue
      const cbWrap = cb.closest('label,.ud__checkbox__wrapper,.ant-checkbox-wrapper,.el-checkbox,.t-checkbox') || cb.parentElement
      if (!cbWrap || !vis(cbWrap)) continue
      const cbTxt = cbWrap.textContent.replace(/\s+/g, '')
      const m = cbTxt.match(/^(?:无|没有)(实习经历|工作经历|项目经历|教育经历|校园经历|获奖经历|语言能力)$/)
      if (!m) continue
      const g = groups.find((gr, idx) => new RegExp(sectionNames[idx], 'i').test(m[1]))
      if (!g || !profileRows(g, m[1], hasInternPage).length) continue
      openedEdits.add(cb)
      touched.add(cb)
      cb.click()
      schedule(450)
      return true
    }
    const addVerbRe = /^(?:[+＋]\s*)?(?:继续)?(?:添加|新增|增加)/
    const addDenyRe = /上传|附件|简历|照片|文件|图片|链接|作品|删除|移除|取消|清空|导入|复制|预览|提交|保存|登录|注册|搜索|标签|技能标签/
    const buttons = all('button,[role=button],a,span,div').filter(b => {
      if (b.querySelector('input,textarea,select,form,table')) return false
      const childDivs = b.querySelectorAll('div')
      if (childDivs.length > 2) return false
      // Prefer the innermost element that holds the full add-button text (avoid matching both outer wrapper and inner span)
      const btnTxt = b.textContent.replace(/\s/g, '').replace(/[（(][^）)]*[）)]/g, '')
      if (btnTxt.length < 2 || btnTxt.length > 18 || !addVerbRe.test(btnTxt) || addDenyRe.test(btnTxt)) return false
      if (Array.from(b.children).some(c => c.textContent.replace(/\s/g, '').replace(/[（(][^）)]*[）)]/g, '') === btnTxt)) return false
      return true
    })
    const matchGroup = s => groups.find((gr, idx) => new RegExp(sectionNames[idx], 'i').test(s || ''))
    const resolveAddSection = button => {
      const btnRaw = button.textContent.trim()
      const knownContainer = button.closest('section,fieldset,.ant-card,.form-section,.form-cell,.table-list,[class^="apply-block-"],[class*="my-resume-"],.resume-module,.apply-module,[class*="applyFormModuleWrapper"],[class*="FormCard--formCard--"],.model_form,.model_edit')
      const directG = matchGroup(btnRaw)
      if (directG && repeat.includes(directG)) {
        const c = knownContainer || button.parentElement
        const h = c?.querySelector('.tit-wrap,.tit,.table-title,.ant-card-head-title,.rec-profile-block-title,.applyFormModuleWrapper-text,[class*="FormCard--formCardTitle"],.model_title,h1,h2,h3,h4,legend,[role=heading],.section-title,.module-title')?.textContent?.trim() || ''
        return { g: directG, container: c, secHead: h }
      }
      if (knownContainer) {
        const h = knownContainer.querySelector('.tit-wrap,.tit,.table-title,.ant-card-head-title,.rec-profile-block-title,.applyFormModuleWrapper-text,[class*="FormCard--formCardTitle"],.model_title,h1,h2,h3,h4,legend,[role=heading],.section-title,.module-title')?.textContent?.trim() || ''
        const kg = matchGroup(h)
        if (kg && repeat.includes(kg)) return { g: kg, container: knownContainer, secHead: h }
      }
      // Universal ancestor climb: walk up from bare "+ 添加" until we find the nearest container holding exactly ONE repeatable section heading
      const headingCand = el => {
        if (!vis(el) || button.contains(el) || el.contains(button) || el.closest('input,textarea,select,button,a')) return ''
        if (el.childElementCount > 2 || el.querySelector('input,textarea,select,form')) return ''
        const t = el.textContent.replace(/\s|[*＊]/g, '').replace(/[（(][^）)]*[）)]/g, '')
        if (t.length < 2 || t.length > 16) return ''
        return t
      }
      for (let cur = button.parentElement, up = 0; cur && cur !== document.body && up < 7; up++, cur = cur.parentElement) {
        const found = new Map()
        for (const el of cur.querySelectorAll('h1,h2,h3,h4,h5,h6,legend,[role=heading],p,span,div,label,strong,b')) {
          const t = headingCand(el)
          if (!t) continue
          const g = matchGroup(t)
          if (g && repeat.includes(g) && (titles.test(t) || /^(教育经历|教育背景|实习经历|社会实践经历|工作经历|项目经历|项目经验|校园经历|学生干部任职情况|获奖经历|奖励情况|荣誉|荣誉奖励|奖项|竞赛|证书|技能证书|技能及证书|语言能力|语言水平|语言\/证书\/技能|外语能力|家庭成员|亲属关系)$/.test(t))) {
            if (!found.has(g)) found.set(g, t)
          }
        }
        if (found.size === 1) {
          const [[g, secHead]] = found.entries()
          return { g, container: cur, secHead }
        }
        if (found.size > 1) break // Climbed too high (reached parent holding multiple sections)
      }
      return null
    }
    for (const b of buttons) {
      const button = b.closest('button,[role=button],a,.list_add') || b
      if (!vis(button) || button.disabled || button.getAttribute('aria-disabled') === 'true' || button.matches('button[type=submit],a[href]:not([href="#"])') || (button.type === 'submit' && button.form)) continue
      const btnRaw = button.textContent.trim()
      const resolved = resolveAddSection(button)
      if (!resolved) continue
      const { g, container, secHead } = resolved
      const secHint = (container?.querySelector('.tit-wrap,.tit,small,p,.hint')?.textContent || '') + ' ' + btnRaw
      const pList = profileRows(g, secHint, hasInternPage)
      if (/其他外语/.test(btnRaw + secHead) && !pList.some(x => x.r.语种 && !/英语/i.test(x.r.语种))) continue
      const total = pList.length
      const anchorKey = forms[g]?.[0]
      let savedCount = 0
      if (anchorKey && anchorKey !== '语种' && container) {
        const secText = Array.from(container.children).filter(c => vis(c) && !c.querySelector('input:not([type=hidden]),textarea,select')).map(c => c.textContent || '').join('\n')
        if (secText) savedCount = pList.filter(x => { const av = String(x.r?.[anchorKey] || '').trim(); return av.length >= 2 && secText.includes(av) }).length
      }
      const count = new Set(rows.filter(f => f.g === g && !f.standalone && f.k).map(f => f.n)).size + savedCount
      if (!total || count >= total || (requested.has(g) && requested.get(g) >= count)) continue
      if (all('input[type=checkbox]:checked', container).some(c => labelText(c.labels?.[0]).includes('无' + g))) continue
      requested.set(g, count)
      button.click()
      schedule(450)
      return true
    }
    for (const { g, list, count, root } of sets.values()) {
      const scopeRoot = root.closest?.('[class^="apply-block-"],[class*="applyFormModuleWrapper"],section,fieldset,.resume-module,.apply-module') || root
      const blockCount = all('[class^="apply-fields-"]', scopeRoot).filter(vis).length || count
      if (!blockCount || blockCount >= list.length || (requested.has(scopeRoot) && requested.get(scopeRoot) >= blockCount)) continue
      const btn = all('button,[role=button]', scopeRoot).find(b =>
        vis(b) && !b.disabled && b.type !== 'submit' &&
        /^(添加|新增|增加)(一条|一段)?$/.test(b.textContent.trim().replace(/^[+＋]\s*/, '').replace(g, ''))
      )
      if (btn && additions.get(scopeRoot) !== blockCount) {
        additions.set(scopeRoot, blockCount)
        requested.set(scopeRoot, blockCount)
        btn.click()
        schedule(450)
        return true
      }
    }
    return false
  }

  function failed() {
    return Array.from(attempts, ([id, a]) => ({ id, label: a.label, why: a.why })).filter(x => x.why)
  }

  function scanAttachments() {
    const out = [], seen = new Set()
    for (const inp of all('input[type=file]')) {
      const wrap = inp.closest(jpPlatform.wrappers) || inp.closest('.file-uploader__wrapper,.el-upload,.ant-upload,.t-upload') || inp.parentElement
      if (!wrap || seen.has(wrap) || !vis(wrap)) continue
      seen.add(wrap)
      const hasFile = (inp.files && inp.files.length > 0) ||
        !!wrap.querySelector('.file-uploader__list-view > *,.el-upload-list__item,.ant-upload-list-item,.t-upload__card-item,.t-upload__single-name,[class*="file-item"]')
      if (hasFile) continue
      const labNode = wrap.querySelector(jpPlatform.labelSelectors) || wrap.previousElementSibling
      let label = (labNode?.textContent || inp.getAttribute('aria-label') || '').replace(/[*＊\s]+/g, ' ').trim()
      if (!label || /^(上传文件|上传|选择文件|附件)$/.test(label)) {
        const up = wrap.parentElement?.closest(jpPlatform.wrappers)
        const upLab = up?.querySelector(jpPlatform.labelSelectors)?.textContent?.replace(/[*＊\s]+/g, ' ').trim()
        if (upLab) label = upLab
      }
      if (!label) label = '未命名附件'
      label = label.slice(0, 48)
      const required = !!(
        inp.required || inp.getAttribute('aria-required') === 'true' ||
        /必填/.test(wrap.textContent || '') ||
        wrap.matches('.is-required,.ant-form-item-required,.t-form__item--required') ||
        wrap.querySelector('.form-item__required,.icon-cus-bitian,.ant-form-item-required,.t-form__label--required,.required')
      )
      const accept = (inp.getAttribute('accept') || '').replace(/\./g, '').replace(/image\//g, '').replace(/application\//g, '').split(',').map(s => s.trim().toUpperCase()).filter(Boolean).slice(0, 4).join('/')
      const hint = /简历/.test(label) ? '准备 PDF/DOCX 简历' + (accept ? '（' + accept + '）' : '')
        : /照片|头像|证件照/.test(label) ? '准备一寸/证件照片' + (accept ? '（' + accept + '）' : '')
        : /成绩单/.test(label) ? '准备成绩单电子版' + (accept ? '（' + accept + '）' : '')
        : /学位|学历|毕业|学信网/.test(label) ? '准备学历/学位或学籍证明' + (accept ? '（' + accept + '）' : '')
        : /证书|资格|CPA|英语|四级|六级|雅思|托福/i.test(label) ? '准备相关证书扫描件/照片' + (accept ? '（' + accept + '）' : '')
        : (accept ? '支持格式：' + accept : '请点击定位后手动选择文件')
      out.push({ id: 'att-' + out.length, label, required, hint, el: wrap })
    }
    return out
  }
  let attachments = []
  function info() {
    const fail = failed()
    const list = [...fail, ...issues.filter(i => !fail.some(x => x.id === i.id))]
    for (const f of rows) {
      if (list.some(x => x.id === f.id) || attempts.has(f.id)) continue
      if (f.required && (!read(f.e) || generic(String(read(f.e))))) list.push({ id: f.id, label: f.label, why: '必填项仍为空' })
    }
    const reqSet = new Set(rows.filter(f => f.required).map(f => f.id))
    for (const issue of list) {
      issue.required = reqSet.has(issue.id) || issue.why === '与本人资料不一致' || rows.some(f => f.id === issue.id && f.g === '基本资料' && ['手机号', '邮箱'].includes(f.k))
    }
    attachments = scanAttachments()
    const drafts = items.filter(x => fields.some(f => f.id === x.id && f.ref === x.ref)).map(x => {
      const f = rows.find(r => r.id === x.id), a = attempts.get(x.id)
      const status = !f ? '未找到对应栏位'
        : a?.why ? '写入失败'
          : (a?.e === f.e && f.e.isConnected && read(f.e) === x.text) ? '已写入网页'
            : touched.has(f.e) ? '已手动修改'
              : (x.auto || x.ok) ? '尚未写入' : '待确认'
      return { ...x, status }
    })
    return {
      platform: scanData?.platform || '通用',
      scanned: rows.length || all(ctrl + ',' + jpPlatform.custom).filter(vis).length,
      picking: rows.some(f => pendingPickers.has(f.e)),
      identifying, matchNote, uid, scope,
      url: location.origin + location.pathname,
      title: document.title.slice(0, 75),
      active, paused, busy, error, version, ms, first,
      written: [...attempts.values()].filter(a => !a.why && a.written).length,
      success: attempts.size - fail.length,
      failed: fail.length,
      list, fields,
      attachments: attachments.map(({ id, label, required, hint }) => ({ id, label, required, hint })),
      question: drafts.length ? question : '',
      jd, items: drafts, saved, learnedCount, learnedRecent: learnedRecent.slice(-5), activity: activity.slice(0, 12),
      state: error ? '需要处理' : paused ? '已暂停' : busy ? '生成中' : !active ? '就绪' : identifying ? 'AI 规划中' : rows.some(f => pendingPickers.has(f.e)) ? '选择中' : list.length ? '未填或异常 ' + list.length : '本页已处理'
    }
  }

  let last = ''
  const savedRoots = new WeakSet()
  function saveSections() {
    if (!active || paused || busy || identifying || rows.some(f => pendingPickers.has(f.e)) || pageUrl() !== url) return
    verify()
    for (const b of all('button[type=button]')) {
      const root = b.closest('fieldset,section')
      if (!root || savedRoots.has(root) || !vis(b) || b.disabled || !/^保存(本栏|此段|该条|教育经历|实习经历|项目经历|家庭成员)$/.test(b.textContent.trim())) continue
      const inside = rows.filter(f => root.contains(f.e))
      if (!inside.length || !inside.some(f => changed.has(f.e)) || inside.some(f => !attempts.has(f.id) || attempts.get(f.id).why || issues.some(x => x.id === f.id)) || root.querySelector(':invalid')) continue
      savedRoots.add(root)
      saved++
      b.click()
    }
    report()
  }

  let saveTimer, checkTimer, lastAutoLog = ''
  function autoArchive(state) {
    const written = [...attempts.values()].filter(a => !a.why && a.written).length
    if (!written && state !== '已投递') return
    const snap = {
      uid,
      title: document.title.slice(0, 75),
      url: location.origin + location.pathname,
      jd,
      items: fields.map(f => ({ ...f, text: read(rows.find(r => r.id === f.id)?.e || {}) || '' })).filter(x => x.text),
      state,
      time: Date.now()
    }
    const sig = state + '|' + snap.url + '|' + snap.title + '|' + snap.jd.length + '|' + snap.items.length
    if (sig === lastAutoLog) return
    lastAutoLog = sig
    call({ op: 'autoArchive', value: snap }).catch(() => {})
  }
  function deferChecks() {
    clearTimeout(saveTimer)
    clearTimeout(checkTimer)
    saveTimer = setTimeout(saveSections, 650)
    checkTimer = setTimeout(() => {
      if (!active || paused || url !== pageUrl()) return
      verify()
      // Automatic 1-pass self-retry ONLY for transient re-render/interruption failures (not missing dropdown options)
      const failNow = failed().filter(x => /未保留|未确认选中|操作失败/.test(x.why || ''))
      if (!autoRetried && failNow.length && !busy && !identifying && !rows.some(f => pendingPickers.has(f.e))) {
        autoRetried = true
        failedEls = new WeakSet()
        for (const x of failNow) if (!locked.has(x.id)) attempts.delete(x.id)
        logEvent('检测到 ' + failNow.length + ' 项受页面刷新影响，正在自动补填…', 'run')
        run()
        return
      }
      report()
      autoArchive('待提交')
    }, 1650)
  }

  function report() {
    const data = info(), key = JSON.stringify(data)
    if (last === key) return
    last = key
    call({ op: 'status', info: data, since }).catch(() => {})
    const running = active && !paused && (busy || identifying || data.picking)
    const statusText = error ? '出错了'
      : paused ? '已暂停'
      : !active ? '准备就绪'
      : busy ? 'AI 定制中…'
      : identifying ? 'AI 规划中…'
      : data.picking ? '选择选项中…'
      : data.list.length ? '已填 ' + data.written + ' · 待 ' + data.list.length
      : '已填 ' + data.written + ' 项'
    const stateCls = error ? 'err'
      : running ? 'running'
      : (active && !paused && !data.list.length) ? 'done'
      : (active && !paused && data.list.length) ? 'warn'
      : ''
    badge.title = 'JobPilot · 点击打开侧边栏（' + statusText + '）· 可上下拖动'
    badge.className = 'fab' + (stateCls ? ' ' + stateCls : '')
  }

  function run() {
    if (!active || paused || pageUrl() !== url) return
    const sets = inspect()
    const visibleIds = new Set(rows.map(f => f.id))
    for (const id of attempts.keys()) if (!visibleIds.has(id)) attempts.delete(id)
    // Expand/add repeatable cards BEFORE queuing async dropdown/date pickers so adding cards never interrupts open popups.
    const added = add(sets)
    for (const f of todo) if (!picker(f.e) || rich(f.e)) write(f)
    if (!added) {
      for (const f of todo) if (picker(f.e) && !rich(f.e)) write(f)
    }
    verify()
    ms = Math.round(performance.now() - start)
    report()
    if (customizing && !inFlight) queueDrafts()
    if (aiEnabled && !identifying && rows.some(f => !f.k && f.inferKey && !considered.has(f.inferKey))) {
      clearTimeout(inferLater)
      inferLater = setTimeout(infer, 180)
    }
    deferChecks()
  }

  function schedule(msDelay = 90) {
    if (!active || paused) return
    clearTimeout(timer)
    timer = setTimeout(run, msDelay)
  }

  async function begin(manual) {
    if (!scope) await detect()
    if (!scope) throw Error('未发现网申页面')
    start = performance.now()
    profile = await call({ op: 'profile', scope, manual })
    if (!profile) return
    error = ''
    active = true
    paused = false
    first = null
    logEvent('开始扫描并填写当前页面…', 'run')
    run()
    setTimeout(run, 350)
  }

  // ---- JD Tailoring Queue (Phase 3) ----
  let customizing = false, inFlight = false, draftTimer, draftWatchdog
  const dispatched = new Set()
  const binding = f => JSON.stringify([f.id, f.ref])

  function queueDrafts() {
    if (!customizing || inFlight || paused || !active || !jd) return
    const next = () => fields.filter(f => !dispatched.has(binding(f)) && rows.some(r => r.id === f.id && r.e.isConnected && !touched.has(r.e)))
    if (!next().length) {
      if (!fields.length && !dispatched.size && !matchNote) matchNote = '本页没有可定制的输入框，已跳过文案生成。'
      return
    }
    if (draftTimer) return
    busy = true
    const v = version
    // Wait briefly so auto-clicked "+ 添加" experience blocks finish mounting and batch into ONE AI call
    const delay = dispatched.size ? 650 : 1500
    draftTimer = setTimeout(() => {
      draftTimer = null
      if (v !== version || !active || paused || pageUrl() !== url) {
        if (v === version) { busy = false; report() }
        return
      }
      const targets = next()
      if (!targets.length) { busy = false; report(); return }
      targets.forEach(f => dispatched.add(binding(f)))
      if (matchNote.startsWith('本页没有')) matchNote = ''
      inFlight = true
      clearTimeout(draftWatchdog)
      draftWatchdog = setTimeout(() => {
        if (v === version && inFlight) {
          busy = false; inFlight = false
          error = 'AI 定制响应超时，请点「按当前 JD 开始填写」重试，或切换更快的模型'
          logEvent('AI 定制超时，已自动停止等待', 'warn')
          report()
        }
      }, 120000)
      logEvent('正在调用 AI 定制 ' + targets.length + ' 项经历/开放题…', 'run')
      report()
      call({ op: 'generate', version: v, jd, fields: targets }).catch(() => {
        clearTimeout(draftWatchdog)
        if (v === version) { busy = false; inFlight = false; error = '生成中断'; logEvent('AI 定制生成中断', 'warn'); report() }
      })
    }, delay)
  }

  function generate(text) {
    if (!text.trim()) throw Error('请粘贴岗位要求')
    clearTimeout(draftTimer)
    clearTimeout(draftWatchdog)
    draftTimer = null
    dispatched.clear()
    inFlight = false
    busy = false
    customizing = true
    jd = text
    version++
    items = []
    question = ''
    error = ''
    identifying = false
    matchNote = ''
    // Run JD tailoring FIRST (do not block behind infer() on optional unknown fields)
    queueDrafts()
    if (!busy) startMatching()
    report()
  }

  function reset() {
    clearTimeout(draftTimer)
    clearTimeout(draftWatchdog)
    draftTimer = null
    dispatched.clear()
    customizing = false
    inFlight = false
    requested.clear()
    inferred.clear()
    derived.clear()
    considered.clear()
    aiEnabled = false
    clearTimeout(inferLater)
    identifying = false
    matchNote = ''
    active = false
    paused = false
    autoRetried = false
    version++
    busy = false
    error = ''
    items = []
    question = ''
    issues = []
    fields = []
    rows = []
    attempts.clear()
    failedEls = new WeakSet()
    locked.clear()
    changed.clear()
    mapped.clear()
  }

  // ---- Command Handler ----
  async function command(m) {
    if (m.version != null && m.version !== version) return
    if (m.op === 'theme') { syncDockTheme(m.theme); return }
    if (m.op === 'snapshot') {
      return { ...info(), items: fields.map(f => ({ ...f, text: read(rows.find(r => r.id === f.id)?.e || {}) || '' })).filter(x => x.text) }
    }
    switch (m.op) {
      case 'start':
        paused = false
        error = ''
        matchNote = ''
        autoRetried = false
        failedEls = new WeakSet()
        start = performance.now()
        first = null
        if (!active) await begin(true)
        else {
          profile = await call({ op: 'profile', manual: true, scope })
          for (const [id, a] of attempts) if (!a.why) attempts.delete(id)
          run()
        }
        if (!identifying && !busy) startMatching()
        break
      case 'pause':
        paused = !paused
        if (!paused) run()
        break
      case 'retry':
        error = ''
        profile = await call({ op: 'profile', manual: true, scope })
        requested.clear()
        failedEls = new WeakSet()
        for (const x of failed()) if (!locked.has(x.id)) attempts.delete(x.id)
        start = performance.now()
        run()
        break
      case 'resumeRetry':
        paused = false
        error = ''
        matchNote = ''
        identifying = false
        failedEls = new WeakSet()
        requested.clear()
        for (const x of failed()) if (!locked.has(x.id)) attempts.delete(x.id)
        considered.clear()
        profile = await call({ op: 'profile', manual: true, scope })
        start = performance.now()
        if (!active) await begin(true)
        else run()
        if (m.jd && m.jd.trim() && (!items.length || items.some(it => it.status === '写入失败'))) {
          generate(m.jd)
        } else {
          startMatching()
        }
        logEvent('继续重试剩余项与 AI 定制…', 'run')
        break
      case 'skipInfer':
        version++
        identifying = false
        aiEnabled = false
        matchNote = '已跳过 AI 补充识别，保留本地填写结果'
        logEvent('已手动跳过 AI 补充识别', 'info')
        break
      case 'undo':
        paused = true
        for (const [e, a] of changed) if (e.isConnected && !touched.has(e) && read(e) === a.after && e.type !== 'radio') set(e, a.before)
        changed.clear()
        attempts.clear()
        break
      case 'generateNow':
        if (!m.jd.trim()) throw Error('请粘贴岗位要求')
        if (m.uid && m.uid !== uid) throw Error('页面已切换，请重新粘贴')
        paused = false
        jd = m.jd
        if (!active) await begin(true)
        else {
          profile = await call({ op: 'profile', manual: true, scope })
          run()
        }
        if (pageUrl() !== url || (m.uid && m.uid !== uid)) return
        generate(m.jd)
        break
      case 'draft':
        clearTimeout(draftWatchdog)
        inFlight = false
        busy = false
        for (const x of m.items) {
          if (!dispatched.has(binding(x)) && customizing) continue
          items = items.filter(old => binding(old) !== binding(x))
          items.push(x)
          attempts.delete(x.id)
        }
        question = m.question || question
        logEvent('AI 定制完成，返回 ' + m.items.length + ' 项文案', 'good')
        run()
        if (!busy && !inFlight) startMatching()
        break
      case 'error':
        clearTimeout(draftWatchdog)
        busy = false
        inFlight = false
        error = m.error
        logEvent('AI 定制失败：' + m.error, 'warn')
        report()
        break
      case 'apply': {
        const x = items.find(v => v.id === m.id)
        if (!x || !fields.some(f => binding(f) === binding(x))) throw Error('网页栏目已变化，请检查对应栏位')
        x.text = m.text
        x.ok = true
        attempts.delete(x.id)
        run()
        break
      }
      case 'locate': {
        const f = rows.find(r => r.id === m.id)
        if (f) {
          f.e.scrollIntoView({ block: 'center' })
          f.e.focus()
          f.e.animate([{ outline: '3px solid #ff9800' }, { outline: '3px solid transparent' }], 2000)
        }
        break
      }
      case 'locateAttach': {
        const a = attachments.find(x => x.id === m.id)
        if (a?.el) {
          a.el.scrollIntoView({ block: 'center' })
          a.el.animate([{ outline: '3px solid #d97706' }, { outline: '3px solid transparent' }], 2200)
        }
        break
      }
      case 'map': {
        profile = await call({ op: 'profile', manual: true, scope })
        const f = rows.find(r => r.id === m.id)
        const hasKey = f && (forms[m.g]?.includes(m.k) || (profile?.[m.g]?.[m.index || 0] && Object.hasOwn(profile[m.g][m.index || 0], m.k)))
        if (hasKey) {
          const target = { g: m.g, k: m.k }
          mapped.set(f.e, m)
          failedEls.delete(f.e)
          locked.delete(f.id)
          touched.delete(f.e)
          attempts.delete(f.id)
          if (f.rule) {
            await call({ op: 'learn', key: f.rule, target }).catch(() => {})
            if (profile?._rules) profile._rules[f.rule] = target
          }
          run()
        }
        break
      }
      case 'state':
        if (active && !paused) verify()
        return info()
    }
    report()
    return info()
  }

  chrome.runtime.onMessage.addListener((m, s, reply) => {
    command(m).then(value => reply({ value }), e => reply({ error: e.message }))
    return true
  })

  // Passive learning (inspired by 求职方舟): detect fields manually filled/selected by the user
  // (including custom dropdowns that don't fire native change events) and learn either a profile mapping
  // or a reusable non-sensitive constant answer.
  const sensitiveLabel = /密码|验证码|推荐码|邀请码|内推|身份证|证件号|手机号|电话|邮箱|住址|详细地址|银行卡|学号|证明人|联系人|推荐人|姓名|日期|时间|公司|学校|院校|项目|职位|岗位/
  function recordLearned(rule, target, displayLabel) {
    const sig = rule + '=' + JSON.stringify(target)
    if (learnedSent.has(sig)) return
    learnedSent.add(sig)
    if (profile?._rules) profile._rules[rule] = target
    learnedCount++
    const tag = (displayLabel || rule.split('|')[1]) + ' → ' + (target.val != null ? target.val : target.k)
    if (!learnedRecent.includes(tag)) learnedRecent.push(tag)
    logEvent('自动学习：' + tag, 'good')
    showPageTip('✓ 已自动学习：' + tag)
    call({ op: 'learn', key: rule, target }).catch(() => {})
    report()
  }
  function learnFieldValue(f, rawValue) {
    if (!f?.rule || !profile || f.part || rich(f.e) || f.e.tagName === 'TEXTAREA') return
    if (['家庭成员', '个人陈述'].includes(f.context)) return
    if (f.k && forms[f.g]?.includes(f.k) && !profile._rules?.[f.rule]) return
    const val = String(rawValue || '').trim()
    if (!val || val.length > 60 || generic(val)) return
    // 1. Try matching an existing profile field (skip 1-char yes/no like 是/否 so unrelated yes/no questions store their own answer)
    if (val.length >= 2 && !/^(是|否|有|无)$/.test(val)) {
      const searchGroups = [...new Set([f.context, '基本资料', '求职意向'])]
      for (const grp of searchGroups) {
        if (!forms[grp] || grp === '家庭成员' || grp === '个人陈述') continue
        const hits = forms[grp].filter(k => !desc.includes(k) && profile[grp]?.some(r => r[k] && (r[k] === val || jobPilotAlias(k, r[k], val))))
        if (hits.length === 1) {
          if (grp === f.g && hits[0] === f.k) return // already mapped accurately
          recordLearned(f.rule, { g: grp, k: hits[0] }, f.label)
          return
        }
      }
    }
    // 2. If unmatched OR matched a missing-data field (and non-sensitive), remember as a reusable constant answer
    const profileMissing = !f.k || !(f.row?.r?.[f.k])
    if (profileMissing && !sensitiveLabel.test(f.label) && !/\d{11,18}/.test(val) && !/@/.test(val)) {
      if (profile._rules?.[f.rule]?.val === val) return
      recordLearned(f.rule, { val }, f.label)
    }
  }
  let learnDebounce
  function scheduleLearn() {
    clearTimeout(learnDebounce)
    learnDebounce = setTimeout(passiveLearn, 1200)
  }
  function passiveLearn() {
    if (!active || paused || !profile || pageUrl() !== url) return
    for (const f of rows) {
      if (!f.rule || !f.e.isConnected || f.e === document.activeElement) continue
      const a = attempts.get(f.id)
      // Only learn from fields JobPilot did NOT successfully write itself (or user edited)
      if (a && !a.why && !touched.has(f.e)) continue
      const hostVal = jpPlatform.value(f.e.closest(jpPlatform.hosts))
      const curVal = f.e.tagName === 'SELECT'
        ? f.e.selectedOptions[0]?.text?.trim()
        : (f.e.type === 'radio' ? (f.e.checked ? choice(f.e) : '') : String(read(f.e) || hostVal || '').trim())
      if (!curVal || generic(curVal)) continue
      learnFieldValue(f, curVal)
    }
  }
  setInterval(passiveLearn, 4000)

  function userEdit(ev) {
    if (!ev.isTrusted || !ev.target.matches?.(ctrl + ',' + jpPlatform.custom)) return
    touched.add(ev.target)
    const f = rows.find(r => r.e === ev.target)
    if (ev.type === 'change' && ev.target.type === 'radio' && ev.target.checked && active && profile) {
      const w = ev.target.closest(jpPlatform.wrappers + ',[role=radiogroup],fieldset')
      const rLab = (w?.querySelector(jpPlatform.labelSelectors + ',legend')?.textContent || '').trim().replace(/([*＊])?[?？]+$/, '$1')
      const rVal = choice(ev.target)?.trim()
      const rCtx = group(section(ev.target))
      const rRule = rLab ? memoryKey(rCtx, rLab) : ''
      if (rRule && rVal && rVal.length <= 40 && !sensitiveLabel.test(rLab) && !['家庭成员', '个人陈述'].includes(rCtx)) {
        if (profile._rules?.[rRule]?.val !== rVal) recordLearned(rRule, { val: rVal }, rLab)
      }
    }
    if (f) {
      locked.add(f.id)
      attempts.delete(f.id)
      if (ev.type === 'change' && f.rule && !rich(f.e) && f.e.type !== 'radio') {
        const value = (f.e.tagName === 'SELECT' ? f.e.selectedOptions[0]?.text : f.e.value)?.trim()
        learnFieldValue(f, value)
      }
    }
    schedule()
    scheduleLearn()
  }

  document.addEventListener('input', userEdit, true)
  document.addEventListener('change', userEdit, true)
  document.addEventListener('click', ev => {
    if (ev.isTrusted && active) scheduleLearn()
    const b = ev.target.closest?.('button,a,[role=button]')
    if (ev.isTrusted && active && b) {
      const txt = b.textContent.replace(/\s+/g, '')
      if (/^(下一步|保存并下一步|继续填写|提交|预览并提交|确认提交|提交简历|提交申请|投递|立即投递|确认投递|完成投递|暂存|保存)$/.test(txt)) {
        passiveLearn()
        if (/^(提交|预览并提交|确认提交|提交简历|提交申请|投递|立即投递|确认投递|完成投递)$/.test(txt)) {
          autoArchive('已投递')
          showPageTip('✓ 已自动记录本次投递')
        } else {
          autoArchive('待提交')
        }
        if (/^(下一步|保存并下一步|继续填写)$/.test(txt)) call({ op: 'next', scope, jd })
      }
    }
  }, true)

  // Minimal draggable Obsidian icon launcher (1-click opens Side Panel) + non-blocking mini toast
  document.querySelectorAll('[data-jobpilot-dock]').forEach(n => n.remove())
  const mount = document.createElement('div')
  mount.dataset.jobpilotDock = '1'
  const shadow = mount.attachShadow({ mode: 'closed' })
  const dock = document.createElement('div')
  dock.className = 'dock'
  const badge = document.createElement('button')
  const pageTip = document.createElement('div')
  pageTip.className = 'tip'
  badge.type = 'button'
  badge.className = 'fab'
  badge.title = 'JobPilot · 点击打开侧边栏 · 可上下拖动'
  badge.setAttribute('aria-label', '打开 JobPilot 侧边栏')
  badge.innerHTML = '<svg viewBox="0 0 512 512" width="46" height="46" aria-hidden="true"><defs><linearGradient id="jpBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#282a2f"/><stop offset="100%" stop-color="#0d0e11"/></linearGradient><linearGradient id="jpRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.24"/><stop offset="38%" stop-color="#ffffff" stop-opacity="0.04"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0.1"/></linearGradient><linearGradient id="jpFold" x1="0" y1="0" x2="0.85" y2="1"><stop offset="0%" stop-color="#141519"/><stop offset="48%" stop-color="#cfd4dc"/><stop offset="100%" stop-color="#ffffff"/></linearGradient></defs><rect x="0" y="0" width="512" height="512" rx="115" ry="115" fill="url(#jpBg)"/><rect x="2" y="2" width="508" height="508" rx="113" ry="113" fill="none" stroke="url(#jpRim)" stroke-width="5"/><polygon points="310,278 338,248 416,338 362,338" fill="url(#jpFold)"/><polygon points="96,338 256,166 338,248 266,326 226,326 280,264 256,238 152,338" fill="#ffffff"/><path d="M362 92 C366 136 380 150 424 154 C380 158 366 172 362 216 C358 172 344 158 300 154 C344 150 358 136 362 92 Z" fill="#ffffff"/></svg><span class="dot"></span>'
  dock.append(badge)
  shadow.innerHTML = '<style>@keyframes jpPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.45;transform:scale(.82)}}.dock{position:fixed;right:18px;bottom:18%;z-index:2147483646;display:flex;align-items:center;justify-content:flex-end;font-family:"SF Pro Text",-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC","Segoe UI","Microsoft YaHei",sans-serif}.fab{position:relative;width:46px;height:46px;padding:0;border:0;border-radius:13px;background:transparent;display:grid;place-items:center;cursor:pointer;touch-action:none;user-select:none;box-shadow:0 8px 22px rgba(20,20,22,0.22);transition:transform .16s ease,box-shadow .16s ease}.fab svg{width:46px;height:46px;display:block;border-radius:13px;pointer-events:none}.fab:hover{transform:scale(1.06);box-shadow:0 10px 26px rgba(20,20,22,0.28)}.fab:active{transform:scale(0.95)}.fab.dragging{cursor:grabbing;transform:scale(1.04);transition:none}.dot{position:absolute;top:-3px;right:-3px;width:11px;height:11px;border-radius:50%;border:2px solid #fff;opacity:0;transform:scale(0.6);transition:opacity .18s,transform .18s}.fab.running .dot{opacity:1;transform:scale(1);background:#d97706;animation:jpPulse 1.2s ease-in-out infinite}.fab.done .dot{opacity:1;transform:scale(1);background:#15803d}.fab.warn .dot{opacity:1;transform:scale(1);background:#3b5bdb}.fab.err .dot{opacity:1;transform:scale(1);background:#dc2626}.tip{position:fixed;right:18px;bottom:calc(18% + 56px);max-width:290px;background:#141416;color:#fff;padding:8px 16px;border-radius:999px;font:400 12.5px/1.4 "Inter",-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;box-shadow:0 10px 26px rgba(20,20,22,0.24);z-index:2147483646;opacity:0;transform:translateY(6px);pointer-events:none;transition:opacity .18s,transform .18s ease}.tip.on{opacity:1;transform:translateY(0)}</style>'
  shadow.append(pageTip, dock)
  const dockMQ = window.matchMedia('(prefers-color-scheme: dark)')
  let dockTheme = 'system'
  const syncDockTheme = m => {
    dockTheme = m || 'system'
    const dark = dockTheme === 'dark' || (dockTheme === 'system' && dockMQ.matches)
    dock.classList.toggle('dark', dark)
  }
  call({ op: 'theme' }).then(syncDockTheme).catch(() => syncDockTheme('system'))
  dockMQ.addEventListener('change', () => { if (dockTheme === 'system') syncDockTheme('system') })
  let tipTimer
  function showPageTip(text) {
    pageTip.textContent = text
    pageTip.classList.add('on')
    clearTimeout(tipTimer)
    tipTimer = setTimeout(() => pageTip.classList.remove('on'), 2800)
  }

  let dragStartY = 0, dragStartBottom = 0, dragged = false
  badge.addEventListener('pointerdown', ev => {
    if (!ev.isTrusted || ev.button !== 0) return
    dragStartY = ev.clientY
    dragStartBottom = window.innerHeight - dock.getBoundingClientRect().bottom
    dragged = false
    badge.setPointerCapture(ev.pointerId)
  })
  badge.addEventListener('pointermove', ev => {
    if (!badge.hasPointerCapture(ev.pointerId)) return
    const dy = dragStartY - ev.clientY
    if (!dragged && Math.abs(dy) < 6) return
    dragged = true
    badge.classList.add('dragging')
    const nextBottom = Math.max(16, Math.min(window.innerHeight - 64, dragStartBottom + dy))
    dock.style.bottom = nextBottom + 'px'
    pageTip.style.bottom = (nextBottom + 56) + 'px'
  })
  badge.addEventListener('pointerup', ev => {
    if (badge.hasPointerCapture(ev.pointerId)) badge.releasePointerCapture(ev.pointerId)
    badge.classList.remove('dragging')
  })
  badge.onclick = ev => {
    if (!ev.isTrusted) return
    if (dragged) { dragged = false; return }
    call({ op: 'open' }).catch(() => {})
    report()
  }

  async function detect() {
    const heading = document.querySelector('h1')?.textContent?.trim() || ''
    scope = location.origin + '|' + location.pathname + '|' + heading.slice(0, 70) + '|' + document.title.slice(0, 90)
    const params = new URLSearchParams(location.search)
    for (const k of ['company', 'companyId', 'tenant', 'tenantId', 'orgId', 'corpId', 'brand']) {
      if (params.has(k)) scope += '|' + k + '=' + params.get(k)
    }
    const eligible = all(ctrl + ',' + jpPlatform.custom).filter(vis).length >= 1 &&
      /网申|招聘|简历|申请|应聘|求职|教育经历|实习经历|投递|resume|application/i.test(document.title + ' ' + document.body.innerText.slice(0, 2500))
    if (!eligible) return
    if (window === window.top && !mount.isConnected) document.documentElement.append(mount)
    if (active) return
    const prev = await call({ op: 'ready', scope })
    if (prev) jd = prev
    report()
  }

  let scanTimer
  new MutationObserver(records => {
    if (pageUrl() !== url) {
      reset()
      uid = crypto.randomUUID()
      url = pageUrl()
      jd = ''
      mount.remove()
    }
    if (active) {
      if (records.some(r => r.type === 'attributes' && r.attributeName === 'aria-invalid')) { verify(); report() }
      if (records.some(r => r.target !== mount && [...r.addedNodes, ...r.removedNodes].some(n => n.nodeType === 1))) schedule()
    } else if (!mount.isConnected) {
      clearTimeout(scanTimer)
      scanTimer = setTimeout(() => detect().catch(() => {}), 150)
    }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-invalid'] })

  detect().catch(e => { error = e.message; report() })
})()
