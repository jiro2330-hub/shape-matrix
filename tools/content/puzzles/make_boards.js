const{E3,nbs,lns}=require('./eng3.js');const fs=require('fs');let seed=16000+[...(process.argv[2]||'')].reduce((a,c)=>a*7+c.charCodeAt(0),0);const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},ri=n=>Math.floor(R()*n),pick=a=>a[ri(a.length)],sh=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=ri(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const I=[...Array(16).keys()],rows=b=>[0,1,2,3].map(r=>b.slice(r*4,r*4+4).reduce((a,x)=>a+x,0)),cols=b=>[0,1,2,3].map(c=>b[c]+b[c+4]+b[c+8]+b[c+12]);
const NB=I.map(i=>[i>3&&i-4,i<12&&i+4,i%4>0&&i-1,i%4<3&&i+1].filter(x=>x!==false)),pop=m=>{let c=0;while(m){m&=m-1;c++}return c};
const out={};const T0=()=>Date.now();
const best=(ms,f)=>{let b=null;const t=T0();while(T0()-t<ms){const x=f();if(x&&(!b||x.sc>b.sc))b=x}return b};
// 1 지우기
const del=h=>best(4000,()=>{const b=I.map(()=>3+ri(4)),k=I.map(()=>R()<.55?1:0);const kb=b.map((x,i)=>x*k[i]),r=rows(kb),c=cols(kb);if(r.concat(c).some(x=>!x))return;
 const o=[0,1,2,3].map(q=>[...Array(16).keys()].filter(m=>[0,1,2,3].reduce((s,j)=>s+(m>>j&1?b[q*4+j]:0),0)===r[q]));let n=0;for(const a of o[0])for(const d of o[1])for(const e of o[2])for(const f of o[3])if([0,1,2,3].every(j=>[a,d,e,f].reduce((s,m,q)=>s+(m>>j&1?b[q*4+j]:0),0)===c[j]))n++;if(n!==1)return;
 const w=o.reduce((s,x)=>s*x.length,1);return{sc:h?w:-Math.abs(w-6),b,sol:k,r,c,w}});
// 2 자리 바꾸기
const swp=k=>best(1500,()=>{const g=I.map(()=>pick([0,3,4,5,6])),b=g.slice(),sol=[];const u=sh(I);for(let q=0;q<k;q++){const i=u[q*2],j=u[q*2+1];if(g[i]===g[j]||(i>>2)===(j>>2)||i%4===j%4)return;[b[i],b[j]]=[b[j],b[i]];sol.push([i,j])}const r=rows(g),c=cols(g);const bad=rows(b).filter((x,i)=>x!==r[i]).length+cols(b).filter((x,i)=>x!==c[i]).length;return{sc:bad,b,r,c,sol}});
// 3 줄 밀기 / 4 네 칸 돌리기
const mv=(b,m)=>{b=b.slice();const[t,i,d]=m;if(t==='r'||t==='c'){const x=[0,1,2,3].map(q=>t==='r'?i*4+q:q*4+i),v=x.map(q=>b[q]);x.forEach((q,z)=>b[q]=v[(z-d+4)%4])}else{const x=[i,i+1,i+5,i+4],v=x.map(q=>b[q]);x.forEach((q,z)=>b[q]=v[(z-d+4)%4])}return b};
const uni=(b,t)=>[0,1,2,3].every(q=>[1,2,3].every(z=>t==='c'?b[q]===b[q+z*4]:b[q*4]===b[q*4+z]));
const scr=(ms,t,k,cm=ms)=>{const key=b=>b.join('');for(;;){const p=sh([3,4,5,6]);let b=I.map(i=>t==='c'?p[i%4]:p[i>>2]),s=[];const us=new Set();for(let q=0;q<k;q++){let m;do m=pick(ms);while(us.has(m[0]+m[1]));us.add(m[0]+m[1]);b=mv(b,m);s.unshift([m[0],m[1],-m[2]])}
 // 더 짧은 풀이가 없는지 확인
 let f=[b],seen=new Set([key(b)]),ok=!uni(b,t);for(let d=1;ok&&d<k;d++){const n=[];for(const x of f)for(const m of cm){const y=mv(x,m),z=key(y);if(seen.has(z))continue;if(uni(y,t)){ok=false;break}seen.add(z);n.push(y)}f=n}if(ok&&(k<4||s[0][0]==='q'||(s.some(m=>m[0]==='r')&&s.filter(m=>m[0]==='c').length>1)))return{b,sol:s,k}}};
const SL=[];for(const t of'rc')for(let i=0;i<4;i++)for(const d of[1,-1])SL.push([t,i,d]);const RT=[0,1,2,4,5,6,8,9,10].flatMap(i=>[['q',i,1],['q',i,-1]]);
// 5 같은 합으로 나누기
const con=[];for(let m=1;m<65536;m++){const s=31-Math.clz32(m&-m);let v=1<<s,ch=1;while(ch){ch=0;for(let i=0;i<16;i++)if(m>>i&1&&!(v>>i&1)&&NB[i].some(j=>v>>j&1)){v|=1<<i;ch=1}}if(v===m&&pop(m)<8&&pop(m)>1)con.push(m)}
const by=I.map(i=>con.filter(m=>(m&-m)===1<<i));
const cut=(n,h)=>best(9000,()=>{const b=I.map(()=>3+ri(4)),t=b.reduce((a,x)=>a+x);if(t%n)return;const S=t/n;const sm=m=>{let s=0;for(let i=0;i<16;i++)if(m>>i&1)s+=b[i];return s};const cand=by.map(a=>a.filter(m=>sm(m)===S));let c=0,sol,nd=0;const go=(u,l)=>{if(c>1)return;if(u===65535){c++;sol=l;return}const i=31-Math.clz32(~u&-~u&65535);for(const m of cand[i])if(!(m&u)){nd++;go(u|m,[...l,m])}};go(0,[]);if(c!==1||sol.filter(m=>[0,1,2,3].some(q=>m===(15<<q*4)||m===(4369<<q))).length>1)return;return{sc:h?nd:-nd,b,S,n,sol:sol.map(m=>I.filter(i=>m>>i&1)),nd}});
// 6 길 잇기
const paths={};const ed=I.filter(i=>i<4||i>11||i%4===0||i%4===3);
const allp=(s,e)=>paths[s+','+e]||(paths[s+','+e]=(()=>{const o=[];const go=(p,m)=>{const l=p[p.length-1];if(l===e){o.push(p);return}for(const j of NB[l])if(!(m>>j&1))go([...p,j],m|1<<j)};go([s],1<<s);return o})());
const path=(lo,hi,am)=>best(700,()=>{const s=pick(ed),e=pick(ed);if(s===e||NB[s].includes(e))return;const P=allp(s,e),p=pick(P);if(p.length<lo||p.length>hi)return;const b=I.map(()=>3+ri(4)),f=p=>{const k=b.map((x,i)=>p.includes(i)?x:0);return[rows(k),cols(k)]};const[r,c]=f(p),z=r+'|'+c;if(P.filter(q=>{const[a,d]=f(q);return a+'|'+d===z}).length!==1)return;
 // 줄 하나만으로 정해지지 않을수록 어려움
 const amb=r.map((t,q)=>[...Array(16).keys()].filter(m=>[0,1,2,3].reduce((s,j)=>s+(m>>j&1?b[q*4+j]:0),0)===t).length).reduce((a,x)=>a*x,1);return{sc:-Math.abs(Math.log(amb/am)),b,s,e,r,c,sol:p,amb}});
// 7 숨은 값
const val=(K,mc,ez)=>best(1300,()=>{const b=I.map(()=>ri(K));if(new Set(b).size<K)return;const v=sh([1,2,3,4,5,6,7,8,9]).slice(0,K);const L=[...[0,1,2,3].map(r=>[0,1,2,3].map(c=>b[r*4+c])),...[0,1,2,3].map(c=>[0,1,2,3].map(r=>b[r*4+c]))],sum=L.map(l=>l.reduce((s,x)=>s+v[x],0));
 const cnt=sh=>{let n=0;const a=[];const go=d=>{if(n>1)return;if(d===K){if(sh.every(q=>L[q].reduce((s,x)=>s+a[x],0)===sum[q]))n++;return}for(let x=1;x<10;x++)if(!a.slice(0,d).includes(x)){a[d]=x;go(d+1)}};go(0);return n};
 let s=[0,1,2,3,4,5,6,7];if(cnt(s)!==1)return;for(const q of sh(s)){const t=s.filter(x=>x!==q);if(t.length>=mc&&cnt(t)===1)s=t}
 const easy=s.filter(q=>new Set(L[q]).size===1).length;if(!ez&&easy)return;const two=s.filter(q=>new Set(L[q]).size===2).length;return{sc:-Math.abs(s.length-mc)*2-(ez?Math.abs(two-2)+Math.abs(easy-1)*2:two),b,K,sol:v,sum:sum.map((x,q)=>s.includes(q)?x:null)}});
// 8 깨진 석판
const piece=(ns)=>{const g=Array(16).fill(-1);let k=0;for(const n of ns){const f=g.indexOf(-1),c=[f];g[f]=k;while(c.length<n){const o=c.flatMap(i=>NB[i]).filter(j=>g[j]<0);if(!o.length)return null;const j=pick(o);g[j]=k;c.push(j)}k++}return g};
const slab=h=>best(6000,()=>{const g=piece(h?sh([3,3,3,2,3,2]):sh([4,4,4,4]));if(!g||g.includes(-1))return;const b=I.map(()=>pick([0,3,4,5,6])),r=rows(b),c=cols(b);const P=[...new Set(g)].map(k=>{const a=I.filter(i=>g[i]===k),mr=Math.min(...a.map(i=>i>>2)),mc=Math.min(...a.map(i=>i%4));return{c:a.map(i=>[(i>>2)-mr,i%4-mc,b[i]]),at:[mr,mc]}});
 const pl=P.map(p=>{const o=[];const H=Math.max(...p.c.map(x=>x[0])),W=Math.max(...p.c.map(x=>x[1]));for(let y=0;y+H<4;y++)for(let x=0;x+W<4;x++)o.push(p.c.map(q=>[(q[0]+y)*4+q[1]+x,q[2]]));return o});
 let n=0,fits=0;const G=Array(16).fill(-1);const go=()=>{if(n>1||fits>4000)return;const f=G.indexOf(-1);if(f<0){fits++;if(rows(G)+''===r+''&&cols(G)+''===c+'')n++;return}for(let k=0;k<P.length;k++)if(!us[k])for(const o of pl[k])if(o.some(q=>q[0]===f)&&o.every(q=>G[q[0]]<0)){us[k]=1;o.forEach(q=>G[q[0]]=q[1]);go();o.forEach(q=>G[q[0]]=-1);us[k]=0}},us=[];go();if(n!==1)return;return{sc:h?fits:-Math.abs(fits-3),P:sh(P),r,c,fits}});
// 9 합 10 없애기
const fall=(b,m)=>{const o=Array(16).fill(0);for(let c=0;c<4;c++){let y=3;for(let r=3;r>=0;r--){const i=r*4+c;if(b[i]&&!m.includes(i)){o[y*4+c]=b[i];y--}}}return o};
const grp=b=>{const o=[],s=new Set();const go=(a,t)=>{if(t===10){const k=a.slice().sort((x,y)=>x-y).join();if(!s.has(k)){s.add(k);o.push(a)}return}for(const j of new Set(a.flatMap(i=>NB[i])))if(b[j]&&!a.includes(j)&&t+b[j]<=10)go([...a,j],t+b[j])};for(const i of I)if(b[i])go([i],b[i]);return o};
const ten=pt=>best(1600,()=>{const b=I.map(()=>pick([3,4,5,6,4,6]));if(b.reduce((a,x)=>a+x)%10)return;const dead=new Map();const go=x=>{const k=x.join('');if(dead.has(k))return dead.get(k);if(x.every(q=>!q))return[];for(const g of grp(x)){const r=go(fall(x,g));if(r){const z=[g,...r];dead.set(k,z);return z}}dead.set(k,null);return null};const s=go(b);if(!s)return;let w=0;for(let t=0;t<120;t++){let x=b;for(;;){const g=grp(x);if(!g.length)break;x=fall(x,pick(g))}if(x.every(q=>!q))w++}const p=w/120;if(!w)return;return{sc:-Math.abs(Math.log(p/pt)),b,sol:s,p}});
// 10 탑 층수
const LA=[];{const P=[];const pm=(a,l)=>l.length?l.forEach((x,i)=>pm([...a,x],l.filter((_,j)=>j!==i))):P.push(a);pm([],[1,2,3,4]);const go=a=>{if(a.length===4){LA.push(a.flat());return}for(const p of P)if(a.every(q=>q.every((x,i)=>x!==p[i])))go([...a,p])};go([])}
const see=a=>{let m=0,n=0;for(const x of a)if(x>m){m=x;n++}return n};const LN=[];for(let c=0;c<4;c++)LN.push([0,1,2,3].map(r=>r*4+c));for(let c=0;c<4;c++)LN.push([3,2,1,0].map(r=>r*4+c));for(let r=0;r<4;r++)LN.push([0,1,2,3].map(c=>r*4+c));for(let r=0;r<4;r++)LN.push([3,2,1,0].map(c=>r*4+c));
const CL=LA.map(b=>LN.map(l=>see(l.map(i=>b[i]))));
const tow=h=>best(1500,()=>{const q=ri(LA.length),cl=CL[q];let s=[...Array(16).keys()].map(x=>'c'+x).concat(h?[]:sh(I).slice(0,3).map(x=>'g'+x));const cnt=s=>LA.filter((b,z)=>s.every(k=>{const n=+k.slice(1);return k[0]==='c'?CL[z][n]===cl[n]:b[n]===LA[q][n]})).length;if(cnt(s)!==1)return;for(const k of sh(s)){if(!h&&(k[0]==='g'||s.length<=12))continue;if(h&&s.length<=6)break;const t=s.filter(x=>x!==k);if(cnt(t)===1)s=t}
 const strong=s.filter(k=>k[0]==='c'&&(cl[+k.slice(1)]===4||cl[+k.slice(1)]===1)).length;return{sc:h?-s.length-strong*1.5:strong,sol:LA[q],cl:cl.map((x,n)=>s.includes('c'+n)?x:null),g:I.filter(i=>s.includes('g'+i))}});
// 11 함께 뒤집기
const FM=I.map(i=>[i,...NB[i]].reduce((m,j)=>m|1<<j,0)),mn=new Map();for(let m=0;m<65536;m++){let s=0;for(let i=0;i<16;i++)if(m>>i&1)s^=FM[i];const p=pop(m);if(!mn.has(s)||p<mn.get(s))mn.set(s,p)}
const flip=k=>{const a=[...mn].filter(x=>x[1]===k);return{b:pick(a)[0],k}};out.flip=[flip(3),flip(6)];
// 12 모든 줄 같은 합
const mag=gv=>best(1500,()=>{const V=[0,3,4,5,6],S=pick([14,15,16,17,18]),RW=[];for(const a of V)for(const b of V)for(const c of V)for(const d of V)if(a+b+c+d===S)RW.push([a,b,c,d]);const dg=b=>b[0]+b[5]+b[10]+b[15]===S&&b[3]+b[6]+b[9]+b[12]===S;let b;for(let t=0;t<3000;t++){const x=[pick(RW),pick(RW),pick(RW)],l=[0,1,2,3].map(c=>S-x[0][c]-x[1][c]-x[2][c]);if(l.every(v=>V.includes(v))){const y=[...x,l].flat();if(dg(y)){b=y;break}}}if(!b||new Set(b).size<4)return;const inv=V.map(v=>b.filter(x=>x===v).length);
 const cnt=g=>{let n=0;const o=[0,1,2,3].map(r=>RW.filter(w=>w.every((x,c)=>!g.includes(r*4+c)||x===b[r*4+c])));for(const x of o[0])for(const y of o[1]){if(x.some((v,c)=>S-v-y[c]>12||S-v-y[c]<0))continue;for(const z of o[2]){const l=[0,1,2,3].map(c=>S-x[c]-y[c]-z[c]);if(l.some((v,c)=>!V.includes(v)||(g.includes(12+c)&&v!==b[12+c])))continue;const q=[...x,...y,...z,...l];if(!dg(q))continue;if(V.some((v,i)=>q.filter(u=>u===v).length!==inv[i]))continue;if(++n>1)return n}}return n};
 let g=I.slice();for(const i of sh(I)){if(g.length<=gv)break;const t=g.filter(x=>x!==i);if(cnt(t)===1)g=t}return{sc:-Math.abs(g.length-gv),sol:b,g,S}});
const sums3=(N,b)=>lns(N).map(L=>L.reduce((s,i)=>s+b[i],0));
function part(N,lo,hi){const nb=nbs(N),g=Array(N*N).fill(-1);let k=0;for(;;){const f=g.indexOf(-1);if(f<0)break;const n=lo+ri(hi-lo+1),c=[f];g[f]=k;while(c.length<n){const o=c.flatMap(i=>nb[i]).filter(j=>g[j]<0);if(!o.length)break;const j=pick(o);g[j]=k;c.push(j)}if(c.length<lo)return null;k++}return[...Array(k).keys()].map(z=>g.map((x,i)=>x===z?i:-1).filter(i=>i>=0))}
const mk={
del(N){const b=Array.from({length:N*N},()=>3+ri(4)),k=b.map(()=>R()<.55?1:0),s=sums3(N,b.map((v,i)=>v*k[i]));if(s.some(x=>!x))return;const l={N,b,sol:k,r:s.slice(0,N),c:s.slice(N)};let K=b.map(()=>-1),h=0,n=0;while(K.includes(-1)){const d=E3.del.next(l,K);if(!d)return;if(d.hard)h++;K[d.i]=d.v;n++}return{l,h}},
cut(N){const P=part(N,3,5);if(!P)return;const S=pick(N>5?[17,18,19]:[15,16,17,18]),b=[];for(const a of P){let v,t=0;do v=a.map(()=>3+ri(4));while(v.reduce((x,y)=>x+y)!==S&&++t<200);if(t>=200)return;a.forEach((i,z)=>b[i]=v[z])}if([3,4,5,6].some(v=>{const n=b.filter(x=>x===v).length;return n<2||n>N*N*.4}))return;const l={N,b,S,sol:P};const A=E3.cut.all(l);if(A.length>2600)return;const U=Array(N*N).fill(0);let h=0,n=0;while(U.includes(0)){const d=E3.cut.next(l,A,U);if(!d)return;if(d.hard)h++;d.a.forEach(i=>U[i]=1);n++}return{l,h}},
slab(N,hard){const P=part(N,N>4?4:hard?2:3,N>4?5:hard?4:5);if(!P||P.length>6)return;const b=Array.from({length:N*N},()=>pick([0,3,4,5,6])),s=sums3(N,b);const l={N,P:P.map(a=>{const y=Math.min(...a.map(i=>Math.floor(i/N))),x=Math.min(...a.map(i=>i%N));return{c:a.map(i=>[Math.floor(i/N)-y,i%N-x,b[i]]),at:[y,x]}}),r:s.slice(0,N),c:s.slice(N)};if(new Set(l.P.map(p=>JSON.stringify(p.c))).size<l.P.length)return;if(l.P.some(p=>Math.max(...p.c.flat().filter((_,z)=>z%3<2))>3))return;for(let i=l.P.length-1;i>0;i--){const j=ri(i+1);[l.P[i],l.P[j]]=[l.P[j],l.P[i]]}const G=b.map(()=>-1),D=l.P.map(()=>0);let h=0;while(D.includes(0)){const d=E3.slab.next(l,G,D);if(!d)return;if(d.hard)h++;d.o.c.forEach(([i,v])=>G[i]=v);D[d.o.k]=1;if(d.o.at.join()!==l.P[d.o.k].at.join())return}return{l,h}}};

const RM=RT.filter(x=>x[2]<0),RP=RT.filter(x=>x[2]>0),vm=require('vm');
const PLAN=vm.runInNewContext(fs.readFileSync(__dirname+'/../../../src/parts/js_plan.js','utf8')+';PLAN');
const m3=(k,N,w)=>{const t=Date.now();let b=null;while(Date.now()-t<9000){const x=mk[k](N,w);if(!x)continue;const sc=-Math.abs(x.h-w);if(!b||sc>b.sc)b={...x,sc};if(!b.sc)break}return b?b.l:m3(k,N,Math.max(0,w-1))};
const H=x=>x.toString(16),MK={
slide:(d,i)=>{const l=scr(SL,'c',Math.max(i<6?1:i<60?2:3,1+Math.min(4,Math.round(d*4.4))));return l.b.join('')+','+l.sol.map(m=>(m[0]==='r'?0:4)+m[1]+(m[2]>0?0:8)).map(H).join('')},
rot:(d,i)=>{const l=scr(RM,'r',Math.max(i<6?1:i<60?2:3,1+Math.min(4,Math.round(d*4.4))),RP);return l.b.join('')+','+l.sol.map(m=>H(m[1])).join('')},
flip:(d,i)=>{const l=flip(Math.max(i<4?1:i<12?2:i<60?3:i<140?4:5,1+Math.round(d*6)));return H(l.b)+','+l.k},
cut:d=>{const l=m3('cut',d<.18?4:d<.55?5:6,Math.round(d<.18?d*5:d<.55?(d-.18)*6:(d-.55)*8));const g=[];l.sol.forEach((a,k)=>a.forEach(i=>g[i]=H(k)));return l.N+','+l.S+','+l.b.join('')+','+g.join('')},
slab:d=>{const l=m3('slab',d<.28?4:5,Math.round(d<.28?d*6:(d-.28)*5));return l.N+','+l.P.map(p=>p.at.join('')+p.c.map(c=>c.join('')).join('')).join(',')},
ten:d=>{const l=ten(.8*Math.pow(.02,d));return l.b.join('')+','+l.sol.map(g=>g.map(H).join('')).join(',')},
path:d=>{const l=path(d<.2?5:d<.5?7:9,d<.2?8:d<.5?11:15,3*Math.pow(200,d));return l.b.join('')+','+l.sol.map(H).join('')},
val:d=>{const l=val(d<.4?4:5,d<.25?5:4,d<.55);return l.K+','+l.b.join('')+','+l.sol.join('')+','+l.sum.map(x=>x==null?0:1).join('')},
mag:d=>{const l=mag(Math.round(10-7*d));return l.sol.join('')+','+H(l.g.reduce((m,i)=>m|1<<i,0))}};
const k=process.argv[2],want=[];for(let v=1;v<=PLAN.total;v++)if(PLAN.kind[v]===k)want.push(PLAN.diff[v]);
const from=+process.argv[3]||0,to=+process.argv[4]||want.length,o=[],seen=new Set();
for(let i=from;i<Math.min(to,want.length);i++){let x,t=0;do x=MK[k](want[i],i);while((!x||seen.has(x))&&++t<12);if(!x)throw k+i;seen.add(x);o.push(x);if(i%20===0)console.log(k,i,want.length)}
fs.writeFileSync(`${process.argv[5]||'.'}/${k}_${String(from).padStart(3,'0')}.txt`,o.join('\n'));console.log(k,'끝',o.length,'같은 판',o.length-new Set(o).size);
