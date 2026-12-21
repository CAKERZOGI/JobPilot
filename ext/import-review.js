function importValue(k,v){
 const raw=typeof v==='string'?v.trim():''
 if(!/时间|日期/.test(k))return raw
 const parts=raw.normalize('NFKC').match(/^(\d{4})\s*[年./-]\s*(\d{1,2})(?:\s*[月./-]\s*(\d{1,2}))?[月日]?$/)
 if(!parts||+parts[2]<1||+parts[2]>12)return raw
 return [parts[1],parts[2].padStart(2,'0'),parts[3]?.padStart(2,'0')].filter(Boolean).join('-')
}
function equalField(k,a,b){
 const norm=v=>importValue(k,v).normalize('NFKC').replace(/\s+/g,' ').trim()
 return norm(a)===norm(b)
}
function importPlan(packs,aiData){
 // One transaction for every file and AI result. Do not touch the editable form until Apply.
 const next=structuredClone(profile),changes=new Map()
 function collect(data,source){
   for(const g of groups){
     if(!Array.isArray(data?.[g])||(source==='AI'&&!groups.slice(1,7).includes(g)))continue
     for(const r of data[g]){
       const clean=Object.fromEntries(forms[g].map(k=>[k,importValue(k,r?.[k])]).filter(([,v])=>v))
       if(!Object.keys(clean).length)continue
       const key=forms[g][0],list=next[g]
       let target=list[0]
       if(repeat.includes(g)){
         if(!clean[key])continue
         let candidates=list.filter(t=>equalField(key,t[key],clean[key]))
         // Keep separate visits to the same employer, or degrees at the same university.
         for(const k of ['开始时间','入学时间','学历','获奖时间','取得时间']){
           if(!clean[k])continue
           candidates=candidates.filter(t=>!t[k]||equalField(k,t[k],clean[k]))
         }
         target=candidates.length===1?candidates[0]:list.find(t=>!Object.values(t).some(Boolean))
       }
       if(!target){target={};list.push(target)}
       const idx=list.indexOf(target)
       for(const [k,value] of Object.entries(clean)){
         const id=[g,idx,k].join('|')
         const original=profile[g][idx]?.[k]||''
         let entry=changes.get(id)
         if(!entry){
           entry={g,idx,k,original,target,choices:[]}
           changes.set(id,entry)
         }
         if(entry.choices.some(x=>equalField(k,x.value,value)))continue
         entry.choices.push({source,value})
         if(!target[k])target[k]=value
       }
     }
   }
 }
 packs.forEach((pack,i)=>collect(pack,packs.length>1?'文件 '+(i+1):'本机识别'))
 if(aiData)collect(aiData,'AI')
 const fields=[...changes.values()]
 for(const f of fields){
   const ai=f.choices.find(x=>x.source==='AI')
   const local=f.choices.find(x=>x.source!=='AI')
   f.pick=f.original?{source:'已有资料',value:f.original}:local||ai
   f.conflict=f.choices.some(x=>!equalField(f.k,x.value,f.pick.value))
   if(ai&&!local&&!f.original)f.note='AI 补充'
   else if(ai&&local)f.note='AI 建议'
   else if(!f.original)f.note='新增'
   else f.note=f.conflict?'与已有资料不同':'已一致'
 }
 return {next,fields}
}
function reviewImport(packs,aiData){
 const {next,fields}=importPlan(packs,aiData)
 const conflicts=fields.filter(x=>x.conflict)
 const commit=()=>{
   for(const f of fields)f.target[f.k]=f.pick.value
   profile=next;dirty=true;$('dialog').close();render()
   toast('已导入到表单，核对后点击「保存资料」')
 }
 if(!aiData&&!conflicts.length&&fields.length){commit();return}
 const content=el('div'),buttons=row(),selectors=[]
 const added=fields.filter(x=>!x.original).length
 const extra=fields.filter(x=>x.note==='AI 补充').length
 const edits=fields.filter(x=>x.note==='AI 建议').length
 if(aiData)content.append(el('p','AI 对照简历文字，提取教育、实习、项目、校园、获奖和证书信息。姓名和联系方式沿用本机识别结果。'),
   el('h3',extra||edits?'AI 补充 '+extra+' 项，另有 '+edits+' 项与本机识别不同。':'AI 没有提供额外的字段或不同的写法。'))
 content.append(el('p','可新增 '+added+' 项，'+conflicts.length+' 项有不同版本。已填写的资料默认保留。'))
 if(conflicts.length){
   function pickAll(mode){
     for(const {f,s} of selectors){
       f.pick=mode==='keep'?f.options[0]:f.options.find(x=>x.source==='AI')||f.options.at(-1)
       s.value=String(f.options.indexOf(f.pick))
     }
   }
   content.append(row(btn('全部保留原值',()=>pickAll('keep')),btn(aiData?'优先采用 AI 建议':'优先采用导入值',()=>pickAll('new'))))
   for(const f of conflicts){
     const s=el('select'),block=el('div','','line')
     f.options=[f.pick,...f.choices.filter(x=>!equalField(f.k,x.value,f.pick.value))]
     for(const [i,option] of f.options.entries()){
       s.add(new Option('采用'+option.source,i))
       block.append(el('small',option.source),el('pre',option.value))
     }
     s.onchange=()=>f.pick=f.options[+s.value]
     block.prepend(el('h3',[f.g,repeat.includes(f.g)?f.target[forms[f.g][0]]:'',f.k].filter(Boolean).join(' · ')))
     block.append(s);content.append(block);selectors.push({f,s})
   }
 }
 for(let g of groups){
   const subset=fields.filter(x=>x.g===g&&!x.conflict)
   if(!subset.length)continue
   const detail=el('details')
   detail.append(el('summary',g+' · '+subset.length+' 项'))
   for(let f of subset)detail.append(el('small',f.note+' · '+(repeat.includes(g)?'第 '+(f.idx+1)+' 条 · ':'')+f.k),el('pre',f.pick.value))
   if(subset.some(f=>f.note==='AI 补充'))detail.open=true
   content.append(detail)
 }
 if(fields.length)buttons.append(btn('一次导入到资料表',commit,'primary'))
 else content.append(el('p','未找到可导入的完整记录，请检查源文件。','warn'))
 const d=dialog(aiData?'AI 整理结果':'核对导入资料',content,buttons)
 d.scrollTop=0
}
