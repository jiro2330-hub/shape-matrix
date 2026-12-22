# 장소 설명의 "~다." 문장을 해요체("~해요.")로 바꾸는 도구. convert(text, unknown_set) 사용.
# 바꾸지 못한 끝말은 unknown 에 모이므로 VERB 표에 직접 추가할 것.
import re,json,sys
def has_batchim(ch):
    o=ord(ch)-0xAC00
    return 0<=o<11172 and o%28!=0
def jong(ch): return (ord(ch)-0xAC00)%28
VERB={ # 현재형 동사·형용사 → 해요체
'갈아입힌다':'갈아입혀요','기른다':'길러요','꼽힌다':'꼽혀요','손꼽힌다':'손꼽혀요','나타난다':'나타나요','내려다보인다':'내려다보여요',
'대표한다':'대표해요','돈다':'돌아요','돌아다닌다':'돌아다녀요','된다':'돼요','드러난다':'드러나요','들어온다':'들어와요','모른다':'몰라요',
'모인다':'모여요','반짝인다':'반짝여요','받친다':'받쳐요','보관한다':'보관해요','보인다':'보여요','엿보인다':'엿보여요','본다':'봐요','부른다':'불러요',
'북적인다':'북적여요','불린다':'불려요','비춘다':'비춰요','빛난다':'빛나요','상징한다':'상징해요','생긴다':'생겨요','속한다':'속해요',
'쓰인다':'쓰여요','여겨진다':'여겨져요','열린다':'열려요','올려진다':'올려져요','울린다':'울려요','이른다':'이르러요','이어진다':'이어져요',
'전해진다':'전해져요','준다':'줘요','지킨다':'지켜요','추정된다':'추정돼요','타오른다':'타올라요','퍼진다':'퍼져요','펼쳐진다':'펼쳐져요','한다':'해요',
'넘는다':'넘어요','않는다':'않아요','찾는다':'찾아요','평가받는다':'평가받아요',
'가파르다':'가팔라요','같다':'같아요','높다':'높아요','다르다':'달라요','단정하다':'단정해요','많다':'많아요','불과하다':'불과해요',
'아름답다':'아름다워요','않다':'않아요','어렵다':'어려워요','유명하다':'유명해요','크다':'커요',
}
def conv_word(w):
    # w: 마침표 앞 마지막 어절(따옴표·괄호 포함 가능)
    m=re.match(r"^(.*?)([)'\"」]*)$",w); core,tail=m.group(1),m.group(2)
    if not core or not re.search('[가-힣]$',core) and not core.endswith(("'다","'이다")): pass
    # 따옴표가 낀 경우: 교회'다 / 사원'이다
    q=re.match(r"^(.*)(['\"」])(이다|다)$",core)
    if q:
        base,qq,cop=q.groups(); last=base[-1]
        return base+qq+('이에요' if cop=='이다' else ('이에요' if has_batchim(last) else '예요'))+tail
    for k,v in VERB.items():
        if core.endswith(k) and (core==k or not core[:-len(k)] or True):
            if core.endswith(k): return core[:-len(k)]+v+tail
    if core.endswith('이다'): return core[:-2]+'이에요'+tail
    if core.endswith('다') and len(core)>=2:
        prev=core[-2]
        if re.match('[가-힣]',prev) and jong(prev)==20: return core[:-1]+'어요'+tail   # ㅆ 받침: 했다→했어요
        if re.match('[0-9a-zA-Z]',prev): return core[:-1]+'예요'+tail   # 64m다
        if not has_batchim(prev): return core[:-1]+'예요'+tail          # 하나다·도시다 (명사+다)
        return None
    if re.search('[가-힣]$',core):   # 명사로 끝난 조각: 유적. → 유적이에요.
        return core+('이에요' if has_batchim(core[-1]) else '예요')+tail
    return None
def convert(text, unknown):
    parts=re.split(r'(?<=\.)(\s+)',text)
    out=[]
    for p in parts:
        if p.strip()=='' or not p.endswith('.'): out.append(p); continue
        body=p[:-1]; paren=''
        if body.endswith(')') and '(' in body:
            i=body.rindex('('); body,paren=body[:i],body[i:]
        words=body.split(' '); w=words[-1]
        if re.search(r'[A-Z]\.[A-Z]$',body) or re.search(r'[0-9]$',w): out.append(p); continue
        nw=conv_word(w)
        if nw is None: unknown.add(w); out.append(p); continue
        words[-1]=nw; out.append(' '.join(words)+paren+'.')
    r=''.join(out)
    for a,b in [('되었','됐'),('되어 ','돼 '),('되어,','돼,')]: r=r.replace(a,b)
    return r
if __name__=='__main__':
    unk=set()
    import pathlib; st=json.load(open(pathlib.Path(__file__).resolve().parent.parent.parent/'src'/'stories.json',encoding='utf-8'))
    new={k:convert(v,unk) for k,v in st.items()}
    for k in list(st)[:4]+list(st)[80:83]: print(new[k]); print()
    print('UNKNOWN',unk)
