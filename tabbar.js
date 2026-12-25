const b=document.documentElement,m=document.querySelector(".btabs"),y=.5,N=64,X=38,te=62,j=12,K={today:[1,.5,.18],island:[.2,.75,1],report:[1,.72,.2],history:[.55,.4,1],tools:[1,.32,.6],settings:[.3,1,.7]},x=(r,t=0,p=1)=>Math.min(p,Math.max(t,r)),A=(r,t,p)=>r+(t-r)*p,J=r=>1-Math.pow(1-x(r),5),D=r=>(r=x(r),r<.5?4*r*r*r:1-Math.pow(-2*r+2,3)/2),Q=`#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`,Z=`#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uDpr,uSw,uHW,uCx,uTop,uAl,uLt;uniform vec3 uB,uAcc,uTap;
out vec4 o;
float sq(float x){return x*x;}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s;}
float sdBox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
vec2 bead(){return vec2(uB.x,572.-uB.y*46.);}
float shape(vec2 p){
 float bar=sdBox(p-vec2(uCx,600.),vec2(uHW,62.),46.);
 vec2 q=p-bead();float sx=uB.z;q.x/=sx;q.y*=mix(1.,sx,.35);
 float bd=(length(q)-46.)*min(1.,1./mix(1.,sx,.35));
 return smin(bar,bd,38.);}
vec3 glow(vec2 p){vec2 d=(p-vec2(uB.x,650.))*vec2(1.,1.5);return uAcc*exp(-dot(d,d)/(2.*170.*170.));}
vec3 bg(vec2 p){
 vec3 c=vec3(.012,.012,.018)+vec3(.05,.06,.11)*smoothstep(.35,.85,fbm(p/1080.*2.2+vec2(.18,0.)))*.7;
 c+=glow(p)*.42;
 vec2 d2=p-vec2(2.*uCx-uB.x,430.);
 return c+uAcc.zxy*exp(-dot(d2,d2)/180000.)*.1;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr/${y.toFixed(2)}+vec2(0.,uTop);
 float d=shape(p),e=1.5;
 vec2 g=vec2(shape(p+vec2(e,0.))-d,shape(p+vec2(0.,e))-d)/e;
 float inM=smoothstep(.9,-.9,d);
 float fade=smoothstep(uTop,uTop+70.,p.y);
 vec3 col=(1.-exp(-glow(p)*.3))*fade*.55;
 float al=.55*exp(-max(d,0.)/30.)*fade;
 if(uLt>.5){float gw=dot(glow(p),vec3(1.))/dot(uAcc,vec3(1.))*.17*fade,sh=.2*exp(-max(d,0.)/20.)*fade;al=gw+sh*(1.-gw);col=uAcc*gw+vec3(.07,.1,.2)*sh*(1.-gw);}
 if(inM>0.){
  float edge=exp(d/15.);vec2 off=-g*edge*46.;vec3 fr=vec3(0.);
  for(int i=0;i<4;i++){float an=float(i)*1.5708+.6;fr+=bg(p+off+vec2(cos(an),sin(an))*40.);}
  fr*=.25;
  vec3 gl=fr*.5+vec3(.03,.03,.04)+fr*edge*.4;
  vec2 b=bead(),q=p-vec2(b.x,b.y+10.);
  float l=length(q*vec2(1./uB.z,1.15));
  gl+=uAcc*(exp(-l/78.)*.5+exp(-l/26.)*.4*uB.y)+vec3(1.)*exp(-l/12.)*.06*uB.y;
  float r=length(p-vec2(uTap.x,600.));
  gl+=(uAcc*.6+.2)*exp(-sq((r-20.-uTap.y*90.)/3.))*max(0.,1.-uTap.y/.45)*.22*step(0.,uTap.y);
  float rim=exp(-sq((d+1.8)/1.5));
  float lit=.2+.8*pow(clamp(dot(normalize(g+1e-4),normalize(vec2(-.35,-.94))),0.,1.),1.4);
  gl+=(vec3(1.)*.55+uAcc*.35)*rim*lit;
  gl+=(.5+.5*cos(atan(g.y,g.x)*2.+p.x*.006+vec3(0.,2.1,4.2)))*rim*.16;
  float sx=uCx-uHW+2.*uHW*uSw+(p.y-600.)*.7;
  gl+=vec3(1.)*exp(-sq((p.x-sx)/46.))*sin(3.14159*uSw)*.06;
  gl+=vec3(1.)*.05*smoothstep(-30.,-4.,d)*clamp((600.-p.y)/62.,0.,1.);
  vec2 s=(p-(b+vec2(-14.,-20.)*uB.y))*vec2(.6,1.4);
  gl+=vec3(1.)*exp(-dot(s,s)/60.)*.16*uB.y;
  gl+=(h21(p)-.5)*.012;
  gl=max(1.-exp(-gl*1.25),0.);
  if(uLt>.5){
   // the same glass on a light page: white, the light tints it instead of glowing, a soft dark hairline holds the edge
   gl=mix(vec3(.975,.98,.99),vec3(.93,.945,.97),clamp((p.y-538.)/124.,0.,1.));
   gl=mix(gl,mix(vec3(1.),uAcc,.72),clamp(exp(-l/95.)*.5+exp(-l/40.)*.6*uB.y,0.,1.));
   gl=mix(gl,uAcc*.8,exp(-sq((r-20.-uTap.y*90.)/3.))*max(0.,1.-uTap.y/.45)*.4*step(0.,uTap.y));
   gl+=exp(-sq((p.x-sx)/46.))*sin(3.14159*uSw)*.12;
   gl+=exp(-sq((d+6.)/2.6))*lit*.4+exp(-dot(s,s)/60.)*.3*uB.y;
   gl=mix(min(gl,1.),mix(vec3(.3,.36,.48),uAcc*.62,.3),rim*(.24+.2*(1.-lit)));
  }
  float ga=mix(uAl,1.,max(rim*lit*.6,smoothstep(96.,40.,length(p-b))*clamp(uB.y,0.,1.)));
  col=mix(col,gl*ga,inM);al=mix(al,ga,inM);
 }
 o=vec4(col+(h21(p)-.5)/255.*al,clamp(al,0.,1.));}`;function ee(){const r=document.createElement("canvas");r.className="flow-gl",r.setAttribute("aria-hidden","true");const t=r.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,preserveDrawingBuffer:!0});if(!t)return;const p=[...m.querySelectorAll("button[data-p]")],q=p.map(e=>{const a=e.querySelector("svg"),s=[...e.childNodes].find(n=>n.nodeType===3&&n.data.trim()),o=document.createElement("span");return o.className="flow-l",o.textContent=s.data.trim(),s.replaceWith(o),{svg:a,sp:o,st:[...a.children]}});m.prepend(r);let l=null,g=!1;const k=()=>{const e=(o,n)=>{const f=t.createShader(o);return t.shaderSource(f,n),t.compileShader(f),f},a=t.createProgram();if(t.attachShader(a,e(t.VERTEX_SHADER,Q)),t.attachShader(a,e(t.FRAGMENT_SHADER,Z)),t.linkProgram(a),!t.getProgramParameter(a,t.LINK_STATUS))return t.isContextLost()||console.warn("tab bar",t.getProgramInfoLog(a)),!1;t.useProgram(a),t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW);const s=t.getAttribLocation(a,"a");t.enableVertexAttribArray(s),t.vertexAttribPointer(s,2,t.FLOAT,!1,0,0),l={};for(const o of["uRes","uDpr","uSw","uHW","uCx","uTop","uAl","uLt","uB","uAcc","uTap"])l[o]=t.getUniformLocation(a,o);return!0};g=k();const F=matchMedia("(max-width:760px)"),U=matchMedia("(prefers-reduced-motion:reduce)"),C=matchMedia("(prefers-reduced-transparency:reduce),(prefers-contrast:more)"),_=e=>K[p[e].dataset.p]||[1,.5,.18],B=()=>Math.max(0,p.findIndex(e=>e.getAttribute("aria-selected")==="true"));let S=!1,u=0,h=[],P=94,d=B(),c=null,M=0,L=0,i=null;const E=e=>({x:h[e],rise:1,sx:1,acc:_(e),tap:[0,-1],sw:0,draw:1}),W=e=>{const{t:a,d:s,f:o,b:n}=e,f=x(a/s),O=D(f);let T=1-.9*Math.pow(Math.max(0,Math.sin(Math.PI*Math.min(1,f*1.08))),.7);e.cut&&f<.5&&(T=Math.min(T,o.rise)),f>=1&&(T=1+.06*Math.exp(-(a-s)*9)*Math.sin((a-s)*22));let R=1+.55*Math.sin(Math.PI*f)*(e.far?1.25:1);return e.cut&&f<.5&&(R=A(o.sx,R,D(f*2))),{x:A(o.x,h[n],O),rise:T,sx:R,acc:_(n).map((V,G)=>A(o.acc[G],V,O)),tap:[h[n],a],sw:x((a-s*.9)/.9),draw:f<.5?1-D((f-.25)/.25):J((a-s*.5)/.6)}},v=()=>{!u||!g||(t.viewport(0,0,r.width,r.height),t.uniform2f(l.uRes,r.width,r.height),t.uniform1f(l.uDpr,r.width/u),t.uniform1f(l.uSw,i.sw),t.uniform1f(l.uHW,(u/2-j)/y),t.uniform1f(l.uCx,u/2/y),t.uniform1f(l.uTop,600-(N+X)/y),t.uniform1f(l.uAl,C.matches?1:.92),t.uniform1f(l.uLt,S?1:0),t.uniform3f(l.uB,i.x,i.rise,i.sx),t.uniform3fv(l.uAcc,i.acc),t.uniform3f(l.uTap,i.tap[0],i.tap[1],0),t.drawArrays(t.TRIANGLES,0,3),q.forEach((e,a)=>{const s=Math.pow(x(1-Math.abs(i.x-h[a])/P),1.5)*x(i.rise);e.svg.style.transform=`translateY(${-29*s}px) scale(${1+.1*s})`,e.svg.style.opacity=A(.66,1,x(s*1.3)),e.sp.style.transform=`translateY(${-6*s}px)`,e.sp.style.opacity=A(.74,1,s);const o=a===d&&i.draw<1;o!==!!e.e&&(e.e=o,e.st.forEach(n=>{o?(n.setAttribute("pathLength",1),n.style.strokeDasharray="1"):(n.removeAttribute("pathLength"),n.style.strokeDasharray=n.style.strokeDashoffset="")})),o&&e.st.forEach(n=>n.style.strokeDashoffset=1-i.draw)}))},H=e=>{if(M=0,!c)return;let a=Math.max(0,(e-L)/1e3);L=e,a>.034&&c.held<.4&&(c.held+=a-.034,a=.034),c.t+=a,i=W(c),c.t>c.d+1&&(c=null,i=E(d)),v(),c&&(M=requestAnimationFrame(H))},I=()=>b.classList.contains("flow"),z=()=>{const e=I()?m.clientWidth:0;if(!e){u=0;return}const a=m.offsetHeight+N,s=Math.min(3,devicePixelRatio||1);u=e,(r.width!==Math.round(e*s)||r.height!==Math.round(a*s))&&(r.width=Math.round(e*s),r.height=Math.round(a*s)),h=p.map(o=>(o.offsetLeft+o.offsetWidth/2)/y),P=Math.min(96,h[1]-h[0]),c&&(c=null),d=B(),i=E(d),v()},Y=()=>{const e=B();if(e===d)return;const a=Math.abs(e-d);if(!u||U.matches||document.hidden){d=e,c=null,u&&(i=E(e),v());return}c={t:0,held:0,d:a<=1?.6:a<=3?.75:.85,f:i,b:e,far:a>1,cut:!!c&&c.t<c.d},d=e,L=performance.now(),M||(M=requestAnimationFrame(H))},$=()=>{q.forEach(e=>{e.e=!1,e.svg.style.cssText=e.sp.style.cssText="",e.st.forEach(a=>{a.removeAttribute("pathLength"),a.style.strokeDasharray=a.style.strokeDashoffset=""})})},w=()=>{const e=g&&F.matches,a=!b.classList.contains("dash"),s=a!==S;S=a,e!==I()&&(b.classList.toggle("flow",e),e||(c=null,u=0,$())),e&&(u?s&&v():z())};F.addEventListener("change",w),new MutationObserver(Y).observe(m,{subtree:!0,attributes:!0,attributeFilter:["aria-selected"]}),new MutationObserver(w).observe(b,{attributes:!0,attributeFilter:["class"]}),new ResizeObserver(z).observe(m),C.addEventListener("change",()=>{i&&v()}),r.addEventListener("webglcontextlost",e=>{e.preventDefault(),g=!1,w()}),r.addEventListener("webglcontextrestored",()=>{g=k(),w()}),window.__flow={jump:e=>{c&&(c.t=e,i=W(c),v(),c=null)}},w()}if(m)try{ee()}catch(r){b.classList.remove("flow"),console.warn("tab bar",r)}
