    /* =========================================================================
     * v15: 그림 맞추기 새로 만듦 (장소 그림 200곳 공통, 세로 그림 *_poster.webp)
     *   조각 20개를 한 화면에 흩어 놓고 조각끼리, 또는 그림틀에 붙인다. 맞추기 전에는 이름과 색을 숨긴다.
     *   openJigsaw(장소, 끝나면 할 일, 처음 가는 곳인지). 맞추던 상태는 state.save.jigNow 에 하나만 남긴다.
     * ========================================================================= */
    var openJigsaw;
    (function () {
/* ---------- 그림 맞추기 v2: 세로 그림, 부드러운 조각, 틀에도 붙는 한 판 ----------
   조각마다 그림판(canvas) 하나. 덩어리(g) = 그림자 층 + 조각 층. 좌표는 완성 그림의 왼쪽 위가 0,0 */
let J=null;const JC=4,JR=5,$=id=>document.getElementById(id),tone=(f,d,at=0,v=.1)=>Sound.tone(f,d,'triangle',v*.8,at);
const BOX=()=>$('modal-jigsaw');
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
function jEdge(A,B,flat,r){const dx=B[0]-A[0],dy=B[1]-A[1],P=(u,v)=>[A[0]+dx*u-dy*v,A[1]+dy*u+dx*v];if(flat)return{A,B,s:[[P(1/3,0),P(2/3,0),B]]};
 const g=r()<.5?1:-1,k=r(),j=()=>(r()-.5)*.07,b=(r()-.5)*.16;let q;
 if(k<.24){const a=.13+r()*.05;q=[[[.16,a],[.34,a],[.5,0]],[[.66,-a],[.84,-a],[1,0]]]}               // 물결
 else{const t=k<.46?.082:.1+r()*.012,w=k<.46?2.900:2,h=k<.46?2.700:3,c=j()*.6,d=j()*.5;                 // 넓은 버섯 / 둥근 꼭지
  q=[[[.2,j()],[.5+b+d,-t+c],[.5-t+b,t+c]],[[.5-w*t+b-d,h*t+c],[.5+w*t+b-d,h*t+c],[.5+t+b,t+c]],[[.5+b+d,-t+c],[.8,j()],[1,0]]]}
 return{A,B,s:q.map(x=>x.map(([u,v])=>P(u,v*g)))}}
const jRev=e=>{const p=[e.A,...e.s.map(x=>x[2])],o=[];for(let k=e.s.length-1;k>=0;k--)o.push([e.s[k][1],e.s[k][0],p[k]]);return{A:e.B,B:e.A,s:o}};
const jTo=(p,e)=>e.s.forEach(x=>p.bezierCurveTo(x[0][0],x[0][1],x[1][0],x[1][1],x[2][0],x[2][1]));
function _open(e,done,mystery){const m=getEraMeta(eraStart(e)),src=posterOf(m);if(!src){openPlaque(e,done);return}
 const sv=state.save.jigNow,old=sv&&sv.e===e?sv:null,seed=old?old.seed:Math.floor(Math.random()*1e9),box=BOX();box.classList.remove('rev','rev2','edge','hidden');$('jig-edge').classList.remove('on');$('jrev').innerHTML='';$('jig-title').textContent=mystery?'여기는 어디일까요?':m.baseName;
 const st=$('jig-stage'),SW=st.clientWidth,SH=st.clientHeight,IH=Math.min(SH*.5,SW*.8*1.25),IW=IH*.8,cw=IW/JC,ch=IH/JR,r=rng(seed),PV=[],HE=[],VE=[];
 for(let y=0;y<=JR;y++){PV.push([]);for(let x=0;x<=JC;x++)PV[y].push([x*cw+(x&&x<JC?(r()-.5)*cw*.16:0),y*ch+(y&&y<JR?(r()-.5)*ch*.16:0)])}
 for(let y=0;y<=JR;y++){HE.push([]);for(let x=0;x<JC;x++)HE[y].push(jEdge(PV[y][x],PV[y][x+1],y===0||y===JR,r))}
 for(let y=0;y<JR;y++){VE.push([]);for(let x=0;x<=JC;x++)VE[y].push(jEdge(PV[y][x],PV[y+1][x],x===0||x===JC,r))}
 J={e,done,m,src,mystery,seed,IW,IH,cw,ch,SW,SH,F:[(SW-IW)/2,Math.max(8,SH*.02)],p:[],g:{},z:20,mv:old?old.mv:0,run:0,hp:0,view:{s:1,x:0,y:0},pt:new Map(),t0:Date.now(),res:Math.min(3,(window.devicePixelRatio||1)*1.5)};const j=J;
 for(let y=0;y<JR;y++)for(let x=0;x<JC;x++){const i=y*JC+x,sd=[HE[y][x],VE[y][x+1],jRev(HE[y+1][x]),jRev(VE[y][x])],path=new Path2D();path.moveTo(...PV[y][x]);sd.forEach(s=>jTo(path,s));path.closePath();const q=sd.flatMap(s=>s.s.flat()).concat([PV[y][x]]),x0=Math.min(...q.map(a=>a[0]))-6,y0=Math.min(...q.map(a=>a[1]))-6,w=Math.max(...q.map(a=>a[0]))-x0+6,h=Math.max(...q.map(a=>a[1]))-y0+6;
  j.p.push({i,x,y,sd,path,x0,y0,w,h,g:i,nb:[y?i-JC:-1,x<JC-1?i+1:-1,y<JR-1?i+JC:-1,x?i-1:-1],edge:!x||!y||x===JC-1||y===JR-1})}
 const wd=$('jig-world');wd.innerHTML=`<div class="jfr" style="left:${j.F[0]}px;top:${j.F[1]}px;width:${IW}px;height:${IH}px"></div>`;
 // 처음에는 그림틀 아래 5칸씩 4줄로 겹치지 않게
 const sl=rng(seed+7),ord=j.p.map((_,i)=>i);for(let i=19;i>0;i--){const k=Math.floor(sl()*(i+1));[ord[i],ord[k]]=[ord[k],ord[i]]}const ty=j.F[1]+IH+ch*.32,rh=(SH-ty-4)/4;
 const mk=(id,mem,off,lock)=>{const el=document.createElement('div');el.className='jg';el.innerHTML='<div class="js"></div><div class="jf"></div>';wd.append(el);j.g[id]={id,mem,off,lock,z:lock?1:++j.z,el};mem.forEach(i=>j.p[i].g=id)};
 if(old)old.g.forEach(([m,x,y,l])=>mk(m[0],m,l?j.F.slice():[x*IW,y*IH],l));else ord.forEach((i,k)=>{const p=j.p[i];mk(i,[i],[Math.max(p.w*.4+5,Math.min(SW-p.w*.4-5,(k%5+.5)*SW/5))-(p.x0+p.w/2),Math.min(ty+(Math.floor(k/5)+.5)*rh,SH-p.h*.4-5)-(p.y0+p.h/2)],0)});
 const im=new Image();im.onload=()=>{if(J!==j)return;j.im=im;Object.values(j.g).forEach((g,k)=>{jBuild(g);jPut(g);if(!g.lock){g.el.style.setProperty('--d',k*24+'ms');g.el.classList.add('in');setTimeout(()=>g.el.classList.remove('in'),900)}});jInfo();if(!old){for(let q=0;q<5;q++)tone(300+q*55,.07,q*.09,.05)}};im.onerror=()=>{if(J===j){J=null;box.classList.add('hidden');openPlaque(e,done)}};im.src=src;jView();jInfo()}
/* 조각 그리기: 같은 덩어리 안쪽 변은 틈 없이 메우고, 바깥 변에만 빛과 그늘 */
function jDraw(p){const j=J,k=j.res,mk=()=>{const c=document.createElement('canvas');c.width=Math.ceil(p.w*k);c.height=Math.ceil(p.h*k);c.style.cssText=`left:${p.x0}px;top:${p.y0}px;width:${p.w}px;height:${p.h}px`;const x=c.getContext('2d');x.scale(k,k);x.translate(-p.x0,-p.y0);return[c,x]},out=(q)=>!(p.nb[q]>=0&&j.p[p.nb[q]].g===p.g);
 const[c,x]=mk();x.fill(p.path);x.lineWidth=1.4;p.sd.forEach((s,q)=>{if(!out(q)){const a=new Path2D();a.moveTo(...s.A);jTo(a,s);x.stroke(a)}});x.globalCompositeOperation='source-in';x.drawImage(j.im,0,0,j.IW,j.IH);x.globalCompositeOperation='source-atop';x.lineJoin=x.lineCap='round';
 const o=new Path2D();p.sd.forEach((s,q)=>{if(out(q)){o.moveTo(...s.A);jTo(o,s)}});x.save();x.translate(-.9,-.9);x.strokeStyle='rgba(0,0,0,.34)';x.lineWidth=2.6;x.stroke(o);x.restore();x.save();x.translate(1,1);x.strokeStyle='rgba(255,255,255,.62)';x.lineWidth=2;x.stroke(o);x.restore();x.strokeStyle='rgba(20,25,15,.42)';x.lineWidth=.9;x.stroke(o);
 const[d,y]=mk();y.fillStyle='#1c2414';y.fill(p.path);return[c,d]}
function jBuild(g){const S=g.el.children[0],C=g.el.children[1];S.innerHTML=C.innerHTML='';const b=g.mem.map(i=>J.p[i]),x=(Math.min(...b.map(p=>p.x0))+Math.max(...b.map(p=>p.x0+p.w)))/2,y=(Math.min(...b.map(p=>p.y0))+Math.max(...b.map(p=>p.y0+p.h)))/2;g.el.style.transformOrigin=`${x}px ${y}px`;g.mem.forEach(i=>{const[c,d]=jDraw(J.p[i]);C.append(c);S.append(d)});g.el.classList.toggle('lock',!!g.lock);g.el.classList.toggle('one',!g.lock&&g.mem.length===1)}
const jPut=g=>{g.el.style.translate=`${g.off[0]}px ${g.off[1]}px`;g.el.style.zIndex=g.z};
function jInfo(){const j=J,d=Object.values(j.g).reduce((s,g)=>s+(g.lock||g.mem.length>1?g.mem.length:0),0);$('jn').textContent=`${d} / 20`;$('jbar').style.width=d*5+'%';$('jig-hint').textContent=`힌트 ${3-j.hp}`;$('jig-hint').disabled=j.hp>=3}
const jSave=()=>{const j=J;if(!j||j.fin)return;state.save.jigNow={e:j.e,seed:j.seed,mv:j.mv,g:Object.values(j.g).map(g=>[g.mem,+(g.off[0]/j.IW).toFixed(4),+(g.off[1]/j.IH).toFixed(4),g.lock?1:0])};persistSave()};
function jView(an){const v=J.view,w=$('jig-world');w.style.transition=an?'transform .35s cubic-bezier(.2,.8,.2,1)':'none';w.style.transform=`translate(${v.x}px,${v.y}px) scale(${v.s})`}
function jZoom(f,cx,cy,an){const j=J;if(!j||j.fin)return;cx??=j.SW/2;cy??=j.SH/2;const v=j.view,n=Math.max(.6,Math.min(3.5,v.s*f));v.x=cx-(cx-v.x)*n/v.s;v.y=cy-(cy-v.y)*n/v.s;v.s=n;jView(an)}
const jFit=()=>{if(!J||J.fin)return;J.view={s:1,x:0,y:0};// 화면 밖으로 나간 조각을 안으로
 Object.values(J.g).forEach(g=>{if(g.lock)return;const b=g.mem.map(i=>J.p[i]),x0=Math.min(...b.map(p=>p.x0)),y0=Math.min(...b.map(p=>p.y0)),x1=Math.max(...b.map(p=>p.x0+p.w)),y1=Math.max(...b.map(p=>p.y0+p.h));g.off=[Math.max(-x0,Math.min(J.SW-x1,g.off[0])),Math.max(-y0,Math.min(J.SH-y1,g.off[1]))];g.el.classList.add('snap');jPut(g);setTimeout(()=>g.el.classList.remove('snap'),260)});jView(1);jSave()};
const jThr=()=>Math.min(J.cw,J.ch)*.27,jNear=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<jThr();
// 지금 놓으면 붙을 상대: 이웃 덩어리나 그림틀
function jMate(g){const j=J;for(const i of g.mem)for(const q of j.p[i].nb)if(q>=0){const h=j.g[j.p[q].g];if(h!==g&&jNear(g.off,h.off))return h}return !g.lock&&jNear(g.off,j.F)?'F':null}
function jHit(x,y){const j=J,cx=document.createElement('canvas').getContext('2d'),gs=Object.values(j.g).filter(g=>!g.lock).sort((a,b)=>b.z-a.z);for(const g of gs)for(const i of g.mem)if(cx.isPointInPath(j.p[i].path,x-g.off[0],y-g.off[1]))return g;let b=null,bd=24/j.view.s;for(const g of gs)for(const i of g.mem){const p=j.p[i],d=Math.hypot(x-g.off[0]-p.x0-p.w/2,y-g.off[1]-p.y0-p.h/2)-p.w/2;if(d<bd){bd=d;b=g}}return b}
const js=$('jig-stage'),jP=e=>{const r=js.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
js.addEventListener('pointerdown',e=>{const j=J;if(!j||j.fin||!j.im||e.target.closest('button'))return;e.preventDefault();try{js.setPointerCapture(e.pointerId)}catch(x){}const p=jP(e);j.pt.set(e.pointerId,p);jGlow();
 if(j.pt.size===2){if(j.md==='g')jDrop();const[a,b]=[...j.pt.values()];j.md='z';j.o={d:Math.hypot(a[0]-b[0],a[1]-b[1]),m:[(a[0]+b[0])/2,(a[1]+b[1])/2],...j.view};return}if(j.pt.size>2)return;
 const v=j.view,g=jHit((p[0]-v.x)/v.s,(p[1]-v.y)/v.s);if(g){g.z=++j.z;j.md='g';j.o={g,p,off:g.off.slice()};g.el.classList.add('lift');jPut(g);tone(360,.04,0,.05)}else{j.md='p';j.o={p,x:v.x,y:v.y}}});
js.addEventListener('pointermove',e=>{const j=J;if(!j||!j.pt.has(e.pointerId))return;const p=jP(e),v=j.view,o=j.o;j.pt.set(e.pointerId,p);
 if(j.md==='z'&&j.pt.size>1){const[a,b]=[...j.pt.values()],n=Math.max(.6,Math.min(3.5,o.s*Math.hypot(a[0]-b[0],a[1]-b[1])/Math.max(1,o.d)));v.s=n;v.x=(a[0]+b[0])/2-(o.m[0]-o.x)*n/o.s;v.y=(a[1]+b[1])/2-(o.m[1]-o.y)*n/o.s;jView()}
 else if(j.md==='g'){const g=o.g;g.off=[o.off[0]+(p[0]-o.p[0])/v.s,o.off[1]+(p[1]-o.p[1])/v.s];jPut(g);const m=jMate(g);if(m!==o.m){if(o.m&&o.m.el)o.m.el.classList.remove('near');g.el.classList.toggle('near',!!m);if(m&&m.el)m.el.classList.add('near');if(m)tone(760,.03,0,.03);o.m=m}}
 else if(j.md==='p'){v.x=o.x+p[0]-o.p[0];v.y=o.y+p[1]-o.p[1];jView()}});
const jEnd=e=>{const j=J;if(!j||!j.pt.has(e.pointerId))return;j.pt.delete(e.pointerId);if(j.md==='g')jDrop();else if(j.md==='z'&&j.pt.size){j.md='p';j.o={p:[...j.pt.values()][0],x:j.view.x,y:j.view.y}}else if(!j.pt.size)j.md=null};js.addEventListener('pointerup',jEnd);js.addEventListener('pointercancel',jEnd);
js.addEventListener('wheel',e=>{if(!J)return;e.preventDefault();const p=jP(e);jZoom(e.deltaY<0?1.12:1/1.12,...p)},{passive:false});
function jDrop(){const j=J,{g,off}=j.o;j.md=null;document.querySelectorAll('.jg.near').forEach(x=>x.classList.remove('near'));g.el.classList.remove('lift');if(Math.hypot(g.off[0]-off[0],g.off[1]-off[1])<3)return;j.mv++;
 let hit=0,m;while((m=jMate(g))){hit++;g.el.classList.add('snap');if(m==='F'){g.off=j.F.slice();g.lock=1}else{g.off=m.off.slice();g.lock=g.lock||m.lock;m.mem.forEach(i=>{g.mem.push(i);j.p[i].g=g.id});m.el.remove();delete j.g[m.id]}if(g.lock){g.off=j.F.slice()}}
 if(!hit){j.run=0;tone(210,.05,0,.05);jSave();return jInfo()}
 j.run++;if(g.lock)g.z=1;jBuild(g);jPut(g);const el=g.el;el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');setTimeout(()=>el.classList.remove('snap','pop'),480);
 const f=440*Math.pow(1.0595,Math.min(j.run,9)*2);tone(f,.12,0,.12);tone(f*1.5,.2,.06,.09);if(j.run>1){const c=$('jcombo');c.textContent=`${j.run}번 연속`;c.classList.remove('on');void c.offsetWidth;c.classList.add('on')}
 jInfo();if(Object.keys(j.g).length===1)jWin();else jSave()}
/* 힌트: 붙는 두 조각을 빛나게 (3번) */
const jGlow=()=>{document.querySelectorAll('.jg.tip').forEach(x=>x.classList.remove('tip'))};
$('jig-hint').onclick=()=>{const j=J;if(!j||j.fin||j.hp>=3)return;jGlow();const gs=Object.values(j.g).sort((a,b)=>a.mem.length-b.mem.length);for(const g of gs)for(const i of g.mem)for(const q of j.p[i].nb)if(q>=0&&j.p[q].g!==g.id){j.hp++;j.view={s:1,x:0,y:0};jView(1);[g,j.g[j.p[q].g]].forEach(x=>{x.el.classList.add('tip');if(!x.lock){x.z=++j.z;jPut(x)}});tone(880,.2,0,.08);return jInfo()}};
$('jig-edge').onclick=()=>{const on=BOX().classList.toggle('edge');$('jig-edge').classList.toggle('on',on);if(J)Object.values(J.g).forEach(g=>g.el.classList.toggle('dimm',on&&!g.mem.some(i=>J.p[i].edge)))};
$('jig-in').onclick=()=>jZoom(1.3,undefined,undefined,1);$('jig-out').onclick=()=>jZoom(1/1.3,undefined,undefined,1);$('jig-fit').onclick=jFit;
$('btn-jig-skip').onclick=()=>{if(J&&!J.fin)jWin(1)};const shutJ=()=>{J=null;BOX().classList.add('hidden');BOX().classList.remove('rev','rev2','edge');$('jrev').innerHTML='';$('jig-world').innerHTML='';_themeKey='';paintShell()};
// 나가면 맞추던 상태가 남음. 새 장소로 떠나던 길이면 홈으로 돌아가고, 다음에 여정부터 다시
$('btn-jig-back').onclick=()=>{jSave();const g=J&&J.mystery;shutJ();if(g)showScreen('lobby')};
/* 완성: 틈이 사라지고 빛이 지나간 뒤, 그림이 화면을 채우며 장소가 드러남 */
function jWin(skip){const j=J;j.fin=1;jGlow();$('jcombo').classList.remove('on');BOX().classList.remove('edge');$('jig-edge').classList.remove('on');const g=Object.values(j.g)[0],e=j.e,m=j.m;if(state.save.jigNow&&state.save.jigNow.e===e)delete state.save.jigNow;state.save.jig=state.save.jig||{};let rw=0;if(!skip&&!state.save.jig[e]){rw=100;state.save.coins+=rw;state.save.jig[e]=1}persistSave();paintPlace(m);
 const box=js.getBoundingClientRect(),ro=$('jrev').getBoundingClientRect();if(!skip){g.off=j.F.slice();g.el.classList.add('snap');jPut(g);j.view={s:1,x:0,y:0};jView(1);const sw=document.createElement('div');sw.className='jsweep';sw.style.cssText=`left:${j.F[0]}px;top:${j.F[1]}px;width:${j.IW}px;height:${j.IH}px`;$('jig-world').append(sw);[523,659,784,1047,1319].forEach((f,q)=>tone(f,.4,.1+q*.11,.1))}
 setTimeout(()=>{if(J!==j)return;const r=$('jrev'),c=landmarkCountry(m.key),ru=chapterRuleSummary(e);r.innerHTML=`<img alt="" src="${j.src}" style="left:${box.left-ro.left+j.F[0]}px;top:${box.top-ro.top+j.F[1]}px;width:${j.IW}px;height:${j.IH}px;${skip?'opacity:0':''}"><div class="jv"></div><div class="jx"><small>${e}번째 장소${skip?'':` · ${j.mv}번 만에 맞췄어요${rw?` · +${rw}G`:''}`}</small><h2>${m.baseName}</h2><p class="jd">${m.date} · ${m.place}${c&&c.cont?` · ${c.cont}`:''}</p><p class="jy">${placeStory(m)}</p>${j.done?`<p class="jd">이곳의 퍼즐: ${[...ru.sizes.map(x=>`${x}×${x}`),...ru.rules].join(', ')}</p>`:''}<button id="btn-jig-go">${j.done?`레벨 ${state.selectedLevel} 시작`:'닫기'}</button></div>`;BOX().classList.add('rev');const im=r.querySelector('img');void im.offsetWidth;const W=ro.width,H=ro.height,h=Math.max(H*.72,W*1.25);im.classList.add('go');im.style.cssText=`left:${(W-h*.8)/2}px;top:0;width:${h*.8}px;height:${h}px;opacity:1`;
  setTimeout(()=>BOX().classList.add('rev2'),skip?250:850);$('btn-jig-go').onclick=()=>{const f=j.done;shutJ();if(f)f()}},skip?0:1350)}
    openJigsaw = _open;
    window._jigDebug = () => J;
    })();
