// Records the homepage films from the app's own demo (made-up data only). From the repo root:
//   python3 product/film/mk.py                 -> _demo.html, a test copy of the app (delete it afterwards)
//   python3 -m http.server 8791 &              -> serve the repo; then, in a scratch folder:
//   node rec.js look s1 s2 s3 s4 s5            -> one picture of each hero scene, to check
//   for s in 1..5: node rec.js hero s$s 84 h$s -> 84 frames of each scene (they can run side by side)
//   python3 join.py                            -> hero/000.png … 359.png, scenes cross-faded into a 15 s loop
//   node tour.js tour                          -> the 預覽 → 剖面 → 2D walk, 327 frames
//   ffmpeg -framerate 24 -i hero/%03d.png -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -movflags +faststart -an hero.mp4   (960 wide for the -m versions)
const {chromium}=require('playwright'),fs=require('fs');
const H=`const t=(tx,zo,tr,s)=>Object.assign(T(tx,zo,s||'doing'),{trade:tr}); for(const k in R) delete R[k]; const day=(o,w,ts,m)=>{add(o,'晴',w,ts,'');if(m)R[ad(TD,o)].machines=m;};
 const base=(n)=>{day(-9,{'粗工':4},[t('土方開挖',z.A,'粗工','done'),t('土方開挖',z.B,'粗工','done')]); if(n<1)return; day(-7,{'鋼筋工':6},[t('地樑綁筋',z.A,'鋼筋工','done')]); if(n<2)return; day(-6,{'鋼筋工':6,'模板工':6},[t('地樑綁筋',z.B,'鋼筋工','done'),t('地樑模板組立',z.A,'模板工','done'),t('地樑模板組立',z.B,'模板工','done')]); if(n<3)return; day(-5,{'混凝土工':6},[t('地樑灌漿',z.A,'混凝土工','done'),t('地樑灌漿',z.B,'混凝土工','done')]); day(-4,{'模板工':6},[t('地樑拆模',z.A,'模板工','done'),t('地樑拆模',z.B,'模板工','done'),t('模板運出',z.S,'模板工','done')]);};`;
const SC={
 s1:H+`day(0,{'粗工':3,'水電工':4,'工程師／監工':1},[t('A區開挖、挖土',z.A,'怪手'),t('土方運棄',z.B,'土車'),t('修整開挖面',z.A,'粗工'),t('接地銅棒埋設',z.B,'水電工')],{'怪手':1,'土車':2});`,
 s2:H+`base(1); day(0,{'鋼筋工':6,'模板工':6,'水電工':2},[t('地樑綁筋',z.B,'鋼筋工'),t('地樑模板組立',z.A,'模板工'),t('套管預埋',z.A,'水電工'),t('鋼筋吊運',z.B,'吊卡車'),t('模板搬運',z.S,'堆高機')],{'吊卡車':1,'堆高機':1});`,
 s3:H+`base(2); day(0,{'混凝土工':7,'模板工':3,'工程師／監工':1},[t('地樑灌漿',z.A,'混凝土工'),t('地樑灌漿',z.A,'泵浦車'),t('地樑灌漿',z.A,'預拌車'),t('顧模、加固',z.B,'模板工')],{'泵浦車':1,'預拌車':2});`,
 s4:H+`base(3); day(0,{'粗工':4,'工程師／監工':1},[t('A區挖土、回填',z.A,'怪手'),t('回填土整平',z.B,'山貓'),t('滾壓夯實',z.B,'壓路機'),t('回填夯實',z.A,'粗工')],{'怪手':1,'山貓':1,'壓路機':1});`,
 s5:H+`base(3); day(-3,{'粗工':4},[t('回填夯實',z.A,'粗工','done'),t('回填夯實',z.B,'粗工','done')]); site.stages=[{id:'x1',name:'基礎',status:'done',doneOn:ad(TD,-3)},{id:'x2',name:'1F鋼構',status:'done',doneOn:ad(TD,-2)},{id:'x3',name:'2F鋼構',status:'doing',since:ad(TD,-1)}]; day(0,{'鋼構工':7,'水電工':2,'工程師／監工':1},[t('2F鋼構吊裝',z.A,'鋼構工'),t('2F鋼樑吊裝',z.A,'吊車'),t('2F高空鎖螺栓',z.B,'高空作業車'),t('2F管線配置',z.B,'水電工')],{'吊車':1,'高空作業車':2});`,
};
const VW=1600,VH=812;
async function open(b,sc,{w=VW,h=VH,dsf=1,chrome=false,now='2026-12-07T14:05:00',edit}={}){
 const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:dsf}); p.setDefaultTimeout(60000); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message));
 await p.addInitScript(`{let s=7;Math.random=()=>{s=(s*16807)%2147483647;return (s-1)/2147483646;};} window.__sc=(site,R,add,T,z,TD,ad)=>{${SC[sc]||''}};`);
 await p.clock.install({time:new Date(now)}); await p.clock.resume();
 await p.goto('http://localhost:8791/_demo.html'); await p.waitForFunction(()=>window.__get); await p.waitForTimeout(1200);
 if(!chrome) await p.addStyleTag({content:'.isl-full>*:not(:has(#sim)):not(canvas),.btabs,.isl-views,.isl-ctl,.isl-legend,.isl-player,.isl-back,.isl-date,.isl-half,.isl-hint,#simTools,#islTl,#islEdit2,.toast{visibility:hidden!important}'});
 await p.evaluate(()=>__get().go('island')); await p.waitForFunction(()=>__get().SIM.gl&&__get().SIM.st);
 await p.evaluate(()=>{const {SIM}=__get();SIM.paused=true;cancelAnimationFrame(SIM.raf);SIM.raf=0;});
 return p;}
async function cam(p,left=100,right=1500,top=58){ // put the fence's outline at the same place in every scene
 await p.evaluate(([l,r,tp])=>{const {SIM}=__get(),B=SIM.st.BND||[{x:0,y:0},{x:16,y:0},{x:16,y:9},{x:0,y:9}];const X=B.map(q=>(q.x-q.y)/2),Y=B.map(q=>(q.x+q.y)/4);const a=Math.min(...X),b=Math.max(...X),y=Math.min(...Y);
  const S=(r-l)/(b-a);SIM.zoom=S/SIM.S0;SIM.userZoom=true;SIM.panX=0;SIM.panY=0;const z=SIM.zoom;SIM.S=S;SIM.panX=l-a*S-(SIM.W/2+(SIM.ox0-SIM.W/2)*z);SIM.panY=tp+S*.32-y*S-(SIM.H/2+(SIM.oy0-SIM.H/2)*z);SIM.ox=l-a*S;SIM.oy=tp+S*.32-y*S;SIM.bgKey='';},[left,right,top]);}
async function warm(p,sec){for(let i=0;i<sec;i+=2) await p.evaluate(()=>{const {SIM,simUpdate,simDraw}=__get();for(let j=0;j<24;j++){SIM.clock+=1/12;simUpdate(1/12);}simDraw();});}
module.exports={chromium,open,cam,warm,SC};
if(require.main===module)(async()=>{const [mode,...a]=process.argv.slice(2);const b=await chromium.launch();
 if(mode==='look') await Promise.all(a.map(async s=>{const p=await open(b,s);await cam(p);await warm(p,14);console.log(s,await p.evaluate(()=>{const {SIM}=__get();return SIM.W+'x'+SIM.H+' '+SIM.st.vehicles.map(v=>v.type+(v.sk||'')+':'+(v.task||v.job||'')).join()+' w'+SIM.st.workers.length}),p.errs);await p.screenshot({path:`look-${s}.png`});}));
 if(mode==='hero'){const [s,n,out]=a;fs.mkdirSync(out,{recursive:true});const p=await open(b,s,{dsf:1});await cam(p);await warm(p,14);
  for(let i=0;i<+n;i++){await p.evaluate(()=>{const {SIM,simUpdate,simDraw}=__get();SIM.clock+=1/24;simUpdate(1/24);simDraw();});await p.screenshot({path:`${out}/${String(i).padStart(3,'0')}.png`});}console.log(s,'done',p.errs);}
 await b.close();})();
