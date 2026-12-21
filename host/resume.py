import io, re, sys, contextlib
from pathlib import Path

def extract(data):
    if data.startswith(b'PK'):
        import docx
        doc=docx.Document(io.BytesIO(data))
        parts=[p.text for p in doc.paragraphs]+['\t'.join(c.text for c in row.cells) for t in doc.tables for row in t.rows]
        return '\n'.join(parts)[:32000],0
    import fitz
    with fitz.open(stream=data,filetype='pdf') as doc:
        if doc.needs_pass:raise ValueError('请先解除 PDF 密码保护')
        parts=[];count=0;engine=None
        for page in doc:
            txt=page.get_text(sort=True)
            if len(re.sub(r'\s','',txt))>25:
                parts.append(txt);continue
            if count>=12:raise ValueError('文件超过 12 页扫描页，请拆分后再导入')
            with contextlib.redirect_stdout(sys.stderr):
                if engine is None:
                    sys.path.insert(0,str(Path(__file__).parent/'ocr_lib'))
                    from rapidocr_onnxruntime import RapidOCR
                    from rapidocr_onnxruntime import utils
                    original=utils.SessionOptions
                    def options():
                        cfg=original()
                        cfg.intra_op_num_threads=3
                        cfg.inter_op_num_threads=1
                        return cfg
                    utils.SessionOptions=options
                    try:engine=RapidOCR()
                    finally:utils.SessionOptions=original
                    engine.text_detector.postprocess_op.box_thresh=0.35
                    engine.use_angle_cls=False
                scale=min(1600/page.rect.width,2400/page.rect.height)
                pix=page.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False,colorspace=fitz.csRGB)
                items,_=engine(pix.tobytes('png'))
            count+=1
            lines=[]
            for box,text,confidence in sorted(items or [],key=lambda v:sum(y for x,y in v[0])):
                x=min(x for x,y in box); cy=sum(y for x,y in box)/4
                height=max(y for x,y in box)-min(y for x,y in box)
                if not lines or cy-lines[-1][0]>height*.54:lines.append((cy,[]))
                lines[-1][1].append((x,text.strip()))
            parts.append('\n'.join('\t'.join(t for x,t in sorted(row)) for _,row in lines) or txt)
        return '\n'.join(parts)[:32000],count



PERIOD=r'((?:19|20)\d{2}[./年-]\d{1,2}月?)\s*(?:至|到|[-—–~－])\s*((?:19|20)\d{2}[./年-]\d{1,2}月?|至今)'
SECTIONS={
 '教育经历':'教育经历|教育背景|学历背景|教育信息',
 '实习经历':'工作/实习经历|实习经历|实习经验|工作经验|工作经历|实践经历|工作与实习经历',
 '项目经历':'项目经历|项目经验|科研经历|研究经历',
 '校园经历':'校园经历|社团经历|学校经历|在校经历',
 '专业技能':'专业技能|职业技能|个人技能|技能特长',
 '荣誉证书':'荣誉证书|技能证书|证书|奖项荣誉|获奖经历|荣誉奖励',
 '自我评价':'自我评价|个人评价|自我介绍'}
def parse(text):
    basic={};out={};sec='';row=None;last=None;statement={}
    def add(g,r):
        out.setdefault(g,[]).append(r)
        return r
    def date(s):
        parts=re.findall(r'\d+',s)
        return '-'.join([parts[0],parts[1].zfill(2)]) if len(parts)==2 else s
    def append(obj,k,v):
        orig=obj.get(k,'')
        sep='\n' if orig and (re.match(r'^.{2,12}[：:]',v) or orig.endswith('。')) else ''
        obj[k]=orig+sep+v
    top='\n'.join(text.splitlines()[:10])
    for k,pat in {
        '手机号':r'(?<!\d)(1[3-9]\d(?:[- ]?\d){8})(?!\d)',
        '邮箱':r'([a-zA-Z0-9_.+-]+@[a-zA-Z0-9.-]+\.[A-Za-z]{2,})',
        '姓名':r'姓名\s*[:：]?\s*([\u4e00-\u9fff]{2,4})(?=\s|$)',
        '出生日期':r'((?:19|20)\d\d[-./年]\d{1,2}(?:[-./月]\d{1,2})?)',
        '政治面貌':r'(中共预备党员|中共党员|共青团员|群众)',
        '性别':r'性别\s*[:：]?\s*(男|女)'
    }.items():
        m=re.search(pat,top if k!='出生日期' else '\n'.join(top.splitlines()[:3]))
        if m and not (k=='出生日期' and re.search(PERIOD,m.string)):
            basic[k]=re.sub(r'[- ]','',m[1]) if k=='手机号' else m[1]
    for i,line in enumerate(text.splitlines()):
        l=line.strip().lstrip('●•○·。，、 ').replace('Pyth0n','Python')
        if not l:continue
        title=re.sub(r'\s+','',l).rstrip('：:')
        g=next((g for g,pat in SECTIONS.items() if re.fullmatch(pat,title)),None)
        if g:sec=g;row=None;last=None;continue
        cols=[s.strip() for s in re.split(r'\t+|\s{2,}|\s*[|｜]\s*',l) if s.strip()]
        if not sec:
            if i<2 and cols and re.fullmatch(r'[\u4e00-\u9fff]{2,4}',cols[0]) and cols[0] not in ('个人简历','简历','个人信息','基本信息','求职简历'):
                basic.setdefault('姓名',cols[0])
            continue
        if sec=='荣誉证书':
            if '奖' in l:add('获奖经历',{'奖项名称':l})
            else:add('技能证书',{'证书名称':l})
            continue
        if sec in ('专业技能','自我评价'):
            append(statement,'其他素材' if sec=='专业技能' else '自我评价',l)
            continue
        m=re.search(PERIOD,l)
        if m or (sec=='校园经历' and row is None):
            rest=re.sub(PERIOD,'',l).strip(' \t|｜')
            c=[v.strip() for v in re.split(r'\t+|\s{2,}|\s*[|｜]\s*',rest) if v.strip()]
            if not c:continue
            row=add(sec,{})
            if m:
                a,b=('入学时间','毕业时间') if sec=='教育经历' else ('开始时间','结束时间')
                row.update({a:date(m[1]),b:date(m[2])})
            if sec=='教育经历':
                degree=re.search(r'博士|硕士|本科|专科|高中|大专',rest)
                if degree:row['学历']=degree[0]
                row['学校名称']=re.split(r'[·•]|博士|硕士|本科|专科|高中|大专',c[0])[0].strip()
                major=[v for v in c[1:] if not degree or v!=degree[0]]
                if major:row['专业名称']=major[0]
                last=None
            else:
                a,b,last={'实习经历':('公司名称','职位名称','工作描述'),'项目经历':('项目名称','项目角色','项目描述'),'校园经历':('组织名称','职务','活动描述')}[sec]
                row[a]=c[0]
                if len(c)>1:row[b]=c[1]
            continue
        if sec=='教育经历' and row is not None:
            if re.match(r'主修课程|主要课程',l):
                last='主修课程';l=re.sub(r'^主[修要]课程[:：]?\s*','',l)
            if l.startswith('荣誉'):
                add('获奖经历',{'奖项名称':re.sub(r'^荣誉[:：]?荣获?','',l)})
                last=None
        if row is not None and last:append(row,last,l)
    if basic:add('基本资料',basic)
    if statement:add('个人陈述',statement)
    return out

