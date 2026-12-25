/* Phone tab bar in the manner of iOS 26 (Danny 2026-12-26): a capsule of blurred glass, a soft plate on the active tab.
   Press and the plate becomes a clear lens that magnifies and bends the icons; hold and slide and it follows the finger; let go and that page opens.
   The glass itself is .btabs::before (a real backdrop blur). This file draws icons, names, plate and lens on one canvas above it and sets :root.gbar.
   Without WebGL2 the class stays off and the plain bar in app.html is used. */
const root=document.documentElement, nav=document.querySelector('.btabs');
const PAD=12, SIDE=12, BAR_Y=7, BAR_H=62, GAP=4, CLEAR=3, GROW=.045, ICON=25, ICON_Y=22, NAME_Y=44.5;   // px; canvas starts PAD above the bar's box; the plate keeps GAP to the bar on every side and CLEAR to the names beside it
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));

/* solid icons on a 24 grid: f filled, s drawn as a line, x cut out as a line */
const GLYPH={
  today:{f:['M3.6 10.9L12 3.8l8.4 7.1V19.6a1.2 1.2 0 0 1-1.2 1.2H15v-6.3H9v6.3H4.8a1.2 1.2 0 0 1-1.2-1.2z']},
  island:{f:['M12 2.8l7.6 4.1L12 11 4.4 6.9z','M3.5 8.900l7.5 4.050v8.100l-7.5-4.050z','M20.5 8.900l-7.5 4.050v8.100l7.5-4.050z']},
  report:{f:['M6.5 2.800h7.200l5 5v11.900a1.5 1.5 0 0 1-1.5 1.500H6.500A1.5 1.5 0 0 1 5 19.700V4.300a1.5 1.5 0 0 1 1.5-1.500z'],x:['M8.6 10.700h6.600M8.6 14.100h6.600M8.6 17.500h3.6']},
  history:{f:['M6 4.700h12a2.6 2.6 0 0 1 2.6 2.600V18.400A2.6 2.6 0 0 1 18 21H6a2.6 2.6 0 0 1-2.6-2.600V7.300A2.6 2.6 0 0 1 6 4.700z'],s:['M8 2.900v3M16 2.900v3'],x:['M3 9.900h18','M8 13.700h.01M12 13.700h.01M16 13.700h.01M8 17.300h.01M12 17.300h.01']},
  tools:{f:['M5.4 3.700h3.700a1.7 1.7 0 0 1 1.7 1.700v3.700a1.7 1.7 0 0 1-1.7 1.700H5.400a1.7 1.7 0 0 1-1.7-1.700V5.400a1.7 1.7 0 0 1 1.7-1.700z','M14.9 3.700h3.700a1.7 1.7 0 0 1 1.7 1.700v3.700a1.7 1.7 0 0 1-1.7 1.700h-3.700a1.7 1.7 0 0 1-1.7-1.700V5.400a1.7 1.7 0 0 1 1.7-1.700z','M5.4 13.200h3.700a1.7 1.7 0 0 1 1.7 1.700v3.700a1.7 1.7 0 0 1-1.7 1.700H5.400a1.7 1.7 0 0 1-1.7-1.700v-3.700a1.7 1.7 0 0 1 1.7-1.700z','M14.9 13.200h3.700a1.7 1.7 0 0 1 1.7 1.700v3.700a1.7 1.7 0 0 1-1.7 1.700h-3.700a1.7 1.7 0 0 1-1.7-1.700v-3.700a1.7 1.7 0 0 1 1.7-1.700z']},
  settings:{f:[],hole:3.3}      // the gear's outline is the one already in the page
};

const VS=`#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FS=`#version 300 es
precision highp float;
uniform sampler2D uT;uniform vec2 uRes;uniform float uDpr,uLift,uK,uLt;uniform vec4 uBar,uL;uniform vec3 uInk,uAcc;
out vec4 o;
/* uBar: centre, size of the texture's area; uL: the lens' centre and half size */
float box(vec2 p,vec2 b){float r=min(b.x,b.y);vec2 q=abs(p)-b+r;return length(max(q,0.))-r+min(max(q.x,q.y),0.);}
float ink(vec2 p){vec2 u=((p-uBar.xy)/uK)/uBar.zw+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 0.;return texture(uT,u).a;}
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr,q=p-uL.xy;
 float d=box(q,uL.zw),px=.75/uDpr,in_=smoothstep(px,-px,d);
 float c0=ink(p);vec4 col=vec4(uInk,1.)*c0;
 /* a lifted lens stands above the bar and drops a little shade */
 col=over(col,vec4(0.,0.,0.,1.)*uLift*mix(.2,.1,uLt)*exp(-max(d,0.)/6.));
 if(in_>0.){
  vec2 n=normalize(vec2(box(q+vec2(.5,0.),uL.zw)-box(q-vec2(.5,0.),uL.zw),box(q+vec2(0.,.5),uL.zw)-box(q-vec2(0.,.5),uL.zw))+1e-5);
  float e=pow(1.-clamp(-d/15.,0.,1.),2.);
  vec2 s=uL.xy+q/mix(1.,1.17,uLift),b=n*e*25.*uLift;
  /* the rim bends what lies beside the lens into it, each colour a little differently */
  vec3 cv=vec3(ink(s+b*.93),ink(s+b),ink(s+b*1.07));
  float ca=dot(cv,vec3(1./3.));
  vec4 g=vec4(uAcc*cv,ca);
  vec4 plate=uLt>.5?vec4(vec3(.07,.1,.17),1.)*.1:vec4(vec3(0.),1.)*.36;
  vec4 clear=uLt>.5?vec4(1.)*.34:vec4(1.)*.055;
  vec4 body=mix(plate,clear,uLift);
  /* rim: bright where the light falls, a fine dark contour, a trace of rainbow along top and bottom */
  float line=exp(-pow((d+1.1)/.8,2.)),up=.5+.5*dot(n,normalize(vec2(-.35,-.94)));
  float li=line*(.2+.65*pow(abs(up-.5)*2.,2.))*uLift;
  body=over(vec4(1.)*li,body);
  float cont=exp(-pow((d+.1)/.55,2.))*uLift*mix(.5,.28,uLt);
  body=over(vec4(0.,0.,0.,1.)*cont,body);
  float ir=exp(-pow((d+3.2)/1.9,2.))*pow(abs(n.y),6.)*uLift*.34;
  vec3 rb=.5+.5*cos(q.x*.22+vec3(0.,2.1,4.2)+n.y);
  body=over(vec4(rb*ir,ir*.55),body);
  col=mix(col,over(g,body),in_);
 }
 o=col;}`;

function start(){
  const cv=document.createElement('canvas'); cv.className='gbar-gl'; cv.setAttribute('aria-hidden','true');
  const gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false}); if(!gl) return;
  const btns=[...nav.querySelectorAll('button[data-p]')], names=btns.map(b=>b.textContent.trim()), mask=document.createElement('canvas');
  GLYPH.settings.f=[btns[5].querySelector('path').getAttribute('d')];
  btns.forEach(b=>{ const t=[...b.childNodes].find(n=>n.nodeType===3&&n.data.trim()), s=document.createElement('span'); s.textContent=t.data.trim(); t.replaceWith(s); });
  nav.append(cv);
  let U=null, ok=false, tex=null;
  const setup=()=>{ const mk=(t,s)=>{ const x=gl.createShader(t); gl.shaderSource(x,s); gl.compileShader(x); if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)&&!gl.isContextLost()) console.warn('tab bar',gl.getShaderInfoLog(x)); return x; };
    const pr=gl.createProgram(); gl.attachShader(pr,mk(gl.VERTEX_SHADER,VS)); gl.attachShader(pr,mk(gl.FRAGMENT_SHADER,FS)); gl.linkProgram(pr); if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) return false;
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(pr,'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex); for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    U={}; for(const n of ['uRes','uDpr','uLift','uK','uLt','uBar','uL','uInk','uAcc']) U[n]=gl.getUniformLocation(pr,n); return true; };
  ok=setup();

  const phone=matchMedia('(max-width:760px)'), less=matchMedia('(prefers-reduced-motion:reduce)');
  const sel=()=>Math.max(0,btns.findIndex(b=>b.getAttribute('aria-selected')==='true'));
  const on=()=>root.classList.contains('gbar');
  let W=0, D=1, XS=[], PW=56, LW=76, cur=sel(), raf=0, last=0, light=false, pal=null;
  const m={x:0,vx:0,l:0,vl:0};                    // the lens: where it is, how far it is lifted
  let hold=null;                                   // the finger: {id,x0,x,slid,t}
  let liftTill=0, held=0;

  /* icons and names, drawn once per size */
  const paint=()=>{ mask.width=Math.round(W*D); mask.height=Math.round(BAR_H*D); const c=mask.getContext('2d'), k=ICON/24;
    btns.forEach((b,i)=>{ const G=GLYPH[b.dataset.p]; c.setTransform(D*k,0,0,D*k,(XS[i]-ICON/2)*D,(ICON_Y-ICON/2)*D); c.globalCompositeOperation='source-over'; c.fillStyle=c.strokeStyle='#fff'; c.lineJoin=c.lineCap='round';
      c.lineWidth=.9; G.f.forEach(d=>{ const q=new Path2D(d); c.fill(q); c.stroke(q); });
      c.lineWidth=2; (G.s||[]).forEach(d=>c.stroke(new Path2D(d)));
      c.globalCompositeOperation='destination-out'; c.lineWidth=1.6; (G.x||[]).forEach(d=>c.stroke(new Path2D(d))); if(G.hole){ c.beginPath(); c.arc(12,12,G.hole,0,7); c.fill(); }
      c.globalCompositeOperation='source-over'; c.setTransform(D,0,0,D,0,0); c.font=`600 11px ${getComputedStyle(b).fontFamily}`; c.textAlign='center'; c.textBaseline='alphabetic'; c.fillText(names[i],XS[i],NAME_Y+3.9); });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mask); };
  const hex=s=>{ s=s.trim(); return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255); };
  const colours=()=>{ const c=getComputedStyle(root); light=!root.classList.contains('dash'); pal={ink:hex(c.getPropertyValue('--gbar-ink')),acc:hex(c.getPropertyValue('--gbar-on'))}; };
  const draw=()=>{ if(!W||!ok) return; const l=clamp(m.l,0,1.12), k=1+GROW*l, f=less.matches?0:clamp(Math.abs(m.vx)/900), cx=W/2, cy=PAD+BAR_Y+BAR_H/2;
    const ph=BAR_H-2*GAP, w=PW+(LW-PW)*l+14*f*l, h=ph+18*l-9*f*l;
    gl.viewport(0,0,cv.width,cv.height); gl.uniform2f(U.uRes,cv.width,cv.height); gl.uniform1f(U.uDpr,D); gl.uniform1f(U.uLift,clamp(l)); gl.uniform1f(U.uK,k); gl.uniform1f(U.uLt,light?1:0);
    gl.uniform4f(U.uBar,cx,cy,W,BAR_H); gl.uniform4f(U.uL,cx+(m.x-cx)*k,cy,w/2,h/2); gl.uniform3fv(U.uInk,pal.ink); gl.uniform3fv(U.uAcc,pal.acc); gl.drawArrays(gl.TRIANGLES,0,3);
    nav.style.setProperty('--gk',k.toFixed(4)); };

  const near=x=>{ let b=0; XS.forEach((v,i)=>{ if(Math.abs(v-x)<Math.abs(XS[b]-x)) b=i; }); return b; };
  const aim=()=>{ if(!hold) return XS[cur]; if(!hold.slid) return XS[near(hold.x)];
    const a=XS[0], b=XS[XS.length-1], x=hold.x, soft=v=>3*(1-Math.exp(-v/40)); return x<a?a-soft(a-x):x>b?b+soft(x-b):x; };
  const step=dt=>{ const t=aim(), up=hold||performance.now()<liftTill||Math.abs(t-m.x)>7?1:0;
    const n=Math.ceil(dt/.004), h=dt/n, kx=hold&&hold.slid?900:330, cx=hold&&hold.slid?52:29, kl=up?420:300, cl=up?30:26;
    for(let i=0;i<n;i++){ m.vx+=(kx*(t-m.x)-cx*m.vx)*h; m.x+=m.vx*h; m.vl+=(kl*(up-m.l)-cl*m.vl)*h; m.l+=m.vl*h; }
    return !!hold&&Math.abs(m.x-t)>.05||!hold&&up>0||Math.abs(t-m.x)>.05||Math.abs(m.vx)>1||Math.abs(up-m.l)>.002||Math.abs(m.vl)>.02; };
  /* a page being built stops the frames for a moment: the lens waits for it instead of jumping, but not for longer than .4 s */
  const tick=now=>{ raf=0; const real=(now-last)/1000, dt=real>.034&&held<.4?(held+=real-.034,.034):clamp(real,0,.12); last=now; const more=step(dt||.001); if(!more){ m.x=aim(); m.vx=m.vl=0; m.l=hold?1:0; } draw(); if(more) raf=requestAnimationFrame(tick); };
  const run=()=>{ if(!W) return; if(less.matches){ m.x=aim(); m.vx=m.l=m.vl=0; draw(); return; } if(!raf){ held=0; last=performance.now(); raf=requestAnimationFrame(tick); } };
  const rest=()=>{ cancelAnimationFrame(raf); raf=0; cur=sel(); hold=null; Object.assign(m,{x:XS[cur],vx:0,l:0,vl:0}); draw(); };

  /* where the tabs stand: the first and last plate end GAP from the bar's ends, and no plate reaches the name of a neighbour */
  const place=()=>{ const c=mask.getContext('2d'), n=btns.length, room=W-2*(SIDE+GAP); c.font=`600 11px ${getComputedStyle(btns[0]).fontFamily}`; const name=Math.max(...names.map(t=>c.measureText(t).width));
    PW=clamp((room-(n-1)*(name/2+CLEAR))/(1+(n-1)/2),44,76); LW=Math.max(PW+16,76); const s=(room-PW)/(n-1); XS=btns.map((_,i)=>SIDE+GAP+PW/2+i*s);
    nav.style.setProperty('--gp',(XS[0]-s/2).toFixed(2)+'px'); };
  const size=()=>{ const w=on()?nav.clientWidth:0; if(!w||!ok){ W=0; return; } const h=PAD+BAR_Y+BAR_H+PAD, r=Math.min(3,devicePixelRatio||1);
    W=w; D=r; cv.width=Math.round(w*r); cv.height=Math.round(h*r); cv.style.height=h+'px'; place(); colours(); paint(); rest(); };
  const mode=()=>{ const want=ok&&phone.matches; if(want!==on()){ root.classList.toggle('gbar',want); if(!want){ cancelAnimationFrame(raf); raf=0; hold=null; W=0; nav.style.removeProperty('--gk'); nav.style.removeProperty('--gp'); } }
    if(want){ if(!W) size(); else if(light===root.classList.contains('dash')){ colours(); draw(); } } };

  /* the finger */
  const X=e=>e.clientX-nav.getBoundingClientRect().left;
  let lift=0;
  nav.addEventListener('pointerdown',e=>{ if(!on()||hold||e.pointerType==='mouse'&&e.button!==0) return; hold={id:e.pointerId,x0:X(e),x:X(e),slid:false}; liftTill=performance.now()+170; try{ nav.setPointerCapture(e.pointerId); }catch(_){} run(); });
  nav.addEventListener('pointermove',e=>{ if(!hold||e.pointerId!==hold.id) return; hold.x=X(e); if(Math.abs(hold.x-hold.x0)>6) hold.slid=true; run(); });
  const end=(e,go)=>{ if(!hold||e.pointerId!==hold.id) return; const i=near(hold.x); hold=null; lift=performance.now(); if(go){ cur=i; window.bpTab(btns[i].dataset.p); } run(); };
  nav.addEventListener('pointerup',e=>end(e,true)); nav.addEventListener('pointercancel',e=>end(e,false)); nav.addEventListener('lostpointercapture',e=>end(e,false));
  /* the click that follows a finger was already answered; clicks from a keyboard or VoiceOver go through */
  nav.addEventListener('click',e=>{ if(on()&&performance.now()-lift<700){ e.stopPropagation(); e.preventDefault(); } },true);
  nav.addEventListener('contextmenu',e=>{ if(on()) e.preventDefault(); });

  new MutationObserver(()=>{ const i=sel(); if(i===cur) return; cur=i; if(!hold) run(); }).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-selected']});
  new MutationObserver(mode).observe(root,{attributes:true,attributeFilter:['class']});
  new ResizeObserver(()=>{ if(on()&&nav.clientWidth!==W) size(); }).observe(nav);
  phone.addEventListener('change',mode);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&W) rest(); });
  cv.addEventListener('webglcontextlost',e=>{ e.preventDefault(); ok=false; mode(); });      // iPhone may take the context back in the background: the plain bar shows meanwhile
  cv.addEventListener('webglcontextrestored',()=>{ ok=setup(); mode(); });
  mode();
}
if(nav&&window.bpTab) try{ start(); }catch(e){ root.classList.remove('gbar'); console.warn('tab bar',e); }
