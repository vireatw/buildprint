/*! 築跡 Buildprint © 綠建築建設股份有限公司. All rights reserved. */
// 工地動畫 3D renderer. index.html keeps the whole simulation (who is where, doing what); this file only draws it.
// The camera is an orthographic one set up to match index.html's SP() projection exactly, so taps, drags, labels
// and the 編輯 tools (all worked out in 2D there) line up with what is drawn here.
// World: three X = site x, three Z = site y, three Y = height (the `world` group squashes Y so 1 unit of height = 0.5·S px, as in SP).
import * as T from './three.module.min.js';

const PHI=Math.PI/6, CAMDIR=new T.Vector3(Math.cos(PHI)/Math.SQRT2,Math.sin(PHI),Math.cos(PHI)/Math.SQRT2), YS=0.5/(Math.cos(PHI)/Math.SQRT2);
const mats=new Map();
function M(col,o){ const k=col+(o?JSON.stringify(o):''); let m=mats.get(k); if(!m){ m=new T.MeshLambertMaterial(Object.assign({color:col,flatShading:true},o||{})); m.userData.cached=true; mats.set(k,m); } return m; }
const G={ box:new T.BoxGeometry(1,1,1), cyl:new T.CylinderGeometry(0.5,0.5,1,16), cyl6:new T.CylinderGeometry(0.5,0.5,1,7), sph:new T.SphereGeometry(0.5,14,10), leaf:new T.SphereGeometry(0.5,10,7), ico:new T.IcosahedronGeometry(0.5,0), ico1:new T.IcosahedronGeometry(0.5,1),
  cone:new T.ConeGeometry(0.5,1,7), cone4:new T.ConeGeometry(0.5,1,4), dome:new T.SphereGeometry(0.5,16,6,0,Math.PI*2,0,Math.PI/2) };
const SHARED=new Set(Object.values(G));
const hatMats=new Map();
function hatMat(col){ let m=hatMats.get(col); if(!m){ m=new T.MeshPhongMaterial({color:col,shininess:70,specular:new T.Color('#4A4A4A')}); m.userData.cached=true; hatMats.set(col,m); } return m; }
function freeTree(o){ o.traverse(m=>{ if(m.isInstancedMesh) m.dispose(); if(m.geometry&&!SHARED.has(m.geometry)) m.geometry.dispose(); const ms=m.material?(Array.isArray(m.material)?m.material:[m.material]):[]; ms.forEach(x=>{ if(!x.userData||!x.userData.cached){ if(x.map) x.map.dispose(); x.dispose(); } }); }); }
function mesh(g,m,sh){ const o=new T.Mesh(g,m); if(sh!==false){ o.castShadow=true; o.receiveShadow=true; } return o; }
// a box given by its size and centre
function B(w,h,d,col,x,y,z,o){ const b=mesh(G.box,typeof col==='string'?M(col,o):col); b.scale.set(w,h,d); b.position.set(x||0,y||0,z||0); return b; }
function C(r,h,col,x,y,z,geo,o){ if(!geo||geo===G.cyl) o=Object.assign({flatShading:false},o||{}); const b=mesh(geo||G.cyl,typeof col==='string'?M(col,o):col); b.scale.set(r*2,h,r*2); b.position.set(x||0,y||0,z||0); return b; }
function S(r,col,x,y,z,geo,o){ if(!geo||geo===G.sph) o=Object.assign({flatShading:false},o||{}); const b=mesh(geo||G.sph,typeof col==='string'?M(col,o):col); b.scale.setScalar(r*2); b.position.set(x||0,y||0,z||0); return b; }
function grp(...ch){ const g=new T.Group(); ch.forEach(c=>c&&g.add(c)); return g; }
// stretch a unit box/cylinder (long axis Y) from point a to point b
const _v=new T.Vector3(), _q=new T.Quaternion(), UP=new T.Vector3(0,1,0);
function link(m,ax,ay,az,bx,by,bz,th){ _v.set(bx-ax,by-ay,bz-az); const L=_v.length()||1e-4; m.position.set((ax+bx)/2,(ay+by)/2,(az+bz)/2); m.quaternion.setFromUnitVectors(UP,_v.multiplyScalar(1/L)); m.scale.set(th,L,th); return m; }
function wheel(r,w,x,y,z){ const g=grp(); const t=mesh(G.cyl,M('#1E2226')); t.scale.set(r*2,w,r*2); t.rotation.x=Math.PI/2; g.add(t); const h=mesh(G.cyl,M('#D5DADF')); h.scale.set(r*1.0,w*1.08,r*1.0); h.rotation.x=Math.PI/2; g.add(h); const n=mesh(G.cyl6,M('#7A848D')); n.scale.set(r*0.4,w*1.16,r*0.4); n.rotation.x=Math.PI/2; g.add(n); g.position.set(x,y,z); g.userData.wheel=true; return g; }
function textTex(txt,o){ o=o||{}; const cv=document.createElement('canvas'), fs=o.fs||96, c=cv.getContext('2d'); c.font=`800 ${fs}px "Noto Sans TC",sans-serif`; const w=Math.ceil(c.measureText(txt).width+fs*0.3); cv.width=w; cv.height=Math.ceil(fs*1.3);
  const c2=cv.getContext('2d'); if(o.bg){ c2.fillStyle=o.bg; c2.fillRect(0,0,cv.width,cv.height); } c2.font=`800 ${fs}px "Noto Sans TC",sans-serif`; c2.fillStyle=o.col||'#1B232A'; c2.textBaseline='middle'; c2.textAlign='center'; c2.fillText(txt,cv.width/2,cv.height/2+fs*0.04);
  const t=new T.CanvasTexture(cv); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4; t.userData={asp:cv.width/cv.height}; return t; }
// the office flag: the company name in green on white, with a green border
function flagTex(txt){ const fs=88, cv=document.createElement('canvas'), c=cv.getContext('2d'); c.font=`800 ${fs}px "Noto Sans TC",sans-serif`; const tw=txt?c.measureText(txt).width:fs*1.6; cv.width=Math.ceil(tw+fs*0.9); cv.height=Math.ceil(fs*1.55);
  const c2=cv.getContext('2d'); c2.fillStyle='#FFFFFF'; c2.fillRect(0,0,cv.width,cv.height); c2.strokeStyle='#2E8B57'; c2.lineWidth=fs*0.12; c2.strokeRect(fs*0.06,fs*0.06,cv.width-fs*0.12,cv.height-fs*0.12);
  if(txt){ c2.font=`800 ${fs}px "Noto Sans TC",sans-serif`; c2.fillStyle='#2E8B57'; c2.textAlign='center'; c2.textBaseline='middle'; c2.fillText(txt,cv.width/2,cv.height/2+fs*0.04); }
  const t=new T.CanvasTexture(cv); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4; t.userData={asp:cv.width/cv.height}; return t; }
/* ---------------- surfaces (Danny 2026-12-22: 「Make my 3D looks better too」) ----------------
   Small canvas textures drawn once and shared (marked cached: freeTree must not dispose them). ShapeGeometry's uv = site units, so `repeat` = 1/size of the tile. */
const rndOf=seed=>()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
const TEX={};
function surf(key,N,size,draw){ if(TEX[key]) return TEX[key]; const c=document.createElement('canvas'); c.width=c.height=N; const x=c.getContext('2d'); draw(x,N,rndOf(key.length*7919+key.charCodeAt(0)*131));
  const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(1/size,1/size); t.anisotropy=4; t.colorSpace=T.SRGBColorSpace; return TEX[key]=t; }
// a soft blot that wraps round the tile's edges, so the tile repeats without a seam
function blot(x,N,cx,cy,r,col,a){ for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){ const X=cx+i*N, Y=cy+j*N; if(X<-r||Y<-r||X>N+r||Y>N+r) continue; const g=x.createRadialGradient(X,Y,0,X,Y,r); g.addColorStop(0,`rgba(${col},${a})`); g.addColorStop(1,`rgba(${col},0)`); x.fillStyle=g; x.fillRect(X-r,Y-r,r*2,r*2); } }
const grassTex=()=>surf('grass',1024,30,(x,N,R)=>{ x.fillStyle='#F1F5EA'; x.fillRect(0,0,N,N); for(let i=0;i<70;i++) blot(x,N,R()*N,R()*N,60+R()*150,R()<0.5?'186,206,150':'255,255,232',0.5);
  for(let i=0;i<9000;i++){ const X=R()*N, Y=R()*N, l=2+R()*4; x.strokeStyle=R()<0.55?'rgba(96,138,70,.20)':'rgba(255,255,225,.28)'; x.lineWidth=1.1; x.beginPath(); x.moveTo(X,Y); x.lineTo(X+(R()-0.5)*2.5,Y-l); x.stroke(); } });
const soilTex=()=>surf('soil',1024,16,(x,N,R)=>{ x.fillStyle='#F7F2E8'; x.fillRect(0,0,N,N); for(let i=0;i<60;i++) blot(x,N,R()*N,R()*N,40+R()*130,R()<0.55?'196,172,128':'255,252,240',0.34);
  for(let i=0;i<4200;i++){ const v=R(); x.fillStyle=v<0.5?'rgba(120,96,60,.22)':v<0.8?'rgba(255,255,248,.45)':'rgba(140,132,120,.30)'; const q=0.7+R()*1.7; x.beginPath(); x.ellipse(R()*N,R()*N,q*1.3,q,R()*3,0,7); x.fill(); } });
const roadTex=()=>surf('road',512,6,(x,N,R)=>{ x.fillStyle='#F2F2F0'; x.fillRect(0,0,N,N); for(let i=0;i<16;i++) blot(x,N,R()*N,R()*N,40+R()*90,'150,150,150',0.22); for(let i=0;i<5200;i++){ x.fillStyle=R()<0.5?'rgba(60,62,66,.20)':'rgba(255,255,255,.30)'; x.fillRect(R()*N,R()*N,1.6,1.6); } });
// the cut face of the excavation: layers of earth, darker toward the bottom where less light reaches
let _wallTex=null; function wallTex(){ if(_wallTex) return _wallTex; const c=document.createElement('canvas'); c.width=64; c.height=128; const x=c.getContext('2d'), R=rndOf(77); x.fillStyle='#FFFFFF'; x.fillRect(0,0,64,128);
  [[0,16,'#E9D9B4'],[16,34,'#D3B88A'],[34,60,'#E2C99C'],[60,88,'#C6A879'],[88,128,'#B99A6C']].forEach(([a,b,col])=>{ x.fillStyle=col; x.fillRect(0,a,64,b-a); }); for(let i=0;i<150;i++){ x.fillStyle=R()<0.5?'rgba(90,66,36,.25)':'rgba(255,248,225,.35)'; x.fillRect(R()*64,R()*128,1+R()*3,1+R()*1.6); }
  const g=x.createLinearGradient(0,0,0,128); g.addColorStop(0,'rgba(60,40,20,0)'); g.addColorStop(1,'rgba(60,40,20,.2)'); x.fillStyle=g; x.fillRect(0,0,64,128); _wallTex=new T.CanvasTexture(c); _wallTex.colorSpace=T.SRGBColorSpace; return _wallTex; }
// corrugated steel hoarding
let _panelCv=null; function panelMat(len){ if(!_panelCv){ _panelCv=document.createElement('canvas'); _panelCv.width=32; _panelCv.height=4; const x=_panelCv.getContext('2d'), g=x.createLinearGradient(0,0,32,0); g.addColorStop(0,'#DDE3E6'); g.addColorStop(0.22,'#FFFFFF'); g.addColorStop(0.5,'#FFFFFF'); g.addColorStop(0.72,'#ECF0F1'); g.addColorStop(1,'#DDE3E6'); x.fillStyle=g; x.fillRect(0,0,32,4); }
  const t=new T.CanvasTexture(_panelCv); t.wrapS=T.RepeatWrapping; t.repeat.x=Math.max(1,Math.round(len/0.2)); t.anisotropy=4; t.colorSpace=T.SRGBColorSpace; return new T.MeshLambertMaterial({color:'#F4F7F7',map:t}); }
function surfMat(tex,col,o){ const m=new T.MeshLambertMaterial(Object.assign({color:col,map:tex},o||{})); m.userData.cached=true; return m; }   // cached: its shared texture must survive a rebuild
/* ---------------- the Blender kit (Danny 2026-12-23: 「use blender and upgrade all my 3D objects」) ----------------
   Every object is modelled by models/build.py (Blender) into models.bin.gz: small coloured meshes, one per moving part, with the same origins and pivots the animation below uses.
   K stays null until it is loaded; without it (old iPhone, file missing) everything is drawn with the simple shapes further down, so nothing here may be needed for the page to work. */
let K=null, kitGen=0; const KIT_V=1;
const KM=new T.MeshPhongMaterial({vertexColors:true,shininess:26,specular:new T.Color('#1E2022')}); KM.userData.cached=true;
const KSLOT=['shirt','pants','skin','glove','hat','tint'];
export const kitReady=(async()=>{ try{ const r=await fetch(new URL('./models.bin.gz?v='+KIT_V,import.meta.url)); if(!r.ok) throw new Error('kit '+r.status); let b=await r.arrayBuffer(); const h=new Uint8Array(b,0,2);
    if(h[0]===0x1f&&h[1]===0x8b) b=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const n=new DataView(b).getUint32(4,true), H=JSON.parse(new TextDecoder().decode(new Uint8Array(b,8,n))), D=8+n, L=new Map(), lin=new Uint16Array(256); for(let i=0;i<256;i++) lin[i]=Math.round(Math.pow(i/255,2.2)*65535);
    H.forEach(([name,nv,ni,at,k])=>{ let o=D+at; const p16=new Int16Array(b.slice(o,o+nv*6)), P=new Float32Array(nv*3); for(let i=0;i<nv*3;i++) P[i]=p16[i]/32767*k; o+=nv*6; const N=new Int8Array(b.slice(o,o+nv*3)); o+=nv*3; const c8=new Uint8Array(b,o,nv*4), C=new Uint16Array(nv*3), slot=new Uint8Array(nv); let any=false; for(let i=0;i<nv;i++){ for(let j=0;j<3;j++) C[i*3+j]=lin[c8[i*4+j]]; if((slot[i]=c8[i*4+3])) any=true; } o+=nv*4; if((o-D)%2) o++;
      const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(P,3)); g.setAttribute('normal',new T.BufferAttribute(N,3,true)); g.setAttribute('color',new T.BufferAttribute(C,3,true)); g.setIndex(new T.BufferAttribute(new Uint16Array(b.slice(o,o+ni*2)),1)); SHARED.add(g); L.set(name,{g,slot:any?slot:null,C,pal:new Map()}); });
    K=L; kitGen++; }catch(e){ console.warn('3D kit off',e); } })();
// a kit part's geometry; `pal` colours the parts left open in the model (shirt, trousers, skin, gloves, or one free tint)
function kg(name,pal){ const p=K.get(name); if(!pal||!p.slot) return p.g; const key=KSLOT.map(k=>pal[k]||'').join(); let g=p.pal.get(key); if(g) return g; const C=new Uint16Array(p.C), cs=KSLOT.map(k=>pal[k]?new T.Color(pal[k]):null);
  p.slot.forEach((s,i)=>{ const c=s&&cs[s-1]; if(c){ C[i*3]=c.r*65535; C[i*3+1]=c.g*65535; C[i*3+2]=c.b*65535; } }); g=new T.BufferGeometry(); g.setAttribute('position',p.g.attributes.position); g.setAttribute('normal',p.g.attributes.normal); g.setAttribute('color',new T.BufferAttribute(C,3,true)); g.setIndex(p.g.index); SHARED.add(g); p.pal.set(key,g); return g; }
function kp(name,x,y,z,pal){ const m=mesh(kg(name,pal),KM); m.position.set(x||0,y||0,z||0); return m; }
// many copies of one part as a single draw: each entry is a Matrix4
function kinst(name,L,pal,mat){ const im=new T.InstancedMesh(kg(name,pal),mat||KM,L.length); L.forEach((m,i)=>im.setMatrixAt(i,m)); im.castShadow=true; im.receiveShadow=true; im.computeBoundingSphere(); return im; }
const _bx=new T.Vector3(), _by=new T.Vector3(), _bz=new T.Vector3(), _bm=new T.Matrix4();
function basis(dx,dy,dz){ _bx.set(dx,dy,dz); const L=_bx.length()||1e-4; _bx.multiplyScalar(1/L); _bz.set(-_bx.z,0,_bx.x); if(_bz.lengthSq()<1e-6) _bz.set(0,0,1); _bz.normalize(); _by.crossVectors(_bz,_bx); _bm.makeBasis(_bx,_by,_bz); return L; }
// lay a part that is one unit long (or `unit`) along +X from a to b, keeping its top side up
function lay(m,ax,ay,az,bx,by,bz,th,unit){ const L=basis(bx-ax,by-ay,bz-az); m.position.set(ax,ay,az); m.quaternion.setFromRotationMatrix(_bm); m.scale.set(L/(unit||1),th,th); return m; }
// round steel bars: entries [ax,ay,az,bx,by,bz,thickness]
function kbars(L,col){ return kinst('bar',L.map(a=>{ const l=basis(a[3]-a[0],a[4]-a[1],a[5]-a[2]), q=new T.Quaternion().setFromRotationMatrix(_bm); return new T.Matrix4().compose(new T.Vector3((a[0]+a[3])/2,(a[1]+a[4])/2,(a[2]+a[5])/2),q,new T.Vector3(l,a[6],a[6])); }),{tint:col}); }
const mxAt=(x,y,z,ry,sx,sy,sz)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),ry||0),new T.Vector3(sx==null?1:sx,sy==null?1:sy,sz==null?1:sz));
function lerpAng(a,b,k){ let d=b-a; d=Math.atan2(Math.sin(d),Math.cos(d)); return a+d*k; }

/* ---------------- people ---------------- */
const TOOL_ANG={ tie:t=>1.15+Math.sin(t*9)*0.12, weld:t=>0.8+Math.sin(t*1.3)*0.06, trowel:t=>0.1+Math.sin(t*3.2)*0.7, float:t=>1.0+Math.sin(t*3.5)*0.1, brick:t=>1.2-(Math.sin(t*2.2)+1)/2, tile:t=>1.15+Math.abs(Math.sin(t*5))*0.18,
  paint:t=>-0.55+Math.sin(t*3)*0.45, waterproof:t=>0.9+Math.sin(t*2.6)*0.12, drill:t=>0.25+Math.sin(t*40)*0.02, saw:t=>0.85+Math.sin(t*8)*0.18, grind:t=>1.0+Math.sin(t*2)*0.05, rake:t=>0.95+Math.sin(t*3.2)*0.3, vib:t=>{ const k=(t/4)%1; return k<0.12?0.7+k/0.12*0.5:k<0.68?1.2:1.2-(k-0.68)/0.32*0.5; },   // 震動棒: in quickly, held still, drawn out slowly
  shovel:t=>{ const k=(t*0.9)%1; return k<0.5?1.2:1.2-(k-0.5)*2*1.5; },
  survey:t=>0.25, staff:t=>0.8, wire:t=>0.3+Math.sin(t*3.5)*0.5, wrench:t=>0.55+Math.sin(t*5)*0.4, breaker:t=>1.15, glass:t=>0.5, spray:t=>0.3+Math.sin(t*2)*0.25, hammer:t=>0.4+Math.abs(Math.sin(t*6)), handle:t=>1.0+Math.sin(t*2.4)*0.22, flag:t=>-1.05+Math.sin(t*3.2)*0.55, inspect:t=>0.9 };
TOOL_ANG.plant=TOOL_ANG.shovel;
TOOL_ANG.rtrowel=t=>0.45;
TOOL_ANG.ptrowel=t=>0.38+Math.sin(t*31)*0.012;   /* 粉光機: arms out on the handle, a little engine shake */
const TWO_HANDS={ptrowel:1,breaker:1,vib:1,rake:1,shovel:1,plant:1,paint:1,waterproof:1,float:1,glass:1,handle:1};
const LOW={tie:1,tile:1,float:0.6};
// what is in the hand (origin = the hand, +X forward, −Y down the arm) and what stands on the ground in front of the feet
function kitTool(act){ const hand=grp(), ground=grp(); let fx=null; const h=K.has('t_'+act+'_h'), gd=K.has('t_'+act+'_g'); if(h) hand.add(kp('t_'+act+'_h')); if(gd) ground.add(kp('t_'+act+'_g'));
  const sheen=(m)=>{ m.castShadow=false; ground.add(m); }, puff=(n,r,col,o,x,y,z,to)=>{ fx=grp(); for(let i=0;i<n;i++){ const d=S(r,col,0,0,0,G.ico1,o); d.castShadow=false; fx.add(d); } fx.position.set(x,y,z); to.add(fx); };
  switch(act){
  case 'weld': fx=S(0.07,'#FFFFFF',0.17,-0.175,0,G.ico1,{emissive:'#BFE4FF',emissiveIntensity:3}); fx.castShadow=false; hand.add(fx); break;
  case 'rtrowel': sheen(B(1.1,0.012,2.1,'#8C8F8C',0,0.012,0,{transparent:true,opacity:0.5})); fx=grp(kp('rotor_b',0,0.03,-0.52),kp('rotor_b',0,0.03,0.52)); ground.add(fx); break;
  case 'ptrowel': sheen(C(0.5,0.012,'#8C8F8C',0.78,0.012,0,G.cyl,{transparent:true,opacity:0.5})); fx=grp(kp('rotor')); fx.position.set(0.78,0.03,0); ground.add(fx); break;
  case 'float': sheen(C(0.42,0.012,'#8C8F8C',0.72,0.012,0,G.cyl,{transparent:true,opacity:0.5})); break;
  case 'waterproof': sheen(C(0.44,0.012,'#2B3238',0.7,0.012,0,G.cyl,{transparent:true,opacity:0.55})); break;
  case 'grind': puff(5,0.018,'#FFC83C',{emissive:'#FFB020',emissiveIntensity:2},0.17,-0.1,0,hand); break;
  case 'wire': fx=kp('spool',0.42,0.115,0); ground.add(fx); break;
  case 'breaker': puff(3,0.07,'#B8B4AA',{transparent:true,opacity:0.5},0.36,0.03,0,ground); break;
  case 'glass': { const p=B(0.02,0.7,0.5,'#A6D8F0',0.14,0.02,0,{transparent:true,opacity:0.6}); p.castShadow=false; hand.add(p); break; }
  case 'spray': puff(7,0.04,'#F2F5F6',{transparent:true,opacity:0.5},0.18,0,0,hand); break;
  case 'spread': { fx=grp(); const bl=kp('spread_blade'), nk=grp(), hd=C(0.015,1,'#A0703C',0,0,0); fx.add(bl,nk,hd); fx.userData.p={bl,nk,hd}; ground.add(fx); break; }
  case 'screed': fx=kp('straightedge',0.5,0.05,0); ground.add(fx); sheen(B(0.5,0.012,1.5,'#B4B6B0',0.2,0.012,0,{transparent:true,opacity:0.55})); break;
  case 'hose': puff(7,0.03,'#5AAFF0',{transparent:true,opacity:0.8},0,0,0,hand); break;
  }
  return {hand,ground,fx}; }
function toolFor(act){ if(K) return kitTool(act); const hand=grp(), ground=grp(); let fx=null;
  const stick=(len,col,th)=>B(th||0.035,len,th||0.035,col,0,-len/2,0);
  switch(act){
  case 'hammer': hand.add(B(0.03,0.26,0.03,'#B07A43',0.1,-0.02,0)); hand.children[0].rotation.z=-1.1; hand.add(B(0.12,0.07,0.07,'#6B7680',0.21,0.05,0)); break;
  case 'tie': [[0,0.5],[0.12,-0.5],[-0.1,0.9]].forEach(([dx,r])=>{ const b=B(0.62,0.035,0.035,'#A0583A',0.42+dx,0.03,0); b.rotation.y=r; ground.add(b); }); hand.add(B(0.02,0.1,0.02,'#5B6670',0.02,-0.06,0)); break;
  case 'weld': { const tq=B(0.03,0.2,0.03,'#3B4650',0.06,-0.08,0); tq.rotation.z=0.8; hand.add(tq); fx=S(0.07,'#FFFFFF',0.16,-0.16,0,G.ico,{emissive:'#BFE4FF',emissiveIntensity:3}); fx.castShadow=false; hand.add(fx); break; }
  case 'trowel': hand.add(B(0.02,0.2,0.1,'#C9CED2',0.04,0,0)); break;
  case 'rtrowel': {   // 騎乘式粉光機 (ride-on power trowel, 晶面地坪): two guarded rotors side by side, the operator sits on top between two control sticks
    const sh=B(1.1,0.012,2.1,'#8C8F8C',0,0.012,0,{transparent:true,opacity:0.5}); sh.castShadow=false; ground.add(sh);
    fx=grp(); [-0.52,0.52].forEach(z=>{ const rot=grp(); for(let k=0;k<4;k++){ const bl=B(0.36,0.015,0.12,'#C9CED2',0,0,0), arm=grp(); bl.position.x=0.23; arm.add(bl); arm.rotation.y=k*Math.PI/2; rot.add(arm); } rot.position.set(0,0.04,z); fx.add(rot);
      const r=0.47; for(let k=0;k<16;k++){ const a=k/16*Math.PI*2, a2=(k+1)/16*Math.PI*2; ground.add(link(mesh(G.box,M('#F2C200')),Math.cos(a)*r,0.11,z+Math.sin(a)*r,Math.cos(a2)*r,0.11,z+Math.sin(a2)*r,0.035)); }
      [0,1,2,3].forEach(k=>{ const a=k*Math.PI/2+Math.PI/4; ground.add(link(mesh(G.box,M('#F2C200')),0,0.2,z,Math.cos(a)*r,0.11,z+Math.sin(a)*r,0.025)); }); ground.add(C(0.08,0.16,'#3B4650',0,0.13,z)); });
    ground.add(fx);
    ground.add(B(0.62,0.12,1.3,'#D64545',-0.02,0.26,0),B(0.34,0.26,0.6,'#3B4650',-0.34,0.44,0),B(0.34,0.07,0.4,'#22282E',-0.02,0.36,0),B(0.06,0.34,0.4,'#22282E',-0.2,0.52,0),C(0.04,0.14,'#22282E',-0.4,0.64,0.18));
    [-0.2,0.2].forEach(z=>ground.add(link(mesh(G.box,M('#22282E')),0.22,0.3,z,0.3,0.72,z,0.03),S(0.035,'#F2C200',0.3,0.74,z)));
    ground.add(B(0.3,0.03,0.5,'#3B4650',0.26,0.3,0));
    break; }
  case 'ptrowel': {   // 粉光機 (walk-behind power trowel): yellow guard ring over four spinning blades, engine on top, a long handle back up to both hands, a polished sheen under it
    const mx=0.78; const sh=C(0.5,0.012,'#8C8F8C',mx,0.012,0,G.cyl,{transparent:true,opacity:0.5}); sh.castShadow=false; ground.add(sh);
    fx=grp(); for(let k=0;k<4;k++){ const bl=B(0.3,0.015,0.11,'#C9CED2',0,0,0), arm=grp(); bl.position.x=0.19; arm.add(bl); arm.rotation.y=k*Math.PI/2; fx.add(arm); } fx.position.set(mx,0.04,0); ground.add(fx);
    for(let k=0;k<16;k++){ const a=k/16*Math.PI*2, a2=(k+1)/16*Math.PI*2, r=0.37; ground.add(link(mesh(G.box,M('#F2C200')),mx+Math.cos(a)*r,0.1,Math.sin(a)*r,mx+Math.cos(a2)*r,0.1,Math.sin(a2)*r,0.03)); }
    [0,1,2,3].forEach(k=>{ const a=k*Math.PI/2+Math.PI/4, r=0.37; ground.add(link(mesh(G.box,M('#F2C200')),mx,0.14,0,mx+Math.cos(a)*r,0.1,Math.sin(a)*r,0.022)); });
    ground.add(C(0.07,0.12,'#3B4650',mx,0.12,0),B(0.2,0.16,0.18,'#D64545',mx,0.27,0),C(0.05,0.07,'#22282E',mx+0.04,0.385,0.03));
    ground.add(link(mesh(G.box,M('#3B4650')),mx-0.08,0.2,0,0.34,0.7,0,0.035),B(0.035,0.035,0.44,'#22282E',0.34,0.7,0));
    break; }
  case 'float': { const p=B(0.03,0.9,0.03,'#A0703C',0.38,-0.2,0); p.rotation.z=1.05; hand.add(p); const sh=C(0.42,0.012,'#8C8F8C',0.72,0.012,0,G.cyl,{transparent:true,opacity:0.5}); sh.castShadow=false; ground.add(sh); hand.add(B(0.3,0.03,0.2,'#C9CED2',0.84,-0.44,0)); break; }   // the blade is fixed to the end of the handle: one tool, moved by the arms
  case 'brick': hand.add(B(0.16,0.07,0.08,'#B5553A',0.04,-0.03,0)); for(let r=0;r<3;r++) for(let i=0;i<3;i++) ground.add(B(0.16,0.07,0.08,'#B5553A',0.36+(r%2)*0.05,0.035+r*0.075,(i-1)*0.17+(r%2)*0.04)); break;
  case 'tile': hand.add(B(0.16,0.015,0.16,'#F6F2E8',0.06,-0.05,0)); for(let i=0;i<4;i++) ground.add(B(0.17,0.015,0.17,i%2?'#EFEAE0':'#E2DBCC',0.36+Math.floor(i/2)*0.18,0.012,(i%2-0.5)*0.18)); break;
  case 'paint': { const p=B(0.025,0.5,0.025,'#8E99A3',0.08,0.2,0); p.rotation.z=-0.3; hand.add(p); const r=C(0.035,0.2,'#F4F1E8',0.16,0.45,0); r.rotation.x=Math.PI/2; hand.add(r); ground.add(C(0.08,0.14,'#DADFE3',-0.3,0.07,0.15)); break; }
  case 'waterproof': { const p=B(0.025,0.8,0.025,'#8E99A3',0.25,-0.28,0); p.rotation.z=0.75; hand.add(p); const sh=C(0.44,0.012,'#2B3238',0.7,0.012,0,G.cyl,{transparent:true,opacity:0.55}); sh.castShadow=false; ground.add(sh); { const rl=C(0.04,0.24,'#22282E',0.55,-0.6,0); rl.rotation.x=Math.PI/2; hand.add(rl); } break; }
  case 'drill': hand.add(B(0.18,0.07,0.06,'#1E9AA8',0.08,0.02,0),B(0.05,0.1,0.05,'#22282E',0.02,-0.05,0),B(0.1,0.015,0.015,'#6B7680',0.22,0.02,0)); break;
  case 'saw': ground.add(B(0.7,0.04,0.18,'#C99555',0.5,0.42,0),B(0.04,0.42,0.04,'#8A6B45',0.24,0.21,0),B(0.04,0.42,0.04,'#8A6B45',0.76,0.21,0)); hand.add(B(0.28,0.07,0.012,'#C9CED2',0.16,-0.03,0),B(0.06,0.1,0.03,'#A0703C',0,-0.02,0)); break;
  case 'grind': hand.add(B(0.16,0.05,0.05,'#2B3238',0.07,-0.02,0)); { const d=C(0.07,0.015,'#8E99A3',0.17,-0.05,0); d.rotation.x=Math.PI/2; hand.add(d); fx=grp(); for(let i=0;i<5;i++){ const s=S(0.018,'#FFC83C',0,0,0,G.ico,{emissive:'#FFB020',emissiveIntensity:2}); s.castShadow=false; fx.add(s); } fx.position.set(0.17,-0.05,0); hand.add(fx); } break;
  case 'shovel': case 'plant': { const p=B(0.03,0.55,0.03,'#A0703C',0.16,-0.14,0); p.rotation.z=0.9; hand.add(p); const bl=B(0.14,0.02,0.12,'#8E99A3',0.42,-0.36,0); bl.rotation.z=-0.6; hand.add(bl); const md=S(0.2,'#A98B5E',0.55,0,0,G.ico1); md.scale.y=0.16; ground.add(md);
    if(act==='plant'){ ground.add(B(0.02,0.18,0.02,'#3F8F4A',0.82,0.09,0)); [[-0.05],[0.05]].forEach(([d])=>{ const l=S(0.05,'#57B15F',0.82+d,0.18,0,G.ico); l.scale.y=0.03; ground.add(l); }); } break; }
  case 'staff': { for(let k=0;k<7;k++) ground.add(B(0.05,0.28,0.025,k%2?'#D32F2F':'#FFFFFF',0.3,0.14+k*0.28,0.12)); break; }   // 水準尺: a red-and-white levelling staff held upright on the point being read
  case 'survey': { const tx=0.5; [[0.16,0],[-0.1,0.14],[-0.1,-0.14]].forEach(([dx,dz])=>ground.add(link(mesh(G.box,M('#D7A51E')),tx,0.62,0,tx+dx,0,dz,0.025))); ground.add(B(0.16,0.12,0.12,'#F2C200',tx,0.68,0),C(0.03,0.06,'#22282E',tx+0.1,0.68,0)); ground.children[4].rotation.z=Math.PI/2; break; }
  case 'wire': { const r=C(0.11,0.1,'#E0782A',0.42,0.11,0); r.rotation.x=Math.PI/2; ground.add(r); fx=r; const k=C(0.05,0.12,'#22282E',0.42,0.11,0); k.rotation.x=Math.PI/2; ground.add(k); hand.add(B(0.015,0.3,0.015,'#22282E',0.06,-0.12,0)); hand.children[0].rotation.z=0.9; break; }
  case 'wrench': { const w=B(0.035,0.2,0.02,'#C9CED2',0.06,0.06,0); w.rotation.z=-0.9; hand.add(w); hand.add(B(0.07,0.06,0.025,'#C9CED2',0.15,0.12,0)); break; }
  case 'breaker': hand.add(B(0.1,0.22,0.1,'#E4A21B',0.02,-0.1,0),B(0.24,0.03,0.03,'#22282E',0.02,0.0,0),B(0.03,0.3,0.03,'#5B6670',0.02,-0.34,0)); fx=grp(); for(let i=0;i<3;i++){ const d=S(0.07,'#B8B4AA',0,0,0,G.ico,{transparent:true,opacity:0.5}); d.castShadow=false; fx.add(d); } fx.position.set(0.36,0.03,0); ground.add(fx); break;
  case 'glass': { const p=B(0.02,0.7,0.5,'#A6D8F0',0.14,0.02,0,{transparent:true,opacity:0.55}); p.castShadow=false; hand.add(p); break; }
  case 'spray': hand.add(B(0.14,0.05,0.04,'#3B4650',0.07,0,0),B(0.05,0.07,0.05,'#C9CED2',0.03,0.06,0)); fx=grp(); for(let i=0;i<7;i++){ const d=S(0.04,'#F2F5F6',0,0,0,G.ico,{transparent:true,opacity:0.5}); d.castShadow=false; fx.add(d); } fx.position.set(0.16,0,0); hand.add(fx); break;
  case 'handle': hand.add(B(0.2,0.16,0.26,'#C99555',0.04,-0.04,0.14)); break;
  case 'flag': hand.add(B(0.03,0.2,0.03,'#FF5A1F',0.02,-0.12,0)); break;
  case 'inspect': hand.add(B(0.02,0.2,0.15,'#FFF7E0',0.05,-0.02,0)); break;
  case 'vib': { hand.add(B(0.05,0.55,0.05,'#22282E',0.1,-0.27,0)); hand.add(B(0.07,0.24,0.07,'#C9CED2',0.1,-0.66,0)); const h=B(0.5,0.035,0.035,'#22282E',-0.2,0.02,0.16); h.rotation.y=0.5; ground.add(h); ground.add(B(0.2,0.16,0.14,'#E0A020',-0.5,0.08,0.3)); break; }   // 震動棒: rubber hose down into the concrete with the steel head, the motor on the ground behind
  case 'spread': { fx=grp(); const bl=B(0.06,0.11,0.95,'#F1F3F4',0,0.055,0), nk=B(0.03,0.03,0.5,'#6F7A84',-0.04,0.1,0), hd=B(0.03,1,0.03,'#A0703C',0,0,0); fx.add(bl); fx.add(nk); fx.add(hd); fx.userData.p={bl,nk,hd}; ground.add(fx); break; }   // 搗築: 水泥刮平器 — the wide blade stays flat on the fresh concrete and slides out and back; the handle runs from the blade up to the hands
  case 'screed': { fx=B(0.08,0.04,1.5,'#D9B26A',0.5,0.05,0); ground.add(fx); const sh=B(0.5,0.012,1.5,'#B4B6B0',0.2,0.012,0,{transparent:true,opacity:0.55}); sh.castShadow=false; ground.add(sh); break; }   // 刮尺: a straightedge drawn back and forth over the fresh surface, struck-off concrete behind it
  case 'rake': { const p=B(0.025,0.85,0.025,'#A0703C',0.24,-0.28,0); p.rotation.z=0.7; hand.add(p); hand.add(B(0.04,0.04,0.34,'#7C8791',0.55,-0.6,0)); break; }   // 整平: long handle, flat steel head
  case 'broom': { const p=B(0.025,0.75,0.025,'#A0703C',0.2,-0.24,0); p.rotation.z=0.7; hand.add(p); hand.add(B(0.1,0.06,0.22,'#D8B25A',0.48,-0.52,0)); break; }
  case 'bento': hand.add(B(0.2,0.08,0.15,'#F4F1E8',0.08,-0.02,-0.1),B(0.21,0.025,0.16,'#C0392B',0.08,0.025,-0.1)); break;
  case 'hose': fx=grp(); for(let i=0;i<7;i++){ const d=S(0.03,'#5AAFF0',0,0,0,G.ico,{transparent:true,opacity:0.8}); d.castShadow=false; fx.add(d); } hand.add(fx); hand.add(B(0.1,0.03,0.03,'#2D7D46',0.04,0,0)); break;
  }
  return {hand,ground,fx}; }
function kitPerson(w){ const eng=w.kind==='eng', skin=w.skin||'#E9B88C', pal={shirt:eng?'#EDEFF1':(w.shirt||'#5B7FA6'),pants:w.pants||'#33465C',skin,glove:(!eng&&w.glove)?'#F6F2E6':skin}, P=(n,x,y,z)=>kp(n,x,y,z,pal);
  const g=grp(), body=grp(); g.add(body); const legL=grp(P('leg')), legR=grp(P('leg')); legL.position.set(0,0.3,-0.075); legR.position.set(0,0.3,0.075); g.add(legL,legR); body.add(P(eng?'torso_e':'torso_w'));
  const armR=grp(P('arm')), armL=grp(P('arm')); armR.position.set(0,0.6,0.2); armL.position.set(0,0.6,-0.2); body.add(armR,armL); const handR=grp(); handR.position.set(0,-0.27,0); armR.add(handR);
  const head=grp(P('head')); head.position.set(0,0.82,0); body.add(head); const hat=mesh(kg('hat'),hatMat(w.hat||'#F2C200')); hat.position.y=0.075; head.add(hat); if(w.towel&&!eng) body.add(P('towel',0,0.665,0));
  const hid=(m,to)=>{ m.visible=false; to.add(m); return m; }, visor=hid(P('visor',0.165,0,0),head), plank=hid(P('plank',0,1.08,0),g), pipe=hid(P('tubes',0,1.0,0.26),g), bars=hid(P('rebars',0,1.0,0.25),g), bag=hid(P('bag'),armL), groundSlot=grp(), seat=hid(P('stool'),g); g.add(groundSlot);
  g.scale.setScalar(1.18*(w.sz||1)); g.userData={body,legL,legR,armR,armL,handR,head,visor,plank,pipe,bars,bag,groundSlot,seat,tool:null,toolKey:'',heading:(w.flip?2.4:0.7)+w.ph,eng}; return g; }
function buildPerson(w){ if(K) return kitPerson(w);
  const eng=w.kind==='eng', vest=eng?'#FFFFFF':'#FF7A1A', skin=w.skin||'#E9B88C', sleeve=eng?'#FFFFFF':(w.shirt||'#5B7FA6'), pants=w.pants||'#33465C';
  const g=grp(), body=grp(); g.add(body);
  const legL=grp(B(0.1,0.24,0.11,pants,0,-0.12,0),B(0.15,0.07,0.12,'#4A3A2C',0.025,-0.265,0)), legR=legL.clone(); legL.position.set(0,0.3,-0.075); legR.position.set(0,0.3,0.075); g.add(legL,legR);
  const torso=C(0.17,0.34,vest,0,0.47,0); torso.scale.set(0.3,0.34,0.36); body.add(torso);
  if(eng){ body.add(B(0.02,0.3,0.07,'#F5C400',0.14,0.47,-0.11),B(0.02,0.3,0.07,'#F5C400',0.14,0.47,0.11),B(0.012,0.08,0.06,'#2F6DB5',0.158,0.46,0)); }
  else { [0.44,0.53].forEach(y=>{ const r=C(0.172,0.035,'#FFFFFF',0,y,0); r.scale.set(0.31,0.035,0.37); r.castShadow=false; body.add(r); }); const belt=C(0.172,0.04,'#5E4126',0,0.33,0); belt.scale.set(0.31,0.04,0.37); body.add(belt); body.add(B(0.08,0.1,0.05,'#7A5632',-0.02,0.3,0.19)); }
  const mkArm=()=>{ const a=grp(B(0.085,0.24,0.085,sleeve,0,-0.12,0), S(0.05,(!eng&&w.glove)?'#F6F2E6':skin,0,-0.26,0)); return a; };
  const armR=mkArm(), armL=mkArm(); armR.position.set(0,0.6,0.2); armL.position.set(0,0.6,-0.2); body.add(armR,armL);
  const handR=grp(); handR.position.set(0,-0.27,0); armR.add(handR);
  const head=grp(); head.position.set(0,0.82,0); body.add(head);
  head.add(S(0.185,skin)); const hair=S(0.175,'#2E2A28',-0.045,0.02,0); head.add(hair);
  [-1,1].forEach(k=>{ const e=S(0.026,'#2A2A2A',0.172,-0.015,k*0.07); e.castShadow=false; head.add(e); });
  const hm=hatMat(w.hat||'#F2C200'), hat=grp(); hat.position.y=0.05; head.add(hat);
  const shell=mesh(G.dome,hm); shell.scale.set(0.43,0.36,0.39); hat.add(shell);
  const ridge=mesh(G.dome,hm); ridge.scale.set(0.45,0.39,0.1); hat.add(ridge);
  [-1,1].forEach(k=>{ const rb=mesh(G.dome,hm); rb.scale.set(0.4,0.34,0.05); rb.position.z=k*0.085; rb.rotation.x=k*0.32; hat.add(rb); });
  const peak=mesh(G.cyl,hm); peak.scale.set(0.34,0.022,0.36); peak.position.set(0.1,0.012,0); peak.rotation.z=-0.12; hat.add(peak);
  const brim=mesh(G.cyl,hm); brim.scale.set(0.47,0.02,0.43); brim.position.y=0.008; hat.add(brim);
  const band=mesh(G.cyl,M('#2B3238')); band.scale.set(0.39,0.035,0.36); band.position.y=-0.012; hat.add(band);
  if(w.towel&&!eng){ const tw=C(0.13,0.05,'#F4F6F8',0,0.66,0); body.add(tw); }
  const visor=B(0.03,0.13,0.26,'#22282E',0.18,-0.01,0); visor.visible=false; head.add(visor);
  // things carried over the head / on the shoulder
  const plank=B(0.95,0.05,0.3,'#C99555',0,1.08,0); plank.visible=false; g.add(plank);
  const pipe=C(0.05,1.5,'#EEF2F5',0,1.0,0.16); pipe.rotation.z=Math.PI/2; pipe.visible=false; g.add(pipe);
  const bars=grp(); [[0,0],[0.035,0.03],[-0.03,0.035],[0.01,0.065]].forEach(([dz,dy],i)=>{ const b=C(0.02,2.5-i*0.12,'#3A4249',0.1*(i%2),1.0+dy,0.16+dz); b.rotation.z=Math.PI/2+0.02*(i-1.5); bars.add(b); }); bars.visible=false; g.add(bars);   // 鋼筋 shouldered in from the stock in the 空地
  const bag=S(0.1,'#F4F6F8',0,-0.3,0,G.ico1); bag.visible=false; armL.add(bag);
  const groundSlot=grp(); g.add(groundSlot);
  const seat=grp(C(0.15,0.27,'#3B7FC4',-0.03,0.135,0,G.cyl),C(0.16,0.03,'#2E6AA8',-0.03,0.27,0,G.cyl)); seat.visible=false; g.add(seat);   // an upturned bucket to sit on at 午休
  g.scale.setScalar(1.18*(w.sz||1));
  g.userData={body,legL,legR,armR,armL,handR,head,visor,plank,pipe,bars,bag,groundSlot,seat,tool:null,toolKey:'',heading:(w.flip?2.4:0.7)+w.ph,eng};
  return g; }
let _matTex=null, _matMat=null, _laidMat=null;
function laidMat(){ if(_laidMat) return _laidMat; const N=128, c=document.createElement('canvas'); c.width=c.height=N; const x=c.getContext('2d');   // bars laid out one way, not yet crossed and tied
  x.strokeStyle='rgba(20,26,32,.28)'; x.lineWidth=13; x.beginPath(); x.moveTo(0,8); x.lineTo(N,8); x.stroke(); x.strokeStyle='#46525E'; x.lineWidth=9; x.beginPath(); x.moveTo(0,5); x.lineTo(N,5); x.stroke(); x.strokeStyle='rgba(190,205,216,.55)'; x.lineWidth=2; x.beginPath(); x.moveTo(0,3); x.lineTo(N,3); x.stroke();
  const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(1/0.2,1/0.2); t.anisotropy=4; if('colorSpace' in t) t.colorSpace=T.SRGBColorSpace;
  _laidMat=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}); _laidMat.userData.cached=true; return _laidMat; }
function matMat(){ if(!_matMat){ _matMat=new T.MeshBasicMaterial({map:matTex(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}); _matMat.userData.cached=true; } return _matMat; }   // shared: freeTree must not dispose it
function matTex(){ if(_matTex) return _matTex; const N=128, c=document.createElement('canvas'); c.width=c.height=N; const x=c.getContext('2d'); x.clearRect(0,0,N,N);
  x.strokeStyle='rgba(20,26,32,.30)'; x.lineWidth=13; x.beginPath(); x.moveTo(8,0); x.lineTo(8,N); x.moveTo(0,8); x.lineTo(N,8); x.stroke();   // soft shadow under the bars
  x.strokeStyle='#46525E'; x.lineWidth=9; x.beginPath(); x.moveTo(0,5); x.lineTo(N,5); x.stroke(); x.strokeStyle='#55636F'; x.beginPath(); x.moveTo(5,0); x.lineTo(5,N); x.stroke();
  x.strokeStyle='rgba(190,205,216,.55)'; x.lineWidth=2; x.beginPath(); x.moveTo(3,0); x.lineTo(3,N); x.moveTo(0,3); x.lineTo(N,3); x.stroke();
  const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(1/0.2,1/0.2); t.anisotropy=4; if('colorSpace' in t) t.colorSpace=T.SRGBColorSpace; _matTex=t; return t; }
const _v1=new T.Vector3(), _v2=new T.Vector3(), _up=new T.Vector3(0,1,0);
function poseOf(w,inYard){ const walking=w.state==='walk'; if(w.state==='rest') return 'rest';
  if(w.act==='rtrowel'&&!w.carry&&!w.pipe&&!w.clean&&!w.wash) return 'rtrowel';   /* he stays on the ride-on machine while it moves */
  if(walking) return w.carry?'carry':w.pipe?'pipe':'walk';
  if(w.carry) return 'carry'; if(w.pipe) return 'pipe';
  if(w.clean) return w.cmode==='pick'?'pick':'broom';
  if(w.wash) return 'hose'; if(w.role==='signal') return 'flag'; if(w.role==='pour') return w.sub==='vib'?'vib':w.sub==='place'?'spread':'pour'; if(w.kind==='eng'&&w.role==='roam') return 'inspect';
  if(w.role==='carry'||(inYard&&(!w.actOwn||w.fromYard))) return 'handle';
  return w.act||'hammer'; }
function animPerson(g,w,t,dt,st,inYard,view){ const u=g.userData, T0=t+w.ph, pose=poseOf(w,inYard), walking=w.state==='walk';
  // heading: the way he walks; standing, toward what he works on
  let hd=u.heading; if(walking&&w.tx!=null){ const dx=w.tx-w.x, dy=w.ty-w.y; if(dx*dx+dy*dy>1e-4) hd=Math.atan2(dy,dx); }
  else { const aim=w.role==='pour'&&st.pumpV&&st.pumpV.cur?st.pumpV.cur:(w.wash&&w.aim)?w.aim:w.look?w.look:null; hd=aim?Math.atan2(aim.y-w.y,aim.x-w.x):Math.PI/4+(w.ph-3)*0.2-(view?view.rot||0:0); }   // at work he turns three-quarters toward the viewer, so faces and tools are seen
  u.heading=lerpAng(u.heading,hd,Math.min(1,dt*7)); g.rotation.y=-u.heading;
  const key=(walking&&pose!=='rtrowel')?'':pose; if(key!==u.toolKey){ u.toolKey=key; if(u.tool){ u.handR.remove(u.tool.hand); u.groundSlot.remove(u.tool.ground); }
    const tk={rest:'bento',broom:'broom',pick:'',hose:'hose',flag:'flag',inspect:'inspect',handle:'handle',pour:'',carry:'',pipe:'',walk:'','':''}[key]; const act=tk!==undefined?tk:key; u.tool=act?toolFor(act):null; if(u.tool){ u.handR.add(u.tool.hand); u.groundSlot.add(u.tool.ground); } u.act=act; }
  u.seat.visible=pose==='rest'; if(u.tool&&u.tool.ground&&u.act==='tie') u.tool.ground.visible=!w.onMat;   /* on the 地坪 mat he ties the mat itself: no loose crossed bars at his feet */ u.plank.visible=!!w.carry||(!!w.pipe&&!!w.ply); u.pipe.visible=!!w.pipe&&!w.bar&&!w.ply; u.bars.visible=!!w.pipe&&!!w.bar; u.bag.visible=!!w.clean&&pose==='pick'; u.visor.visible=pose==='weld';
  let aR=1.45, aL=1.45, lean=0, drop=0, bob=0, sw=0;
  if(pose==='rtrowel'){ aR=aL=0.45+Math.sin(T0*31)*0.01; drop=-0.4; bob=Math.sin(T0*31)*0.004; }
  else if(walking){ sw=Math.sin(T0*9); bob=Math.abs(Math.sin(T0*9))*0.035; aR=1.45+sw*0.5; aL=1.45-sw*0.5; if(w.carry||w.pipe){ aR=aL=-1.3; } }
  else if(pose==='carry'||pose==='pipe'){ aR=aL=-1.3; }
  else if(pose==='pick'){ const k=(Math.sin(T0*2.6)+1)/2; lean=k*0.7; drop=k*0.06; aR=1.2; }
  else if(pose==='broom'){ aR=aL=1.0+Math.sin(T0*4)*0.28; }
  else if(pose==='hose'){ aR=0.2; aL=0.5; }
  else if(pose==='rest'){ const bite=((T0*0.6)%3)<0.7; aR=0.75; aL=bite?-0.6:0.75; drop=0.04; }
  else if(pose==='pour'){ aR=aL=0.3; lean=0.12; }
  else if(pose==='spread'){ const r=(1-Math.cos(T0*2.4))/2; aR=1.18-r*0.62; aL=aR+0.12; lean=0.12+r*0.26; drop=r*0.03; }   // reach out to the pile, then draw the rake slowly back to the feet
  else if(pose==='screed'){ aR=aL=1.12; lean=0.48; drop=0.08; bob=Math.sin(T0*4.2)*0.006; }
  else if(pose==='vib'){ aR=TOOL_ANG.vib(T0); aL=aR+0.15; lean=0.28; bob=((T0/4)%1>0.12&&(T0/4)%1<0.68)?Math.sin(T0*55)*0.004:0; }
  else if(pose==='flag'){ aR=TOOL_ANG.flag(T0); aL=-1.25-Math.sin(T0*3.2)*0.35; }
  else { const f=TOOL_ANG[pose]||TOOL_ANG.hammer; aR=f(T0); aL=TWO_HANDS[pose]?aR+0.15:1.45; const lw=LOW[pose]; if(lw){ lean=0.45*lw; drop=0.1*lw; } if(pose==='breaker') bob=Math.abs(Math.sin(T0*40))*0.012; if(pose==='hammer') bob=Math.abs(Math.sin(T0*6))*0.02; bob+=Math.sin(T0*2.2)*0.004; }
  u.armR.rotation.z=Math.PI/2-aR; u.armL.rotation.z=Math.PI/2-aL; const sit=pose==='rest'||pose==='rtrowel'; u.legL.rotation.z=sit?1.0:sw*0.55; u.legR.rotation.z=sit?1.0:-sw*0.55; u.legL.position.y=u.legR.position.y=0.3+(pose==='rtrowel'?0.4:0);
  u.body.rotation.z=-lean; u.body.position.y=bob-drop; u.body.position.x=lean*0.12;
  // tool effects
  const fx=u.tool&&u.tool.fx; if(fx){ const a=u.act;
    if(a==='weld'){ const fl=Math.sin(T0*37)+Math.sin(T0*23.7); fx.visible=fl>-0.4; fx.scale.setScalar(0.06+0.03*fl); }
    else if(a==='grind'){ fx.children.forEach((s,i)=>{ const k=((T0*3)+i/5)%1; s.position.set(-k*0.35,-k*0.12-(i%2)*k*0.08,(i%3-1)*k*0.06); s.visible=k<0.9; }); }
    else if(a==='breaker'){ fx.children.forEach((s,i)=>{ const k=((T0*1.4)+i/3)%1; s.position.set((i-1)*0.12*k,k*0.22,(i%2-0.5)*0.2*k); s.scale.setScalar(0.08+k*0.14); s.material.opacity=0.5*(1-k); }); }
    else if(a==='spray'){ fx.children.forEach((s,i)=>{ const k=((T0*1.6)+i/7)%1; s.position.set(k*0.6,(i%3-1)*k*0.14,((i*7)%5-2)*k*0.07); s.scale.setScalar(0.05+k*0.12); }); }
    else if(a==='hose'){ fx.children.forEach((s,i)=>{ const k=((t*1.8)+i/7)%1; s.position.set(0.1+k*0.85,Math.sin(k*Math.PI)*0.25-k*0.25,0); }); }
    else if(a==='float'||a==='waterproof'){ fx.position.x=0.7+Math.sin(T0*(a==='float'?3.5:2.6))*0.14; }
    else if(a==='spread'){ const r=(1-Math.cos(T0*2.4))/2, bx=0.6+r*0.5, d=fx.userData.p; d.bl.position.x=bx; d.nk.position.x=bx-0.04;
      u.handR.updateWorldMatrix(true,false); u.groundSlot.updateWorldMatrix(true,false); const hp=u.groundSlot.worldToLocal(u.handR.getWorldPosition(_v1)), dir=_v2.set(bx-0.04-hp.x,0.1-hp.y,-hp.z), L=dir.length()||1; dir.multiplyScalar(1/L);
      d.hd.scale.y=L+0.3; d.hd.position.set(hp.x+dir.x*(L-0.3)/2,hp.y+dir.y*(L-0.3)/2,hp.z+dir.z*(L-0.3)/2); d.hd.quaternion.setFromUnitVectors(_up,dir); }
    else if(a==='ptrowel'){ fx.rotation.y=T0*9; }
    else if(a==='rtrowel'){ fx.children[0].rotation.y=T0*9; fx.children[1].rotation.y=-T0*9; }
    else if(a==='screed'){ fx.position.z=Math.sin(T0*4.2)*0.16; }
    else if(a==='wire'){ fx.rotation.z=T0*3; } }
}

// 土方 is solid: how high the soil stands at a point (0 off the piles), so machines and people ride up over a pile instead of sinking into it
function soilTop(st,x,y,foot){ let h=0; if(st._soilP!==st.props){ st._soilP=st.props; st._soil=st.props.filter(o=>o.mound); }
  for(const o of st._soil){ const r=o.r||1, d=Math.max(0,Math.hypot(x-o.x,y-o.y)-(foot||0)*0.35); if(d>=r) continue; const k=d/r, t=o.soil?r*0.55*Math.sqrt(1-k*k):r*0.9*(1-k); if(t>h) h=t; } return h; }
/* ---------------- machines ---------------- */
const YEL='#F0B429', YEL2='#D49A1A', DARK='#3A4046', GLASS=M('#9FD0EA',{flatShading:false});
function cab(len,h,wid,col,x,y){ const g=grp(B(len,h,wid,col,x,y+h/2,0)); g.add(B(0.02,h*0.42,wid*0.84,GLASS,x+len/2+0.005,y+h*0.68,0)); [-1,1].forEach(k=>{ g.add(B(len*0.6,h*0.42,0.02,GLASS,x+len*0.1,y+h*0.68,k*(wid/2+0.005))); g.add(B(0.03,0.08,0.12,'#FFE9A8',x+len/2+0.005,y+h*0.2,k*wid*0.33,{emissive:'#FFE9A8',emissiveIntensity:0.25})); }); g.add(B(0.02,h*0.2,wid*0.45,'#2B3238',x+len/2+0.006,y+h*0.22,0)); return g; }
function tail(x,wid){ const g=grp(B(0.03,0.14,wid,'#2B3238',x,0.2,0)); [-1,1].forEach(k=>g.add(B(0.035,0.1,0.12,'#E5433A',x-0.005,0.2,k*wid*0.4))); for(let i=-1;i<=1;i++) g.add(B(0.035,0.1,0.1,'#F2C200',x-0.004,0.2,i*wid*0.2)); return g; }
function beacon(x,y,z){ const b=S(0.05,'#FFB020',x,y,z,G.sph,{emissive:'#FF9A00',emissiveIntensity:1}); b.material=b.material.clone(); b.castShadow=false; b.userData.beacon=true; return b; }
function operator(x,y,z){ const g=grp(S(0.1,'#E9B88C',0,0,0), mesh(G.dome,M('#F2C200',{flatShading:false}))); g.children[1].scale.set(0.24,0.2,0.24); g.children[1].position.y=0.02; g.add(B(0.2,0.2,0.22,'#FF7A1A',0,-0.2,0)); g.position.set(x,y,z); return g; }
function tracks(len,wid,h){ const g=grp(); [-1,1].forEach(k=>{ g.add(B(len,h,0.26,'#22272C',0,h/2,k*(wid/2-0.13))); const n=Math.max(3,Math.round(len/0.28)); for(let i=0;i<=n;i++){ const r=(i===0||i===n)?h*0.42:h*0.3; const wl=C(r,0.04,'#8E99A3',-len/2+0.12+(len-0.24)*i/n,h/2,k*(wid/2+0.005)); wl.rotation.x=Math.PI/2; g.add(wl); } }); return g; }
function kitVehicle(v){ const g=grp(), u={kit:true}; g.userData=u; u.wheels=[]; u.beacons=[];
  const addW=(xs,r,hw,w,to)=>xs.forEach(x=>[-1,1].forEach(k=>{ const o=kp('wheel',x,r,k*hw); o.scale.set(r,r,w||0.15); (to||g).add(o); u.wheels.push(o); }));
  const add=(to,n,x,y,z)=>{ const m=kp(n,x,y,z); to.add(m); return m; }, bcn=(to,x,y,z)=>{ const b=beacon(x,y,z); to.add(b); u.beacons.push(b); }, rod=(to,col)=>{ const m=mesh(G.cyl,M(col||'#C9D0D6',{flatShading:false})); to.add(m); return m; };
  const smoke=to=>{ u.smoke=[0,1,2].map(()=>{ const s=S(0.06,'#6E7378',0,0,0,G.ico1,{transparent:true,opacity:0.4,flatShading:false}); s.material=s.material.clone(); s.castShadow=false; to.add(s); return s; }); };
  if(v.type==='truck'){ add(g,'truck'); addW([0.62,-0.6],0.2,0.42); u.load=grp(); for(let i=0;i<3;i++) add(u.load,'timber',-0.32,0.62+i*0.09,0); g.add(u.load);
    if(v.crane){ add(g,'crane_post'); u.kn=add(g,'boom_u'); u.rope=rod(g,'#22282E'); u.bundle=add(g,'bundle'); } }
  else if(v.type==='mixer'){ add(g,'mixer'); addW([0.64,-0.3,-0.72],0.2,0.42); u.drum=grp(grp(),grp(),kp('drum')); u.drum.rotation.z=-(Math.PI/2+0.22); u.drum.position.set(-0.34,0.92,0); g.add(u.drum); u.chute=add(g,'chute',-1.24,0.74,0); u.chute.rotation.z=0.6; }
  else if(v.type==='pump'){ add(g,'pump'); addW([0.64,-0.3,-0.72],0.2,0.42); u.turret=add(g,'pump_turret',-0.45,0.92,0); u.out=add(g,'pump_legs');
    u.boom=[0,1,2,3].map(i=>add(g,i===3?'hose_u':'pump_boom')); u.joints=[0,1,2].map(()=>add(g,'pump_joint')); u.blob=C(0.3,0.03,'#8C8E8A',0,0,0); u.blob.castShadow=false; }
  else if(v.type==='mcrane'){ add(g,'mcrane'); addW([0.9,-0.1,-0.62],0.2,0.42); const tr=grp(); tr.position.set(0,0.47,0); g.add(tr); u.turret=tr; add(tr,'mc_turret'); bcn(tr,0.2,0.97,0.24); u.boomG=add(tr,'mc_boom',0,0.5,0); u.ram=rod(tr); u.cable=rod(g,'#22282E'); u.hook=add(g,'mc_hook'); }
  else if(v.type==='digger'){ add(g,'dig_base'); const hs=grp(); hs.position.y=0.3; g.add(hs); u.house=hs; add(hs,'dig_house'); bcn(hs,0.08,1.02,-0.25);
    u.boom=add(hs,'dig_boom'); u.stick=add(hs,'dig_stick'); u.bucket=grp(kp('dig_bucket')); u.dirt=add(u.bucket,'dig_dirt'); hs.add(u.bucket); u.rams=[0,1,2,3].map(i=>rod(hs)); u.link=rod(hs,'#3B434A'); u.cyls=[0,1,2,3].map(()=>rod(hs,'#3B434A')); smoke(hs); }
  else if(v.type==='skid'){ add(g,'skid'); addW([0.38,-0.38],0.19,0.5); bcn(g,-0.3,1.06,0); u.arms=[-1,1].map(k=>{ const a=add(g,'skid_arm'); a.userData.k=k; return a; }); u.bucket=grp(kp('skid_bucket')); u.dirt=add(u.bucket,'skid_dirt'); g.add(u.bucket); }
  else { const sk=v.sk||'box';
    if(sk==='fork'){ add(g,'fork'); addW([0.14,-0.28],0.15,0.32); u.fork=add(g,'fork_carry'); bcn(g,-0.12,1.09,0); }
    else if(sk==='lift'){ add(g,'lift_base'); addW([0.36,-0.36],0.12,0.32,0.1); u.plat=add(g,'lift_plat'); u.sc=[]; for(let i=0;i<8;i++){ const m=mesh(G.box,M('#5B6670')); g.add(m); u.sc.push(m); } }
    else if(sk==='roller'){ const m=grp(); g.add(m); u.mover=m; add(m,'roller'); addW([-0.32],0.2,0.33,0.15,m); bcn(m,0.1,1.09,0); }
    else if(sk==='rig'){ add(g,'rig'); u.auger=add(g,'auger',0.72,1.5,0); u.head=add(g,'rig_head',0.72,2.4,0); bcn(g,0,1.27,-0.17); }
    else if(sk==='gen'){ u.shake=grp(kp('gen')); g.add(u.shake); addW([0.32,-0.32],0.1,0.27,0.08); smoke(g); }
    else if(sk==='dozer'){ u.mover=grp(kp('dozer')); g.add(u.mover); bcn(u.mover,-0.2,1.17,0); }
    else if(sk==='tower'){ add(g,'mast'); const jb=grp(kp('jib')); jb.position.y=4.5; g.add(jb); u.jib=jb; u.cable=rod(jb,'#22282E'); u.hook=add(jb,'block'); }
    else add(g,'gear'); }
  return g; }
// the digger's arm: boom and stick keep their length (two-link reach), so nothing stretches; rams follow
const DIG_L1=1.35, DIG_L2=1.4;
function kitArm(u,q,rot,full){ const Px=0.35, Py=0.18, z=0.18; const bx=q[0]-Px, by=q[1]-Py, d=Math.min(DIG_L1+DIG_L2-0.03,Math.hypot(bx,by)), al=Math.atan2(by,bx)+Math.acos(Math.max(-1,Math.min(1,(DIG_L1*DIG_L1+d*d-DIG_L2*DIG_L2)/(2*DIG_L1*d))));
  const Ex=Px+Math.cos(al)*DIG_L1, Ey=Py+Math.sin(al)*DIG_L1, be=Math.atan2(q[1]-Ey,q[0]-Ex), Bx=Ex+Math.cos(be)*DIG_L2, By=Ey+Math.sin(be)*DIG_L2, br=(0.55-rot)*1.1;
  u.boom.position.set(Px,Py,z); u.boom.rotation.z=al; u.stick.position.set(Ex,Ey,z); u.stick.rotation.z=be; u.bucket.position.set(Bx,By,z); u.bucket.rotation.z=br; u.dirt.visible=full;
  const at=(ox,oy,a,x,y)=>[ox+Math.cos(a)*x-Math.sin(a)*y,oy+Math.sin(a)*x+Math.cos(a)*y], b1=at(Px,Py,al,0.56,0.18), b2=at(Px,Py,al,0.5,0.33), s1=at(Ex,Ey,be,-0.22,0.08), s2=at(Ex,Ey,be,0.18,0.13), s3=at(Ex,Ey,be,1.24,0.12), bk=at(Bx,By,br,0.11,-0.05);
  const ram=(i,a,b,dz,th)=>{ const mx=a[0]+(b[0]-a[0])*0.58, my=a[1]+(b[1]-a[1])*0.58; link(u.rams[i],a[0],a[1],z+dz,b[0],b[1],z+dz,th*0.55); link(u.cyls[i],a[0],a[1],z+dz,mx,my,z+dz,th); };
  ram(0,[0.5,0.1],b1,-0.1,0.075); ram(1,[0.5,0.1],b1,0.1,0.075); ram(2,b2,s1,0,0.07); ram(3,s2,s3,0,0.06); link(u.link,s3[0],s3[1],z,bk[0],bk[1],z,0.05); }
function buildVehicle(v){ if(K) return kitVehicle(v); const g=grp(), u={}; g.userData=u; u.wheels=[]; u.beacons=[];
  const addW=(xs,r,hw)=>xs.forEach(x=>[-1,1].forEach(k=>{ const w=wheel(r,0.16,x,r,k*hw); g.add(w); u.wheels.push(w); }));
  if(v.type==='truck'){ g.add(B(2.0,0.2,0.8,'#444B52',0,0.34,0)); g.add(cab(0.56,0.62,0.76,'#2F6DB5',0.68,0.34)); g.add(B(1.36,0.22,0.86,'#ECE8DC',-0.32,0.55,0)); g.add(B(1.36,0.05,0.88,'#2F6DB5',-0.32,0.45,0)); [-1,1].forEach(k=>g.add(B(1.36,0.12,0.03,'#D9D5C8',-0.32,0.72,k*0.42))); g.add(B(0.03,0.12,0.86,'#D9D5C8',-0.99,0.72,0)); g.add(tail(-1.0,0.8)); addW([0.62,-0.6],0.2,0.42);
    u.load=grp(); for(let i=0;i<3;i++) u.load.add(B(1.2,0.085,0.7,i%2?'#C99555':'#B98245',-0.32,0.71+i*0.09,0)); g.add(u.load);
    if(v.crane){ g.add(B(0.26,0.5,0.26,'#E4A21B',0.28,0.9,0)); u.kn=mesh(G.box,M('#E4A21B')); g.add(u.kn); u.rope=mesh(G.box,M('#22282E')); u.bundle=grp(B(0.9,0.07,0.5,'#C99555',0,0,0),B(0.9,0.07,0.5,'#B98245',0,0.075,0),B(0.9,0.07,0.5,'#C99555',0,0.15,0),B(0.05,0.26,0.54,'#22282E',-0.25,0.08,0),B(0.05,0.26,0.54,'#22282E',0.25,0.08,0)); g.add(u.rope,u.bundle); } }
  else if(v.type==='mixer'||v.type==='pump'){ g.add(B(2.0,0.2,0.8,'#444B52',0,0.36,0)); g.add(cab(0.56,0.62,0.76,v.type==='mixer'?'#F2B33D':'#F4F4F0',0.67,0.36)); g.add(tail(-1.0,0.8)); addW([0.64,-0.3,-0.72],0.2,0.42);
    if(v.type==='mixer'){ g.add(B(0.16,0.4,0.6,'#C9CED2',0.28,0.66,0)); const dr=grp(); const d1=mesh(new T.CylinderGeometry(0.2,0.42,0.75,14),M('#F4F1EA',{flatShading:false})); d1.position.y=0.3; const d2=mesh(new T.CylinderGeometry(0.42,0.3,0.5,14),M('#F4F1EA',{flatShading:false})); d2.position.y=-0.32; dr.add(d1,d2);
        for(let i=0;i<2;i++){ const s=B(0.86,1.1,0.05,'#D9473A',0,0,0); s.rotation.y=i*Math.PI/2; s.scale.set(0.84,0.9,0.05); s.rotation.z=0.35; dr.add(s); }
        dr.rotation.z=Math.PI/2+0.28; dr.position.set(-0.4,0.92,0); g.add(dr); u.drum=dr; g.add(B(0.2,0.2,0.3,'#5C646B',-0.98,1.28,0)); u.chute=B(0.5,0.05,0.14,'#7E868D',-1.15,0.75,0); u.chute.rotation.z=0.6; g.add(u.chute); }
    else { g.add(B(1.5,0.3,0.76,'#F4F4F0',-0.22,0.6,0),B(1.5,0.07,0.78,'#D9473A',-0.22,0.62,0),B(0.4,0.3,0.5,'#5C646B',-1.12,0.5,0)); u.turret=B(0.4,0.36,0.4,'#D9473A',-0.45,0.92,0); g.add(u.turret);
      u.out=grp(); [[-0.6,1],[-0.6,-1],[0.55,1],[0.55,-1]].forEach(([a,k])=>{ u.out.add(link(mesh(G.box,M('#D9A11A')),a,0.4,k*0.38,a,0.08,k*1.05,0.07)); u.out.add(B(0.2,0.05,0.2,'#6B4E2E',a,0.03,k*1.05)); }); g.add(u.out);
      u.boom=[0,1,2,3].map(i=>{ const m=mesh(G.cyl,M(i===3?'#2B3238':'#E8543F',{flatShading:false})); g.add(m); return m; }); u.joints=[0,1,2].map(()=>{ const j=S(0.11,'#3B4650'); g.add(j); return j; }); u.blob=C(0.3,0.03,'#8C8E8A',0,0,0); u.blob.castShadow=false; } }
  else if(v.type==='mcrane'){ g.add(B(2.3,0.22,0.8,'#444B52',0.15,0.36,0),B(2.3,0.05,0.82,'#F2C200',0.15,0.3,0)); g.add(cab(0.52,0.5,0.76,'#E4A21B',1.02,0.47)); g.add(tail(-1.0,0.8)); addW([0.9,-0.1,-0.62],0.2,0.42);
    [[-0.78,1],[-0.78,-1],[0.5,1],[0.5,-1]].forEach(([a,k])=>{ g.add(B(0.1,0.08,0.62,'#2B3238',a,0.28,k*0.7),B(0.06,0.26,0.06,'#C9CED2',a,0.14,k*1.0),B(0.24,0.04,0.24,'#6B4E2E',a,0.02,k*1.0)); });
    const tr=grp(); tr.position.set(0,0.47,0); g.add(tr); u.turret=tr; tr.add(B(0.9,0.45,0.8,'#E4A21B',0,0.22,0),B(0.3,0.42,0.8,'#3B4650',-0.6,0.21,0)); const oc=cab(0.34,0.42,0.3,'#F5BE3A',0.2,0.45); oc.position.z=0.24; tr.add(oc); tr.add(operator(0.2,0.75,0.24)); const bc=beacon(0.2,0.9,0.24); tr.add(bc); u.beacons.push(bc);
    const bm=grp(); bm.position.set(0,0.5,0); tr.add(bm); u.boomG=bm; bm.add(B(2.1,0.2,0.2,'#E4A21B',1.05,0,0),B(1.4,0.15,0.15,YEL,2.6,0,0),B(1.0,0.1,0.1,'#F5C84A',3.7,0,0),S(0.1,'#3B4650',4.2,0,0)); u.ram=mesh(G.cyl,M('#D5DADF',{flatShading:false})); tr.add(u.ram);
    u.cable=mesh(G.box,M('#22282E')); u.hook=grp(B(0.14,0.16,0.1,'#F2C200',0,0,0),B(0.14,0.04,0.11,'#2B3238',0,0,0),B(0.03,0.1,0.03,'#5B6670',0,-0.12,0)); g.add(u.cable,u.hook); }
  else if(v.type==='digger'){ g.add(tracks(1.5,1.15,0.3)); const hs=grp(); hs.position.y=0.3; g.add(hs); u.house=hs; hs.add(B(1.0,0.42,0.96,YEL,-0.1,0.21,0),B(1.02,0.06,0.98,'#2B3238',-0.1,0.07,0),B(0.28,0.34,0.88,YEL2,-0.62,0.17,0)); for(let i=-1;i<=1;i++) hs.add(B(0.02,0.24,0.14,'#2B3238',-0.765,0.2,i*0.28));
    const cb=cab(0.44,0.5,0.44,'#F5BE3A',0.12,0.42); cb.position.z=0.24; hs.add(cb); hs.add(B(0.5,0.05,0.5,'#2B3238',0.12,0.945,0.24)); hs.add(operator(0.1,0.72,0.24)); const bc=beacon(0,1.0,0.24); hs.add(bc); u.beacons.push(bc); hs.add(B(0.07,0.3,0.07,'#3B4650',-0.36,0.57,-0.3));
    u.boom=mesh(G.box,M(YEL)); u.stick=mesh(G.box,M(YEL)); u.ram1=mesh(G.cyl,M('#D5DADF',{flatShading:false})); u.ram2=mesh(G.cyl,M('#D5DADF',{flatShading:false})); u.bucket=grp(B(0.34,0.26,0.4,'#4A5058',0,-0.1,0)); for(let i=-1;i<=1;i++){ const tt=mesh(G.cone4,M('#C9CED2')); tt.scale.set(0.07,0.1,0.07); tt.position.set(0.08,-0.27,i*0.13); tt.rotation.z=Math.PI; u.bucket.add(tt); } u.dirt=B(0.28,0.08,0.34,'#9A7445',0,0.05,0); u.bucket.add(u.dirt); u.j=[0,1,2].map(()=>S(0.09,'#3B4650'));
    hs.add(u.boom,u.stick,u.ram1,u.ram2,u.bucket,...u.j); u.smoke=[0,1,2].map(()=>{ const s=S(0.06,'#6E7378',0,0,0,G.ico,{transparent:true,opacity:0.4}); s.material=s.material.clone(); s.castShadow=false; hs.add(s); return s; }); }
  else if(v.type==='skid'){ addW([0.38,-0.38],0.19,0.5); u.wheels.forEach(w=>{ w.children[1].material=M(YEL); }); g.add(B(1.0,0.3,0.8,YEL,-0.05,0.31,0),B(1.0,0.06,0.82,'#2B3238',-0.05,0.22,0),B(0.16,0.42,0.78,YEL2,-0.5,0.37,0));
    const cg=grp(); [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([a,k])=>cg.add(B(0.04,0.5,0.04,'#2E3740',-0.12+a*0.29,0.71,k*0.31))); cg.add(B(0.66,0.06,0.7,YEL,-0.12,0.99,0)); g.add(cg); g.add(operator(-0.12,0.72,0)); const bc=beacon(-0.3,1.06,0); g.add(bc); u.beacons.push(bc);
    u.arms=[-1,1].map(k=>{ const a=mesh(G.box,M(YEL)); g.add(a); a.userData.k=k; return a; }); u.bucket=grp(B(0.34,0.26,1.05,'#59616A',0,0.13,0)); u.dirt=B(0.26,0.12,0.85,'#8B6A3E',0,0.3,0); u.bucket.add(u.dirt); g.add(u.bucket); }
  else { const sk=v.sk||'box';
    if(sk==='fork'){ g.add(B(0.7,0.38,0.6,'#E4A21B',-0.1,0.29,0),B(0.25,0.2,0.6,'#3B4650',-0.32,0.58,0)); [[-0.17,-0.23],[-0.17,0.23],[0.2,-0.23],[0.2,0.23]].forEach(([x,z])=>g.add(B(0.05,0.5,0.05,'#2B3238',x,0.73,z))); g.add(B(0.5,0.04,0.56,'#2B3238',0.02,1.0,0)); g.add(operator(-0.08,0.78,0)); [-1,1].forEach(k=>g.add(B(0.07,1.25,0.07,'#2B3238',0.3,0.63,k*0.24))); addW([0.14,-0.28],0.15,0.32);
      u.fork=grp(B(0.5,0.04,0.08,'#6B7680',0.6,0,-0.18),B(0.5,0.04,0.08,'#6B7680',0.6,0,0.18),B(0.04,0.3,0.5,'#6B7680',0.36,0.14,0),B(0.42,0.3,0.48,'#C99555',0.61,0.19,0)); g.add(u.fork); const bc=beacon(-0.17,1.05,0); g.add(bc); u.beacons.push(bc); }
    else if(sk==='lift'){ g.add(B(1.1,0.25,0.64,'#E0782A',0,0.2,0)); addW([0.36,-0.36],0.12,0.34); u.plat=grp(B(1.1,0.07,0.64,'#E0782A',0,0,0)); [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([a,k])=>u.plat.add(B(0.03,0.36,0.03,'#2B3238',a*0.53,0.2,k*0.3))); [-1,1].forEach(k=>{ u.plat.add(B(1.1,0.03,0.03,'#2B3238',0,0.38,k*0.3),B(1.1,0.02,0.02,'#2B3238',0,0.2,k*0.3)); u.plat.add(B(0.03,0.03,0.6,'#2B3238',k*0.53,0.38,0)); }); u.plat.add(B(0.16,0.3,0.24,'#3B4650',0.38,0.18,0)); g.add(u.plat);
      u.sc=[]; for(let i=0;i<8;i++){ const m=mesh(G.box,M('#5B6670')); g.add(m); u.sc.push(m); } }
    else if(sk==='roller'){ const r=grp(); g.add(r); u.mover=r; r.add(B(0.65,0.42,0.6,'#E4A21B',0.07,0.41,0)); const cb=cab(0.4,0.34,0.5,'#F5BE3A',0.1,0.62); r.add(cb); r.add(operator(0.1,0.82,0)); const dr=C(0.21,0.68,'#6B7680',0.57,0.21,0); dr.rotation.x=Math.PI/2; r.add(dr); const ww=C(0.18,0.6,'#22272C',-0.35,0.18,0); ww.rotation.x=Math.PI/2; r.add(ww); const bc=beacon(0.1,0.99,0); r.add(bc); u.beacons.push(bc); }
    else if(sk==='rig'){ g.add(tracks(1.3,0.9,0.28)); g.add(B(0.85,0.55,0.72,'#E4A21B',-0.22,0.55,0)); const cb=cab(0.4,0.4,0.6,'#F5BE3A',-0.15,0.83); g.add(cb); g.add(operator(-0.15,1.06,0)); g.add(B(0.16,3.0,0.16,'#C98A12',0.46,1.78,0),B(0.32,0.04,0.04,'#2B3238',0.6,3.26,0)); u.auger=grp(C(0.03,2.6,'#6B7680',0,0,0)); for(let i=0;i<8;i++){ const f=C(0.13,0.02,'#8E99A3',0,-1.2+i*0.17,0); f.rotation.z=0.35; u.auger.add(f); } u.auger.position.set(0.72,1.5,0); g.add(u.auger); u.head=B(0.2,0.22,0.24,'#3B4650',0.72,2.4,0); g.add(u.head); const bc=beacon(-0.15,1.26,0); g.add(bc); u.beacons.push(bc); }
    else if(sk==='gen'){ u.shake=grp(B(0.9,0.5,0.56,'#3F8FB5',0,0.35,0),B(0.9,0.05,0.58,'#F2C200',0,0.13,0),B(0.28,0.22,0.02,'#E9EEF2',0.24,0.41,0.285),B(0.08,0.22,0.08,'#2B3238',0.24,0.71,-0.06)); for(let i=0;i<4;i++) u.shake.add(B(0.36,0.02,0.02,'#1D4F6B',-0.18,0.25+i*0.07,0.285)); g.add(u.shake); addW([0.32,-0.32],0.1,0.26);
      u.smoke=[0,1,2].map(()=>{ const s=S(0.06,'#6E7378',0,0,0,G.ico,{transparent:true,opacity:0.4}); s.material=s.material.clone(); s.castShadow=false; g.add(s); return s; }); }
    else if(sk==='dozer'){ const r=grp(); g.add(r); u.mover=r; r.add(tracks(1.0,0.8,0.26)); r.add(B(0.75,0.42,0.6,'#E4A21B',-0.08,0.47,0)); const cb=cab(0.36,0.34,0.48,'#F5BE3A',-0.22,0.68); r.add(cb); r.add(operator(-0.22,0.88,0)); r.add(B(0.1,0.5,1.0,'#8E99A3',0.57,0.27,0)); [-1,1].forEach(k=>r.add(link(mesh(G.box,M('#3B4650')),0.3,0.5,k*0.34,0.52,0.3,k*0.34,0.05))); const bc=beacon(-0.22,1.05,0); r.add(bc); u.beacons.push(bc); }
    else if(sk==='tower'){ g.add(B(0.6,0.2,0.6,'#8E8E88',0,0.1,0),B(0.2,4.2,0.2,'#E4A21B',0,2.3,0)); for(let i=0;i<10;i++){ const x=B(0.02,0.46,0.02,'#C98A12',0,0.5+i*0.4,0.1); x.rotation.x=0; x.rotation.z=(i%2?1:-1)*0.5; g.add(x); }
      const jb=grp(); jb.position.y=4.5; g.add(jb); u.jib=jb; jb.add(B(4.0,0.1,0.14,'#E4A21B',1.0,0,0),B(0.1,0.6,0.1,'#E4A21B',0,0.3,0),B(0.4,0.3,0.4,'#8E8E88',-1.0,-0.15,0),link(mesh(G.box,M('#2B3238')),0,0.6,0,3.0,0,0,0.02),link(mesh(G.box,M('#2B3238')),0,0.6,0,-1.0,0,0,0.02)); u.cable=mesh(G.box,M('#22282E')); u.hook=B(0.3,0.25,0.3,'#C99555'); jb.add(u.cable,u.hook); }
    else { g.add(B(0.9,0.45,0.7,'#E4A21B',0,0.22,0),B(0.4,0.35,0.4,'#3B4650',0,0.62,0)); } }
  return g; }
function animVehicle(g,v,t,st,view){ if(view.lunch&&v.type!=='truck') t=view.tv; const u=g.userData, T0=t+(v.ph||0), dig=v.type==='digger';
  let x=v.x, y=v.y; const dir=v.u?Math.atan2(v.u.y,v.u.x):(v.dir||0);
  if(dig&&v.dig&&!v.loadTo&&!v.still&&!view.edit&&!view.lunch){ const k=Math.sin(t*0.35+(v.ph||0))*0.7; x+=Math.cos(dir)*k; y+=Math.sin(dir)*k; }
  g.visible=!v.hidden; if(v.hidden) return; { const s0=soilTop(st,x,y,0), sh=s0>0?Math.max(0,s0*0.88-0.2):0; u.sh=u.sh==null?sh:u.sh+(sh-u.sh)*0.2; g.position.set(x,(v.z||0)+u.sh-(st.pitAt?st.pitAt(x,y,true):0),y); }   /* true: on top of the 一樓地坪 once it is poured, like the people (without it a machine on the slab stood at the bottom of the old pit, half buried) */
  u.hd=u.hd==null?dir:lerpAng(u.hd,dir,0.25); g.rotation.y=-u.hd;
  const moving=v.phase==='arrive'||v.phase==='leave'; if(moving) u.wheels.forEach(w=>{ w.rotation.z=-t*8; });
  u.beacons.forEach(b=>{ const on=Math.sin(T0*7)>0; b.material.emissiveIntensity=on?(1.2+view.N*3):0.1; });
  if(v.type==='truck'){ if(v.earth&&!u.soilLoad){ u.soilLoad=true; u.load.children.forEach((b,i)=>{ if(u.kit) b.geometry=kg('soil_layer'); else b.material=M(i%2?'#9A7445':'#8A6A40'); }); } const cg=v.cargo==null?(v.loaded?3:0):v.cargo; u.load.visible=cg>0; u.load.children.forEach((b,i)=>{ b.visible=i<cg; });
    if(u.kn){ // 吊卡: the knuckle crane picks a bundle up off the stack beside the truck, swings it over and sets it on the bed
      const D=st.drop, L=v.lift, sm=x=>x*x*(3-2*x); let tx=-0.55, ty=1.25, tz=0, on=false, bx=0, by=0, bz=0;
      if(L&&D){ const k=Math.max(0,Math.min(1,(t-L.t0)/3.3)), dx=D.x+D.w/2-v.x, dy=D.y+D.d/2-v.y, c=Math.cos(u.hd), s2=Math.sin(u.hd), sx=dx*c+dy*s2, sz=-dx*s2+dy*c, ex=-0.32, ey=0.74+cg*0.09;
        const sw=k<0.35?0:k<0.75?sm((k-0.35)/0.4):1, y0=0.06+(L.h||0.1); bx=sx+(ex-sx)*sw; bz=sz*(1-sw); by=k<0.12?y0:k<0.35?y0+sm((k-0.12)/0.23)*(1.5-y0):k<0.75?1.5:1.5-sm((k-0.75)/0.25)*(1.5-ey);
        on=k>0.1&&k<0.98; tx=bx; tz=bz; ty=Math.max(1.9,by+0.7); if(k<0.12){ tx=sx; tz=sz; } }
      if(u.kit) lay(u.kn,0.28,1.1,0,tx,ty,tz,0.1); else link(u.kn,0.28,1.1,0,tx,ty,tz,0.09); u.rope.visible=!!(L&&D); u.bundle.visible=on; if(L&&D){ link(u.rope,tx,ty,tz,tx,(on?by+0.26:0.2+(L.h||0)),tz,0.02); u.bundle.position.set(bx,by,bz); } } }
  else if(v.type==='mixer'){ u.drum.rotation.x=0; u.drum.children.forEach((c,i)=>{ if(i>=2) c.rotation.y=(i-2)*Math.PI/2+t*((v.feeding&&(!v.cycle||v.feedNow))?-3:1.2); }); u.chute.visible=!!(v.feeding&&(!v.cycle||v.feedNow)); }
  else if(v.type==='pump'){ u.out.visible=!v.parked; const cu=v.cur, c=Math.cos(u.hd), s=Math.sin(u.hd);
    // boom from the turret up and over to above the hose end, then the hose hanging down (all in the truck's own frame)
    const bx=-0.45, by=1.1; let ex=1.6, ez=0, ey=1.3; if(cu&&!v.parked){ const dx=cu.x-v.x, dy=cu.y-v.y; ex=dx*c+dy*s; ez=-dx*s+dy*c; ey=1.9; }
    const L=Math.hypot(ex-bx,ez), hgt=v.parked?0.25:Math.min(5.5,1.6+L*0.45), P=[[bx,by,0],[bx+(ex-bx)*0.3,by+hgt,ez*0.3],[bx+(ex-bx)*0.72,by+hgt*0.85,ez*0.72],[ex,ey,ez],[ex,0.55,ez]];
    const yaw=-Math.atan2(ez,ex-bx); if(u.kit){ u.turret.rotation.y=yaw; u.joints.forEach(j=>{ j.rotation.y=yaw; }); }
    for(let i=0;i<4;i++){ if(u.kit) lay(u.boom[i],...P[i],...P[i+1],i===3?0.09:0.17-i*0.02); else link(u.boom[i],...P[i],...P[i+1],i===3?0.09:0.16-i*0.02); u.boom[i].visible=!(v.parked&&i===3); } u.joints.forEach((j,i)=>j.position.set(...P[i+1])); }
  else if(v.type==='mcrane'){ const sl=v.aim!=null?v.aim+0.75*(1-Math.cos(t*0.39)):0.5+0.6*Math.sin(t*0.25+(v.ph||0)), el=0.95;   /* v.aim: swings between the stack it is lifting from and where it sets the load down */ u.turret.rotation.y=-(sl-u.hd); u.boomG.rotation.z=el;
    link(u.ram,0.35,0.3,0,Math.cos(el)*1.2,0.5+Math.sin(el)*1.2,0,0.07);
    const tipx=v.x+Math.cos(sl)*4.2*Math.cos(el), tipy=v.y+Math.sin(sl)*4.2*Math.cos(el), tipz=0.97+4.2*Math.sin(el), hz=1.25+0.45*Math.sin(t*0.8+(v.ph||0));
    const dx=tipx-v.x, dy=tipy-v.y, c=Math.cos(u.hd), s=Math.sin(u.hd), lx=dx*c+dy*s, lz=-dx*s+dy*c; link(u.cable,lx,tipz,lz,lx,hz+0.1,lz,0.02); u.hook.position.set(lx,hz,lz); }
  else if(dig){ const sw=view.lunch?-0.6:v.dig?Math.sin(T0*1.1):Math.sin(T0*0.33)*0.15, z=-0.18;
    const P0=[0.35,0.48,z]; let E=[1.25+0.1*sw,1.45+0.25*sw,z], Bk=[1.95+0.25*sw,0.25+0.45*sw,z], rot=-0.5+sw*0.6, full=!!v.dig&&sw>0.2;
    if(v.loadTo){ // loading a truck, the way it is done: reach out over the pile, lower, curl the bucket full, lift, swing round to the truck, tip over the side of the bed, swing back.
      // The round is timed by the truck (its eT, 9 s a bucket), so the soil lands in the bed as the bucket tips
      const tr=st.vehicles.find(o=>o.earth&&o.phase==='load'&&!o.hidden), p=tr&&!view.lunch?Math.min(0.999,(tr.eT||0)/9):null, sm=k=>{ k=Math.max(0,Math.min(1,k)); return k*k*(3-2*k); };
      let dA=Math.atan2(v.loadTo.y-v.y,v.loadTo.x-v.x)-dir; dA=Math.atan2(Math.sin(dA),Math.cos(dA));
      const r=Math.max(1.85,Math.min(2.4,v.digR||2)), dT=Math.max(1.9,Math.min(2.55,Math.hypot(v.loadTo.x-v.x,v.loadTo.y-v.y)-0.15));
      const C=[1.75,1.15,0.55], R=[r,0.6,-0.9], D=[r,0.02,-0.75], Sc=[r-0.45,0.18,0.5], T=[dT,1.3,0.55], Tp=[dT,1.3,-1.15];   // bucket: out, height, curl
      const mix=(A,B,k)=>A.map((a,i)=>a+(B[i]-a)*sm(k)); let q=C, sw2=0; full=false;
      if(p==null){ q=[C[0],C[1]+Math.sin(T0*0.5)*0.03,C[2]-0.5]; }
      else if(p<0.10) q=mix([C[0],C[1],0.05],R,p/0.10);
      else if(p<0.20) q=mix(R,D,(p-0.10)/0.10);
      else if(p<0.32){ q=mix(D,Sc,(p-0.20)/0.12); full=p>0.28; }
      else if(p<0.42){ q=mix(Sc,C,(p-0.32)/0.10); full=true; }
      else if(p<0.58){ sw2=sm((p-0.42)/0.16); q=mix(C,T,(p-0.42)/0.16); full=true; }
      else if(p<0.68){ sw2=1; q=mix(T,Tp,(p-0.58)/0.07); full=p<0.64; }
      else if(p<0.74){ sw2=1; q=mix(Tp,[C[0],C[1],0.05],(p-0.68)/0.06); }
      else if(p<0.94){ sw2=1-sm((p-0.74)/0.20); q=[C[0],C[1],0.05]; }
      else q=[C[0],C[1],0.05];
      u.house.rotation.y=-dA*sw2;
      // two-link arm: boom from its foot to the elbow, stick from the elbow to the bucket
      const L1=1.38, L2=1.42, bx=q[0]-P0[0], by=q[1]-P0[1], d=Math.min(L1+L2-0.03,Math.hypot(bx,by)), al=Math.atan2(by,bx)+Math.acos(Math.max(-1,Math.min(1,(L1*L1+d*d-L2*L2)/(2*L1*d))));
      E=[P0[0]+Math.cos(al)*L1,P0[1]+Math.sin(al)*L1,z]; Bk=[q[0],q[1],z]; rot=q[2]; }
    else if(u.house.rotation.y) u.house.rotation.y=0;
    if(u.kit) kitArm(u,Bk,v.loadTo?rot:-0.2+sw*0.75,full); else { link(u.boom,...P0,...E,0.16); link(u.stick,...E,...Bk,0.12); link(u.ram1,0.62,0.44,z,(P0[0]+E[0])/2,(P0[1]+E[1])/2,z+0.0,0.06); link(u.ram2,(P0[0]+E[0]*2)/3,(P0[1]+E[1]*2)/3+0.14,z,(E[0]+Bk[0])/2,(E[1]+Bk[1])/2+0.12,z,0.05);
    u.bucket.position.set(...Bk); u.bucket.rotation.z=rot; u.dirt.visible=full; [P0,E,Bk].forEach((p,i)=>u.j[i].position.set(...p)); }
    u.smoke.forEach((sm,i)=>{ const k=((t*0.9)+i/3)%1; sm.visible=!!v.dig; sm.position.set(-0.36+k*0.1,(u.kit?0.68:0.78)+k*0.7,u.kit?0.28:-0.3); sm.scale.setScalar(0.1+k*0.2); sm.material.opacity=0.4*(1-k); }); }
  else if(v.type==='skid'){ const bz=v.bz==null?0.15:v.bz; u.arms.forEach(a=>{ const k=a.userData.k; if(u.kit) lay(a,-0.45,0.95,k*0.44,0.62,bz+0.2,k*0.44,1); else link(a,-0.42,0.95,k*0.46,0.62,bz+0.2,k*0.46,0.09); }); u.bucket.position.set(0.78,bz,0); u.dirt.visible=!!v.loaded; u.wheels.forEach(w=>{ w.rotation.z=-(v.x+v.y)*4; }); }
  else { const sk=v.sk;
    if(sk==='fork'){ u.fork.position.y=0.1+0.38*(Math.sin(T0*0.8)+1)/2; }
    else if(sk==='lift'){ const H=0.55+0.5*(Math.sin(T0*0.35)+1)/2; u.plat.position.y=0.35+H; let i=0; [-1,1].forEach(k=>{ link(u.sc[i++],-0.48,0.33,k*0.3,0.48,0.33+H/2,k*0.3,0.04); link(u.sc[i++],0.48,0.33,k*0.3,-0.48,0.33+H/2,k*0.3,0.04); link(u.sc[i++],-0.48,0.33+H/2,k*0.3,0.48,0.33+H,k*0.3,0.04); link(u.sc[i++],0.48,0.33+H/2,k*0.3,-0.48,0.33+H,k*0.3,0.04); }); }
    else if(sk==='roller'){ u.mover.position.x=Math.sin(T0*0.45)*0.5; }
    else if(sk==='dozer'){ u.mover.position.x=Math.sin(T0*0.4)*0.35; }
    else if(sk==='rig'){ const dz=0.25*(Math.sin(T0*0.6)+1)/2; u.auger.rotation.y=T0*3; u.auger.position.y=1.5-dz; u.head.position.y=2.4-dz; }
    else if(sk==='gen'){ u.shake.position.x=Math.sin(T0*30)*0.006; u.smoke.forEach((sm,i)=>{ const k=((T0*0.7)+i/3)%1; sm.position.set(0.24+k*0.1,0.85+k*0.5,-0.06); sm.scale.setScalar(0.1+k*0.18); sm.material.opacity=0.4*(1-k); }); }
    else if(sk==='tower'){ u.jib.rotation.y=-T0*0.12; const r=1.6+Math.sin(T0*0.3)*0.8, hz=-2.9+Math.sin(T0*0.4)*0.7; link(u.cable,r,0,0,r,hz+0.12,0,0.02); u.hook.position.set(r,hz,0); } }
}

/* ---------------- the site dog ---------------- */
function kitDog(){ const g=grp(), b=grp(kp('dog_body')); g.add(b); const hd=grp(kp('dog_head')); hd.position.set(0.27,0.38,0); const legs=[[0.13,-0.06],[0.13,0.06],[-0.15,-0.06],[-0.15,0.06]].map(([x,z])=>grp(kp('dog_leg')).translateX(x).translateY(0.18).translateZ(z)), tail=grp(kp('dog_tail')); tail.position.set(-0.21,0.3,0); b.add(hd,tail,...legs);
  g.userData={b,hd,legs,tail,hd0:0}; g.scale.setScalar(1.15); return g; }
function buildDog(){ if(K) return kitDog(); const fur='#D9A657', dk='#B5803A'; const g=grp(), b=grp(); g.add(b); b.add(B(0.42,0.18,0.18,fur,0,0.26,0),B(0.3,0.06,0.14,'#F1DDB0',0.02,0.17,0)); const hd=grp(B(0.19,0.18,0.18,fur,0,0,0),B(0.12,0.09,0.11,'#F1DDB0',0.13,-0.03,0),S(0.025,'#2A2A2A',0.19,-0.01,0)); [-1,1].forEach(k=>{ const e=mesh(G.cone4,M(dk)); e.scale.set(0.07,0.11,0.05); e.position.set(-0.03,0.13,k*0.065); hd.add(e); const ey=S(0.018,'#2A2A2A',0.095,0.03,k*0.06); hd.add(ey); }); hd.add(B(0.05,0.03,0.2,'#C0392B',-0.09,-0.07,0)); hd.position.set(0.27,0.38,0); b.add(hd);
  const legs=[[0.15,-0.06],[0.15,0.06],[-0.15,-0.06],[-0.15,0.06]].map(([x,z])=>{ const l=grp(B(0.05,0.18,0.05,dk,0,-0.09,0)); l.position.set(x,0.18,z); b.add(l); return l; }); const tail=grp(B(0.04,0.2,0.04,fur,0,0.1,0)); tail.position.set(-0.21,0.3,0); b.add(tail);
  g.userData={b,hd,legs,tail,hd0:0}; g.scale.setScalar(1.15); return g; }
function animDog(g,d,t,dt){ const u=g.userData, T0=t+d.ph, walk=d.state==='walk', sit=d.state==='sit', sleep=d.state==='sleep';
  g.position.set(d.x,0,d.y); if(walk){ const hd=Math.atan2(d.ty-d.y,d.tx-d.x); u.hd0=lerpAng(u.hd0,hd,Math.min(1,dt*8)); } g.rotation.y=-u.hd0;
  const sw=walk?Math.sin(T0*10)*0.6:0; u.legs.forEach((l,i)=>{ l.rotation.z=(i%3===0?sw:-sw); l.visible=!sleep; });
  u.b.rotation.z=sit?0.45:0; u.b.position.y=sleep?-0.15+Math.sin(T0*1.4)*0.006:sit?-0.02:(walk?Math.abs(Math.sin(T0*10))*0.02:0); u.b.rotation.x=0;   // asleep: lying flat on his belly, breathing
  u.tail.rotation.x=Math.sin(T0*(walk?9:sit?13:5))*0.6; u.tail.rotation.z=0.5; u.hd.rotation.z=sleep?0.55:d.state==='sniff'?-0.7+Math.sin(T0*8)*0.05:sit?-0.35:0; u.hd.position.y=sleep?0.31:0.38; }

/* ---------------- the renderer ---------------- */
export function create(){
  const canvas=document.createElement('canvas'); canvas.id='sim3d';
  const R=new T.WebGLRenderer({canvas,antialias:true,alpha:false,stencil:true,powerPreference:'high-performance'}); R.shadowMap.enabled=true; R.shadowMap.autoUpdate=false; R.localClippingEnabled=true; R.shadowMap.type=T.PCFSoftShadowMap; R.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-1,1,1,-1,1,600);
  const hemi=new T.HemisphereLight('#EAF6FF','#C9B48A',1.5), sun=new T.DirectionalLight('#FFF1D6',2.4); scene.add(hemi,sun,sun.target);
  sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.bias=-0.0006; sun.shadow.normalBias=0.03; sun.shadow.radius=3; const sc=sun.shadow.camera; sc.left=-22; sc.right=22; sc.top=22; sc.bottom=-22; sc.near=1; sc.far=140;
  const world=grp(); world.scale.y=YS; scene.add(world);
  const back=grp(); back.scale.y=YS; scene.add(back);
  let stat=null, dyn=null, built={st:null,props:null,fills:null,GW:0,GH:0}, kitSeen=kitGen, people=new Map(), machines=new Map(), dogM=null, fences=[], lamps=[], soilM=[], formM=[], flagM=null, selRing=null, water=null, treeSh=null, plantM=[], ripples=[], boats=[], clouds=[], dust=[], sprayM=[], gatePts=[], winMats=[], nightL=[], flood=[], pileM=[], grassM=null, lastT=0;
  // --- the ground round the site: always at the back of the view ---
  function buildBackdrop(GW,GH){ back.clear(); ripples=[]; boats=[]; clouds=[];
    // open ground running off every edge of the view (no sea, no island, no hills)
    { const pg=new T.PlaneGeometry(600,600), uv=pg.attributes.uv; for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*600,uv.getY(i)*600); water=mesh(pg,surfMat(grassTex(),'#A6CF8B'),false); }
    { const q=Math.max(16,Math.hypot(GW,GH)/2+8), sc=sun.shadow.camera; sc.left=-q; sc.right=q; sc.top=q; sc.bottom=-q; sc.updateProjectionMatrix(); } water.rotation.x=-Math.PI/2; water.position.set(GW/2,-0.004,GH/2); water.receiveShadow=true; back.add(water);
    back.userData.at=null; }
  function shapeOf(pts){ const s=new T.Shape(); pts.forEach((p,i)=>i?s.lineTo(p.x,-p.y):s.moveTo(p.x,-p.y)); s.closePath(); return s; }
  function flat(pts,col,y,o){ const m=mesh(new T.ShapeGeometry(shapeOf(pts)),M(col,Object.assign({flatShading:false},o||{})),false); m.rotation.x=-Math.PI/2; m.position.y=y; m.receiveShadow=true; return m; }
  // trees, bushes, tufts and stones round the site. Never on the road, never closer than 3.4 to the fence line: from the fixed camera angle a tree there cannot cover the work.
  function plantOut(st,GW,GH){ const BND=st.BND, GT=st.GT, R=rndOf(Math.round(GW*131+GH*17)+7), far=Math.max(GW,GH)*1.35+8, cx=GW/2, cy=GH/2;
    const inB=(x,y)=>{ let c=false; for(let i=0,k=BND.length-1;i<BND.length;k=i++){ const a=BND[i], b=BND[k]; if(((a.y>y)!==(b.y>y))&&(x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)) c=!c; } return c; };
    const dB=(x,y)=>{ let m=1e9; BND.forEach((a,i)=>{ const b=BND[(i+1)%BND.length], ex=b.x-a.x, ey=b.y-a.y, t=Math.max(0,Math.min(1,((x-a.x)*ex+(y-a.y)*ey)/((ex*ex+ey*ey)||1))); m=Math.min(m,Math.hypot(x-a.x-ex*t,y-a.y-ey*t)); }); return inB(x,y)?-m:m; };
    const onRoad=(x,y,pad)=>{ if(!GT) return false; const E=BND[GT.edge], k=(x-E.x)*GT.n.x+(y-E.y)*GT.n.y; return k>-pad&&k<2.8+pad; };
    const spot=(min,pad,keep,gap)=>{ for(let i=0;i<30;i++){ const x=cx+(R()*2-1)*far, y=cy+(R()*2-1)*far; if(dB(x,y)<min||onRoad(x,y,pad)) continue; if(keep&&keep.some(q=>Math.hypot(q.x-x,q.y-y)<gap)) continue; return {x,y}; } return null; };
    const inst=(geo,col,L,o,sh)=>{ if(!L.length) return; const pm=new T.MeshLambertMaterial(Object.assign({color:col,flatShading:true},o||{})); plantM.push({m:pm,c:new T.Color(col)}); const im=new T.InstancedMesh(geo,pm,L.length), mx=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(); L.forEach((d,i)=>{ q.setFromEuler(e.set(d.rx||0,d.ry||0,d.rz||0)); mx.compose(new T.Vector3(d.x,d.y,d.z),q,new T.Vector3(d.w,d.h,d.d||d.w)); im.setMatrixAt(i,mx); }); im.castShadow=sh!==false; im.receiveShadow=true; im.frustumCulled=false; stat.add(im); };
    const trunk=[], leaf=[[],[],[]], pine=[], bush=[[],[]], tuft=[[],[]], rock=[], bloom=[], trees=[], nT=Math.round(Math.min(90,far*2.8));
    for(let i=0;i<nT;i++){ const p=spot(3.4,0.9,trees,1.7); if(!p) continue; const s=0.8+R()*0.6; p.s=s; trees.push(p);
      if(R()<0.22){ trunk.push({x:p.x,y:0.18*s,z:p.y,w:0.13*s,h:0.4*s}); [[0.95,0.85,0.62],[0.74,0.75,1.05],[0.5,0.7,1.45]].forEach(([w,h,y])=>pine.push({x:p.x,y:y*s,z:p.y,w:w*s,h:h*s,ry:R()*3})); }
      else { trunk.push({x:p.x,y:0.4*s,z:p.y,w:0.13*s,h:0.85*s}); const c=Math.floor(R()*3), a0=R()*6; leaf[c].push({x:p.x,y:1.2*s,z:p.y,w:1.05*s,h:0.98*s}); for(let k=0;k<3;k++){ const a=a0+k*2.1; leaf[(c+k)%3].push({x:p.x+Math.cos(a)*0.34*s,y:(0.98+R()*0.36)*s,z:p.y+Math.sin(a)*0.34*s,w:(0.62+R()*0.2)*s,h:(0.58+R()*0.16)*s}); } leaf[(c+1)%3].push({x:p.x-0.05,y:1.58*s,z:p.y,w:0.62*s,h:0.56*s}); } }
    for(let i=0;i<46;i++){ const p=spot(1.2,0.4); if(!p) continue; const s=0.3+R()*0.28, k=R()<0.5?0:1; bush[k].push({x:p.x,y:s*0.3,z:p.y,w:s,h:s*0.8},{x:p.x+s*0.42,y:s*0.22,z:p.y+(R()-0.5)*s*0.6,w:s*0.7,h:s*0.58}); }
    for(let i=0;i<240;i++){ const p=spot(0.5,0.2); if(!p) continue; const k=R()<0.5?0:1; for(let j=0;j<3;j++) tuft[k].push({x:p.x+(j-1)*0.055,y:0.07,z:p.y+(j%2)*0.04,w:0.04,h:0.14+R()*0.07,rz:(j-1)*0.28}); if(R()<0.16) bloom.push({x:p.x+0.08,y:0.1,z:p.y+0.06,w:0.055,h:0.05}); }
    for(let i=0;i<16;i++){ const p=spot(0.9,0.3); if(p){ const s=0.12+R()*0.16; rock.push({x:p.x,y:s*0.2,z:p.y,w:s*1.3,h:s*0.8,d:s,ry:R()*6}); } }
    if(trees.length){ const cv=document.createElement('canvas'); cv.width=cv.height=64; const x=cv.getContext('2d'), g=x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(38,62,34,1)'); g.addColorStop(0.72,'rgba(38,62,34,.95)'); g.addColorStop(1,'rgba(38,62,34,0)'); x.fillStyle=g; x.fillRect(0,0,64,64);
      const im=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false}),trees.length); im.frustumCulled=false; im.renderOrder=1; stat.add(im); treeSh={im,trees,a:null}; }   /* the shadow map covers the site only (crisper there), so each tree has its own soft shadow, laid away from the sun by layTreeSh() */
    if(K){ const kt=[[],[],[]], S0=rndOf(trees.length*31+5); trees.forEach(p=>{ const q=S0(); kt[q<0.4?0:q<0.76?1:2].push({x:p.x,y:0,z:p.y,w:p.s,h:p.s,ry:S0()*6}); }); const kb=[]; bush.forEach(L=>{ for(let i=0;i<L.length;i+=2){ const a=L[i]; kb.push({x:a.x,y:0,z:a.z,w:a.w*1.15,h:a.w*1.1,ry:a.x*7}); } }); const kf=[]; tuft.forEach(L=>{ for(let i=0;i<L.length;i+=3) kf.push({x:L[i].x,y:0,z:L[i].z,w:0.9,h:L[i].h/0.17,ry:L[i].x*9}); });
      const o={vertexColors:true,flatShading:false}; ['tree_a','tree_b','tree_p'].forEach((n,i)=>inst(kg(n),'#FFFFFF',kt[i],o,false)); inst(kg('bush'),'#FFFFFF',kb,o); inst(kg('tuft'),'#FFFFFF',kf,Object.assign({side:T.DoubleSide},o),false); inst(kg('rock'),'#FFFFFF',rock.map(d=>({x:d.x,y:0,z:d.z,w:d.w,h:d.w,ry:d.ry})),o); inst(kg('flower'),'#FFFFFF',bloom.map(d=>({x:d.x,y:0,z:d.z,w:1.1,h:1.1,ry:d.x})),o,false); return; }
    const smooth={flatShading:false}; inst(G.cyl6,'#8A6A4B',trunk,null,false); ['#7DB15C','#6BA04F','#92C06C'].forEach((c,i)=>inst(G.leaf,c,leaf[i],smooth,false)); inst(G.cone,'#5A9358',pine,smooth,false); ['#7FAF5E','#93BE6C'].forEach((c,i)=>inst(G.leaf,c,bush[i],smooth)); ['#7FB160','#9CCB78'].forEach((c,i)=>inst(G.cone4,c,tuft[i],null,false)); inst(G.ico1,'#B9B6AC',rock); inst(G.box,'#FFFBEF',bloom,null,false); }
  // the light stays put while the site turns, so the shadows swing round the trunks
  function layTreeSh(a){ if(!treeSh||treeSh.a===a) return; treeSh.a=a; const dx0=-16/34, dz0=22/34, ca=Math.cos(a), sa=Math.sin(a), dx=dx0*ca+dz0*sa, dz=-dx0*sa+dz0*ca, L=Math.hypot(dx,dz), mx=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(-Math.PI/2,0,-Math.atan2(dz,dx)); q.setFromEuler(e);
    treeSh.trees.forEach((p,i)=>{ const h=1.2*p.s*YS; mx.compose(new T.Vector3(p.x+dx*h,0.04,p.y+dz*h),q,new T.Vector3((1.35+L*0.9)*p.s,1.25*p.s,1)); treeSh.im.setMatrixAt(i,mx); }); treeSh.im.instanceMatrix.needsUpdate=true; }
  // --- everything that stands still: island, ground, zones, fence, gate, office, materials, cones ---
  function buildStatic(st,v){ treeSh=null; plantM=[]; if(stat){ world.remove(stat); freeTree(stat); } stat=grp(); world.add(stat); fences=[]; lamps=[]; soilM=[]; formM=[]; pileM=[]; flagM=null; winMats=[]; gatePts=[]; nightL=[];
    // 夜間照明: the site is lit at night whenever anyone is working, the light falling from each corner (no light towers stand on the site)
    flood=[]; { const BND=st.BND; let cx=0, cy=0; BND.forEach(p=>{ cx+=p.x/BND.length; cy+=p.y/BND.length; }); const xs=BND.map(p=>p.x), ys=BND.map(p=>p.y), bx=[Math.min(...xs),Math.max(...xs)], by=[Math.min(...ys),Math.max(...ys)];
      const used=new Set(), R=Math.max(v.GW,v.GH)*1.15;
      [[0,0],[1,0],[1,1],[0,1]].forEach(([i,j])=>{ const tx=bx[i], ty=by[j]; let best=null; BND.forEach((p,k)=>{ if(used.has(k)) return; const d=Math.hypot(p.x-tx,p.y-ty); if(!best||d<best.d) best={d,k,p}; }); if(!best) return; used.add(best.k);
        const dx=cx-best.p.x, dy=cy-best.p.y, dl=Math.hypot(dx,dy)||1, x=best.p.x+dx/dl*1.35, y=best.p.y+dy/dl*1.35;
        const L=new T.PointLight('#FFF1D2',0,R,0); L.position.set(x,3.6,y); stat.add(L); flood.push({L}); }); }
    const lamp=(x,y,z,k,dist)=>{ const l=new T.PointLight('#FFD08A',0,dist,1.6); l.position.set(x,y,z); l.userData.k=k; stat.add(l); nightL.push(l); };
    const GW=v.GW, GH=v.GH, m=1.4;
    if(!st.BND) ((st.decor&&st.decor.dots)||[]).forEach(q=>{ for(let i=0;i<3;i++){ const b=mesh(G.cone4,M('#8CC070',{emissive:'#3E6B2E',emissiveIntensity:0.35}),false); b.scale.set(0.05,0.16+i*0.03,0.05); b.position.set(q.x+(i-1)*0.07,0.09,q.y+(i%2)*0.05); b.rotation.z=(i-1)*0.25; stat.add(b); } });
    const BND=st.BND, pit=(x,y)=>st.pitAt?st.pitAt(x,y):0, zpts=z=>z.pts||[{x:z.x,y:z.y},{x:z.x+z.w,y:z.y},{x:z.x+z.w,y:z.y+z.h},{x:z.x,y:z.y+z.h}];
    // 開挖: the dug zones (a little wider than the zone, so the beams along its edge are inside) are cut out of the ground with a stencil mask —
    // they may overlap each other and run past the fence line; each gets a floor at −depth and earth walls wherever it does not open into another dug zone
    { const pits=st.zones.filter(z=>z.pit), PP=z=>z.pitPts||zpts(z), inPoly=(P,x,y)=>{ let c=false; for(let i=0,k=P.length-1;i<P.length;k=i++){ const a=P[i], b=P[k]; if(((a.y>y)!==(b.y>y))&&(x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)) c=!c; } return c; };
      const cut=o=>Object.assign(o,{stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc});
      const wallMat=surfMat(wallTex(),'#D8C6A2',{side:T.DoubleSide}), wallG=new T.PlaneGeometry(1,1);   /* one shape, scaled per piece, so batch() draws all pit walls at once */
      pits.forEach(z=>{ const P=PP(z);
        const mk=new T.Mesh(new T.ShapeGeometry(shapeOf(P)),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,stencilWrite:true,stencilRef:1,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp})); mk.rotation.x=-Math.PI/2; mk.position.y=0.012; mk.renderOrder=-10; stat.add(mk);
        { const fl=mesh(new T.ShapeGeometry(shapeOf(P)),surfMat(soilTex(),'#D2C2A2'),false); fl.rotation.x=-Math.PI/2; fl.position.y=-z.pit+0.004; fl.receiveShadow=true; stat.add(fl); }
        P.forEach((a,i)=>{ const b=P[(i+1)%P.length], ex=b.x-a.x, ey=b.y-a.y, L=Math.hypot(ex,ey)||1, n=Math.max(1,Math.ceil(L/0.5)), ry=-Math.atan2(ey,ex);
          for(let k=0;k<n;k++){ const mx=a.x+ex*(k+0.5)/n, my=a.y+ey*(k+0.5)/n; const ox=-ey/L*0.04, oy=ex/L*0.04, sg=inPoly(P,mx+ox,my+oy)?-1:1, qx=mx+ox*sg, qy=my+oy*sg; if(pits.some(o=>o!==z&&inPoly(PP(o),qx,qy))) continue; const l=L/n+0.004;   /* a wall is left out only where the ground just outside it is dug too (two pits sharing an edge line used to drop both walls: a gap) */
            const w=mesh(wallG,wallMat); w.scale.set(l,z.pit,1); w.position.set(mx,-z.pit/2,my); w.rotation.y=ry; stat.add(w); const lip=B(l,0.03,0.06,'#C7B48A',mx,0.0,my); lip.rotation.y=ry; lip.castShadow=false; stat.add(lip); } }); });
      const gm=mesh(new T.ShapeGeometry(shapeOf(BND)),cut(surfMat(soilTex(),'#E4D7BC')),false); gm.rotation.x=-Math.PI/2; gm.position.y=0.012; gm.receiveShadow=true; stat.add(gm);
      // the grass round the site: a sheet with the site cut out of it (and the dug zones masked), in place of the big plane, which would show through the holes
      grassM=null; if(water){ water.position.y=pits.length?-3:-0.004; if(pits.length){ const R0=300, cxg=v.GW/2, cyg=v.GH/2, gs=new T.Shape(); gs.moveTo(cxg-R0,-(cyg-R0)); gs.lineTo(cxg+R0,-(cyg-R0)); gs.lineTo(cxg+R0,-(cyg+R0)); gs.lineTo(cxg-R0,-(cyg+R0)); gs.closePath(); const bh=new T.Path(); BND.forEach((q,i)=>i?bh.lineTo(q.x,-q.y):bh.moveTo(q.x,-q.y)); bh.closePath(); gs.holes.push(bh);
          grassM=cut(water.material.clone()); const gr=new T.Mesh(new T.ShapeGeometry(gs),grassM); gr.rotation.x=-Math.PI/2; gr.position.y=-0.004; gr.receiveShadow=true; stat.add(gr); } } }
    { const pts=[]; for(let x=Math.ceil(-m);x<GW+m;x++) pts.push(x,0.016,-m,x,0.016,GH+m); for(let y=Math.ceil(-m);y<GH+m;y++) pts.push(-m,0.016,y,GW+m,0.016,y); const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pts,3)); const ln=new T.LineSegments(g,new T.LineBasicMaterial({color:'#6E552D',transparent:true,opacity:0.0})); stat.add(ln); }
    // road outside the gate and the apron through it
    const GT=st.GT; if(GT){ const E0=BND[GT.edge], E1=BND[(GT.edge+1)%BND.length], q=(p,k,e)=>({x:p.x+GT.n.x*k+GT.t.x*e,y:p.y+GT.n.y*k+GT.t.y*e}); const R0=60, cl=p=>({x:Math.max(-R0,Math.min(GW+R0,p.x)),y:Math.max(-R0,Math.min(GH+R0,p.y))}), ext=GW+GH+R0;
      { const L0=90, strip=(k0,k1,mat,y)=>{ const P=[q(E0,k0,-L0),q(E1,k0,L0),q(E1,k1,L0),q(E0,k1,-L0)], m2=mesh(new T.ShapeGeometry(shapeOf(P)),mat,false); m2.rotation.x=-Math.PI/2; m2.position.y=y; m2.receiveShadow=true; stat.add(m2); return m2; };
        const rm=surfMat(roadTex(),'#8F959C'); plantM.push({m:rm,c:rm.color.clone()}); strip(0.3,2.7,rm,0.02); [[0.2,0.32],[2.68,2.8]].forEach(([a,b])=>strip(a,b,M('#C9CBC8',{flatShading:false}),0.03)); [[0.4,0.44],[2.56,2.6]].forEach(([a,b])=>strip(a,b,M('#EDEFEF',{flatShading:false}),0.026));
        const e=Math.hypot(E1.x-E0.x,E1.y-E0.y), n=Math.floor((e+L0*2)/1.6), dm=new T.InstancedMesh(G.box,M('#F2F3F1'),n), mx=new T.Matrix4(), qr=new T.Quaternion().setFromAxisAngle(UP,-Math.atan2(GT.t.y,GT.t.x)), sg=((E1.x-E0.x)*GT.t.x+(E1.y-E0.y)*GT.t.y)<0?-1:1;
        for(let i=0;i<n;i++){ const d=(-L0+i*1.6)*sg, p=q(E0,1.5,d); mx.compose(new T.Vector3(p.x,0.022,p.y),qr,new T.Vector3(0.8,0.01,0.05)); dm.setMatrixAt(i,mx); } dm.receiveShadow=true; dm.frustumCulled=false; stat.add(dm); }
      const g=GT.G, h=GT.half, ap=(k,e)=>({x:g.x+GT.n.x*k+GT.t.x*e,y:g.y+GT.n.y*k+GT.t.y*e}); stat.add(flat([ap(-1.2,-h),ap(-1.2,h),ap(0.34,h),ap(0.34,-h)],'#B4B1A6',0.034));
      if(!st.noGate) [-1,1].forEach(k=>{ const px=g.x+GT.t.x*h*k, py=g.y+GT.t.y*h*k; { const po=K?kp('gate_post',px,0,py):B(0.24,1.25,0.24,'#5B6770',px,0.625,py); if(K) po.rotation.y=-Math.atan2(GT.t.y,GT.t.x); stat.add(po); } const lp=S(0.09,'#FFE9A8',px,1.33,py,G.sph,{emissive:'#FFD27A',emissiveIntensity:0.4}); lp.material=lp.material.clone(); lp.castShadow=false; stat.add(lp); gatePts.push({x:px,y:py,m:lp}); }); lamp(g.x-GT.n.x*0.8,2.2,g.y-GT.n.y*0.8,26,11);
      if(st.gateClosed&&!st.noGate&&K){ const gp=kp('gate_leaf',g.x,0,g.y); gp.scale.x=h*2; gp.rotation.y=-Math.atan2(GT.t.y,GT.t.x); stat.add(gp); }
      else if(st.gateClosed&&!st.noGate){ const gp=B(h*2,0.98,0.06,'#D6DDE2',g.x,0.53,g.y); gp.rotation.y=-Math.atan2(GT.t.y,GT.t.x); stat.add(gp); const gs=B(h*2,0.12,0.07,'#2E8B57',g.x,0.56,g.y); gs.rotation.y=gp.rotation.y; stat.add(gs); } }
    plantOut(st,GW,GH);
    // zones: a soft tint and a dashed outline
    st.zones.forEach(z=>{ const pts=z.pts||[{x:z.x,y:z.y},{x:z.x+z.w,y:z.y},{x:z.x+z.w,y:z.y+z.h},{x:z.x,y:z.y+z.h}]; const col=z.isYard?'#6A6C6E':z.status==='doing'?'#E07800':z.status==='done'?'#2F8A57':'#16222C';
      stat.add(flat(pts,col,0.024-(z.pit||0),{transparent:true,opacity:z.isYard?0.2:z.status==='doing'?0.16:z.status==='done'?0.14:0.05,depthWrite:false}));
      const lp=[]; pts.forEach((p,i)=>{ const q=pts[(i+1)%pts.length]; lp.push(p.x,0.03-(z.pit||0),p.y,q.x,0.03-(z.pit||0),q.y); }); const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(lp,3)); const ln=new T.LineSegments(g,new T.LineDashedMaterial({color:z.status==='doing'?'#E07800':z.status==='done'?'#2F8A57':'#5B6770',dashSize:0.18,gapSize:0.14,transparent:true,opacity:0.8})); ln.computeLineDistances(); stat.add(ln); });
    // fence: one panel group per boundary edge (the gate edge in two parts); panels facing the viewer drop to a low rail each frame
    const company=[v.company,v.site].filter(Boolean).join('　');
    if(!st.noFence) BND.forEach((p,i)=>{ const q=BND[(i+1)%BND.length], ex=q.x-p.x, ey=q.y-p.y, L=Math.hypot(ex,ey)||1, ux=ex/L, uy=ey/L, nx=ey/L, ny=-ex/L; let segs=[[0,L]];
      if(GT&&i===GT.edge){ const s0=(GT.G.x-p.x)*ux+(GT.G.y-p.y)*uy, a=Math.max(0,s0-GT.half), b=Math.min(L,s0+GT.half); segs=[]; if(a>0.05) segs.push([0,a]); if(b<L-0.05) segs.push([b,L]); }
      const g=grp(), low=grp(); segs.forEach(([a,b])=>{ const len=b-a, mx=p.x+ux*(a+b)/2, my=p.y+uy*(a+b)/2, ry=-Math.atan2(uy,ux);
        const nb=Math.max(1,Math.round(len/1.2)); if(K){ const bays=[], posts=[]; for(let k=0;k<=nb;k++){ const t=a+len*k/nb; posts.push(mxAt(p.x+ux*t,0,p.y+uy*t,ry)); if(k<nb){ const tm=t+len/nb/2; bays.push(mxAt(p.x+ux*tm,0,p.y+uy*tm,ry,len/nb)); } } g.add(kinst('fence',bays),kinst('fence_post',posts)); low.add(kinst('rail',bays),kinst('rail_post',posts)); }
        else { const pn=B(len,1.0,0.05,panelMat(len),mx,0.5,my); pn.rotation.y=ry; g.add(pn); } if(!K) [[0.105,0.09],[0.915,0.07]].forEach(([y,h])=>{ const s=B(len+0.01,h,0.06,'#2E8B57',mx,y,my); s.rotation.y=ry; g.add(s); });
        const n=Math.max(1,Math.round(len/1.2)); for(let k=0;k<=n;k++){ const t=a+len*k/n; if(!K) g.add(B(0.07,1.08,0.09,'#B9C4C9',p.x+ux*t,0.54,p.y+uy*t)); if(k%4===2){ const lm=S(0.06,'#FFC531',p.x+ux*t,1.14,p.y+uy*t,G.sph,{emissive:'#FFB000',emissiveIntensity:1}); lm.material=lm.material.clone(); lm.castShadow=false; g.add(lm); lamps.push({m:lm,ph:k*1.7+i}); } }
        if(!K){ const rl=B(len,0.06,0.06,'#2E8B57',mx,0.25,my); rl.rotation.y=ry; low.add(rl); } if(!K) for(let k=0;k<=n;k++){ const t=a+len*k/n; low.add(B(0.05,0.28,0.05,'#2E8B57',p.x+ux*t,0.14,p.y+uy*t)); }
        if(company&&len>5&&!(GT&&i===GT.edge)){ const tx=textTex(company,{col:'#1C6E42'}), hh=0.42, ww=Math.min(len*0.86,hh*tx.userData.asp), pl=mesh(new T.PlaneGeometry(ww,ww/tx.userData.asp),new T.MeshBasicMaterial({map:tx,transparent:true}),false); { const k=K?0.05:0.031; pl.position.set(mx-nx*k,0.52,my-ny*k); } pl.rotation.y=Math.atan2(-nx,-ny); g.add(pl); } });
      stat.add(g,low); fences.push({g,low,nx,ny}); });
    // props: beams, formwork, stacks, the office, soil
    st.props.forEach(o=>{
      if(o.mound){ const r=o.r, mm=K?kp(o.soil?'mound':'mound_c'):mesh(o.soil?G.ico1:G.cone,M(o.soil?'#A98B5E':'#B49A6E')); if(K) mm.scale.setScalar(r); else if(o.soil) mm.scale.set(r*2,r*1.1,r*2); else { mm.scale.set(r*2,r*0.9,r*2); mm.position.y=r*0.45; } mm.position.x=o.x; mm.position.z=o.y; if(o.soil){ mm.position.y=0; mm.rotation.y=(o.x*7+o.y*3)%3; soilM.push({o,m:mm}); } mm.position.y-=pit(o.x,o.y); stat.add(mm); return; }
      let w,d,h=o.h,cx,cy,ry=0; if(o.beam||o.edge){ w=Math.hypot(o.bx-o.ax,o.by-o.ay); d=o.wd; cx=(o.ax+o.bx)/2; cy=(o.ay+o.by)/2; ry=-Math.atan2(o.by-o.ay,o.bx-o.ax); } else { w=o.w; d=o.d; cx=o.x+w/2; cy=o.y+d/2; }
      const z0=(o.z0||0)-(o.sign||o.onSlab?0:(o.stk&&st.pitAt?st.pitAt(cx,cy,true):pit(cx,cy))), g=grp();   /* o.stk: a material stack sits on whatever is there (on top of the 一樓地坪 once it is poured), never under it */ g.position.set(cx,z0,cy); g.rotation.y=ry; stat.add(g);
      if(K&&o.cage&&!o.form){ const n=Math.max(2,Math.round(w/0.22)), L=[], e=d/2-0.03; for(let i=0;i<=n;i++){ const x=-w/2+w*i/n; L.push([x,0.03,-e,x,h-0.01,-e,0.022],[x,0.03,e,x,h-0.01,e,0.022],[x,h-0.02,-e,x,h-0.02,e,0.022],[x,0.04,-e,x,0.04,e,0.022]); } g.add(kbars(L,'#A0583A'),kbars([[-1,0.06],[1,0.06],[-1,h-0.04],[1,h-0.04],[0,h-0.04],[-1,h*0.5],[1,h*0.5]].map(([k,y])=>[-w/2,y,k*(e-0.02),w/2,y,k*(e-0.02),0.034]),'#8E4A30')); return; }
      if(K&&o.form){ const th=0.05, pg=grp(), side=(L,x,z,ry)=>{ const nb=Math.max(1,Math.round(L/0.8)), m=[]; for(let i=0;i<nb;i++) m.push(mxAt(-L/2+L*(i+0.5)/nb,0,0,0,L/nb,h,0.62)); const s=kinst('formpanel',m); s.position.set(x,0,z); s.rotation.y=ry; pg.add(s); };
        side(w,0,-(d/2-th/2),Math.PI); side(w,0,d/2-th/2,0); if(!o.beam){ side(d,-(w/2-th/2),0,-Math.PI/2); side(d,w/2-th/2,0,Math.PI/2); } g.add(pg); g.add(B(w,0.04,d-th*2,'#8C6A3F',0,0.02,0));
        const n=Math.max(2,Math.round(w/0.25)), e=d/2-th-0.05, L=[]; for(let i=0;i<=n;i++){ const x=-w/2+w*i/n; L.push([x,h*0.72,-e,x,h*0.72,e,0.022],[x,0.05,-e,x,h*0.72,-e,0.02],[x,0.05,e,x,h*0.72,e,0.02]); } const rb=grp(kbars(L,'#A0583A'),kbars([-1,1].map(k=>[-w/2,h*0.72,k*(e-0.015),w/2,h*0.72,k*(e-0.015),0.03]),'#8E4A30')); g.add(rb);
        const fl=B(w-0.01,h*0.86,d-th*2,'#9A9993',0,h*0.43,0); g.add(fl); formM.push({o,fl,rb,pg}); return; }
      if(o.cage&&!o.form){ const n=Math.max(2,Math.round(w/0.22)); for(let i=0;i<=n;i++){ const x=-w/2+w*i/n; [[0,h,d,0.025],[0,0.02,d,0.025]].forEach(()=>{}); g.add(B(0.03,h,0.03,'#A0583A',x,h/2,-d/2+0.03),B(0.03,h,0.03,'#A0583A',x,h/2,d/2-0.03),B(0.03,0.03,d,'#A0583A',x,h-0.02,0)); } [[-1,0.06],[1,0.06],[-1,h-0.03],[1,h-0.03],[0,h-0.03]].forEach(([k,y])=>g.add(B(w,0.035,0.035,'#8E4A30',0,y,k*(d/2-0.03)))); return; }
      if(o.form){ const th=0.05; const pg=grp(B(w,h,th,'#C99555',0,h/2,-d/2+th/2),B(w,h,th,'#C99555',0,h/2,d/2-th/2)); if(!o.beam) pg.add(B(th,h,d,'#C99555',-w/2+th/2,h/2,0),B(th,h,d,'#C99555',w/2-th/2,h/2,0)); [0.33,0.66].forEach(k=>{ pg.add(B(w+0.004,0.012,th+0.01,'#8A5A28',0,h*k,-d/2+th/2),B(w+0.004,0.012,th+0.01,'#8A5A28',0,h*k,d/2-th/2)); }); g.add(pg); g.add(B(w,0.04,d-th*2,'#8C6A3F',0,0.02,0));
        const rb=grp(); const n=Math.max(2,Math.round(w/0.25)); for(let i=0;i<=n;i++) rb.add(B(0.025,0.025,d-th*2-0.04,'#A0583A',-w/2+w*i/n,h*0.72,0)); [-1,1].forEach(k=>rb.add(B(w,0.03,0.03,'#8E4A30',0,h*0.72,k*(d/2-th-0.05)))); g.add(rb);
        const fl=B(w-0.01,h*0.86,d-th*2,'#9A9993',0,h*0.43,0); g.add(fl); formM.push({o,fl,rb,pg}); return; }
      if(o.sign){ const n=Math.max(2,Math.floor(w/0.7)); if(K){ const wm=M('#BFE3F5',{emissive:'#FFD27A',emissiveIntensity:0}).clone(); wm.userData.cached=false; winMats.push(wm); const bw=w/n; for(let i=0;i<n;i++){ const x=-w/2+bw*(i+0.5), b=kp(i?'office_b':'office_a',x,0,0); b.scale.set(bw,h,d); g.add(b); if(i){ const wn=mesh(kg('office_win'),wm); wn.position.x=x; wn.scale.set(bw,h,d); g.add(wn); } }
          const rf=kp('office_roof',0,h-0.03,0); rf.scale.set(w+0.12,1,d+0.12); g.add(rf); [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,b])=>{ const c=kp('office_post',a*(w/2-0.02),0,b*(d/2-0.02)); c.scale.y=h; g.add(c); }); g.add(kp('ac',w/2-0.3,h+0.05,-d/2+0.3),kp('pole',-w/2+0.12,h+0.05,-d/2+0.12)); }
        else g.add(B(w,h,d,'#4E7FAE',0,h/2,0),B(w+0.1,0.06,d+0.1,'#E9EEF2',0,h+0.03,0)); if(!K) [-1,1].forEach(k=>{ for(let i=0;i<n;i++){ const gx=-w/2+0.18+i*(w-0.36)/n; if(i===0) g.add(B(0.26,0.57,0.02,'#3A5E82',gx+0.13,0.33,k*(d/2+0.006))); else { const wm=M('#BFE3F5',{emissive:'#FFD27A',emissiveIntensity:0}).clone(); winMats.push(wm); g.add(B(0.34,0.3,0.02,wm,gx+0.22,0.47,k*(d/2+0.006)),B(0.38,0.03,0.03,'#FFFFFF',gx+0.22,0.31,k*(d/2+0.012))); } } });
        const tx=textTex(o.sign), al=w>=d, Lr=al?w:d, Dr=al?d:w, th2=Math.min(Dr*0.62,Lr*0.82/tx.userData.asp), pl=mesh(new T.PlaneGeometry(th2*tx.userData.asp,th2),new T.MeshBasicMaterial({map:tx,transparent:true}),false); pl.rotation.x=-Math.PI/2; pl.rotation.z=al?0:Math.PI/2; pl.position.y=h+(K?0.075:0.065); g.add(pl); pl.userData.z0=pl.rotation.z; stat.userData.roof=pl; if(!st.gateClosed) lamp(cx,z0+1.9,cy+d/2+0.9,16,8);
        if(!K) g.add(B(0.3,0.16,0.4,'#C9CED2',w/2-0.3,h+0.14,-d/2+0.3),B(0.035,1.05,0.035,'#8E99A3',-w/2+0.12,h+0.52,-d/2+0.12)); const fg=grp(), nm=(v.company||v.site||'').trim(), ft=flagTex(nm), FH=0.34, FW=Math.min(1.8,Math.max(0.5,FH*ft.userData.asp)); const fl=mesh(new T.PlaneGeometry(FW,FH,10,1),new T.MeshBasicMaterial({map:ft,side:T.DoubleSide}),false); fl.position.x=FW/2; fl.userData.W=FW; fg.add(fl); fg.position.set(-w/2+0.12,h+0.84,-d/2+0.12); g.add(fg); flagM=fg; return; }
      if(o.pile){ const L=[]; for(let i=0;i<10;i++){ const bw=w-(i%2)*0.06, bd=d-((i+1)%2)*0.05, bc=i%2?'#C99555':'#B98245', b=K?kp('board',(i%3-1)*0.015,0.035+i*0.07,0,{tint:bc}):B(bw,0.062,bd,bc,(i%3-1)*0.015,0.035+i*0.07,0); if(K) b.scale.set(bw,0.062,bd); b.rotation.y=(i%3-1)*0.03; g.add(b); L.push(b); } [-0.3,0.3].forEach(x=>g.add(B(0.08,0.03,d,'#8A6B45',x,0.012,0))); pileM.push({o,L}); return; }   // 拆模 boards stacked up, one layer per piece stripped
      if(o.edge&&o.strip){ g.userData.y0=g.position.y; formM.push({o,edgeG:g}); }   /* 地坪邊模 being stripped: each board drops away when it is taken off */
      const bm=B(w,h,d,o.col||'#B6B5AF',0,h/2,0); g.add(bm); if(K&&o.ply&&h>0.2){ bm.visible=false; const k=Math.max(2,Math.round((h-0.05)/0.07)), sh=(h-0.05)/k; [-0.32,0.32].forEach(q=>{ const s=kp('sleeper',q*w,0,0); s.scale.z=d; g.add(s); }); for(let i=0;i<k;i++){ const b=kp('board',((i*7)%5-2)*0.008,0.05+sh*(i+0.5),((i*3)%5-2)*0.007,{tint:i%3?'#C99555':'#BB8748'}); b.scale.set(w,sh*0.94,d); g.add(b); } } else if(o.ply&&h>0.2){ const k=Math.round(h/0.1); for(let i=1;i<k;i++){ const s=B(w+0.006,0.008,d+0.006,'#8A5A28',0,h*i/k,0); s.castShadow=false; g.add(s); } }
      if(K&&o.bars){ bm.visible=false; const nb=o.n||1, bw=d/nb, L=[]; [-0.32,0.32].forEach(k=>{ const s=kp('sleeper',k*w,0,0); s.scale.z=d+0.16; g.add(s); });
        for(let j=0;j<nb;j++){ const z0=-d/2+bw*(j+0.5), l=w*(0.86+((j*37)%10)/70)/2, off=((j*53)%7-3)*0.03; [[0,0.05],[0.045,0.05],[-0.045,0.05],[0.022,0.09],[-0.022,0.09],[0.066,0.088],[-0.066,0.088],[0,0.128],[0.044,0.126],[-0.044,0.126]].forEach(([dz,dy],i)=>{ const e=((i*29+j*11)%7-3)*0.012; L.push([off-l+e,0.03+dy,z0+dz,off+l+e,0.03+dy,z0+dz,0.04]); }); [-0.6,0.6].forEach(k=>{ const t=kp('coil_tie',off+k*l,0.12,z0); t.scale.setScalar(1.1); g.add(t); }); } g.add(kbars(L,'#4A535B')); }
      else if(o.bars){ bm.visible=false; const nb=o.n||1, bw=d/nb; [-0.32,0.32].forEach(k=>g.add(B(0.09,0.05,d+0.16,'#B98A55',k*w,0.025,0)));   // bundles of rebar on timber sleepers, as they are stacked on site
        for(let j=0;j<nb;j++){ const z0=-d/2+bw*(j+0.5), L=w*(0.86+((j*37)%10)/70), off=((j*53)%7-3)*0.03; [[0,0.05],[0.045,0.05],[-0.045,0.05],[0.022,0.09],[-0.022,0.09],[0,0.125]].forEach(([dz,dy])=>{ const p=C(0.024,L,'#3F474E',off,0.05+dy,z0+dz,G.cyl,{flatShading:false}); p.rotation.z=Math.PI/2; g.add(p); }); [-0.3,0.3].forEach(k=>{ const t=C(0.075,0.012,'#1E2327',off+k*L,0.14,z0,G.cyl); t.rotation.z=Math.PI/2; g.add(t); }); } }
      if(o.pipes){ bm.visible=false; const n=4; for(let i=0;i<n;i++){ if(K){ const q=Math.min(h,d/n)*0.96, t=kp('tube',0,h/2,-d/2+d*(i+0.5)/n); t.scale.set(w,q,q); g.add(t); continue; } const p=C(Math.min(h,d/n)*0.48,w,'#E6EBEF',0,h/2,-d/2+d*(i+0.5)/n,G.cyl,{flatShading:false}); p.rotation.z=Math.PI/2; g.add(p); } } });
    // backfilled cells
    (st.fills||[]).forEach(f=>{ const geo=new T.ExtrudeGeometry(shapeOf(f.poly),{depth:v.FILL_H,bevelEnabled:false}); const mm=mesh(geo,M('#B49A6E')); mm.rotation.x=-Math.PI/2; { let fx=0, fy=0; f.poly.forEach(q=>{ fx+=q.x/f.poly.length; fy+=q.y/f.poly.length; }); mm.position.y=-(f.pit!=null?f.pit:pit(fx,fy)); } stat.add(mm);
      if(f.mat){ const g3=new T.ShapeGeometry(shapeOf(f.poly)), m3=new T.Mesh(g3,f.mat==='laid'?laidMat():matMat()); m3.rotation.x=-Math.PI/2; m3.position.y=mm.position.y+v.FILL_H+(f.pc?0.045:0)+0.022; m3.renderOrder=2; stat.add(m3); }   // 地坪底層鋼筋: a tied mat, one square after another
      if(f.pc){ const g2=new T.ExtrudeGeometry(shapeOf(f.poly),{depth:0.045,bevelEnabled:false}), m2=mesh(g2,M(f.pc==='fresh'?'#9C9E98':'#C2C3BD')); m2.rotation.x=-Math.PI/2; m2.position.y=mm.position.y+v.FILL_H; stat.add(m2); } });   // 地坪打底: concrete on top of the backfill (darker while wet)
    // 一樓地坪 poured over a zone: a plate from the pit floor to just above ground (the 地樑 and the backfill are under it)
    (st.slabs||[]).forEach(f=>{ const geo=new T.ExtrudeGeometry(shapeOf(f.poly),{depth:f.pit+0.07,bevelEnabled:false}); const mm=mesh(geo,M(f.fresh?'#A9AAA4':'#C2C3BD')); mm.rotation.x=-Math.PI/2; mm.position.y=-f.pit; stat.add(mm); });
    // cones and the 安全第一 board
    (st.deco||[]).forEach(o=>{ if(o.k==='cone'&&K) stat.add(kp('cone',o.x,0,o.y)); else if(o.k==='cone'){ const g=grp(B(0.28,0.03,0.28,'#2B3238',0,0.015,0)); const c1=mesh(G.cone,M('#F26A1B')); c1.scale.set(0.2,0.46,0.2); c1.position.y=0.26; g.add(c1); g.add(C(0.065,0.07,'#FFFFFF',0,0.25,0)); g.position.set(o.x,0,o.y); stat.add(g); }
      else if(o.k==='sign'){ const cv=document.createElement('canvas'); cv.width=256; cv.height=200; const c=cv.getContext('2d'); c.fillStyle='#fff'; c.fillRect(0,0,256,200); c.strokeStyle='#2E8B57'; c.lineWidth=14; c.strokeRect(7,7,242,186); c.fillStyle='#2E8B57'; c.fillRect(34,62,70,26); c.fillRect(56,36,26,80); c.font='800 46px "Noto Sans TC",sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText('安全',180,58); c.fillText('第一',180,112); c.fillRect(30,150,196,14);
        const tx=new T.CanvasTexture(cv); tx.colorSpace=T.SRGBColorSpace; const g=K?grp(kp('sign_legs')):grp(B(0.04,0.5,0.04,'#5B6770',-0.2,0.25,0),B(0.04,0.5,0.04,'#5B6770',0.2,0.25,0),B(0.62,0.48,0.03,'#FFFFFF',0,0.7,0)); [-1,1].forEach(k=>{ const pl=mesh(new T.PlaneGeometry(0.6,0.46),new T.MeshBasicMaterial({map:tx}),false); pl.position.set(0,0.7,k*0.017); if(k<0) pl.rotation.y=Math.PI; g.add(pl); }); g.position.set(o.x,0,o.y); g.userData.face=true; stat.add(g); stat.userData.signB=g; } });
    built={st,props:st.props,fills:st.fills,GW,GH,zk:st.zones.map(z=>z.status).join()}; }
  function buildDynamic(st){ if(dyn){ world.remove(dyn); freeTree(dyn); } dyn=grp(); world.add(dyn); people=new Map(); machines=new Map(); dogM=null; dust=[]; sprayM=[];
    st.workers.forEach(w=>{ const g=buildPerson(w); dyn.add(g); people.set(w,g); });
    st.vehicles.forEach(v=>{ const g=buildVehicle(v); dyn.add(g); machines.set(v,g); if(g.userData.blob) dyn.add(g.userData.blob); });
    if(st.dog){ dogM=buildDog(); dyn.add(dogM); }
    for(let i=0;i<40;i++){ const d=S(0.2,'#C4B292',0,0,0,G.ico,{transparent:true,opacity:0.4,depthWrite:false}); d.material=d.material.clone(); d.castShadow=false; d.receiveShadow=false; d.visible=false; dyn.add(d); dust.push(d); }
    (st.sprays||[]).forEach(s=>{ const g=grp(K?kp('sprinkler',s.x,0.6,s.y):S(0.08,'#3E8FC4',s.x,0.6,s.y)); const ds=[]; for(let i=0;i<14;i++){ const d=S(0.05,'#4BA3D9',0,0,0,G.ico,{transparent:true,opacity:0.75}); d.castShadow=false; g.add(d); ds.push(d); } dyn.add(g); sprayM.push({s,ds,g}); });
    selRing=mesh(new T.RingGeometry(1.1,1.25,40),new T.MeshBasicMaterial({color:'#F5B700',side:T.DoubleSide,transparent:true,opacity:0.95,depthTest:false,depthWrite:false}),false); selRing.renderOrder=999;   /* always drawn on top: never buried in the slab, the yard paving or behind a stack (Danny 2026-12-08) */ selRing.rotation.x=-Math.PI/2; selRing.visible=false; dyn.add(selRing); }
  // --- the building, floor by floor (index.html works out the footprint and each floor's state; this draws it) ---
  let bldM=null, bKey='', bSt=null, bWin=[]; const UPY=new T.Vector3(0,1,0);
  // SketchUp 模型 (平面配置 file's `model`): triangles in layout cm, decoded once per layout and kept across rebuilds
  const MDL=new Map();
  function mdlGeo(md){ let L=MDL.get(md.id); if(L) return L;
    MDL.forEach(old=>old.forEach(x=>{ SHARED.delete(x.g); x.g.dispose(); })); MDL.clear();
    const buf=s=>{ const bin=atob(s), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u.buffer; };
    L=[]; md.parts.forEach(p=>{ try{ const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(new Float32Array(new Int16Array(buf(p.p))),3)); g.setIndex(new T.BufferAttribute(p.w===4?new Uint32Array(buf(p.i)):new Uint16Array(buf(p.i)),1)); SHARED.add(g); L.push({g,c:p.c,o:p.o,k:p.k}); }catch(e){ console.warn('model part',e); } });
    MDL.set(md.id,L); return L; }
  // the model stands where the 平面配置 sits and carries only the inside (steel, floors, stairs): it shows as far up as the work has got: steel (k=0) to the top of the floor being built, the rest to the floors already done
  function buildModel(S){ const md=S.mdl, f=md.f, o=f(0,0), ax=f(1000,0), ay=f(0,1000), g=grp();
    g.matrixAutoUpdate=false; g.matrix.set((ax[0]-o[0])/1000,(ay[0]-o[0])/1000,0,o[0], 0,0,S.zk,-S.zb*S.zk, (ax[1]-o[1])/1000,(ay[1]-o[1])/1000,0,o[1], 0,0,0,1);
    const last=S.F[S.F.length-1], doing=S.F.find(x=>x.state==='doing'), cutF=S.F.find(x=>x.state==='cut'), mg=20*S.zk, lift=S.lift||0;
    const whole=false, zF=cutF?(S.cut?S.cut.z0:cutF.z0)-0.1:last.z1+mg, zR=cutF?zF:doing?doing.z0+mg:last.z1+mg;
    const pl=z=>whole?[]:[new T.Plane(new T.Vector3(0,-1,0),(z+lift)*YS)], P=[pl(zF),pl(zR)];
    mdlGeo(md).forEach(x=>{ const tr=x.o<1, m=new T.MeshLambertMaterial({color:x.c,flatShading:true,side:T.DoubleSide,clippingPlanes:P[x.k?1:0],clipShadows:true,transparent:tr,opacity:tr?x.o:1,depthWrite:!tr}); m.userData.cached=false;
      const o3=mesh(x.g,m,!tr); g.add(o3); });
    bldM.add(g); }
  function buildBldg(st,S){
    if(bldM){ world.remove(bldM); bldM.traverse(m=>{ if(m.isInstancedMesh) m.dispose(); }); freeTree(bldM); bldM=null; } bWin=[];
    const B=st.bldg; if(!B||!S) return; bldM=grp(); world.add(bldM); bldM.position.y=S.lift||0;
    if(S.mdl&&!S.F.some(x=>x.state==='cut')&&(!S.clad||S.F.some(x=>x.state==='doing'))) buildModel(S);   // once the outside walls are on, the drawn building (平面、立面圖) is what shows
    const H=B.H.map(p=>({x:p[0],y:p[1]})), E=B.edges;
    // the outline pushed out by d: each corner moves along the two edge normals (inward at a notch)
    const out=d=>H.map((p,i)=>{ const e1=E[(i-1+E.length)%E.length], e2=E[i]; let nx=e1.nx+e2.nx, ny=e1.ny+e2.ny; const L=Math.hypot(nx,ny)||1; nx/=L; ny/=L; const c=Math.max(0.3,nx*e2.nx+ny*e2.ny); return {x:p.x+nx*d/c,y:p.y+ny*d/c}; });
    const prism=(pts,z0,h,mat,holes)=>{ const sh=shapeOf(pts); (holes||[]).forEach(P=>{ const hp=new T.Path(); P.forEach((p,i)=>i?hp.lineTo(p[0],-p[1]):hp.moveTo(p[0],-p[1])); hp.closePath(); sh.holes.push(hp); });
      const m=mesh(new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false}),typeof mat==='string'?M(mat):mat); m.rotation.x=-Math.PI/2; m.position.y=z0; bldM.add(m); return m; };
    // steel: one instanced mesh per colour
    const inst=new Map(), _m=new T.Matrix4(), _p=new T.Vector3(), _s=new T.Vector3(), _d=new T.Vector3();
    const put=(col,mx)=>{ let L=inst.get(col); if(!L) inst.set(col,L=[]); L.push(mx.clone()); };
    const post=(col,x,y,z0,z1,th)=>{ _p.set(x,(z0+z1)/2,y); _s.set(th,z1-z0,th); _m.compose(_p,_q.identity(),_s); put(col,_m); };
    const bar=(col,ax,ay,az,bx,by,bz,th)=>{ _d.set(bx-ax,bz-az,by-ay); const L=_d.length()||1e-4; _p.set((ax+bx)/2,(az+bz)/2,(ay+by)/2); _q.setFromUnitVectors(UP,_d.multiplyScalar(1/L)); _s.set(th,L,th); _m.compose(_p,_q,_s); put(col,_m); };
    const sp=Math.max(0.55,6.5/B.mPer);
    // stretches of a line that lie over the floor
    const runs=(fn,n)=>{ const R=[]; let r=null; for(let k=0;k<=n;k++){ const q=fn(k/n); if(B.inH(q[0],q[1])){ if(r) r[1]=q; else r=[q,q]; } else if(r){ R.push(r); r=null; } } if(r) R.push(r); return R.filter(x=>x[0]!==x[1]); };
    const frame=(f,col)=>{ const z0=f.z0, z1=f.z1;
      B.cols.concat(B.inner).forEach(p=>post(col,p.x,p.y,z0,z1,0.08));
      E.forEach(e=>{ bar(col,e.ax,e.ay,z1,e.bx,e.by,z1,0.07); const n=Math.max(1,Math.round(e.L/sp)); for(let i=0;i<n;i+=2){ const k0=i/n, k1=(i+1)/n, P=k=>[e.ax+(e.bx-e.ax)*k,e.ay+(e.by-e.ay)*k]; const a=P(k0), b=P(k1); bar(col,a[0],a[1],z0,b[0],b[1],z1,0.025); bar(col,b[0],b[1],z0,a[0],a[1],z1,0.025); } });
      const line=(fn,n)=>runs(fn,n).forEach(r=>bar(col,r[0][0],r[0][1],z1,r[1][0],r[1][1],z1,0.05));
      const at=(u,v)=>[u*B.ux-v*B.uy,u*B.uy+v*B.ux];
      for(let i=1;i<B.nu;i++){ const u=B.u0+(B.u1-B.u0)*i/B.nu; line(k=>at(u,B.v0+(B.v1-B.v0)*k),24); }
      for(let j=1;j<B.nv;j++){ const v=B.v0+(B.v1-B.v0)*j/B.nv; line(k=>at(B.u0+(B.u1-B.u0)*k,v),48); } };
    const deck=z=>prism(H,z-0.035,0.035,'#C4C7C2');
    const ridge=p=>{ const r=B.ridge([p.x!=null?p.x:p[0],p.y!=null?p.y:p[1]]); return r; };
    let shellTop=0; const WALL=(S.fac&&S.fac.wall)||'#DCE2E7', ROOF=(S.fac&&S.fac.roofCol)||'#8FA3B4';
    S.F.forEach((f,i)=>{ const nxt=S.F[i+1], h=f.z1-f.z0;
      if(f.state==='cut'){   // 剖開看: this floor's slab and its walls cut at about 1.2 m, nothing above. The ground floor's slab is a little thicker, so column heads, formwork and zone lines under it never show through
        const C=S.cut, b0=C?C.z0:f.z0, up=b0<0.15?0.2:0.03, z0=b0+up; prism(out(0.02),z0-up-0.06,up+0.06,'#B9B3A8',C&&C.v); const s=C&&C.s; if(!s) return;   // slab top sits clear of the floor below's roof, or the two flicker when turning
        const wh=C.h, th=0.03;
        for(let k=0;k+3<s.length;k+=4){ const ax=s[k], ay=s[k+1], bx=s[k+2], by=s[k+3], dx=bx-ax, dy=by-ay, L=Math.hypot(dx,dy); if(L<1e-3) continue;
          _p.set((ax+bx)/2,z0+wh/2,(ay+by)/2); _q.setFromAxisAngle(UPY,Math.atan2(-dy,dx)); _s.set(L+th*0.5,wh,th); _m.compose(_p,_q,_s); put('#FBF8F2',_m); }
        return; }
      if(S.mdl&&(f.state==='doing'||!S.clad)) return;   // while it is being built the SketchUp model (fitted to the drawings' grid and floor heights) shows the steel and floors; walls, windows and roof come from the drawings
      if(f.roof){
        const RF=S.fac&&S.fac.roof;
        if((f.state==='doing'||!S.clad)&&RF&&RF.hAt){ const col=f.state==='doing'?'#B4573E':'#66737E', dz=f.z1-f.z0, zt=(x,y)=>f.z0+RF.hAt(x,y)*dz;
          B.cols.concat(B.inner).forEach(p=>post(col,p.x,p.y,f.z0,zt(p.x,p.y),0.07));
          const along=(ax,ay,bx,by,th)=>{ const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,by-ay)/(sp*0.5))); for(let i=0;i<n;i++){ const x0=ax+(bx-ax)*i/n, y0=ay+(by-ay)*i/n, x1=ax+(bx-ax)*(i+1)/n, y1=ay+(by-ay)*(i+1)/n; bar(col,x0,y0,zt(x0,y0),x1,y1,zt(x1,y1),th); } };
          E.forEach(e=>{ bar(col,e.ax,e.ay,f.z0,e.bx,e.by,f.z0,0.06); along(e.ax,e.ay,e.bx,e.by,0.05); });
          const at=(u,v)=>[u*B.ux-v*B.uy,u*B.uy+v*B.ux];
          for(let i=1;i<B.nu;i++){ const u=B.u0+(B.u1-B.u0)*i/B.nu; runs(k=>at(u,B.v0+(B.v1-B.v0)*k),24).forEach(r=>along(r[0][0],r[0][1],r[1][0],r[1][1],0.045)); }
          for(let j=1;j<B.nv;j++){ const v=B.v0+(B.v1-B.v0)*j/B.nv; runs(k=>at(B.u0+(B.u1-B.u0)*k,v),96).forEach(r=>along(r[0][0],r[0][1],r[1][0],r[1][1],0.045)); }
          return; }
        if((f.state==='doing'||!S.clad)&&!B.convex){ frame(f,f.state==='doing'?'#B4573E':'#66737E'); return; }
        if(f.state==='doing'||!S.clad){ const col=f.state==='doing'?'#B4573E':'#66737E'; B.cols.forEach(p=>{ const r=ridge(p); bar(col,p.x,p.y,f.z0,r[0],r[1],f.z1,0.05); }); E.forEach(e=>bar(col,e.ax,e.ay,f.z0,e.bx,e.by,f.z0,0.06)); const r0=B.ridge([B.u0*B.ux,B.u0*B.uy]), r1=B.ridge([B.u1*B.ux,B.u1*B.uy]); bar(col,r0[0],r0[1],f.z1,r1[0],r1[1],f.z1,0.06); return; }
        if(S.fac&&S.fac.roof){   // roof as drawn on the elevations: two slopes falling away from the ridge, gable walls under them
          const dz=f.z1-f.z0, rp=[], wp=[]; S.fac.roof.parts.forEach(P=>{ T.ShapeUtils.triangulateShape(P.map(p=>new T.Vector2(p[0],p[1])),[]).forEach(t=>t.forEach(i=>{ const p=P[i]; rp.push(p[0],f.z0+0.02+p[2]*dz,p[1]); }));
            P.forEach((p,k)=>{ const q=P[(k+1)%P.length]; if(p[2]<1e-3&&q[2]<1e-3) return; if(p[2]>0.999&&q[2]>0.999) return; wp.push(p[0],f.z0,p[1], q[0],f.z0,q[1], q[0],f.z0+q[2]*dz,q[1], p[0],f.z0,p[1], q[0],f.z0+q[2]*dz,q[1], p[0],f.z0+p[2]*dz,p[1]); }); });
          const g1=new T.BufferGeometry(); g1.setAttribute('position',new T.Float32BufferAttribute(rp,3)); g1.computeVertexNormals(); bldM.add(mesh(g1,M(ROOF,{side:T.DoubleSide})));
          if(S.fac.pv&&S.fac.pv.length&&S.fac.roof.hAt){   // 太陽能光電板: dark panels lying on the roof, a little above it, in a pale frame
            const pz=(p,o)=>f.z0+0.02+S.fac.roof.hAt(p[0],p[1])*dz+o, pp=[], fp=[], quad=(A,P,o,sh)=>{ const c=[(P[0][0]+P[2][0])/2,(P[0][1]+P[2][1])/2], Q=P.map(p=>[c[0]+(p[0]-c[0])*sh,c[1]+(p[1]-c[1])*sh]); [0,1,2,0,2,3].forEach(i=>A.push(Q[i][0],pz(Q[i],o),Q[i][1])); };
            S.fac.pv.forEach(P=>{ quad(fp,P,0.03,1); quad(pp,P,0.036,0.9); });
            [[fp,'#B9C3CC'],[pp,'#23395B']].forEach(([A,c])=>{ const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(A,3)); g.computeVertexNormals(); bldM.add(mesh(g,M(c,{side:T.DoubleSide}))); }); }
          if(wp.length){ const g2=new T.BufferGeometry(); g2.setAttribute('position',new T.Float32BufferAttribute(wp,3)); g2.computeVertexNormals(); bldM.add(mesh(g2,M(WALL,{side:T.DoubleSide}))); }
          (S.fac.rods||[]).forEach(r=>{ if(!S.fac.roof.hAt) return; const z=f.z0+0.02+S.fac.roof.hAt(r[0],r[1])*dz, h=r[2]*S.zk;   // 避雷針: concrete base, stainless mast, ESE head on top
            post('#9A9C98',r[0],r[1],z,z+0.05,0.16); post('#C9CED3',r[0],r[1],z+0.05,z+h,0.05); post('#B8BEC4',r[0],r[1],z+h,z+h+0.07,0.11); post('#5A6168',r[0],r[1],z+h+0.07,z+h+0.16,0.06); });
          prism(out(0.07),f.z0-0.06,0.05,'#6E7C88'); return; }
        if(!B.convex){ prism(out(0.03),f.z0,Math.min(0.12,f.z1-f.z0),ROOF); prism(out(0.07),f.z0-0.06,0.05,'#6E7C88'); return; }   // notched footprint, no roof drawn: flat roof
        const pos=[]; const O=out(0.06); O.forEach((a,k)=>{ const b=O[(k+1)%O.length], ra=ridge(H[k]), rb=ridge(H[(k+1)%H.length]); pos.push(a.x,f.z0,a.y, b.x,f.z0,b.y, rb[0],f.z1,rb[1], a.x,f.z0,a.y, rb[0],f.z1,rb[1], ra[0],f.z1,ra[1]); });
        const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.computeVertexNormals(); bldM.add(mesh(g,M('#8FA3B4',{side:T.DoubleSide})));
        prism(out(0.07),f.z0-0.06,0.05,'#6E7C88'); return; }
      if(f.state==='doing'){ frame(f,'#B4573E'); return; }
      if(!S.clad){ frame(f,'#66737E'); deck(f.z1); return; }
      const vd=nxt&&nxt.state==='cut'&&S.cut&&S.cut.v&&S.cut.v.length?S.cut.v:null; if(vd) prism(H,f.z0,0.03,'#CFCAC0');   // 挑空 above: this floor is hollow under the voids, with its own slab at the bottom
      if(S.fac){ shellTop=Math.max(shellTop,f.z1);
        if(i===0&&S.fac.open1F){ prism(out(-0.12),f.z0,h,'#6B737A'); B.cols.forEach(p=>post('#CDD2D6',p.x,p.y,f.z0,f.z1,0.09)); }   // open ground floor (parking): set-back dark wall behind the columns
        else prism(H,f.z0,h,WALL,vd); }
      else { prism(H,f.z0,h,'#DCE2E7',vd);
        const wm=M('#8FB4CC',{emissive:'#FFD27A',emissiveIntensity:0}).clone(); wm.userData.cached=false; bWin.push(wm);
        prism(out(0.015),f.z0+h*0.5,h*0.28,wm); }
      prism(out(0.02),f.z0,0.045,'#9AA5AE');
      if(!nxt||nxt.state==='doing') deck(f.z1+0.035);
    });
    if(S.fac&&shellTop>0){   // openings from the elevation drawings, on the walls built so far
      const glass=[], g8=8*S.zk, roofOn=S.clad&&S.F.some(f=>f.roof&&f.state==='done'), lim=roofOn?1e9:shellTop;
      E.forEach((e,k)=>{ const dx=e.bx-e.ax, dy=e.by-e.ay; _q.setFromAxisAngle(UPY,Math.atan2(-dy,dx));
        (S.fac.edges[k]||[]).forEach(w=>{ const z0=Math.max(0,(w.z0-S.zb)*S.zk), z1=Math.min(shellTop-0.01,(w.z1-S.zb)*S.zk); if(z1-z0<0.03) return;
          const len=e.L*(w.t1-w.t0), at=(t,o)=>_p.set(e.ax+dx*t+e.nx*o,(z0+z1)/2,e.ay+dy*t+e.ny*o);
          at((w.t0+w.t1)/2,0.004); _s.set(len,z1-z0,0.02); _m.compose(_p,_q,_s); put(w.type===2?'#30363B':w.type?'#7C868E':'#4E5A64',_m);
          if(w.type===2) return;   // an open bay (the parking entrance): dark, no glass
          if(w.type){ const n=Math.max(2,Math.round((z1-z0)/(14*S.zk))); for(let j=0;j<n;j++){ _p.set(e.ax+dx*(w.t0+w.t1)/2+e.nx*0.012,z0+(z1-z0)*(j+0.5)/n,e.ay+dy*(w.t0+w.t1)/2+e.ny*0.012); _s.set(len-g8,(z1-z0)/n*0.45,0.02); _m.compose(_p,_q,_s); put('#B4BCC2',_m); } return; }
          const n=Math.max(1,Math.round(w.cm/170)); for(let j=0;j<n;j++){ at(w.t0+(w.t1-w.t0)*(j+0.5)/n,0.012); _s.set(Math.max(0.01,len/n-g8),Math.max(0.01,z1-z0-g8),0.02); _m.compose(_p,_q,_s); glass.push(_m.clone()); } }); });
      E.forEach((e,k)=>{ const W=S.fac.edges[k]||{}, dx=e.bx-e.ax, dy=e.by-e.ay; _q.setFromAxisAngle(UPY,Math.atan2(-dy,dx));
        (W.X||[]).forEach(x=>{ const z0=Math.max(0,(x.z0-S.zb)*S.zk), z1=Math.min(lim,(x.z1-S.zb)*S.zk); if(z1-z0<0.005) return; const o0=x.o0*S.zk, o1=x.o1*S.zk, t=(x.t0+x.t1)/2, o=(o0+o1)/2;
          _p.set(e.ax+dx*t+e.nx*o,(z0+z1)/2,e.ay+dy*t+e.ny*o); _s.set(Math.max(0.01,e.L*(x.t1-x.t0)),z1-z0,Math.max(0.01,o1-o0)); _m.compose(_p,_q,_s); put(x.col||'#F1F0EC',_m); });
        (W.G||[]).forEach(g=>{ const z=(g.z-S.zb)*S.zk, r=g.r*S.zk; if(z+r>lim) return;
          const cv=document.createElement('canvas'); cv.width=cv.height=128; const c=cv.getContext('2d'); c.fillStyle=g.col||'#D9534F'; c.beginPath(); c.arc(64,64,62,0,7); c.fill();
          c.fillStyle='#fff'; c.font='700 78px "Noto Sans TC",sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(g.text||'',64,70);
          const tx=new T.CanvasTexture(cv); if(T.SRGBColorSpace) tx.colorSpace=T.SRGBColorSpace; const m=new T.Mesh(new T.CircleGeometry(r,28),new T.MeshBasicMaterial({map:tx,transparent:true}));
          m.position.set(e.ax+dx*g.t+e.nx*0.03,z,e.ay+dy*g.t+e.ny*0.03); m.rotation.y=Math.atan2(e.nx,e.ny); bldM.add(m); }); });
      if(glass.length){ const wm=M('#8FB4CC',{emissive:'#FFD27A',emissiveIntensity:0}).clone(); wm.userData.cached=false; bWin.push(wm);
        const im=new T.InstancedMesh(G.box,wm,glass.length); glass.forEach((mx,i)=>im.setMatrixAt(i,mx)); im.instanceMatrix.needsUpdate=true; bldM.add(im); } }
    inst.forEach((L,col)=>{ const im=new T.InstancedMesh(K&&(col==='#B4573E'||col==='#66737E')?kg('hbeam'):G.box,M(col),L.length); L.forEach((mx,i)=>im.setMatrixAt(i,mx)); im.instanceMatrix.needsUpdate=true; im.castShadow=true; im.receiveShadow=im.geometry===G.box; bldM.add(im); });   /* the thin webs of an H section would shade themselves in stripes */
  }
  /* Same shape + same material = one draw. Every frame the visible plain meshes under `root` are gathered by geometry and material, and
     three or more alike (small InstancedMeshes included) are drawn as one InstancedMesh; the originals stay in the tree (so moving, hiding and freeing them works as before)
     but are taken off the camera's layer. Transparent, multi-material and mirrored meshes are left alone, they need their own draw. */
  const pools=new Map(), _im=new T.Matrix4(), _lm=new T.Matrix4(), _om=new T.Matrix4(); let shKey='', shSt=null, shB=null, shStat=null, shN=false;
  function batch(root){ let P=pools.get(root); if(!P) pools.set(root,P=new Map()); root.updateMatrixWorld(true); _im.copy(root.matrixWorld).invert();
    P.forEach(byM=>byM.forEach(q=>{ q.L.length=0; }));
    root.traverseVisible(m=>{ if(!m.isMesh||m.userData.pool||(m.isInstancedMesh&&(m.count>24||m.instanceColor))) return; const mt=m.material; m.layers.mask=1; if(Array.isArray(mt)||mt.transparent||m.renderOrder||m.children.length) return;
      let byM=P.get(m.geometry); if(!byM) P.set(m.geometry,byM=new Map()); const k=mt.uuid+(m.castShadow?'c':'')+(m.receiveShadow?'r':''); let q=byM.get(k); if(!q) byM.set(k,q={L:[],im:null,cap:0}); q.L.push(m); });
    P.forEach((byM,geo)=>{ byM.forEach((q,k)=>{ let n=0; q.L.forEach(m=>{ n+=m.isInstancedMesh?m.count:1; });
      if(q.L.length<3){ if(q.im) q.im.visible=false; if(!q.L.length){ if(q.im){ root.remove(q.im); q.im.dispose(); } byM.delete(k); } return; }
      if(n>q.cap){ if(q.im){ root.remove(q.im); q.im.dispose(); } q.cap=Math.ceil(n*1.3); const o=q.L[0], im=q.im=new T.InstancedMesh(geo,o.material,q.cap); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.castShadow=o.castShadow; im.receiveShadow=o.receiveShadow; im.frustumCulled=false; im.userData.pool=true; im.matrixAutoUpdate=false; root.add(im); im.updateMatrixWorld(true); }
      let c=0; q.L.forEach(m=>{ _lm.multiplyMatrices(_im,m.matrixWorld); if(_lm.determinant()<0) return; m.layers.mask=0; if(m.isInstancedMesh){ for(let i=0;i<m.count;i++){ m.getMatrixAt(i,_om); q.im.setMatrixAt(c++,_om.premultiply(_lm)); } } else q.im.setMatrixAt(c++,_lm); }); q.im.count=c; q.im.visible=c>0; q.im.instanceMatrix.needsUpdate=true; });
      if(!byM.size) P.delete(geo); }); }
  function resize(W,H,dpr){ R.setPixelRatio(dpr); R.setSize(W,H,false); canvas.style.width=W+'px'; canvas.style.height=H+'px'; }
  let size={W:0,H:0,dpr:0};
  function render(st,v){ if(!st) return; const t=v.t, dt=Math.min(0.1,Math.max(0,t-lastT)); lastT=t;
    if(size.W!==v.W||size.H!==v.H||size.dpr!==v.dpr){ size={W:v.W,H:v.H,dpr:v.dpr}; resize(v.W,v.H,v.dpr); }
    if(kitSeen!==kitGen){ kitSeen=kitGen; built.st=null; bSt=null; bKey=''; }   /* the Blender kit arrived after the first picture: draw everything again with it */
    if(built.GW!==v.GW||built.GH!==v.GH||!water) buildBackdrop(v.GW,v.GH);
    const zk=st.zones.map(z=>z.status).join();
    if(built.st!==st||built.props!==st.props||built.fills!==st.fills||built.zk!==zk){ const fresh=built.st!==st; buildStatic(st,v); if(fresh) buildDynamic(st); }
    { const S=v.bs||null, k=S?JSON.stringify([S.F.map(f=>[f.state,+f.z0.toFixed(2),+f.z1.toFixed(2),f.roof]),S.clad,S.cut&&S.cut.key,S.fac?(S.fac.ver||1):0,S.lift||0,S.mdl?S.mdl.id:0]):''; if(bSt!==st.bldg||bKey!==k){ bSt=st.bldg; bKey=k; buildBldg(st,S); } }
    // camera = SP(): right ∝ (x−y), up-screen ∝ −(x+y), k px per unit in the view plane
    const k=v.S/Math.SQRT2; cam.left=-v.ox/k; cam.right=(v.W-v.ox)/k; cam.top=v.oy/k; cam.bottom=-(v.H-v.oy)/k; if(v.top){ cam.position.set(0,260,0); cam.up.set(-1,0,-1).normalize(); } else { cam.position.copy(CAMDIR).multiplyScalar(260); cam.up.set(0,1,0); }   // top: 2D plan view, straight down, same screen axes as SP()
    cam.lookAt(0,0,0); cam.updateProjectionMatrix();
    // turning the site: the world turns about its centre, the light, sea and far shore stay put
    const a=v.rot||0, ca=Math.cos(a), sa=Math.sin(a); world.rotation.y=-a; world.position.set(v.cx-(v.cx*ca-v.cy*sa),0,v.cy-(v.cx*sa+v.cy*ca));
    const N=v.N||0, wx=v.wx||{}, dull=wx.rain?0.55:wx.dull?0.75:1;
    /* a warm sun against cool sky light: shadows go slightly blue and edges read; softer and greyer when it is dull */ sun.intensity=(2.45*(1-N)+0.9*N)*dull; sun.color.set(N>0.5?'#B9C8F2':wx.dull?'#F2F4F6':'#FFE8C2'); hemi.intensity=(1.5*(1-N)+1.25*N)*(wx.rain?0.95:wx.dull?1.12:1); hemi.color.set(N>0.5?'#8FA6E6':'#E2EDFF'); hemi.groundColor.set(N>0.5?'#4A5880':'#CDBB98');
    layTreeSh(a); if(treeSh) treeSh.im.material.opacity=0.34*Math.max(0,1-N*1.6)*(wx.rain?0.4:wx.dull?0.65:1); plantM.forEach(p=>p.m.color.copy(p.c).multiplyScalar(1-0.72*N));   /* after dark everything outside the fence goes down with the grass */
    const pc=new T.Vector3(v.cx,0,v.cy); sun.target.position.copy(pc); sun.position.set(v.cx+16,34,v.cy-22+0.001); sun.target.updateMatrixWorld();
    scene.background=new T.Color(N>0.5?'#24331F':wx.rain?'#8FAE7C':'#A6CF8B'); water.material.color.set(N>0.5?'#3C5236':wx.rain?'#9DBB90':'#B4D3A0'); if(grassM) grassM.color.copy(water.material.color);
    const work=N>0.25&&!st.gateClosed&&(st.workers.length>0||st.vehicles.some(q=>!q.hidden&&q.type!=='truck'));   // someone is working after dark: the whole site is floodlit
    flood.forEach(f=>{ f.L.intensity=work?0.55*N:0; }); if(work){ hemi.intensity+=0.9*N; hemi.color.set('#C9D3EA'); sun.intensity+=0.6*N; sun.color.set('#FFF3DC'); }
    winMats.forEach(m=>{ m.emissiveIntensity=N>0.25&&!st.gateClosed?1.6:0; }); bWin.forEach(m=>{ m.emissiveIntensity=N>0.25&&!st.gateClosed?1.1:0; }); gatePts.forEach(p=>{ p.m.material.emissiveIntensity=0.4+N*3; }); nightL.forEach(l=>{ l.intensity=N>0.25?l.userData.k*N:0; });
    // fence: full height at the back, a low rail at the front
    fences.forEach(f=>{ const r0=f.nx*ca-f.ny*sa, r1=f.nx*sa+f.ny*ca, isBack=(r0+r1)<0; f.g.visible=isBack; f.low.visible=!isBack; });
    if(st.fenceRm&&fences.length){ const n=fences.length, k=Math.min(n-0.15,(st.fenceRm.live?0:n*0.5)+(v.t||0)/14); fences.forEach((f,i)=>{ const s=Math.max(0,Math.min(1,k-i)); if(s>=1){ f.g.visible=false; f.low.visible=false; } f.g.scale.y=f.low.scale.y=Math.max(0.001,1-s); }); }   /* 圍籬拆除: the fence comes down one side after another while the day plays */
    lamps.forEach(l=>{ const on=Math.sin(t*3.2+l.ph)>0.2; l.m.material.emissiveIntensity=on?1+N*3:0.05; });
    soilM.forEach(({o,m})=>{ m.position.x=o.x; m.position.z=o.y; }); pileM.forEach(P=>P.L.forEach((b,i)=>{ b.visible=i<(P.o.n||0); }));
    formM.forEach(({o,fl,rb,pg,edgeG})=>{ if(edgeG){ const k=o.stripped?(o.stripT==null?1:Math.min(1,Math.max(0,(t-o.stripT)/0.9))):0; edgeG.visible=k<1; edgeG.position.y=edgeG.userData.y0-k*k*o.h*0.9; return; } fl.visible=!!o.filled; rb.visible=!o.filled;
      if(o.strip){ const k=o.stripped?(o.stripT==null?1:Math.min(1,Math.max(0,(t-o.stripT)/0.9))):0, e=k*k; pg.visible=k<1; pg.children.forEach(b=>{ if(b.userData.z0==null){ b.userData.z0=b.position.z; b.userData.x0=b.position.x; } b.position.z=b.userData.z0*(1+e*0.9); b.position.x=b.userData.x0*(1+e*0.25); }); pg.rotation.x=0; pg.position.y=-e*o.h*0.85; } });   // 拆模: the boards are pried off outward and dropped
    if(flagM){ const fl=flagM.children[0], W=fl.userData.W||0.5, g=fl.geometry, p=g.attributes.position; for(let i=0;i<p.count;i++){ const k=(p.getX(i)+W/2)/W; p.setZ(i,Math.sin(t*3.5-k*5)*0.045*k); } p.needsUpdate=true; flagM.rotation.y=a+Math.PI/4-0.15; }   // faces the viewer so the name reads
    if(stat&&stat.userData.signB) stat.userData.signB.rotation.y=a+Math.PI/4;
    if(stat&&stat.userData.roof){ const pl=stat.userData.roof; pl.rotation.z=pl.userData.z0; pl.updateWorldMatrix(true,false); _v.set(1,0,0).transformDirection(pl.matrixWorld); if(_v.x-_v.z<0) pl.rotation.z=pl.userData.z0+Math.PI; }   // the name on the office roof always reads left to right
    // people, machines, dog
    const yard=st.yard, inY=w=>!!(yard&&v.inZone&&v.inZone(yard,w.x,w.y));
    st.workers.forEach(w=>{ const g=people.get(w); if(!g) return; g.visible=!w.inside&&!v.noCrew; if(w.inside||v.noCrew) return;   // noCrew: 預覽蓋樓 shows the building only
      { const pd=st.pitAt?st.pitAt(w.x,w.y,true):0, u=g.userData; u.pd=u.pd==null?pd:u.pd+(pd-u.pd)*Math.min(1,dt*7); const sh=soilTop(st,w.x,w.y,0); u.sh=u.sh==null?sh:u.sh+(sh-u.sh)*Math.min(1,dt*8); g.position.set(w.x,Math.max(w.z||0,u.sh)-u.pd,w.y); } animPerson(g,w,t,dt,st,inY(w),v); });
    st.vehicles.forEach(vh=>{ const g=machines.get(vh); if(g){ animVehicle(g,vh,t,st,v); const bl=g.userData.blob; if(bl){ const cu=vh.cur; bl.visible=!!(cu&&!vh.parked&&!vh.hidden); if(cu) bl.position.set(cu.x,0.48,cu.y); } } });
    if(dogM&&st.dog) animDog(dogM,st.dog,t,dt);
    const fx=st.fx||[]; dust.forEach((d,i)=>{ const q=fx[i]; if(!q){ d.visible=false; return; } const kk=(t-q.t0)/q.life; d.visible=kk>=0&&kk<1; d.position.set(q.x,0.12+kk*0.4,q.y); d.scale.setScalar(0.25+kk*0.55); d.material.opacity=0.42*(1-kk); });
    sprayM.forEach(({s,ds,g},si)=>{ g.visible=!v.noCrew; ds.forEach((d,i)=>{ const kk=((t*0.9)+i/14+si*0.3)%1, ang=i*2.39+si, rr=s.r*kk*0.6; d.position.set(s.x+Math.cos(ang)*rr,0.6+Math.sin(kk*Math.PI)*1.1-(st.pitAt?st.pitAt(s.x,s.y):0),s.y+Math.sin(ang)*rr); d.material.opacity=0.75*(1-kk); }); });   /* no crew in 剖面／預覽, so no sprinkler either */
    // 編輯: a ring under the machine or soil pile that is picked up
    selRing.visible=false; if(v.edit){ const mv=v.machSel&&st.vehicles.find(q=>q.key===v.machSel), so=v.soilSel&&st.props.find(o=>o.soil&&o.id===v.soilSel); const sk=v.stackSel&&st.stk&&st.stk.find(s=>s.k===v.stackSel), tg=mv||so||sk; if(tg){ selRing.visible=true; selRing.position.set(tg.x,0.05,tg.y); selRing.scale.setScalar(mv?(mv.type==='digger'?1.5:1.1):so?Math.max(0.7,(so.r||1)*1.0):Math.max(0.8,sk.r*1.0)); } }   /* sk: a material stack picked up in 編輯 — the ring follows the finger, the stack lands there on release */
    batch(world); batch(back);
    /* shadows are redrawn every other frame while the view is still; at once when anything big changes */
    const sk=[a,v.S,v.top,N>0.25,v.edit&&v.t,built.zk,v.noCrew].join(), hard=sk!==shKey||shSt!==st||shB!==bldM||shStat!==stat; shKey=sk; shSt=st; shB=bldM; shStat=stat; R.shadowMap.needsUpdate=hard||(shN=!shN);
    R.render(scene,cam); }
  return {canvas,render,ok:true,dispose(){ R.dispose(); }};
}
