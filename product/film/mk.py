import re
a=open('app.html').read()
a=re.sub(r'<script>/\* website build:.*?</script>','',a,flags=re.S)
i=a.index('<div id="bpGate"'); j=a.index('<div',i+5); 
# remove the whole gate block
d=0
for m in re.finditer(r'<(/?)div\b',a[i:]):
    d+=-1 if m.group(1) else 1
    if d==0: e=i+a[i:].index('>',m.start())+1; break
a=a[:i]+a[e:]
a=re.sub(r'<script type="module" src="backend.js[^>]*></script>','',a)
a=a.replace("  return {site,reports:R};\n}","  if(window.__sc) window.__sc(site,R,add,T,z,TODAY,addDays);\n  return {site,reports:R};\n}",1)
k=a.index("let G3_MOD=null;"); a=a[:k]+"window.__get=()=>({SIM,simUpdate,simDraw,go});\n"+a[k:]
open('_demo.html','w').write(a)
