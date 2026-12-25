const b=document.documentElement,m=document.querySelector(".btabs"),y=.5,z=64,V=38,Z=62,G=12,X={today:[1,.5,.18],island:[.2,.75,1],report:[1,.72,.2],history:[.55,.4,1],tools:[1,.32,.6],settings:[.3,1,.7]},v=(r,t=0,p=1)=>Math.min(p,Math.max(t,r)),w=(r,t,p)=>r+(t-r)*p,j=r=>1-Math.pow(1-v(r),5),L=r=>(r=v(r),r<.5?4*r*r*r:1-Math.pow(-2*r+2,3)/2),K=`#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`,J=`#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uDpr,uSw,uHW,uCx,uTop,uAl;uniform vec3 uB,uAcc,uTap;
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
  float ga=mix(uAl,1.,max(rim*lit*.6,smoothstep(96.,40.,length(p-b))*clamp(uB.y,0.,1.)));
  col=mix(col,gl*ga,inM);al=mix(al,ga,inM);
 }
 o=vec4(col+(h21(p)-.5)/255.*al,clamp(al,0.,1.));}`;function Q(){const r=document.createElement("canvas");r.className="flow-gl",r.setAttribute("aria-hidden","true");const t=r.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,preserveDrawingBuffer:!0});if(!t)return;const p=[...m.querySelectorAll("button[data-p]")],D=p.map(e=>{const a=e.querySelector("svg"),o=[...e.childNodes].find(i=>i.nodeType===3&&i.data.trim()),s=document.createElement("span");return s.className="flow-l",s.textContent=o.data.trim(),o.replaceWith(s),{svg:a,sp:s,st:[...a.children]}});m.prepend(r);let f=null,x=!1;const F=()=>{const e=(s,i)=>{const l=t.createShader(s);return t.shaderSource(l,i),t.compileShader(l),l},a=t.createProgram();if(t.attachShader(a,e(t.VERTEX_SHADER,K)),t.attachShader(a,e(t.FRAGMENT_SHADER,J)),t.linkProgram(a),!t.getProgramParameter(a,t.LINK_STATUS))return t.isContextLost()||console.warn("tab bar",t.getProgramInfoLog(a)),!1;t.useProgram(a),t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW);const o=t.getAttribLocation(a,"a");t.enableVertexAttribArray(o),t.vertexAttribPointer(o,2,t.FLOAT,!1,0,0),f={};for(const s of["uRes","uDpr","uSw","uHW","uCx","uTop","uAl","uB","uAcc","uTap"])f[s]=t.getUniformLocation(a,s);return!0};x=F();const O=matchMedia("(prefers-reduced-motion:reduce)"),k=matchMedia("(prefers-reduced-transparency:reduce),(prefers-contrast:more)"),C=e=>X[p[e].dataset.p]||[1,.5,.18],S=()=>Math.max(0,p.findIndex(e=>e.getAttribute("aria-selected")==="true"));let u=0,h=[],q=94,d=S(),c=null,A=0,B=0,n=null;const E=e=>({x:h[e],rise:1,sx:1,acc:C(e),tap:[0,-1],sw:0,draw:1}),_=e=>{const{t:a,d:o,f:s,b:i}=e,l=v(a/o),I=L(l);let T=1-.9*Math.pow(Math.max(0,Math.sin(Math.PI*Math.min(1,l*1.08))),.7);e.cut&&l<.5&&(T=Math.min(T,s.rise)),l>=1&&(T=1+.06*Math.exp(-(a-o)*9)*Math.sin((a-o)*22));let R=1+.55*Math.sin(Math.PI*l)*(e.far?1.25:1);return e.cut&&l<.5&&(R=w(s.sx,R,L(l*2))),{x:w(s.x,h[i],I),rise:T,sx:R,acc:C(i).map((Y,$)=>w(s.acc[$],Y,I)),tap:[h[i],a],sw:v((a-o*.9)/.9),draw:l<.5?1-L((l-.25)/.25):j((a-o*.5)/.6)}},g=()=>{!u||!x||(t.viewport(0,0,r.width,r.height),t.uniform2f(f.uRes,r.width,r.height),t.uniform1f(f.uDpr,r.width/u),t.uniform1f(f.uSw,n.sw),t.uniform1f(f.uHW,(u/2-G)/y),t.uniform1f(f.uCx,u/2/y),t.uniform1f(f.uTop,600-(z+V)/y),t.uniform1f(f.uAl,k.matches?1:.92),t.uniform3f(f.uB,n.x,n.rise,n.sx),t.uniform3fv(f.uAcc,n.acc),t.uniform3f(f.uTap,n.tap[0],n.tap[1],0),t.drawArrays(t.TRIANGLES,0,3),D.forEach((e,a)=>{const o=Math.pow(v(1-Math.abs(n.x-h[a])/q),1.5)*v(n.rise);e.svg.style.transform=`translateY(${-29*o}px) scale(${1+.1*o})`,e.svg.style.opacity=w(.66,1,v(o*1.3)),e.sp.style.transform=`translateY(${-6*o}px)`,e.sp.style.opacity=w(.74,1,o);const s=a===d&&n.draw<1;s!==!!e.e&&(e.e=s,e.st.forEach(i=>{s?(i.setAttribute("pathLength",1),i.style.strokeDasharray="1"):(i.removeAttribute("pathLength"),i.style.strokeDasharray=i.style.strokeDashoffset="")})),s&&e.st.forEach(i=>i.style.strokeDashoffset=1-n.draw)}))},P=e=>{if(A=0,!c)return;let a=Math.max(0,(e-B)/1e3);B=e,a>.034&&c.held<.4&&(c.held+=a-.034,a=.034),c.t+=a,n=_(c),c.t>c.d+1&&(c=null,n=E(d)),g(),c&&(A=requestAnimationFrame(P))},W=()=>b.classList.contains("flow"),H=()=>{const e=W()?m.clientWidth:0;if(!e){u=0;return}const a=m.offsetHeight+z,o=Math.min(3,devicePixelRatio||1);u=e,(r.width!==Math.round(e*o)||r.height!==Math.round(a*o))&&(r.width=Math.round(e*o),r.height=Math.round(a*o)),h=p.map(s=>(s.offsetLeft+s.offsetWidth/2)/y),q=Math.min(96,h[1]-h[0]),c&&(c=null),d=S(),n=E(d),g()},N=()=>{const e=S();if(e===d)return;const a=Math.abs(e-d);if(!u||O.matches||document.hidden){d=e,c=null,u&&(n=E(e),g());return}c={t:0,held:0,d:a<=1?.6:a<=3?.75:.85,f:n,b:e,far:a>1,cut:!!c&&c.t<c.d},d=e,B=performance.now(),A||(A=requestAnimationFrame(P))},U=()=>{D.forEach(e=>{e.e=!1,e.svg.style.cssText=e.sp.style.cssText="",e.st.forEach(a=>{a.removeAttribute("pathLength"),a.style.strokeDasharray=a.style.strokeDashoffset=""})})},M=()=>{const e=x&&b.classList.contains("dash");e!==W()&&(b.classList.toggle("flow",e),e||(c=null,u=0,U())),e&&!u&&H()};new MutationObserver(N).observe(m,{subtree:!0,attributes:!0,attributeFilter:["aria-selected"]}),new MutationObserver(M).observe(b,{attributes:!0,attributeFilter:["class"]}),new ResizeObserver(H).observe(m),k.addEventListener("change",()=>{n&&g()}),r.addEventListener("webglcontextlost",e=>{e.preventDefault(),x=!1,M()}),r.addEventListener("webglcontextrestored",()=>{x=F(),M()}),window.__flow={jump:e=>{c&&(c.t=e,n=_(c),g(),c=null)}},M()}if(m)try{Q()}catch(r){b.classList.remove("flow"),console.warn("tab bar",r)}
