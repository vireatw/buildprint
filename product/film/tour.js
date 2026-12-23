const {chromium,open,cam,warm}=require('./rec.js'),fs=require('fs');
// [seconds to wait first, selector to tap]
const [out,part,parts,stills]=process.argv.slice(2);
(async()=>{const b=await chromium.launch();const p=await open(b,'',{w:1600,h:900,chrome:true});
 await p.addStyleTag({content:'#toast,.toast{display:none!important}#tapR{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:3px solid #fff;background:rgba(255,255,255,.25);box-shadow:0 0 0 1px rgba(0,0,0,.25);z-index:9999;pointer-events:none;opacity:0}'});
 await p.evaluate(()=>{for(const e of document.querySelectorAll('.isl-full *'))if(/^Shift/.test(e.textContent.trim()))e.style.visibility='hidden';});
 await p.evaluate(()=>{const d=document.createElement('div');d.id='tapR';document.body.append(d);});
 await cam(p,272,1328,200); await warm(p,14);
 const UP='.isl-bp [data-bp="1"]',CU='#islCut [data-cut="1"]';
 const T=[[24,'.isl-ctl [data-l="預覽"]'],[42,UP],[58,UP],[74,UP],[90,UP],[106,UP],[122,UP],[166,'.isl-ctl [data-l="剖面"]'],[198,CU],[226,CU],[256,'#islCut2D'],[298,'#islCut2D']];
 const N=327; fs.mkdirSync(out,{recursive:true}); let tx=0,ty=0,tf=-99; const n0=+part||0,np=+parts||1;
 for(let i=0;i<N;i++){const t=T.find(q=>q[0]===i),u=T.find(q=>q[0]===i+5);
  if(u){const bx=await p.locator(u[1]).first().boundingBox().catch(()=>null);if(bx){tx=bx.x+bx.width/2;ty=bx.y+bx.height/2;tf=i+5;}else console.log('no box',u[1],i);}
  if(t) await p.evaluate(s=>{document.querySelector(s).click();const {SIM}=__get();SIM.paused=true;cancelAnimationFrame(SIM.raf);SIM.raf=0;},t[1]); if(t&&i===T[T.length-1][0]) await cam(p,272,1328,200);
  const d=i-tf,o=d<-5||d>9?0:d<0?1+d/5:1-d/9,sc=d<0?1.25+d*-.03:1-.12*Math.max(0,1-d/3);
  const mine=stills?(i%+stills===0):Math.floor(i*np/N)===n0;
  await p.evaluate(([x,y,o,s,draw])=>{const r=document.getElementById('tapR').style;r.left=x+'px';r.top=y+'px';r.opacity=o;r.transform='scale('+s+')';const {SIM,simUpdate,simDraw}=__get();SIM.clock+=1/24;simUpdate(1/24);if(draw)simDraw();},[tx,ty,o,sc,mine||i%6===0||!!t]);
  if(mine) await p.screenshot({path:`${out}/${String(i).padStart(3,'0')}.png`});
 } console.log('done',p.errs); await b.close();})();
