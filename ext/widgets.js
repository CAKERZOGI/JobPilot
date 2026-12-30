// Serial widget interaction queue: handles dropdowns, searchable selects, cascaders, and date pickers
// across TDesign, Ant Design, Element, Beisen, Moka, ATSX, Feishu, and generic ARIA widgets.
function jobPilotWidgets({ all, vis, compact, set, live, finish, fail, report }) {
  const hosts = jpPlatform.hosts
  const panels = [
    jpPlatform.panels,
    '[role=listbox]', '.t-popup', '.t-select__dropdown', '.t-date-picker__panel-container',
    '.t-cascader__panel', '.el-select-dropdown', '.el-select__popper', '.el-picker__popper', '.ant-select-dropdown', '.rocket-select-dropdown', '.next-overlay-wrapper', '.next-menu', '.deep-select-popup', '.next-calendar-panel', '.next-calendar2-panel', '.next-date-picker-panel',
    '.common-unmodeled-layer', '.area-selector-container', '.el-cascader__dropdown',
    '.ant-cascader-dropdown', '.ant-picker-dropdown', '.ant-calendar-picker-container', '.el-picker-panel',
    '.ud__picker-dropdown', '.throne-biz-date-range-picker-panel',
    '.mtd-datepicker-pop', '.mtd-select-popup', '.mtd-select-popup-wrapper', '.mtd-select-filter-dropdown', '.mtd-cascader-menus', '.mtd-popover',
    '.hc-select-panel', '.hc-cascader-selector-panel', '.hc-dialog-dropdown',
    '.phoenix-date-picker', '.phoenix-calendar', '.phoenix-calendar-picker-container',
    '.autocomplete-suggestions', '.ant-modal-content', '.ant-popover-inner'
  ].filter(Boolean).join(',')

  const choices = [
    jpPlatform.options,
    jpPlatform.tree.tree_node_selector,
    '[role=option]', '.t-select-option', '.t-cascader__item',
    '.phoenix-selectList__listItem', '.list-item-container',
    '.el-select-dropdown__item', '.ant-select-item-option', '.rocket-select-item-option', '.next-menu-item', '.mtd-select-item', '.mtd-cascader-menu-item', '.hc-select-panel li', '.hc-dropdown-select li', '.area-item-name',
    '.ant-cascader-menu-item', '.el-cascader-node', '.autocomplete-suggestion',
    '.ant-modal-content li', '.ant-popover-inner li'
  ].filter(Boolean).join(',')

  const region = /^(籍贯|现居地|户籍地|生源地|期望城市|工作地点)$/
  const queue = new WeakSet()
  let tail = Promise.resolve()

  function picker(e) {
    return (
      e.matches(jpPlatform.custom) ||
      (e.tagName === 'INPUT' && (
        e.readOnly ||
        e.matches('[role=combobox],[aria-haspopup=listbox],[aria-autocomplete=list]') ||
        !!e.closest(hosts) ||
        (/^请选择/.test(e.placeholder || '') && !!e.closest('.form-cell'))
      ))
    )
  }

  function wait(test, limit, valid) {
    return new Promise(resolve => {
      let timer
      function done(v) {
        clearTimeout(timer)
        observer.disconnect()
        resolve(v)
      }
      function check() {
        if (!valid()) return done(null)
        const x = test()
        if (x) done(x)
      }
      const observer = new MutationObserver(check)
      observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, characterData: true })
      timer = setTimeout(() => done(valid() ? test() || null : null), limit)
      check()
    })
  }

  const norm = x => String(x || '').normalize('NFKC').replace(/\s/g, '').toLowerCase()
  const text = o => (o.querySelector('.ud__tree__node__label,.area-text-label,.ant-select-item-option-content,.rocket-select-item-option-content,.el-cascader-node__label,.t-select-option__content,.mtd-select-item-content') || o).textContent.trim()
  const available = o => vis(o) && !o.matches(
    '[disabled],[aria-disabled=true],.is-disabled,.t-is-disabled,' +
    '.ant-select-item-option-disabled,.rocket-select-item-option-disabled,.ant-picker-cell-disabled,.t-date-picker__cell--disabled,' +
    '.ud__picker__cell-disabled,.ud__picker__cell-outOfView,.ud__select__list__item-disabled,' +
    '.next-calendar-cell-prev-month,.next-calendar-cell-next-month,.next-calendar2-cell-disabled,' +
    '.mtd-select-item-disabled,.mtd-cascader-menu-item-disabled,' +
    '.disabled,.prev-month,.next-month,.t-date-picker__cell--additional,' +
    '.phoenix-calendar-disabled-cell,.phoenix-calendar-month-panel-cell-disabled,' +
    '.phoenix-calendar-last-month-cell,.phoenix-calendar-next-month-btn-day,' +
    '.phoenix-calendar-year-panel-last-decade-cell,.phoenix-calendar-year-panel-next-decade-cell,' +
    '.ant-calendar-disabled-cell,.ant-calendar-month-panel-cell-disabled,' +
    '.ant-calendar-last-month-cell,.ant-calendar-next-month-btn-day,' +
    '.ant-calendar-year-panel-last-decade-cell,.ant-calendar-year-panel-next-decade-cell'
  )

  function options(box) {
    const list = all(choices, box).filter(o => available(o) && !o.querySelector(choices))
    if (list.length) return list
    if (box.matches('.ant-modal-content,.ant-popover-inner')) {
      return all('li,a,[class*="item"],[class*="option"],[class*="row"],span,div', box).filter(o => {
        if (!available(o) || o.closest('.ant-modal-header,.ant-modal-footer,button,[role=button]')) return false
        if (o.querySelector('input,button,li,[class*="item"],[class*="option"]')) return false
        const t = o.textContent.trim()
        return t.length >= 2 && t.length <= 40 && !Array.from(o.children).some(c => c.textContent.trim() === t)
      })
    }
    return list
  }

  function unique(list, match) {
    const hits = list.filter(o => match(text(o)))
    return hits.length === 1 ? hits[0] : null
  }

  function splitArea(s) {
    const parts = norm(String(s).replace(/\s+/g, '/').replace(/\/*[>、,，;；-]\/*/g, '/')).split(/[\s/>,，、;；·-]+/).filter(Boolean)
    if (parts.length > 1) return parts
    const p = parts[0] || ''
    const match = p.match(/^(.+?(?:省|自治区|特别行政区|北京市|天津市|上海市|重庆市))(.+)$/) ||
      p.match(/^(北京|天津|上海|重庆|河北|山西|辽宁|吉林|黑龙江|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|海南|四川|贵州|云南|陕西|甘肃|青海|台湾|内蒙古|广西|西藏|宁夏|新疆)(?!(?:市|省|自治区|特别行政区)$)(.+)$/)
    const rest = match ? match[2] : p
    const city = rest.match(/^(.+?(?:市|自治州|地区|盟))(.+)$/)
    return [...(match ? [match[1]] : []), ...(city ? [city[1], city[2]] : [rest])].filter(Boolean)
  }

  const areaName = s => norm(s).replace(/(特别行政区|壮族自治区|回族自治区|维吾尔自治区|自治区|省|市)$/, '')

  function equivalent(f, a) {
    const x = norm(a), v = norm(f.val)
    if (!x) return false
    if (f.part) return Number(x.replace(f.part.unit, '')) === Number(v)
    if (region.test(f.k)) {
      const ax = splitArea(x).map(areaName).filter(Boolean), av = splitArea(v).map(areaName).filter(Boolean)
      if (!ax.length || !av.length) return false
      if (ax.join('/') === av.join('/')) return true
      // Match single-city display against municipality/province+city or multi-city preference lists
      if (ax.length === 1 && av.includes(ax[0])) return true
      // Match when Beisen displays multiple selected cities that are all in user's list
      if (ax.every(seg => av.includes(seg))) return true
      // Match province/city vs city/district overlap when both end at the same leaf city
      return ax[ax.length - 1] === av[av.length - 1] && (ax.length === 1 || av.length === 1)
    }
    if (f.k === '民族') return x.replace(/族$/, '') === v.replace(/族$/, '')
    if (f.k === '奖项级别') return x.replace(/(?:奖励|奖项|荣誉|奖)$/, '') === v.replace(/(?:奖励|奖项|荣誉|奖)$/, '')
    if (f.k === '学校名称') return x.replace(/[（(].*[）)]$/, '') === v.replace(/[（(].*[）)]$/, '')
    if (f.k === '专业排名') {
      const pct = s => s.replace(/（[^）]*）|\([^)]*\)/g, '').match(/(\d+(?:\.\d+)?)\s*%/)?.[1]
      const px = pct(x), pv = pct(v)
      if (px && pv && px === pv && !/后|倒数/.test(x) && !/-\s*\d+%/.test(x)) return true
    }
    if (/时间|日期/.test(f.k)) {
      const digits = t => t.match(/\d+/g)?.map(Number).join('-')
      const dx = digits(x), dv = digits(v)
      return !!dv && !!dx && (dx === dv || dv.startsWith(dx + '-') || (f.k !== '出生日期' && dx.startsWith(dv + '-')))
    }
    if (f.k === '证件类型' && v.includes('身份证') && x.includes('身份证')) return true
    return x === v || jobPilotAlias(f.k, x, v)
  }

  function popup(e, host, prior) {
    const id = e.getAttribute('aria-controls') || host.getAttribute('aria-controls') || e.getAttribute('aria-owns')
    let box = id && document.getElementById(id.split(' ')[0])
    if (box) box = box.closest('.common-unmodeled-layer,.ant-select-dropdown,.rocket-select-dropdown,.el-select-dropdown,.ant-picker-dropdown,.ant-calendar-picker-container,.t-popup') || box
    if (box && vis(box)) return box
    const open = all(panels).filter(b => !prior.has(b) && vis(b) && !b.matches('.common-unmodeled-layer-hidden'))
    const outer = open.filter(b => !open.some(p => p !== b && p.contains(b)))
    return outer.length ? outer[outer.length - 1] : null
  }

  function confirm(box) {
    const sel = 'button,[role=button],.area-footer-button,.phoenix-button,.phoenix-button__wraper,.phoenix-button__wraper--primary,.ant-picker-ok button,.t-date-picker__footer button,.ant-modal-footer button,.el-dialog__footer button,.t-dialog__footer button,[class*="confirm"],[class*="button"],[class*="btn"]'
    const okRe = /^(确定|确认|完成|选择|选定|应用|保存|好的|OK|Confirm|Select|Done|Apply)$/i
    const cancelRe = /^(取消|关闭|返回|重置|清空|Cancel|Close|Reset)$/i
    const cands = all(sel, box).filter(n => available(n) && n.type !== 'submit' && okRe.test(n.textContent.trim()))
    let b = cands.find(n => !cands.some(c => c !== n && n.contains(c))) || cands[0]
    if (!b) {
      const footer = box.querySelector('.ant-modal-footer,.el-dialog__footer,.t-dialog__footer,.area-footer-button')
      if (footer) {
        b = all('button,[role=button],[class*="primary"]', footer).find(n => available(n) && n.type !== 'submit' && !cancelRe.test(n.textContent.trim()) && n.matches('[class*="primary"],[class*="confirm"],[class*="ok"]'))
      }
    }
    if (b) {
      b.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
      b.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }))
      b.click()
    }
  }

  function close(e, box) {
    if (box && box.isConnected && vis(box)) {
      e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }))
      if (vis(box)) {
        const closeBtn = box.querySelector('.ant-modal-close,.ant-modal-close-x,.el-dialog__headerbtn,.t-dialog__close')
        const cancel = all('button,[role=button]', box).find(b => available(b) && b.type !== 'submit' && /^(取消|关闭|返回|Cancel|Close)$/i.test(b.textContent.trim()))
        if (cancel) cancel.click()
        else if (closeBtn && available(closeBtn)) closeBtn.click()
        else if (e.getAttribute('aria-expanded') === 'true') e.click()
      }
    }
    if (document.activeElement === e || box?.contains(document.activeElement)) document.activeElement?.blur()
  }

  // TDesign date picker handler (supports year, month, and full date panels).
  async function tdesignCalendar(box, m, valid, allowDefaultDay) {
    const targetYear = +m[1]
    const targetMonth = +m[2]
    const targetDay = m[3] ? +m[3] : (allowDefaultDay ? 1 : null)

    // Case 1: Year-only panel (.t-date-picker__panel-year)
    if (box.querySelector('.t-date-picker__panel-year')) {
      for (let move = 0; move < 10 && valid(); move++) {
        const cells = all('.t-date-picker__cell', box).filter(available)
        const hit = cells.find(c => parseInt(text(c), 10) === targetYear)
        if (hit) { hit.click(); return true }
        const years = cells.map(c => parseInt(text(c), 10)).filter(y => y > 1900 && y < 2200)
        if (!years.length) return false
        const btn = box.querySelector(targetYear < Math.min(...years) ? '.t-pagination-mini__prev' : '.t-pagination-mini__next')
        if (!btn || !available(btn)) return false
        btn.click()
        if (!await wait(() => {
          const next = all('.t-date-picker__cell', box).filter(available).map(c => parseInt(text(c), 10))
          return next.length && next.join() !== years.join()
        }, 400, valid)) return false
      }
      return false
    }

    // Helper: pick an option from a TDesign header select (year or month)
    async function pickHeaderSelect(selector, matcher) {
      const wrap = box.querySelector(selector)
      const inp = wrap?.querySelector('input')
      if (!inp) return false
      if (matcher(inp.value)) return true
      const before = new Set(all('.t-popup,.t-select__dropdown').filter(vis))
      inp.click()
      const drop = await wait(() => {
        const open = all('.t-popup,.t-select__dropdown').filter(b => !before.has(b) && vis(b))
        return open.find(b => b.querySelector('.t-select-option')) || null
      }, 600, valid)
      if (!drop) return false
      const opt = all('.t-select-option', drop).filter(available).find(o => matcher(text(o)))
      if (!opt) return false
      opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
      opt.click()
      await wait(() => matcher(inp.value), 400, valid)
      return true
    }

    // Case 2: Month panel (.t-date-picker__panel-month)
    if (box.querySelector('.t-date-picker__panel-month')) {
      const okY = await pickHeaderSelect('.t-date-picker__header-controller-year', v => parseInt(v, 10) === targetYear)
      if (!okY || !valid()) return false
      const cell = await wait(() => {
        const cells = all('.t-date-picker__cell', box).filter(available)
        return cells.find(c => {
          const s = norm(text(c)).replace(/月$/, '')
          return +s === targetMonth || '一 二 三 四 五 六 七 八 九 十 十一 十二'.split(' ')[targetMonth - 1] === s
        }) || null
      }, 450, valid)
      if (!cell) return false
      cell.click()
      return true
    }

    // Case 3: Full date panel (.t-date-picker__panel-date)
    if (box.querySelector('.t-date-picker__panel-date')) {
      if (!targetDay) return false // Never fabricate day=1 when profile only has YYYY-MM
      const okY = await pickHeaderSelect('.t-date-picker__header-controller-year', v => parseInt(v, 10) === targetYear)
      if (!okY || !valid()) return false
      const okM = await pickHeaderSelect('.t-date-picker__header-controller-month', v => parseInt(v, 10) === targetMonth)
      if (!okM || !valid()) return false
      const cell = await wait(() => {
        const cells = all('.t-date-picker__cell[type="current-month"], .t-date-picker__cell:not(.t-date-picker__cell--additional)', box).filter(available)
        return cells.find(c => parseInt(text(c), 10) === targetDay) || null
      }, 450, valid)
      if (!cell) return false
      cell.click()
      return true
    }

    return false
  }

  async function calendar(box, val, valid, current, allowDefaultDay, f) {
    if (/至今|在读|现在/.test(String(val || ''))) {
      const nowBtn = all('button,a,span,div,li', box).find(el => available(el) && !el.children.length && /^(至今|现在)$/.test(el.textContent.trim()))
      if (nowBtn) {
        nowBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
        nowBtn.click()
        return true
      }
      return false
    }
    const m = String(val).match(/^(\d{4})[-./年](\d{1,2})(?:[-./月](\d{1,2}))?[日月]?$/)
    if (!m || +m[2] < 1 || +m[2] > 12) return false

    if (box.matches('.t-date-picker__panel-container') || box.querySelector('.t-date-picker__panel')) {
      return tdesignCalendar(box, m, valid, allowDefaultDay)
    }

    // Dual-pane RangePicker (e.g. Alibaba Fusion: two YYYY-MM inputs + .next-range-picker-left/.next-range-picker-right + 确定 button)
    const rangeInputs = all('input:not([type=hidden])', box).filter(vis)
    if (rangeInputs.length === 2 && (box.matches('.next-overlay-wrapper,.next-range-picker-panel') || !!box.querySelector('.next-range-picker-panel,.next-range-picker-body,.next-range-picker-left') || rangeInputs.every(i => /yyyy/i.test(i.placeholder || '')))) {
      const cnMonths = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二']
      const monthRe = /^(?:0?[1-9]|1[0-2]|一|二|三|四|五|六|七|八|九|十|十一|十二)月$/
      const leftPane = box.querySelector('.next-range-picker-left,.next-calendar-body-left')
      const rightPane = box.querySelector('.next-range-picker-right,.next-calendar-body-right')
      const r0 = rangeInputs[0].getBoundingClientRect(), r1 = rangeInputs[1].getBoundingClientRect()
      const midX = (r0.right + r1.left) / 2
      const inHalf = (el, idx) => {
        if (idx === 0 && leftPane) return leftPane.contains(el)
        if (idx === 1 && rightPane) return rightPane.contains(el)
        const r = el.getBoundingClientRect()
        const cx = r.left + r.width / 2
        return idx === 0 ? cx < midX : cx >= midX
      }
      const fillHalf = async (idx, dateStr) => {
        const dm = String(dateStr || '').match(/^(\d{4})[-./年](\d{1,2})(?:[-./月](\d{1,2}))?[日月]?$/)
        if (!dm || +dm[2] < 1 || +dm[2] > 12) return false
        const targetYear = +dm[1], targetMonth = +dm[2]
        const isoStr = dm[1] + '-' + dm[2].padStart(2, '0') + (dm[3] && /dd/i.test(rangeInputs[idx].placeholder || '') ? '-' + dm[3].padStart(2, '0') : '')
        const scope = (idx === 0 ? leftPane : rightPane) || box
        const findYearHalf = () => all('div,span,button,a,p,h1,h2,h3,h4', scope).find(el => {
          if (!vis(el) || !inHalf(el, idx)) return false
          const t = el.textContent.replace(/\s+/g, '')
          return /^\d{4}年?$/.test(t) && !Array.from(el.children).some(c => /^\d{4}年?$/.test(c.textContent.replace(/\s+/g, '')))
        })
        const findMonthsHalf = () => all('td,div,span,li,button,a', scope).filter(el => {
          if (!available(el) || !inHalf(el, idx)) return false
          const t = el.textContent.replace(/\s+/g, '')
          return monthRe.test(t) && !Array.from(el.children).some(c => monthRe.test(c.textContent.replace(/\s+/g, '')))
        })
        if (findMonthsHalf().length >= 6 && findYearHalf()) {
          for (let step = 0; step < 30 && valid(); step++) {
            const yearEl = findYearHalf()
            if (!yearEl) break
            const curYear = parseInt(yearEl.textContent, 10)
            if (curYear === targetYear) break
            const yrRect = yearEl.getBoundingClientRect()
            let header = yearEl.parentElement, prevBtn = null, nextBtn = null
            for (let up = 0; up < 3 && header && scope.contains(header); up++, header = header.parentElement) {
              const btns = all('button,a,[role=button],span,i,div,svg', header).filter(el => {
                if (!available(el) || !inHalf(el, idx) || el === yearEl || el.contains(yearEl) || yearEl.contains(el)) return false
                if (all('button,a,[role=button],svg', el).length > 1) return false
                const r = el.getBoundingClientRect()
                if (r.width < 6 || r.height < 6 || r.width > 64 || r.height > 64) return false
                return Math.abs((r.top + r.bottom) / 2 - (yrRect.top + yrRect.bottom) / 2) < 28
              })
              const outer = btns.filter(b => !btns.some(p => p !== b && p.contains(b)))
              const lefts = outer.filter(b => b.getBoundingClientRect().right <= yrRect.left + 8).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
              const rights = outer.filter(b => b.getBoundingClientRect().left >= yrRect.right - 8).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
              if (lefts.length && rights.length) { prevBtn = lefts[0]; nextBtn = rights[rights.length - 1]; break }
            }
            const btn = targetYear < curYear ? prevBtn : nextBtn
            if (!btn) break
            btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
            btn.click()
            if (!await wait(() => { const y = findYearHalf(); return y && parseInt(y.textContent, 10) !== curYear }, 350, valid)) break
          }
          const finalYear = findYearHalf()
          if (finalYear && parseInt(finalYear.textContent, 10) === targetYear) {
            const hit = findMonthsHalf().find(el => {
              const s = norm(el.textContent).replace(/月$/, '')
              return +s === targetMonth || cnMonths[targetMonth - 1] === s
            })
            if (hit) {
              const target = hit.querySelector('a,div,button,span') || hit
              target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
              target.click()
              await new Promise(r => setTimeout(r, 150))
              return true
            }
          }
        }
        // Fallback: type YYYY-MM directly into that pane's input
        const inp = rangeInputs[idx]
        if (!inp.readOnly) {
          inp.focus({ preventScroll: true })
          set(inp, isoStr, true)
          inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }))
          await new Promise(r => setTimeout(r, 150))
          return true
        }
        return false
      }
      const isEnd = /结束|毕业/.test(f?.k || '')
      if (!isEnd) {
        const ok0 = await fillHalf(0, val)
        if (!ok0) return false
        if (f?.rangeEnd && !/至今|现在|在读/.test(f.rangeEnd)) {
          await fillHalf(1, f.rangeEnd)
        }
        return true
      } else {
        return await fillHalf(1, val)
      }
    }

    if (box.matches('.t-date-picker__panel-container') || box.querySelector('.t-date-picker__panel')) {
      return tdesignCalendar(box, m, valid, allowDefaultDay)
    }

    const iso = m[1] + '-' + m[2].padStart(2, '0') + (m[3] ? '-' + m[3].padStart(2, '0') : '')
    const exact = () => all('[data-date],[title]', box).find(o => available(o) && (o.dataset.date === iso || o.title === iso) && o.matches('td,button,[role=gridcell],[data-date]'))
    if (exact()) {
      const t = exact()
      ;(t.querySelector('a,div,button,span') || t).click()
      return true
    }

    const clickCell = cell => {
      const target = cell.querySelector('a,div,button,span') || cell
      target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
      target.click()
    }

    const yearBtn = box.querySelector('.ant-picker-year-btn,.ant-calendar-year-select,.ant-calendar-month-panel-year-select,.el-date-picker__header-label,[class*="phoenix-calendar-year-select"],[class*="phoenix-calendar-month-panel-year-select"]')
    if (yearBtn && available(yearBtn)) {
      yearBtn.click()
    } else if (!box.querySelector('.ant-picker-year-panel,.ant-calendar-year-panel,.el-year-table,.phoenix-calendar-year-panel')) {
      // Fallback: try typing into phoenix-calendar-input / ant-calendar-input if present
      const calInp = box.querySelector('.phoenix-calendar-input,.ant-calendar-input')
      if (calInp && vis(calInp)) {
        set(calInp, iso)
        calInp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }))
        return true
      }
      // Generic Chinese year-month calendar panel (e.g. Moka sd-DatePicker: << 1990年 >> + 一月..十二月, or Feishu: 2026年 v < > + 01月..12月)
      const cnMonths = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二']
      const monthRe = /^(?:0?[1-9]|1[0-2]|一|二|三|四|五|六|七|八|九|十|十一|十二)月$/
      const findMonthCells = () => all('td,div,span,li,button,a', box).filter(el => {
        if (!available(el)) return false
        const t = el.textContent.replace(/\s+/g, '')
        return monthRe.test(t) && !Array.from(el.children).some(c => monthRe.test(c.textContent.replace(/\s+/g, '')))
      })
      const findYearEl = () => all('div,span,button,a,p,h1,h2,h3,h4', box).find(el => {
        if (!vis(el)) return false
        const t = el.textContent.replace(/\s+/g, '')
        return /^\d{4}年?$/.test(t) && !Array.from(el.children).some(c => /^\d{4}年?$/.test(c.textContent.replace(/\s+/g, '')))
      })
      if (findMonthCells().length >= 6 && findYearEl()) {
        const targetYear = +m[1], targetMonth = +m[2]
        for (let step = 0; step < 60 && valid(); step++) {
          const yearEl = findYearEl()
          if (!yearEl) return false
          const curYear = parseInt(yearEl.textContent, 10)
          if (curYear === targetYear) break
          const yrRect = yearEl.getBoundingClientRect()
          let header = yearEl.parentElement, prevBtn = null, nextBtn = null
          for (let up = 0; up < 3 && header && box.contains(header); up++, header = header.parentElement) {
            const btns = all('button,a,[role=button],span,i,div,svg', header).filter(el => {
              if (!available(el) || el === yearEl || el.contains(yearEl) || yearEl.contains(el)) return false
              if (all('button,a,[role=button],svg', el).length > 1) return false
              const r = el.getBoundingClientRect()
              if (r.width < 6 || r.height < 6 || r.width > 64 || r.height > 64) return false
              return Math.abs((r.top + r.bottom) / 2 - (yrRect.top + yrRect.bottom) / 2) < 28
            })
            const outer = btns.filter(b => !btns.some(p => p !== b && p.contains(b)))
            const lefts = outer.filter(b => b.getBoundingClientRect().right <= yrRect.left + 8).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
            const rights = outer.filter(b => b.getBoundingClientRect().left >= yrRect.right - 8).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
            if (lefts.length && rights.length) { prevBtn = lefts[0]; nextBtn = rights[rights.length - 1]; break }
            if (rights.length >= 2) { prevBtn = rights[rights.length - 2]; nextBtn = rights[rights.length - 1]; break }
          }
          const btn = targetYear < curYear ? prevBtn : nextBtn
          if (!btn) return false
          btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
          btn.click()
          const changed = await wait(() => {
            const y = findYearEl()
            return y && parseInt(y.textContent, 10) !== curYear
          }, 350, valid)
          if (!changed) return false
        }
        const finalYear = findYearEl()
        if (!finalYear || parseInt(finalYear.textContent, 10) !== targetYear) return false
        const hit = findMonthCells().find(el => {
          const s = norm(el.textContent).replace(/月$/, '')
          return +s === targetMonth || cnMonths[targetMonth - 1] === s
        })
        if (!hit) return false
        clickCell(hit)
        return true
      }
      return false
    }

    const levels = [
      '.ant-picker-year-panel td,.ant-calendar-year-panel td,.el-year-table td,.phoenix-calendar-year-panel td',
      '.ant-picker-month-panel td,.ant-calendar-month-panel td,.el-month-table td,.phoenix-calendar-month-panel td',
      '.ant-picker-date-panel td.ant-picker-cell-in-view,.ant-calendar-tbody td,.el-date-table td.available,.phoenix-calendar-date-panel td'
    ]
    const parts = [m[1], m[2], m[3] || (allowDefaultDay ? '01' : null)]
    for (const [i, sel] of levels.entries()) {
      if (!parts[i]) break
      // Month-only or year-only pickers close immediately after selecting year/month
      if (i > 0 && (!box.isConnected || !vis(box))) return true
      if (i === 0) {
        // Wait for year panel to actually render after yearBtn.click()
        await wait(() => all(sel, box).filter(available).length > 0, 500, valid)
        for (let move = 0; move < 10 && valid(); move++) {
          const years = () => all(sel, box).filter(available).map(o => parseInt(text(o), 10)).filter(y => y > 1900 && y < 2200)
          const shown = years()
          if (!shown.length || shown.includes(+parts[0])) break
          const back = +parts[0] < Math.min(...shown)
          const button = box.querySelector(
            back
              ? '.ant-picker-header-super-prev-btn,.ant-calendar-year-panel-prev-decade-btn,.el-date-picker__prev-btn .el-icon-d-arrow-left,.el-icon-d-arrow-left,.phoenix-calendar-year-panel-prev-decade-btn'
              : '.ant-picker-header-super-next-btn,.ant-calendar-year-panel-next-decade-btn,.el-date-picker__next-btn .el-icon-d-arrow-right,.el-icon-d-arrow-right,.phoenix-calendar-year-panel-next-decade-btn'
          )
          if (!button || !available(button)) return false
          button.click()
          if (!await wait(() => years().length && years().join() !== shown.join(), 400, valid)) return false
        }
      }
      if (i === 1) {
        // Wait for either the month-panel to render directly OR the year-panel to close & expose month-select button
        const monthSel = '.ant-picker-month-btn,.ant-calendar-month-select,.phoenix-calendar-month-select'
        await wait(() => all(sel, box).filter(available).length > 0 || (!box.querySelector('.ant-calendar-year-panel,.ant-picker-year-panel,.phoenix-calendar-year-panel') && box.querySelector(monthSel) && available(box.querySelector(monthSel))), 450, valid)
        if (!all(sel, box).filter(available).length) {
          const monthBtn = box.querySelector(monthSel)
          if (monthBtn && available(monthBtn)) {
            monthBtn.click()
            await wait(() => all(sel, box).filter(available).length > 0, 450, valid)
          }
        }
      }
      if (i === 2) {
        // Wait for month-panel to close and day grid to become visible before picking day
        await wait(() => !box.isConnected || !vis(box) || (!box.querySelector('.ant-calendar-month-panel,.ant-picker-month-panel,.phoenix-calendar-month-panel') && all(sel, box).filter(available).length > 0), 450, valid)
        if (!box.isConnected || !vis(box)) return true
      }
      const cell = await wait(() => unique(all(sel, box).filter(available), t => {
        const str = norm(t).replace(/[年月日]$/, '')
        return +str === +parts[i] || (i === 1 && '一 二 三 四 五 六 七 八 九 十 十一 十二'.split(' ')[+parts[1] - 1] === str)
      }), 500, valid)
      if (!cell || !valid()) {
        // If day panel never appeared because picker is month-only and already accepted YYYY-MM, succeed!
        if (i === 2 && current && current().match(/\d{4}\D+\d{1,2}/)) return true
        return false
      }
      clickCell(cell)
    }
    return true
  }

  const areaShort = s => areaName(s).replace(/(县|区|旗)$/, '')
  // Dedicated handler for Beisen .area-selector-container (used by 籍贯, 现居住地, 户籍地, 期望城市, 民族, etc.)
  async function beisenAreaSelector(box, f, isArea, valid) {
    const getItems = () => all('.area-data-container .area-item-name', box)
      .filter(vis)
      .map(item => ({ item, text: (item.querySelector('.area-text-label') || item).textContent.trim() }))
      .filter(x => x.text)

    const waitListChange = async prevSnap => {
      for (let t = 0; t < 40 && valid(); t++) {
        if (!box.isConnected || !vis(box)) return []
        const list = getItems()
        const snap = list.map(x => x.text).join('|')
        if (list.length && (!prevSnap || snap !== prevSnap)) return list
        await new Promise(r => setTimeout(r, 80))
      }
      return getItems()
    }

    const matchItem = (list, targetText) => {
      if (isArea) {
        const hits = list.filter(x => areaName(x.text) === areaName(targetText))
        if (hits.length === 1) return hits[0]
        const loose = list.filter(x => areaShort(x.text) === areaShort(targetText))
        return loose.length === 1 ? loose[0] : null
      }
      const exact = list.filter(x => norm(x.text) === norm(targetText))
      if (exact.length === 1) return exact[0]
      const equiv = list.filter(x => equivalent(f, x.text))
      return equiv.length === 1 ? equiv[0] : null
    }

    // For multi-city strings like "天津、北京" or "上海,深圳", pick the first city path
    const rawVal = isArea ? String(f.val).split(/[、,，;；|]+/)[0].trim() : String(f.val)
    const path = isArea ? splitArea(rawVal) : [rawVal]
    let list = await waitListChange('')
    if (!list.length) return false

    let picked = null
    for (let index = 0; index < path.length; index++) {
      if (!valid() || !box.isConnected || !vis(box)) return false
      let hit = matchItem(list, path[index])

      // Search fallback on level 0 if not directly visible
      if (!hit && index === 0) {
        const searchInp = box.querySelector('.area-search-input input')
        if (searchInp && vis(searchInp)) {
          const query = path[path.length - 1]
          set(searchInp, query, true)
          let prev = ''
          for (let t = 0; t < 30 && valid(); t++) {
            await new Promise(r => setTimeout(r, 100))
            if (!box.isConnected || !vis(box)) return false
            const cur = getItems()
            const snap = cur.map(x => x.text).join('|')
            const found = matchItem(cur, query)
            if (found && (box.querySelector('.search-result') || snap === prev)) {
              hit = found
              index = path.length - 1 // search jumped straight to the final item
              break
            }
            prev = snap
          }
        }
      }

      if (!hit) return false
      const isLast = index === path.length - 1
      const hasChildren = !!hit.item.querySelector('.area-icon-right')

      if (!isLast && hasChildren) {
        const labelEl = hit.item.querySelector('.area-text-label') || hit.item
        const snap = list.map(x => x.text).join('|')
        labelEl.click()
        list = await waitListChange(snap)
        continue
      }

      picked = hit
      break
    }

    if (!picked || !valid()) return false

    // If already checked (e.g. checkbox multi-select), do NOT click again or it will uncheck!
    const alreadyChecked = !!picked.item.querySelector('.area-icon-CheckboxChecked, .area-icon-RadioChecked, .phoenix-checkbox__realInput--checked')
    if (!alreadyChecked) {
      // Click the SVG inside .icon-container (Beisen attaches React onClick on .icon-container > svg)
      const icon = picked.item.querySelector('.icon-container > svg') ||
        picked.item.querySelector('.phoenix-checkbox, .icon-container, .area-icon-RadioUnchecked, .area-icon-CheckboxUnchecked')
      if (icon) {
        icon.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      } else if (!picked.item.querySelector('.area-icon-right')) {
        (picked.item.querySelector('.area-text-label') || picked.item).click()
      } else {
        return false
      }
      await new Promise(r => setTimeout(r, 120))
      if (!valid()) return false
    }

    const okBtn = box.querySelector('.area-footer-button .phoenix-button__wraper--primary') ||
      all('.area-footer-button button, .area-footer-button [class*="primary"]', box).find(available)
    if (okBtn) {
      okBtn.click()
    } else {
      confirm(box)
    }
    return true
  }

  async function interact(f) {
    const e = f.e
    const host = e.parentElement?.closest(hosts) || e.closest(hosts) || e
    const valid = () => live(f)
    if (!valid()) return
    const current = () => (e.tagName === 'INPUT' && host.matches('.next-range-picker-trigger') ? e.value : (jpPlatform.value(host) || jpPlatform.value(e)))
    const before = current()
    const prior = new Set(all(panels).filter(vis))
    let menu = null, typed = false, clicked = false

    const panel = () => popup(e, host, prior)
    const matches = t => equivalent(f, t)
    const committed = () => (
      matches(current()) &&
      e.getAttribute('aria-expanded') !== 'true' &&
      host.getAttribute('aria-expanded') !== 'true' &&
      e.getAttribute('aria-invalid') !== 'true' &&
      !host.closest('.is-error,.ant-form-item-has-error,.t-is-error') &&
      !panel()
    )

    try {
      // Handle custom div-based radio groups (e.g. Beisen .phoenix-radio-group)
      if (e.matches('.phoenix-radio-group')) {
        const radios = all('.phoenix-radio', e).filter(vis)
        const hit = radios.find(r => matches(r.querySelector('.phoenix-radio__radio-text')?.textContent?.trim() || r.textContent.trim()))
        if (!hit) return fail(f, '没有匹配的单选项')
        hit.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
        hit.click()
        const wantedText = hit.querySelector('.phoenix-radio__radio-text')?.textContent?.trim() || String(f.val)
        return finish(f, () => current() || wantedText, before !== wantedText)
      }

      // Handle "至今" / "在读" via sibling checkbox if available
      if (/结束时间|毕业时间/.test(f.k) && /至今|在读|现在/.test(String(f.val))) {
        const wrap = e.closest(jpPlatform.wrappers)
        const cb = wrap && all('input[type=checkbox]', wrap).find(c => /至今|在读|现在/.test(c.closest('label,.t-checkbox,.el-checkbox,.ant-checkbox-wrapper')?.textContent || ''))
        if (cb) {
          if (!cb.checked) cb.click()
          return finish(f, () => (cb.checked ? '至今' : ''), true)
        }
      }

      // If the widget already holds the target value and is closed, never re-open/toggle it!
      if (matches(before) && committed()) return finish(f, current, false)

      e.focus({ preventScroll: true })
      if (host && host !== e) host.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
      e.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
      e.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
      e.click()
      menu = panel()
      const dates = !f.part && /日期|时间|年月/.test(f.k || f.label || '')
      const isArea = region.test(f.k)
      if (!menu) menu = await wait(panel, 420, valid)
      const elOpening = host?.matches?.('.el-select') && !!host.querySelector('.is-reverse')
      const clickTarget = host?.matches?.('.mtd-select') ? (host.querySelector('.mtd-select-filter [role="button"], .mtd-select-filter') || host) : host
      if (!menu && !elOpening && clickTarget && clickTarget !== e && valid()) {
        clickTarget.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
        clickTarget.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
        clickTarget.click()
        menu = panel() || await wait(panel, 420, valid)
      }
      if (!valid()) return

      let handledByBeisen = false
      if (dates && menu && (host.matches('.next-range-picker-trigger,.next-date-picker,.mtd-date-picker') || menu.querySelector('table,.t-date-picker__panel,.phoenix-calendar,.ant-calendar,.ant-picker-panel,.el-picker-panel,.ud__picker-panel,.next-calendar,.next-calendar2,.next-range-picker-panel,.mtd-month-calendar,.mtd-date-calendar') || menu.matches('.t-date-picker__panel-container,.phoenix-calendar,.phoenix-date-picker,.ant-calendar,.ant-calendar-picker-container,.ant-picker-dropdown,.el-picker-panel,.ud__picker-dropdown,.throne-biz-date-range-picker-panel,.next-calendar-panel,.next-calendar2-panel,.next-date-picker-panel,.next-range-picker-panel,.mtd-datepicker-pop'))) {
        const allowDefaultDay = f.k !== '出生日期'
        if (!await calendar(menu, f.val, valid, current, allowDefaultDay, f)) {
          return fail(f, '日期控件未确认（或缺少具体日，未补造）')
        }
        clicked = true
      } else if (menu && (menu.matches('.area-selector-container') || menu.querySelector('.area-selector-container'))) {
        if (!await beisenAreaSelector(menu, f, isArea, valid)) {
          return fail(f, '地区/选项弹窗未能确认选中')
        }
        clicked = true
        handledByBeisen = true
      } else {
        let path = isArea ? splitArea(f.val) : [String(f.val)]
        const splitWrap = isArea && host.closest('.cascader-plugins-wrap')
        if (splitWrap && path.length > 1) {
          const sibs = all('.ant-select', splitWrap).filter(vis)
          const segIdx = sibs.indexOf(host)
          if (segIdx >= 0) path = [path[Math.min(segIdx, path.length - 1)]]
        }
        for (let index = 0; index < path.length; index++) {
          if (!valid()) return
          // Single-level region dropdowns (e.g. province-only 籍贯) close immediately after index 0
          if (isArea && index > 0 && (!menu || !menu.isConnected || !vis(menu)) && equivalent(f, current())) break
          const last = index === path.length - 1
          const locate = () => {
            menu = panel() || menu
            if (!menu || !menu.isConnected || !vis(menu)) return null
            const list = options(menu)
            if (isArea) {
              return unique(list, t => areaName(t) === areaName(path[index])) ||
                (index === 0 && path.length > 1 ? unique(list, t => areaName(t) === areaName(path[path.length - 1])) : null)
            }
            return unique(list, t => norm(t) === norm(f.val)) || unique(list, matches) || (norm(f.val).length >= 2 && list.length === 1 && norm(text(list[0])).includes(norm(f.val)) ? list[0] : null)
          }
          let target = locate()
          if (!target && index === 0 && !dates) {
            if (f.part) target = await wait(locate, 250, valid)
            if (!target) {
              const search = menu?.querySelector('input:not([readonly],[type=hidden])')
                || host.querySelector('input:not([readonly],[type=hidden])')
                || host.querySelector('.rocket-select-selection-search-input,.ant-select-selection-search-input,.ant-select-search__field')
                || (e.tagName === 'INPUT' && !e.readOnly ? e : null)
              const canType = search && search.isConnected && !search.disabled &&
                (vis(search) || search.matches('.rocket-select-selection-search-input,.ant-select-selection-search-input,.ant-select-search__field'))
              if (canType && search.matches('input:not([type=password],[type=file])')) {
                typed = search === e
                search.focus({ preventScroll: true })
                const rawVal = /^(考试名称|外语等级)$/.test(f.k) ? String(f.val).replace(/[（(][^）)]*[）)]/g, '').trim() : String(f.val)
                const queryVal = f.part && (f.part.unit === '月' || f.part.unit === '日') ? String(Number(f.val)) : (isArea ? path[0] : rawVal)
                set(search, queryVal, true)
                search.dispatchEvent(new KeyboardEvent('keyup', { key: 'Unidentified', bubbles: true }))
              }
              // Hotjob school/city modal: if search box alone didn't filter the list, click matching province tab (e.g. 天津/宁夏)
              if (menu && menu.matches('.ant-modal-content') && !locate()) {
                await new Promise(r => setTimeout(r, 320))
                if (valid() && !locate()) {
                  const provNames = ['北京','天津','河北','山西','内蒙古','辽宁','吉林','黑龙江','上海','江苏','浙江','安徽','福建','江西','山东','河南','湖北','湖南','广东','广西','海南','重庆','四川','贵州','云南','西藏','陕西','甘肃','青海','宁夏','新疆','中国台湾','中国香港','中国澳门','海外']
                  const hitProv = provNames.find(p => String(f.val).includes(p))
                  if (hitProv) {
                    const tabEl = all('li,span,div,a,button', menu).find(el => available(el) && !el.children.length && el.textContent.trim() === hitProv)
                    if (tabEl) {
                      tabEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
                      tabEl.click()
                      await new Promise(r => setTimeout(r, 350))
                    }
                  }
                }
              }
            }
          }
          target = target || await wait(locate, 1100, valid)
          if (!target || !valid()) {
            if (isArea && index > 0 && equivalent(f, current())) break
            return valid() && fail(f, '没有唯一匹配的候选项')
          }
          const itemBox = target.closest('.area-item-container,.list-item-container') || target
          const snap = isArea ? options(menu).map(text).join('|') : ''
          const isAreaModal = menu && (menu.matches('.area-selector-container') || !!menu.querySelector('.area-selector-container,.area-footer-button,.area-icon-RadioUnchecked,.area-icon-CheckboxUnchecked'))
          const hasSelection = () => {
            if (!isAreaModal || !menu || !menu.isConnected || !vis(menu)) return true
            if (menu.querySelector('.area-icon-RadioChecked,.area-icon-CheckboxChecked,.phoenix-radio--checked')) return true
            return /已选(?:地区)?\s*[1-9]\d*\s*\//.test(menu.textContent || '')
          }
          const fireClick = el => {
            el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
            el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }))
            el.click()
          }
          const node = itemBox.querySelector(
            last
              ? '.icon-container,.area-icon-RadioUnchecked,.area-icon-CheckboxUnchecked,.phoenix-radio,.phoenix-checkbox,.el-checkbox__input'
              : '.area-text-label,.area-item-name,.ud__expandButton,.ud__tree__node__expandIcon'
          ) || target
          fireClick(node)
          clicked = true
          if (isArea && !last) {
            // Wait for next level options to load before matching index + 1
            await wait(() => {
              const curMenu = panel() || menu
              if (!curMenu || !curMenu.isConnected || !vis(curMenu)) return true
              return options(curMenu).map(text).join('|') !== snap
            }, 900, valid)
          } else if (last && isAreaModal) {
            // Verify selection registered in Beisen area/grid modal; fallback to alternate click targets if still 0/1
            if (!await wait(hasSelection, 260, valid)) {
              const alts = [
                itemBox.querySelector('.area-icon-RadioUnchecked,.area-icon-CheckboxUnchecked'),
                itemBox.querySelector('.area-text-label,.area-item-name'),
                itemBox
              ].filter(x => x && x !== node)
              for (const alt of alts) {
                fireClick(alt)
                if (await wait(hasSelection, 220, valid)) break
              }
            }
          }
        }
      }

      if (!handledByBeisen && menu && vis(menu) && valid()) {
        confirm(menu)
        await wait(() => !menu.isConnected || !vis(menu) || matches(current()), 300, valid)
      }
      if (!valid()) return
      // Let React/Vue commit the selection before blurring the input
      await wait(() => matches(current()), (handledByBeisen || host.matches?.('[class*="sd-Select-"]')) ? 500 : 280, valid)
      if (!valid()) return
      e.blur()
      if (!await wait(committed, 650, valid)) return valid() && fail(f, '未确认选中，或网页未保留')
      if (valid() && committed()) {
        finish(f, current, before !== current())
        setTimeout(() => { if (valid()) report() }, 400)
      }
    } finally {
      if (valid()) {
        if (typed && !clicked && e.value === String(f.val)) set(e, before)
        close(e, panel() || menu)
      }
    }
  }

  function choose(f) {
    if (queue.has(f.e)) return
    queue.add(f.e)
    tail = tail
      .then(() => interact(f))
      .catch(() => { if (live(f)) fail(f, '控件操作失败') })
      .finally(() => { queue.delete(f.e); report() })
  }

  return { choose, picker, pendingPickers: queue }
}

function jobPilotAlias(key, x, y) {
  const values = {
    婚姻状况: [['未婚', '未婚人士'], ['已婚', '已婚人士']],
    政治面貌: [['共青团员', '中国共产主义青年团团员', '团员'], ['中共党员', '中国共产党党员']],
    国籍: [['中国', '中华人民共和国', '中国大陆']],
    学位: [['学士', '学士学位'], ['硕士', '硕士学位'], ['博士', '博士学位']],
    学历: [['硕士', '硕士研究生', '研究生', '全日制硕士', '全日制硕士研究生'], ['博士', '博士研究生', '全日制博士'], ['大专', '专科', '大学专科'], ['本科', '大学本科', '全日制本科']],
    证件类型: [['身份证', '居民身份证', '中国居民身份证', '中国大陆身份证', '中国大陆居民身份证', '大陆居民身份证', '内地居民身份证', '第二代身份证', '第二代居民身份证']],
    兵役情况: [['无', '否', '未服兵役', '未服役', '没有'], ['有', '是', '已服兵役', '退役']],
    学习形式: [['全日制', '普通全日制', '统招全日制', '全国普通高等院校全日制', '全日制统招'], ['非全日制', '全国普通高等院校非全日制']],
    是否服从调剂: [['是', 'true', '服从'], ['否', 'false', '不服从']],
    是否接受基层工作: [['是', 'true'], ['否', 'false']],
    是否有亲属任职: [['是', 'true', '有'], ['否', 'false', '无']],
    考试名称: [['cet-4', 'cet4', '大学英语四级', '英语四级', '四级'], ['cet-6', 'cet6', '大学英语六级', '英语六级', '六级'], ['ielts', '雅思'], ['toefl', '托福']],
    外语等级: [['cet-4', 'cet4', '大学英语四级', '英语四级', '四级'], ['cet-6', 'cet6', '大学英语六级', '英语六级', '六级'], ['ielts', '雅思'], ['toefl', '托福']],
    熟练程度: [['精通', '母语', '流利'], ['熟练', '良好', '熟练掌握'], ['一般', '了解', '入门']]
  }
  const stripParen = s => String(s || '').toLowerCase().replace(/[（(][^）)]*[）)]/g, '').trim()
  const nx = String(x || '').toLowerCase(), ny = String(y || '').toLowerCase()
  const sx = stripParen(x), sy = stripParen(y)
  return values[key]?.some(a => {
    const lower = a.map(s => s.toLowerCase())
    return (lower.includes(nx) || lower.includes(sx)) && (lower.includes(ny) || lower.includes(sy))
  }) || false
}
