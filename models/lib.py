# Buildprint 3D kit: small modelling helpers on top of Blender (bpy). App axes everywhere: x forward, y up, z to the side.
import bpy, bmesh, math, json, struct, random, gzip
from mathutils import Vector, Matrix, Quaternion, noise
bpy.ops.wm.read_factory_settings(use_empty=True)
COL=bpy.context.scene.collection
PARTS={}; CUR=None
SLOTS=['shirt','pants','skin','glove','hat','tint']
def part(n):
    global CUR; CUR=PARTS[n]={'v':[],'n':[],'c':[],'i':[],'m':{}}
def lin(h):
    f=lambda c:(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)
    return [f(int(h[i:i+2],16)/255) for i in (1,3,5)]
def col(c):
    if c[0]=='@': return (1,1,1,SLOTS.index(c[1:])+1)
    return (*lin(c),0)
def bake(me,c,bev=0,seg=1,xf=None,smooth=True,ang=40,vc=None):
    """bevel + weighted normals in Blender, then append to the current part (coloured per vertex)"""
    o=bpy.data.objects.new('o',me); COL.objects.link(o)
    if smooth: me.shade_smooth()
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=math.radians(32); b.use_clamp_overlap=True
        o.modifiers.new('w','WEIGHTED_NORMAL')
    elif smooth: me.set_sharp_from_angle(angle=math.radians(ang))
    dg=bpy.context.evaluated_depsgraph_get(); ev=o.evaluated_get(dg); m=ev.to_mesh(); m.calc_loop_triangles()
    xf=xf or Matrix.Identity(4); nx=xf.to_3x3().inverted().transposed(); flip=xf.determinant()<0
    P=CUR; cc=col(c); cn=m.corner_normals
    for t in m.loop_triangles:
        ids=[]
        for li in t.loops:
            v=m.vertices[m.loops[li].vertex_index].co; p=xf@v; n=(nx@Vector(cn[li].vector)).normalized()
            k=cc if vc is None else (*vc(v),0)
            key=(round(p.x,4),round(p.y,4),round(p.z,4),round(n.x,1),round(n.y,1),round(n.z,1),k)
            j=P['m'].get(key)
            if j is None: j=P['m'][key]=len(P['v']); P['v'].append(p[:]); P['n'].append(n[:]); P['c'].append(k)
            ids.append(j)
        if len(set(ids))==3: P['i']+=ids[::-1] if flip else ids
    ev.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
def rot(rx=0,ry=0,rz=0): return Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rz,4,'Z')@Matrix.Rotation(rx,4,'X')
def frombm(bm):
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); return me
def b(c,sx,sy,sz,x=0,y=0,z=0,bev=.012,rx=0,ry=0,rz=0,seg=1,tx=1,tz=1):
    """box: size, centre; tx/tz shrink the top"""
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:
        k=v.co.y>0; v.co=Vector((v.co.x*sx*(tx if k else 1),v.co.y*sy,v.co.z*sz*(tz if k else 1)))
    bake(frombm(bm),c,min(bev,min(sx,sy,sz)*.32),seg,Matrix.Translation((x,y,z))@rot(rx,ry,rz))
def cy(c,r,p0,p1,n=12,r2=None,bev=0):
    a,q=Vector(p0),Vector(p1); d=q-a; bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=d.length)
    bake(frombm(bm),c,bev,1,Matrix.Translation((a+q)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4())
def pipe(c,r,pts,n=6):
    for i in range(len(pts)-1): cy(c,r,pts[i],pts[i+1],n)
def pr(c,pts,z,w,bev=.012,seg=1,xf=None):
    """side outline (x,y) pushed out along z"""
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,y,-w/2)) for x,y in pts])
    r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,vec=(0,0,w),verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)])
    bake(frombm(bm),c,bev,seg,Matrix.Translation((0,0,z))@(xf or Matrix.Identity(4)))
def sp(c,r,x=0,y=0,z=0,s=(1,1,1),sub=2,xf=None,cut=None,vc=None):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r)
    if cut is not None:
        g=bm.verts[:]+bm.edges[:]+bm.faces[:]; bmesh.ops.bisect_plane(bm,geom=g,plane_co=(0,cut,0),plane_no=(0,-1,0),clear_outer=True)
    bake(frombm(bm),c,0,1,Matrix.Translation((x,y,z))@(xf or Matrix.Identity(4))@Matrix.Diagonal((*s,1)),ang=80,vc=vc)
def lathe(c,prof,n=16,xf=None,ang=35):
    """(r,y) outline turned round the y axis"""
    bm=bmesh.new(); R=[]
    for r,y in prof: R.append([bm.verts.new((r*math.cos(2*math.pi*k/n),y,r*math.sin(2*math.pi*k/n))) for k in range(n)] if r>1e-5 else [bm.verts.new((0,y,0))])
    for A,B in zip(R,R[1:]):
        for k in range(n):
            q=[A[k%len(A)],A[(k+1)%len(A)],B[(k+1)%len(B)],B[k%len(B)]]; u=[]
            [u.append(v) for v in q if v not in u]
            if len(u)>2: bm.faces.new(u)
    bake(frombm(bm),c,0,1,xf,ang=ang)
def blob(c,r,x,y,z,s=(1,1,1),amp=.12,f=2.2,sub=2,seed=0,cut=None,shade=None):
    """lumpy ball (leaves, soil, stones); shade: (dark,light) blends by height"""
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
    if cut is not None: bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,cut,0),plane_no=(0,-1,0),clear_outer=True)
    for v in bm.verts:
        k=1+amp*noise.noise(v.co*f+Vector((seed*7.3,seed*3.1,seed)))*1.6
        if cut is not None and v.co.y<cut+.02: v.co=Vector((v.co.x*k,v.co.y,v.co.z*k))
        else: v.co*=k
    vc=None
    if shade:
        a,q=lin(shade[0]),lin(shade[1]); vc=lambda v:tuple(round(a[i]+(q[i]-a[i])*max(0,min(1,(v.y+.9)/1.9)),3) for i in range(3))
    bake(frombm(bm),c,0,1,Matrix.Translation((x,y,z))@Matrix.Diagonal((r*s[0],r*s[1],r*s[2],1)),ang=75,vc=vc)
def export(path):
    H=[]; D=bytearray(); tot=0
    for n,P in PARTS.items():
        V=P['v']; N=len(V); assert N<65536,n
        s=max(max(abs(k) for k in v) for v in V) or 1
        o=len(D)
        for v in V: D+=struct.pack('<3h',*[round(k/s*32767) for k in v])
        for v in P['n']: D+=struct.pack('<3b',*[max(-127,min(127,round(k*127))) for k in v])
        for k in P['c']: D+=struct.pack('<4B',*[round((max(0,x)**(1/2.2))*255) for x in k[:3]],k[3])
        if len(D)%2: D+=b'\0'
        D+=struct.pack('<%dH'%len(P['i']),*P['i'])
        D+=b'\0'*((-len(D))%4)
        H.append([n,N,len(P['i']),o,round(s,6)]); tot+=len(P['i'])//3
    h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*((-len(h))%4)
    z=gzip.compress(b'BPK1'+struct.pack('<I',len(h))+h+D,9,mtime=0); open(path,'wb').write(z); print('gz KB',len(z)//1024,'parts',len(H),'tris',tot,'KB',(len(D)+len(h))//1024)
    for n,P in PARTS.items():
        if len(P['i'])>6000: print('  big',n,len(P['i'])//3)
