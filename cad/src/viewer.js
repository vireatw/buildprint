/* 築跡 CAD 圖 — opens DWG / DXF in the browser. Nothing is uploaded: the file is read on this device.
   Copyright (C) 2026 綠建築建設股份有限公司. Free software under the GNU General Public License, version 3; WITHOUT ANY WARRANTY. See cad/LICENSE.
   Built with cad/src/build.sh into cad/viewer.js.gz. Drawing engine: mlightcad cad-simple-viewer (MIT); DWG reader: LibreDWG (GPL-3.0). See cad/LICENSES.txt */
import { AcApDocManager, AcApSettingManager, acapFindText, acapListFindLayouts, acapNavigateToFindHit } from '@mlightcad/cad-simple-viewer'
import { AcDbDatabaseConverterManager, AcDbFileType, AcDbOsnapMode, acdbHostApplicationServices, acdbOsnapModesToMask, AcGeBox2d } from '@mlightcad/data-model'
import { AcDbLibreDwgConverter } from '@mlightcad/libredwg-converter'
import { AcTrMTextRenderer } from '@mlightcad/three-renderer'
import { FontManager } from '@mlightcad/mtext-renderer'

const $=s=>document.querySelector(s), esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
const DM=()=>AcApDocManager.instance, V=()=>DM().curView, DB=()=>DM().curDocument.database
const host=$('#cv'), svg=$('#ov'), bar=$('#mbar'), say=(t,ms)=>{ const e=$('#say'); e.textContent=t; e.hidden=!t; clearTimeout(say.t); if(ms) say.t=setTimeout(()=>{ e.hidden=true },ms) }
let CUR=null, bad=0, dark=true, touched=false
;['pointerdown','wheel'].forEach(t=>addEventListener(t,()=>{ touched=true },{capture:true,passive:true}))
// objects the engine gives up on are counted and told to the user instead of being lost silently
;['warn','error'].forEach(k=>{ const o=console[k]; console[k]=function(){ if(/Failed to convert entity/.test(String(arguments[0]))) bad++; return o.apply(console,arguments) } })

/* ---------- engine ---------- */
export async function start(urls){
  /* keep the last picture in the canvas, so the magnifier can copy from it */
  { const g=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(t,o){ return g.call(this,t,/webgl/.test(t)?Object.assign({},o,{preserveDrawingBuffer:true}):o) } }
  AcDbDatabaseConverterManager.instance.register(AcDbFileType.DWG,new AcDbLibreDwgConverter({convertByEntityType:false,useWorker:true,parserWorkerUrl:urls.dwg}))
  AcApDocManager.createInstance({container:host,autoResize:true,baseUrl:urls.base,simpleUi:false,notificationCenter:false,builtinOpenFileDialog:false,openFileProgressShowBrand:false,entityHoverEnabled:false,webworkerFileUrls:{dwgParser:urls.dwg,mtextRender:urls.mtext}})
  try{ const s=AcApSettingManager.instance; s.osnapModes=acdbOsnapModesToMask([AcDbOsnapMode.EndPoint,AcDbOsnapMode.MidPoint,AcDbOsnapMode.Center,AcDbOsnapMode.Intersection,AcDbOsnapMode.Quadrant,AcDbOsnapMode.Nearest]); s.isShowCommandLine=false; s.isShowToolbar=false; s.isShowEntityInfo=false; s.isShowViewCubeCompass=false }catch(e){}
  acdbHostApplicationServices().layoutManager.events.layoutSwitched.addEventListener(()=>{ [0,300,1500].forEach(t=>setTimeout(paint,t)); sheetName(); pts=[]; draw(); tell() })
  fontsReady(); requestAnimationFrame(tick)
}
/* the text workers must hold the font before the first drawing is drawn: otherwise its first few texts (often the grid numbers) can stay blank for good */
let FR=null; const fontsReady=()=>FR||(FR=(async()=>{ const R=AcTrMTextRenderer.getInstance(); await R.setLazyFontLoading(true); await R.setAwaitFontsBeforeDraw(true); await R.loadFonts([...FontManager.instance.getFontsToLoad()]) })().catch(e=>{ FR=null; console.log(e) }))
export async function open(name,buf,key){
  bad=0; CUR=null; meas.length=0; gone=[]; setTool(null); let ok=false
  await Promise.race([fontsReady(),new Promise(r=>setTimeout(r,20000))])
  try{ ok=await DM().openDocument(name,buf,{}) }catch(e){ console.log(e) }
  if(!ok) return false
  { let n=0; for(const b of DB().tables.blockTable.newIterator()){ if(/space/i.test(b.name)) for(const e of b.newIterator()){ if(e.viewHeight==null&&++n>0) break } if(n) break } if(!n) return false }   /* nothing in it: a cut-off download reads as an empty drawing */
  CUR={name,key}; loadScale(); sheetName(); document.title=name+' · 築跡'
  paint()
  setTimeout(()=>{ if(bad) say('有 '+bad+' 個物件這裡畫不出來，重要尺寸請對照原圖',7000) },2500)
  hold(null,()=>fit()); try{ DM().sendStringToExecute('SHORTCUTTOOLBARHIDE') }catch(e){} return true
}

const paint=()=>{ const c=dark?0x101418:0xffffff; if(V().backgroundColor!==c) V().backgroundColor=c }
/* ---------- sheets ---------- */
const sheets=()=>acapListFindLayouts(DB()).sort((a,b)=>a.tabOrder-b.tabOrder)
const curBtr=()=>V().activeLayoutBtrId, isModel=()=>curBtr()===V().modelSpaceBtrId
const niceSheet=n=>/^model$/i.test(n)?'模型（全部）':n.replace(/^[A-Z]?\d+_/,'').replace(/_/g,' ')
function sheetName(){ const s=sheets().find(x=>x.btrId===curBtr()); $('#sheet b').textContent=s?niceSheet(s.name):'圖紙'; $('#sheet').hidden=false }
function toSheet(id){ acdbHostApplicationServices().layoutManager.setCurrentLayoutBtrId(id,DB()); sheetName(); hold(id,()=>fit()) }
/* the engine zooms by itself when a big sheet has finished loading: keep our view until then, or until the user moves it */
let HID=0; function hold(id,go){ touched=false; const me=++HID, t0=Date.now(); let mark=''; const now=()=>{ const a=V().worldToScreen({x:0,y:0}), b=V().worldToScreen({x:100,y:0}); return Math.round(a.x)+','+Math.round(a.y)+','+Math.round(b.x) }; const f=()=>{ if(me!==HID||touched||Date.now()-t0>20000) return; try{ if((!id||curBtr()===id)&&now()!==mark){ go(); mark=now() } }catch(e){} setTimeout(f,350) }; setTimeout(f,150) }
/* a sheet is fitted to its paper (the title block), not to whatever was left lying beside it */
function vports(id){ id=id||curBtr(); const out=[]; if(id===V().modelSpaceBtrId) return out; const b=DB().tables.blockTable.getIdAt(id); if(!b) return out; for(const e of b.newIterator()){ if(e.viewHeight==null||e.number==null||e.number===1||!(e.height>0)) continue; const c=e.centerPoint, vc=e.viewCenter; if(Math.abs(e.viewHeight/e.height-1)<1e-6&&Math.abs(vc.x-c.x)<1e-3&&Math.abs(vc.y-c.y)<1e-3) continue;   /* the sheet's own window: the paper seen as it is, not a drawing */
    out.push({x0:c.x-e.width/2,x1:c.x+e.width/2,y0:c.y-e.height/2,y1:c.y+e.height/2,k:e.viewHeight/e.height,a:e.width*e.height,cx:c.x,cy:c.y,mx:e.viewCenter.x+(e.viewTarget?e.viewTarget.x:0),my:e.viewCenter.y+(e.viewTarget?e.viewTarget.y:0),tw:e.viewTwistAngle||0}) } return out }
/* show a box in the space between the top and bottom bars */
function show(b){ const W=host.clientWidth, H=host.clientHeight, t=84, d=86, m=8, w=b.max.x-b.min.x, h=b.max.y-b.min.y, u=Math.max(w/(W-2*m),h/(H-t-d)), cx=(b.min.x+b.max.x)/2, cy=(b.min.y+b.max.y)/2+(t-d)/2*u; V().zoomTo(new AcGeBox2d({x:cx-W*u/2,y:cy-H*u/2},{x:cx+W*u/2,y:cy+H*u/2}),1) }
/* where a point of the model shows on a sheet: the largest-scale window that holds it, the sheet in view first */
function onSheet(p){ const c=curBtr(), L=sheets().filter(s=>!/^model$/i.test(s.name)).sort((a,b)=>(b.btrId===c)-(a.btrId===c)); for(const s of L){ let B=null; for(const v of vports(s.btrId)){ if(Math.abs(v.tw)>1e-6) continue; const q={x:v.cx+(p.x-v.mx)/v.k,y:v.cy+(p.y-v.my)/v.k}; if(q.x>v.x0&&q.x<v.x1&&q.y>v.y0&&q.y<v.y1&&(!B||v.k<B.k)) B={s,q,k:v.k} } if(B) return B } return null }
function fit(last){ const v=V(); if(!v) return; try{ if(!isModel()){ const lay=[...DB().objects.layout.newIterator()].find(l=>l.blockTableRecordId===curBtr()); let B=null; const b=DB().tables.blockTable.getIdAt(curBtr()), P=vports().sort((a,c)=>c.a-a.a)[0]; const cx=P?(P.x0+P.x1)/2:0, cy=P?(P.y0+P.y1)/2:0
      for(const e of b.newIterator()){ if(e.viewHeight!=null) continue; let x; try{ x=e.geometricExtents }catch(err){ continue } if(!x||!isFinite(x.min.x)) continue; const w=x.max.x-x.min.x, h=x.max.y-x.min.y; if(P&&(x.min.x>cx||x.max.x<cx||x.min.y>cy||x.max.y<cy)) continue; if(P&&w*h<P.a) continue; if(!B||w*h<B.s) B={s:w*h,b:x} }
      if(B){ show(B.b); return } if(P){ show({min:{x:P.x0,y:P.y0},max:{x:P.x1,y:P.y1}}); return } }
    /* the model: everything drawn, leaving out the few things that lie far away from the rest */
    const L=[]; for(const e of DB().tables.blockTable.modelSpace.newIterator()){ let x; try{ x=e.geometricExtents }catch(err){ continue } if(x&&isFinite(x.min.x)&&isFinite(x.max.y)&&x.max.x>=x.min.x) L.push(x) }
    if(L.length){ const q=(f,p)=>{ const a=L.map(f).sort((m,n)=>m-n); return a[Math.min(a.length-1,Math.floor(a.length*p))] }, box=c=>({min:{x:q(x=>x.min.x,c),y:q(x=>x.min.y,c)},max:{x:q(x=>x.max.x,.99999-c),y:q(x=>x.max.y,.99999-c)}}), all=box(0), most=L.length>50?box(.02):all, wide=(a,m)=>a.max.x-a.min.x>4*(m.max.x-m.min.x)||a.max.y-a.min.y>4*(m.max.y-m.min.y), b=wide(all,most)?most:all; if(b.max.x-b.min.x>0||b.max.y-b.min.y>0){ show(b); return } }
    v.zoomToFitDrawing(1500) }catch(e){ try{ v.zoomToFitDrawing(1500) }catch(_){} } }

/* ---------- units ---------- */
const U={mm:['公釐 mm',.001],cm:['公分 cm',.01],m:['公尺 m',1]}
let UN={u:'cm',f:.01,src:'guess'}
/* the file may say its unit; most don't. Then the drawing's own dimensions tell: a typical one is about 3.6 in m, 360 in cm, 3600 in mm */
function guess(){ const iu=DB().insunits; if(iu===4) return 'mm'; if(iu===5) return 'cm'; if(iu===6) return 'm'
  const L=[]; for(const b of DB().tables.blockTable.newIterator()){ for(const e of b.newIterator()){ if(/Dimension/.test(e.type||'')&&e.measurement>0&&!/Angular/.test(e.type)) L.push(e.measurement); if(L.length>1500) break } }
  if(L.length<4) return null; L.sort((a,b)=>a-b); const q=L[L.length>>1]; return q<20?'m':q<1000?'cm':'mm' }
const saved=()=>{ try{ return JSON.parse(localStorage.getItem('bp-cad-unit')||'{}') }catch(e){ return {} } }
function loadScale(){ const s=CUR&&saved()[CUR.key]; if(s) UN=s; else { let u=null; try{ u=guess() }catch(e){} UN=u?{u,f:U[u][1],src:[4,5,6].includes(DB().insunits)?'file':'guess'}:{u:'cm',f:.01,src:'none'} } unitTag() }
function setUnit(o){ UN=o; try{ const a=saved(); a[CUR.key]=o; const k=Object.keys(a); if(k.length>60) delete a[k[0]]; localStorage.setItem('bp-cad-unit',JSON.stringify(a)) }catch(e){} unitTag(); draw() }
const unsure=()=>UN.src==='guess'||UN.src==='none', uName=()=>UN.u==='cal'?'已校正':U[UN.u][0].split(' ')[0]
function unitTag(){ const b=$('#unit'); b.classList.toggle('ask',unsure()); b.setAttribute('aria-label','設定（單位：'+uName()+(unsure()?'，還沒確認':'')+'）') }
/* on a sheet, lengths are paper lengths: multiply by the scale of the window the point sits in */
function scaleAt(p){ if(isModel()) return 1; const L=vports(); if(!L.length) return 1; const i=L.filter(v=>p.x>=v.x0&&p.x<=v.x1&&p.y>=v.y0&&p.y<=v.y1).sort((a,b)=>a.a-b.a)[0]; return i?i.k:0 }

/* ---------- measuring ---------- */
let told=null   /* the drawing whose guessed unit has been pointed out once */
let tool=null, pts=[], hover=null, gone=[], goneT=0, uiK=''; const meas=[]
/* taking finished measurements off the drawing: 清除 on the bar removes the newest one, the button above the tools removes all on this sheet; 復原 brings the last removal back */
const here=()=>CUR?meas.filter(M=>M.b===curBtr()):[]
function wipe(L){ if(!L.length) return; say(''); gone=L; L.forEach(M=>meas.splice(meas.indexOf(M),1)); clearTimeout(goneT); goneT=setTimeout(()=>{ gone=[]; ui() },8000); draw() }
function back(){ meas.push(...gone); gone=[]; draw() }
function ui(){ const n=here().length, g=gone.length, idle=!!tool&&tool!=='cal'&&!pts.length, k=[tool,pts.length,n,g].join(); if(k===uiK) return; uiK=k
  const u=$('#mundo'); u.textContent=idle&&n?'清除':idle&&g?'復原':'退一點'; u.disabled=!(pts.length||(idle&&(n||g))); const c=$('#mall'); c.hidden=!!tool||!(n||g); c.textContent=n?'清除量測'+(n>1?'（'+n+'）':''):'復原' }
const NAME={dist:'量距離',area:'量面積',ang:'量角度',cal:'校正'}
const fL=m=>m>=1?m.toFixed(3).replace(/0$/,'')+' m':(m*100).toFixed(1)+' cm', fA=a=>a.toFixed(2)+' m²', d2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function setTool(t){ tool=t; pts=[]; hover=null; document.body.classList.toggle('measuring',!!t); document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===t)); bar.hidden=!t; tell(); draw() }
function sum(M){ const P=M.p, k=M.k*UN.f; if(M.t==='ang'){ const a=Math.atan2(P[0].y-P[1].y,P[0].x-P[1].x), b=Math.atan2(P[2].y-P[1].y,P[2].x-P[1].x); let g=Math.abs(a-b)*180/Math.PI; if(g>180) g=360-g; return g.toFixed(1)+'°' }
  let L=0; for(let i=1;i<P.length;i++) L+=d2(P[i-1],P[i]); if(M.t!=='area') return fL(L*k); let S=0; P.forEach((p,i)=>{ const q=P[(i+1)%P.length]; S+=p.x*q.y-q.x*p.y }); return fA(Math.abs(S)/2*k*k) }
function tell(){ if(!tool) return; const n=pts.length, need={dist:2,area:3,ang:3,cal:2}[tool], M={t:tool,p:pts,k:pts.k||1}; let t
  if(tool==='dist') t=n<1?'點第一個位置':n<2?'點第二個位置':'總長 '+sum(M)+(n>2?'（'+(n-1)+' 段）':'')
  else if(tool==='area') t=n<3?'沿著邊界點角落（'+n+' 點）':'面積 '+sum(M)+'　周長 '+fL((M.p.reduce((s,p,i)=>s+d2(p,M.p[(i+1)%n]),0))*M.k*UN.f)
  else if(tool==='ang') t=['點第一邊','點角的頂點','點第二邊'][n]||'角度 '+sum(M)
  else t=['點一段已知長度的起點','點終點'][n]||'輸入實際長度'
  $('#mtxt').textContent=t; $('#mdone').disabled=n<need; $('#mdone').textContent=tool==='cal'?'輸入長度':'完成' }
function add(p){ const k=scaleAt(p); if(!k){ say('這裡在圖框外，請點在平面圖上',2600); return } if(pts.length&&Math.abs(k-pts.k)>pts.k*.001){ say('這兩點的比例不同，請在同一張圖內量',3200); return } if(!pts.length) pts.k=k
  if(tool==='area'&&pts.length>2&&px(d2(p,pts[0]))<16){ finish(); return } pts.push({x:p.x,y:p.y}); tell(); draw(); if((tool==='ang'&&pts.length===3)||(tool==='cal'&&pts.length===2)) finish() }
function finish(){ if(tool==='cal'){ const L=d2(pts[0],pts[1])*pts.k; const s=prompt('這一段實際是幾公分？（圖上標的數字）',(L*UN.f*100).toFixed(1)); const v=parseFloat(s); if(v>0){ setUnit({u:'cal',f:v/100/L,src:'cal'}); say('已校正，之後都用這個比例',2600) } setTool(null); return }
  gone=[]; meas.push({t:tool,p:pts.map(p=>({x:p.x,y:p.y})),k:pts.k,b:curBtr()}); pts=[]; hover=null; tell(); draw(); say(NAME[tool].slice(1)+'：'+sum(meas[meas.length-1]),3200) }
const S=p=>V().worldToScreen(p), px=w=>{ const a=S({x:0,y:0}), b=S({x:w,y:0}); return Math.abs(b.x-a.x) }
function shape(M,live){ const P=M.p.map(S); if(!P.length) return ''; const q=P.map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' '), dots=P.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="4.5"/>`).join(''); let h=''
  if(M.t==='area'&&P.length>2) h+=`<polygon points="${q}"/>`; else h+=`<polyline points="${q}"/>`
  const lab=(x,y,t,sm)=>{ const w=[...t].reduce((s,c)=>s+(c.charCodeAt(0)>255?15:8.6),0)*(sm?.86:1)+16; return `<g transform="translate(${x},${y})" class="${sm?'sm':''}"><rect x="${-w/2}" y="-13" width="${w}" height="26" rx="13"/><text y="5">${esc(t)}</text></g>` }
  const n=P.length, seg=(M.t==='dist'&&n>2)||(M.t==='area'); if(seg&&n>1&&n<14&&!(live&&M.t==='dist')){ const N=M.t==='area'&&n>2?n:n-1; for(let i=0;i<N;i++){ const a=P[i], b=P[(i+1)%n]; if(Math.hypot(a.x-b.x,a.y-b.y)<(M.t==='area'?84:64)) continue; h+=lab((a.x+b.x)/2,(a.y+b.y)/2,fL(d2(M.p[i],M.p[(i+1)%n])*M.k*UN.f),1) } }
  h+=dots; if(M.t==='ang'?n===3:n>1&&!(live&&M.t==='dist'&&n>2)&&M.t!=='cal'&&!(M.t==='area'&&n<3)){ let x,y; if(M.t==='area'){ x=P.reduce((s,p)=>s+p.x,0)/n; y=P.reduce((s,p)=>s+p.y,0)/n } else if(M.t==='ang'){ x=P[1].x; y=P[1].y-26 } else if(n===2){ x=(P[0].x+P[1].x)/2; y=(P[0].y+P[1].y)/2 } else { x=P[n-1].x; y=P[n-1].y-28 } h+=lab(x,y,(M.t==='dist'&&n>2?'共 ':'')+sum(M)) }
  return `<g class="${live?'live':''}">${h}</g>` }
function draw(){ ui(); if(!CUR){ svg.innerHTML=''; return } let h=''; const b=curBtr(); meas.forEach(M=>{ if(M.b===b) h+=shape(M) }); if(tool&&pts.length) h+=shape({t:tool,p:hover?pts.concat(hover):pts,k:pts.k},1)
  if(hot){ const s=S(hot); h+=`<circle class="hot" cx="${s.x}" cy="${s.y}" r="30"/>` }
  if(tool&&hover){ const s=S(hover); h+=hover.snap?`<rect class="snap" x="${s.x-8}" y="${s.y-8}" width="16" height="16"/>`:`<path class="cross" d="M${s.x-12} ${s.y}h24M${s.x} ${s.y-12}v24"/>` } svg.innerHTML=h }
let hot=null; const ping=q=>{ hot={x:q.x,y:q.y}; draw(); clearTimeout(ping.t); ping.t=setTimeout(()=>{ hot=null; draw() },4000) }
let last=''; function tick(){ requestAnimationFrame(tick); if(!CUR) return; const v=V(); if(!v) return; const a=v.worldToScreen({x:0,y:0}), b=v.worldToScreen({x:1000,y:1000}), k=a.x+','+a.y+','+b.x+','+b.y; if(k!==last){ last=k; if(meas.length||pts.length||hot) draw() } }
/* snapping: corners, middles, centres, crossings; else the nearest line; else the free point */
function snap(x,y,r){ const w=V().screenToWorld({x,y}); try{ const s=V().osnapResolver.resolve({cursorWcs:w,lastPoint:pts.length?{x:pts[pts.length-1].x,y:pts[pts.length-1].y,z:0}:undefined,hitRadiusPx:r}); if(s&&isFinite(s.x)) return {x:s.x,y:s.y,snap:true} }catch(e){} return {x:w.x,y:w.y} }

/* fingers while measuring: one finger places a point (hold and slide, a magnifier shows what is under the finger), two fingers move and zoom. The mouse clicks; its wheel and middle button still zoom and pan */
const T=new Map(); let pin=null, lone=false, loupe=$('#loupe')
const at=e=>{ const q=host.getBoundingClientRect(); return {x:e.clientX-q.left,y:e.clientY-q.top} }
function look(p){ const c=host.querySelector('canvas'); if(!c) return; const g=loupe.getContext('2d'), z=2, D=c.width/c.clientWidth, R=60, n=loupe.width; const s=S(hover); g.fillStyle=dark?'#101418':'#fff'; g.fillRect(0,0,n,n); try{ g.imageSmoothingEnabled=false; g.drawImage(c,(s.x-R/z)*D,(s.y-R/z)*D,2*R/z*D,2*R/z*D,0,0,n,n) }catch(e){} g.strokeStyle=hover.snap?'#FFD24D':'#FF5A5F'; g.lineWidth=3; g.beginPath(); g.moveTo(n/2-22,n/2); g.lineTo(n/2+22,n/2); g.moveTo(n/2,n/2-22); g.lineTo(n/2,n/2+22); g.stroke()
  const W=host.clientWidth; loupe.style.left=Math.max(66,Math.min(W-66,p.x))+'px'; loupe.style.top=(p.y>170?p.y-104:p.y+104)+'px'; loupe.hidden=false }
const move=p=>{ hover=snap(p.x,p.y,16); draw() }
let raf=0; const peek=p=>{ cancelAnimationFrame(raf); raf=requestAnimationFrame(()=>{ if(lone&&hover){ try{ V().isDirty=true }catch(e){} look(p) } }) }
host.addEventListener('pointerdown',e=>{ if(!tool||!CUR) return; if(e.pointerType==='mouse'){ if(e.button) return; e.stopPropagation(); e.preventDefault(); const p=at(e); move(p); const q=hover; hover=null; add(q); return }
  e.stopPropagation(); e.preventDefault(); T.set(e.pointerId,at(e)); try{ host.setPointerCapture(e.pointerId) }catch(_){} if(T.size===1){ lone=true; move(at(e)); peek(at(e)) } else { lone=false; hover=null; loupe.hidden=true; pin=null; draw() } },true)
host.addEventListener('pointermove',e=>{ if(!tool||!CUR) return; if(e.pointerType==='mouse'){ if(!e.buttons) move(at(e)); return } if(!T.has(e.pointerId)) return; e.stopPropagation(); T.set(e.pointerId,at(e)); if(lone){ move(at(e)); peek(at(e)); return }
  if(T.size>1){ const [a,b]=[...T.values()], m={x:(a.x+b.x)/2,y:(a.y+b.y)/2}, d=Math.hypot(a.x-b.x,a.y-b.y)||1; if(!pin) pin={d,w:V().screenToWorld(m),u:Math.abs(V().screenToWorld({x:1,y:0}).x-V().screenToWorld({x:0,y:0}).x)}; const u=pin.u*pin.d/d, W=host.clientWidth, H=host.clientHeight, x0=pin.w.x-m.x*u, y1=pin.w.y+m.y*u; V().zoomTo(new AcGeBox2d({x:x0,y:y1-H*u},{x:x0+W*u,y:y1}),1) } },true)
const up=e=>{ if(!tool||e.pointerType==='mouse'||!T.has(e.pointerId)) return; e.stopPropagation(); T.delete(e.pointerId); loupe.hidden=true; if(lone&&e.type==='pointerup'&&hover){ const q=hover; hover=null; add(q) } lone=false; if(T.size<2) pin=null; if(!T.size) hover=null; draw() }
host.addEventListener('pointerup',up,true); host.addEventListener('pointercancel',up,true)
;['click','touchstart','touchmove','touchend'].forEach(t=>host.addEventListener(t,e=>{ if(tool&&CUR){ e.stopPropagation(); if(t!=='click'&&e.cancelable) e.preventDefault() } },{capture:true,passive:false}))
addEventListener('keydown',e=>{ if(/INPUT|TEXTAREA/.test(e.target.tagName)) return; if(e.key==='Escape'){ if(pts.length){ pts=[]; hover=null; tell(); draw() } else if(tool) setTool(null); else sheet(null) } if(e.key==='Enter'&&tool&&!$('#mdone').disabled) finish() })

/* ---------- panels ---------- */
const pan=$('#panel'); let panK=null
function sheet(k){ if(!k||panK===k){ pan.hidden=true; panK=null } else { panK=k; pan.hidden=false; $('#ptitle').textContent={sheets:'圖紙',layers:'圖層',find:'找字',more:'更多',set:'設定'}[k]; P[k]() } document.querySelectorAll('[data-pan]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pan===panK)) }
const body=h=>{ $('#pbody').innerHTML=h; $('#pbody').scrollTop=0 }
const P={
  sheets(){ const c=curBtr(); body('<ul class="ls">'+sheets().map(s=>`<li><button data-b="${esc(s.btrId)}" aria-current="${s.btrId===c}">${esc(niceSheet(s.name))}</button></li>`).join('')+'</ul>'); $('#pbody').querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{ sheet(null); say('換圖中…',1500); setTimeout(()=>toSheet(b.dataset.b),30) }) },
  layers(q){ const st=DM().curDocument.layerStore, L=st.getLayers(), G={}; L.forEach(l=>{ const i=l.name.indexOf('$0$'), g=i>0?l.name.slice(0,i):'本圖'; (G[g]=G[g]||[]).push([l,i>0?l.name.slice(i+3):l.name]) }); const on=l=>l.isOn&&!l.isFrozen
    body('<div class="row"><button class="bt" data-all>全部打開</button></div>'+Object.keys(G).sort((a,b)=>a==='本圖'?-1:b==='本圖'?1:a.localeCompare(b)).map(g=>{ const A=G[g], n=A.filter(x=>on(x[0])).length; return `<details class="grp"><summary><span>${esc(g)}</span><small>${n}/${A.length}</small><button class="sw" data-g="${esc(g)}" role="switch" aria-checked="${n>0}" aria-label="${esc(g)}"></button></summary>${A.map(([l,s])=>`<label class="ly"><i style="background:${esc(l.cssColor)}"></i><span>${esc(s)}</span><button class="sw" data-l="${esc(l.name)}" role="switch" aria-checked="${on(l)}" aria-label="${esc(s)}"></button></label>`).join('')}</details>` }).join(''))
    const put=(n,v)=>{ if(v) st.setLayerFrozen(n,false); st.setLayerOn(n,v) }, re=()=>{ const o=[...$('#pbody').querySelectorAll('details')].map(d=>d.open), y=$('#pbody').scrollTop; P.layers(); [...$('#pbody').querySelectorAll('details')].forEach((d,i)=>d.open=o[i]); $('#pbody').scrollTop=y }
    $('#pbody').querySelectorAll('.sw').forEach(b=>b.onclick=e=>{ e.preventDefault(); e.stopPropagation(); const v=b.getAttribute('aria-checked')!=='true'; if(b.dataset.g!=null) G[b.dataset.g].forEach(x=>put(x[0].name,v)); else put(b.dataset.l,v); re() }); $('#pbody').querySelector('[data-all]').onclick=()=>{ L.forEach(l=>{ if(!on(l)) put(l.name,true) }); re() } },
  find(){ body('<div class="row"><input id="fq" type="search" placeholder="例如：樓梯、C-2、停車位" enterkeyhint="search" autocomplete="off"><button class="bt" id="fgo">找</button></div><div id="fr"></div>'); const go=()=>{ const q=$('#fq').value.trim(); if(!q) return; let r; try{ r=acapFindText(DB(),q,{scope:'drawing',currentLayoutId:curBtr(),maxResults:200}) }catch(e){ r={hits:[]} } const mid=V().modelSpaceBtrId; r.hits.forEach(h=>{ if(h.layoutId===mid) h.on=onSheet(h.extents?{x:(h.extents.min.x+h.extents.max.x)/2,y:(h.extents.min.y+h.extents.max.y)/2}:h.position) }); r.hits.sort((a,b)=>!!b.on-!!a.on)
      $('#fr').innerHTML=r.hits.length?`<p class="nt">找到 ${r.hits.length}${r.truncated?'+':''} 個</p><ul class="ls">`+r.hits.map((h,i)=>`<li><button data-i="${i}">${esc(h.text.replace(/\\[A-Za-z][^;]*;|[{}]|\\P/g,' ').trim().slice(0,60))}<small>${esc(niceSheet(h.on?h.on.s.name:h.layoutName))}</small></button></li>`).join('')+'</ul>':'<p class="nt">這份圖裡找不到。</p>'
      $('#fr').querySelectorAll('[data-i]').forEach(b=>b.onclick=async()=>{ const h=r.hits[+b.dataset.i]; sheet(null); if(h.on){ const g=()=>{ const q=h.on.q, z=900/h.on.k; show({min:{x:q.x-z/2,y:q.y-z/2},max:{x:q.x+z/2,y:q.y+z/2}}); ping(q) }; if(h.on.s.btrId!==curBtr()){ say('換圖中…',1500); acdbHostApplicationServices().layoutManager.setCurrentLayoutBtrId(h.on.s.btrId,DB()); hold(h.on.s.btrId,g) } else g(); return } await acapNavigateToFindHit(DM(),r.hits[+b.dataset.i],{activateLayout:true,margin:6}); sheetName() }) }; $('#fgo').onclick=go; $('#fq').onkeydown=e=>{ if(e.key==='Enter'&&!e.isComposing) go() }; $('#fq').focus() },
  more(){ body(`<div class="row wrap"><button class="bt" id="mang">量角度</button><button class="bt" id="mfit">看全圖</button><button class="bt" id="mclr" ${meas.length?'':'disabled'}>清除量測</button><button class="bt" id="mnew">開另一個檔案</button></div>`)
    const c=(i,f)=>$(i).onclick=()=>{ sheet(null); f() }; c('#mang',()=>setTool('ang')); c('#mfit',()=>fit()); c('#mclr',()=>wipe([...meas])); c('#mnew',()=>window.cadHome()) },
  set(){ body(`<div class="sec">圖的單位<div class="seg">${Object.keys(U).map(u=>`<button data-u="${u}" aria-pressed="${UN.u===u}">${U[u][0]}</button>`).join('')}</div><p class="nt">${UN.src==='guess'?'圖檔沒有寫單位，這是照圖上的尺寸標註推測的。':UN.src==='file'?'圖檔裡寫的單位。':UN.src==='cal'?'已用你輸入的長度校正。':UN.src==='user'?'你選的單位。':'圖檔沒有寫單位，請先確認。'}量之前，先量一段有標尺寸的地方核對。</p><button class="bt" id="mcal">用已知長度校正</button></div>
      <div class="sec">底色<div class="seg"><button data-bg="1" aria-pressed="${dark}">黑底</button><button data-bg="" aria-pressed="${!dark}">白底</button></div></div>
      <p class="nt">${esc(CUR.name)}<br>檔案只在這台裝置上打開，沒有上傳。量出來的數字供現場參考，施工請以圖上標註為準。<br><a href="cad/LICENSES.txt" target="_blank" rel="noopener">使用的開放原始碼軟體</a></p>`)
    $('#pbody').querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{ setUnit({u:b.dataset.u,f:U[b.dataset.u][1],src:'user'}); P.set() }); $('#pbody').querySelectorAll('[data-bg]').forEach(b=>b.onclick=()=>{ dark=!!b.dataset.bg; paint(); document.body.classList.toggle('lt',!dark); P.set() }); $('#mcal').onclick=()=>{ sheet(null); setTool('cal') } }
}
document.querySelectorAll('[data-pan]').forEach(b=>b.onclick=()=>{ if(CUR) sheet(b.dataset.pan) }); $('#pclose').onclick=()=>sheet(null); $('#sheet').onclick=()=>sheet('sheets'); $('#unit').onclick=()=>{ if(CUR) sheet('set') }
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{ if(!CUR) return; sheet(null); setTool(tool===b.dataset.tool?null:b.dataset.tool); if(tool&&unsure()&&told!==CUR){ told=CUR; say('推測單位：'+uName()+'，可在設定改',4500) } })
$('#mundo').onclick=()=>{ if(pts.length){ pts.pop(); hover=null; tell(); draw() } else if(here().length) wipe(here().slice(-1)); else back() }; $('#mall').onclick=()=>here().length?wipe(here()):back(); $('#mdone').onclick=finish; $('#mclose').onclick=()=>setTool(null)
export const dbg={meas,scaleAt,vports,get un(){return UN},get pts(){return pts},V,DM,snap,add,setTool,curBtr,isModel,sheets,toSheet,fit}
