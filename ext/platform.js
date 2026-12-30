// Platform-aware DOM scanner for ATS forms (TDesign, Ant Design, Element, Beisen, Moka, ATSX, Hotjob, Feishu, Generic).
const jpPlatform = (() => {
  const configs = Object.entries(jpSelectors)
  const combine = k => [...new Set(configs.map(([, v]) => v[k]).filter(Boolean))].join(',')

  const panels = combine('option_container_selector')
  const options = combine('option_selector')
  const hosts = [
    combine('select_ancestor_classes'),
    combine('date_input_ancestor_classes'),
    combine('date_range_ancestor_classes'),
    '.t-select', '.t-select-input', '.t-date-picker', '.t-cascader',
    '.atsx-select', '[class*="sd-Select-"]', '.ant-select', '.ant-cascader-picker', '.rocket-select', '.phoenix-select',
    '.el-select', '.next-select', '.next-date-picker', '.mtd-select', '.mtd-date-picker', '.mtd-cascader', '.hc-select', '.hc-dropdown-select', '.ud__select', '.ant-picker', '.el-cascader', '.el-date-editor', '[role=combobox]'
  ].filter(Boolean).join(',')

  const custom = [
    '[role=combobox]:not(input,select,textarea)',
    '.phoenix-select', '.phoenix-radio-group', '.atsx-select', '.ud__select', '.ant-select', '.ant-cascader-picker', '.rocket-select', '.el-select', '.next-select', '.mtd-select', '.mtd-cascader', '.hc-select', '.hc-dropdown-select',
    '.t-select:not(:has(input))',
    '[aria-haspopup=listbox]:not(input,select,textarea)'
  ].join(',')

  const valueSelector = [
    '.ant-select-selection-item',
    '.ant-select-selection-selected-value',
    '.ant-cascader-picker-label',
    '.rocket-select-selection-item',
    '.next-tag-body',
    '.next-select-values',
    '.mtd-select-filter-label',
    '.mtd-select-multiple-item-label',
    '.mtd-select-selection',
    '.el-select__selected-item',
    '.phoenix-select__tagItem',
    '.phoenix-select__tipWrapper--visible',
    '.phoenix-select__placeHolder:not(.phoenix-select__placeHolder--show)',
    '.ud__select__selection-item',
    '.ud__select__selector__selectItem',
    '.atsx-select-selection-item',
    '.t-select__single',
    '.t-tag-input .t-tag',
    '[class*="sd-Input-display-value"]',
    '[data-selected-label]'
  ].join(',')

  const value = e => {
    if (!e) return ''
    if (e.matches?.('.phoenix-radio-group')) {
      const checked = e.querySelector('.phoenix-radio--checked,.phoenix-radio-checked,[class*="phoenix-radio--selected"],[aria-checked="true"]')
      return checked?.querySelector('.phoenix-radio__radio-text')?.textContent?.trim() || checked?.textContent?.trim() || ''
    }
    const tag = e.querySelector?.(valueSelector)?.textContent?.replace(/[×✕✖]/g, '').trim()
    if (tag && !/^[-—\s]*(请选择|请输入|请填写|please\s+(select|enter|input))/i.test(tag)) return tag
    if (e.getAttribute?.('aria-valuetext')) return e.getAttribute('aria-valuetext')
    if (typeof e.value === 'string' && e.value) return e.value
    const inner = e.querySelector?.('input:not([type=hidden])')
    if (inner?.value) return inner.value
    if (e.matches?.(custom) && !inner) {
      if (e.matches('.ant-select,.rocket-select,.el-select,.t-select,.phoenix-select,.atsx-select,.ud__select')) return ''
      const txt = e.innerText?.trim() || ''
      if (/^[-—\s]*(请选择|请输入|请填写|please\s+(select|enter|input))/i.test(txt)) return ''
      return txt
    }
    return ''
  }

  const record = 'article,.experience-item,.resume-item,[data-record],.form_part_container,.resume-entry,.repeat-item,.table-item-wrapper,[class*="apply-form-array-card-content"],.register-form-group-wrapper'
  const wrappers = [
    '.t-form__item', '.ant-form-item', '.el-form-item', '.atsx-form-item', '.next-form-item', '.mtd-form-item', '.hc-form-field', '.ud-formily-item',
    '.form-item', '.formItem', '.field', '.form-group', '.apply-item',
    '.field-item', '[class*="fieldItem"]', '.form-cell-inner', '.form-row', 'dl', '[class^="apply-field-"]'
  ].join(',')

  const labelSelectors = '.t-form__label,.el-form-item__label,.ant-form-item-label,.atsx-form-item-label,.next-form-item-label,.mtd-form-item-label,.hc-form-label,.hc-form-input-label,.ud-formily-item-label,.table-item-label,label,.label,.form-label,dt,[class*=field-label],[class*=fieldName],[class*=filedName]'
  const tree = jpSelectors.FEISHU_SELECTORS_CONFIG

  function scan(ctrl, vis) {
    const matched = configs.filter(([, v]) => {
      if (v.group_class && v.level1_class) {
        return document.querySelector(v.group_class + ',' + v.level1_class) && document.querySelector(v.level2_class)
      }
      if (v.group_class && v.level2_class) {
        return document.querySelector(v.group_class) && document.querySelector(v.level2_class)
      }
      return false
    })

    const join = k => matched.map(([, v]) => v[k]).filter(Boolean).join(',')
    const heads = join('level1_class')
    const labels = join('level2_class')
    const areas = join('group_class')

    const sections = new WeakMap()
    const names = new WeakMap()
    const required = new WeakSet()
    const controls = []

    const ignored = [
      panels,
      '[role=listbox]', '.common-unmodeled-layer', '.el-picker-panel',
      '.ant-picker-dropdown', '.rocket-select-dropdown', '.area-selector-container',
      '.ud__picker-dropdown', '.throne-biz-date-range-picker-panel',
      '.el-cascader__dropdown', '.ant-cascader-dropdown', '.el-popper', '.next-overlay-wrapper',
      '.next-calendar-panel', '.next-calendar2-panel', '.next-date-picker-panel',
      '.mtd-datepicker-pop', '.mtd-datepicker-pop-wrapper', '.mtd-select-popup', '.mtd-cascader-menus',
      '.hc-select-panel', '.hc-cascader-selector-panel', '.hc-dialog-dropdown',
      '.phoenix-calendar', '.phoenix-calendar-picker-container',
      '.t-popup', '.t-select__dropdown', '.t-date-picker__panel-container',
      '[role=menu]', 'nav'
    ].filter(Boolean).join(',')

    let heading = ''
    let lastLabel = null
    const native = ctrl + ',input[type=search][aria-autocomplete=list],.ud__select input[type=search],.atsx-select input[type=search],.rocket-select input[type=search]'
    const query = [native, custom, heads, labels, heads ? 'h1,h2,h3,h4,legend,[role=heading]' : ''].filter(Boolean).join(',')

    for (const e of document.querySelectorAll(query)) {
      if (e.closest(ignored) || e.disabled || e.matches('[aria-disabled=true],:disabled') || e.parentElement?.isContentEditable) continue
      if (heads && e.matches('h1,h2,h3,h4,legend,[role=heading]') && !e.matches(heads)) {
        heading = ''
        lastLabel = null
        continue
      }
      if (heads && e.matches(heads) && (vis(e) || !!e.closest('.form-cell'))) {
        heading = e.textContent.trim().slice(0, 60)
        lastLabel = null
        continue
      }
      if (labels && e.matches(labels) && !e.matches(native)) {
        lastLabel = e
        continue
      }
      if (e.matches(custom) && e.querySelector(custom)) continue
      const parent = e.parentElement?.closest(custom)
      if (parent && !e.matches(custom) && [...parent.querySelectorAll(native)].find(vis) !== e) continue
      if (e.matches(custom) && [...e.querySelectorAll(native)].some(vis)) continue
      if (!vis(e)) continue

      if (heading) sections.set(e, heading)
      const container = e.closest(wrappers + (areas ? ',' + areas : ''))
      let label = null
      if (labels) {
        for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) {
          if (lastLabel && n.contains(lastLabel) && !lastLabel.querySelector(native) && (!lastLabel.htmlFor || lastLabel.htmlFor === e.id)) {
            const between = [...n.querySelectorAll(native)].some(t => t !== e && (lastLabel.compareDocumentPosition(t) & 4) && (t.compareDocumentPosition(e) & 4))
            if (!between) label = lastLabel
            break
          }
          if (n === container) break
        }
      }
      const own = e.closest(wrappers)
      const nativeLabel = e.labels?.[0] && !(e.labels[0].contains(e) && e.labels[0].matches('[class*="sd-Input-container"],[class*="sd-Select-container"],.ud__input-input-wrap')) ? e.labels[0] : null
      const labelNode = label || nativeLabel || own?.querySelector(labelSelectors) || own?.parentElement?.closest(wrappers)?.querySelector(labelSelectors)
      if (labelNode && !names.has(e)) {
        const text = labelNode.textContent.trim().replace(/([*＊])?[?？]+$/, '$1')
        if (text) names.set(e, text)
      }
      if (
        labelNode && (
          /[*＊]/.test(labelNode.textContent) ||
          labelNode.matches('.required,.ant-form-item-required,.t-form__label--required') ||
          labelNode.querySelector('.required,.required-star,.is-required,[class*="requiredStar"]') ||
          own?.matches('.t-form__item--required,.is-required') ||
          !!own?.querySelector('.form-item__required,.icon-cus-bitian,.ud-formily-item-asterisk,label[required]')
        )
      ) {
        required.add(e)
      }
      controls.push(e)
    }

    let platform = matched.map(([k]) => k.split('_')[0]).join(' / ') || '通用'
    if (platform === '通用' && document.querySelector('.t-form__item,.t-input,.t-select')) platform = 'TDESIGN'
    else if (platform === '通用' && document.querySelector('.ud-formily-item,.ud__select,.ud__native-input')) platform = 'FEISHU'
    else if (platform === '通用' && document.querySelector('.next-form-item,.next-select')) platform = 'ALIBABA'
    else if (platform === '通用' && document.querySelector('.mtd-form-item,.mtd-select')) platform = 'MEITUAN'
    else if (platform === '通用' && document.querySelector('.hc-form-field,.rec-profile-block-title,.hc-dialog-window')) platform = 'HCM'
    else if (platform === '通用' && document.querySelector('.ant-form-item,.rocket-select')) platform = 'ANTD'
    return { controls, sections, names, required, areas, platform }
  }

  return { panels, options, hosts, custom, value, record, wrappers, labelSelectors, tree, scan }
})()

// Only expand corrections within one section and one semantic family.
function jpLearned(rules, context, label, rule) {
  if (!rule || !rules) return
  if (Object.hasOwn(rules, rule)) return rules[rule]
  if (!['教育经历', '实习经历', '工作经历', '项目经历', '校园经历'].includes(context)) return
  const family = s => s
    .replace(/^(本人|所在|就读|该段|此次|本次|本段|所属|曾任|具体)+/, '')
    .replace(/(的)?(全称|名称|名字)$/, '')
    .replace(/^(培养机构|培养单位|培养院校|高校|学校|大学|院校)$/, '学校')
    .replace(/^(雇主|用人单位|公司|企业|任职单位|实习单位)$/, '公司')
    .replace(/^(职务|职位|职称名称|岗位)$/, '岗位')
  const term = family(rule.split('|')[1])
  if (term.length < 2 || /本科|硕士|博士|最高|第一|联系人|紧急|证明|地址|电话|证件|时间|日期/.test(label)) return
  const hits = Object.entries(rules).filter(([key, x]) =>
    key.startsWith(context + '|') &&
    family(key.split('|')[1]) === term &&
    x?.g === context &&
    forms[context].includes(x.k) &&
    !/电话|姓名|学号|导师|编号|证明|地址|日期|时间/.test(x.k)
  )
  if (hits.length && new Set(hits.map(([, r]) => r.k)).size === 1) return hits[0][1]
}
