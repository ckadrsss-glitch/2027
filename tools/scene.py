import bpy,math,random,sys
from mathutils import Vector,Matrix,Euler
mode,out,W,H,SPP=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5])
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'; c=sc.cycles; c.samples=SPP; c.use_denoising=True; c.max_bounces=6; c.device='CPU'
sc.render.resolution_x=W; sc.render.resolution_y=H
sc.view_settings.view_transform='AgX'
try: sc.view_settings.look='AgX - Medium High Contrast'
except Exception as e: print(e)
def mat(name,col,rough=.5,metal=0,emit=0,coat=0,sheen=0,trans=0,ecol=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.03
    b.inputs['Sheen Weight'].default_value=sheen
    if sheen: b.inputs['Sheen Tint'].default_value=(*[min(1,x*4+.1) for x in col],1); b.inputs['Sheen Roughness'].default_value=.35
    b.inputs['Transmission Weight'].default_value=trans
    if emit: b.inputs['Emission Color'].default_value=(*(ecol or col),1); b.inputs['Emission Strength'].default_value=emit
    return m
def obj(name,me,m=None,loc=(0,0,0)):
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); o.location=loc
    if m: me.materials.clear(); me.materials.append(m)
    return o
def area(loc,tgt,size,power,col):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=power; l.color=col
    o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def sphere(name,r,seg=48):
    import bmesh; bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=r)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); 
    for p in me.polygons:p.use_smooth=True
    return me
def cyl(name,r,h,seg=32,bevel=0):
    import bmesh; bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r,depth=h)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); return me
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True
bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(.012,.03,.022,1); bg.inputs[1].default_value=.6
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
co.location=(0,-12,0); co.rotation_euler=(math.pi/2,0,0)
gold=mat('gold',(.86,.56,.19),.17,1)
def bauble(r,m,loc,cap=True):
    o=obj('b',sphere('b',r),m,loc)
    if cap:
        obj('cap',cyl('cap',r*.2,r*.22),gold,(loc[0],loc[1],loc[2]+r*1.06))
        import bmesh
        bpy.ops.mesh.primitive_torus_add(location=(loc[0],loc[1],loc[2]+r*1.27),rotation=(math.pi/2,0,0),major_radius=r*.1,minor_radius=r*.018)
        bpy.context.object.data.materials.append(gold)
    return o
if mode=='bauble':
    cols=[(.80,.50,.13),(.42,.012,.03),(.012,.20,.10),(.86,.80,.66),(.62,.20,.07),(.03,.12,.30),(.24,.03,.20),(.55,.57,.58)]
    i=int(sys.argv[6]); sc.render.film_transparent=True
    bauble(1,mat('m',cols[i],.12,.85 if i!=3 else .3,coat=1),(0,0,-.12))
    cam.type='ORTHO'; cam.ortho_scale=2.62
    bg.inputs[0].default_value=(.25,.22,.16,1)
    area((-4,-5,5),(0,0,0),2.2,700,(1,.9,.72)); area((5,-3,-1),(0,0,0),1.5,160,(1,.55,.3)); area((0,-6,-5),(0,0,0),4,80,(.4,.9,.65))
elif mode=='podium':
    h=float(sys.argv[6]); sc.render.film_transparent=True
    lac=mat('lac',(.20,.008,.02),.22,0,coat=1)
    top=h/2
    obj('p',cyl('p',1.42,h,160),lac)
    for z,r,t in ((top+.03,1.5,.1),(-top+.05,1.5,.12)):
        o=obj('g',cyl('g',r,t,160),gold,(0,0,z)); b=o.modifiers.new('b','BEVEL'); b.width=.03;b.segments=4
    obj('t',cyl('t',1.38,.02,160),mat('v',(.25,.012,.03),.8,0,sheen=1),(0,0,top+.09))
    for o in sc.objects:
        if o.type=='MESH':
            for p in o.data.polygons: p.use_smooth=abs(p.normal.z)<.5
    co.location=(0,-14,3.2); co.rotation_euler=(Vector((0,0,0))-co.location).to_track_quat('-Z','Y').to_euler()
    cam.type='ORTHO'; cam.ortho_scale=max(3.15,(h+1.05)*W/H if W>H else 3.15) if W>=H else (h+1.0)
    bg.inputs[0].default_value=(.2,.15,.09,1)
    area((-4,-7,6),(0,0,0),3,900,(1,.88,.7)); area((6,-4,2),(0,0,0),1.5,260,(1,.6,.3))
else:
    k=W/H; hz=2.43; hx=hz*k
    if k<1: cam.sensor_fit='VERTICAL'; cam.sensor_height=20.25; cam.lens=50
    else: cam.sensor_width=36; cam.lens=50
    if k>=1: hx=4.32; hz=hx/k
    cam.dof.use_dof=True; cam.dof.focus_distance=11.8; cam.dof.aperture_fstop=.085
    # needles
    import bmesh
    def twig(L,n,nl):
        v=[];f=[]
        def cone(p,d,l,r,s=3):
            q=d.to_track_quat('Z','Y'); b=len(v)
            for i in range(s):
                a=i/s*math.tau; v.append(p+q@Vector((math.cos(a)*r,math.sin(a)*r,0)))
            for i in range(s): v.append(p+q@Vector((math.cos(i/s*math.tau)*r*.8,math.sin(i/s*math.tau)*r*.8,l*.8)))
            v.append(p+d*l)
            for i in range(s):
                j=(i+1)%s; f.append((b+i,b+j,b+s+j,b+s+i)); f.append((b+s+i,b+s+j,b+2*s))
        cone(Vector((0,0,0)),Vector((0,0,1)),L,.011,6)
        for i in range(n):
            t=(i+random.random())/n; a=i*2.39996+random.random()*.5; el=.75-.35*t+random.uniform(-.15,.15)
            d=Vector((math.cos(a)*math.sin(el),math.sin(a)*math.sin(el),math.cos(el))).normalized()
            cone(Vector((0,0,t*L)),d,nl*(1-.35*t)*random.uniform(.8,1.1),.0062)
        me=bpy.data.meshes.new('tw'); me.from_pydata(v,[],f); return me
    nm=mat('needle',(.018,.085,.038),.42); nm2=mat('needle2',(.03,.12,.045),.45)
    tw=[twig(random.uniform(.6,.95),330,.2) for _ in range(5)]
    for i,t in enumerate(tw): t.materials.append(nm if i%2 else nm2)
    def put(p,d,s):
        o=bpy.data.objects.new('t',random.choice(tw)); sc.collection.objects.link(o)
        o.location=p; q=d.to_track_quat('Z','Y'); o.rotation_mode='QUATERNION'
        from mathutils import Quaternion
        o.rotation_quaternion=q@Quaternion((0,0,1),random.random()*6.28); o.scale=(s,s,s)
    pts=[]
    # garland along top (sagging toward the centre edge) and both lower corners
    N=300 if k>=1 else 190
    for i in range(N):
        t=random.uniform(-1,1); t=math.copysign(abs(t)**.62,t)
        x=t*(hx+.25); z=hz+.10-(.62*abs(t)**5)+random.gauss(0,.09); 
        d=Vector((random.gauss(-.5 if t>0 else .5,.8),random.gauss(-.5,.35),random.gauss(-.6,.4))).normalized()
        put(Vector((x,random.uniform(-.25,.35),z)),d,random.uniform(.6,.95)); pts.append((x,z))
    for s in (-1,1):
        for i in range(150):
            t=random.random()**1.4
            x=s*(hx+.2-(t*1.9 if k>=1 else t*1.1)); z=-hz-.12+(1-t)**2*(.75 if k>=1 else .6)*random.random()+random.gauss(0,.04)
            d=Vector((random.gauss(-s*.6,.6),random.gauss(-.5,.35),random.gauss(.45,.45))).normalized()
            put(Vector((x,random.uniform(-.25,.35),z)),d,random.uniform(.6,.95))
        for i in range(70):
            t=random.random(); x=s*(hx+.3); z=-hz+2*hz*t
            put(Vector((x,random.uniform(-.1,.35),z)),Vector((random.gauss(-s*.6,.35),-.4,random.gauss(-.5,.5))).normalized(),random.uniform(.5,.8))
    M=dict(g=mat('bg',(.83,.52,.14),.13,.95,coat=.6),r=mat('br',(.34,.006,.018),.1,.75,coat=1),e=mat('be',(.01,.15,.075),.1,.75,coat=1),c=mat('bc',(.85,.78,.62),.22,.25,coat=1),
        gm=mat('gm',(.75,.47,.15),.42,.95),rm=mat('rm',(.33,.01,.025),.5,.3))
    B=[(-.93,.70,.30,'r'),(-.79,.86,.21,'g'),(-.98,.40,.2,'gm'),(-.62,.89,.17,'e'),(-.45,.97,.13,'c'),(-.28,1.0,.12,'rm'),
       (.93,.66,.31,'g'),(.78,.85,.22,'r'),(.985,.36,.19,'c'),(.62,.90,.16,'gm'),(.46,.97,.14,'r'),(.27,1.0,.12,'g'),(0,1.02,.13,'r'),
       (-.93,-.80,.33,'g'),(-.77,-.93,.22,'r'),(-.63,-.99,.15,'c'),(-1.0,-.45,.17,'e'),
       (.94,-.80,.33,'r'),(.79,-.93,.23,'gm'),(.65,-.99,.15,'e'),(1.0,-.46,.17,'g')]
    q=1 if k>=1 else .72
    for x,z,r,m in B: bauble(r*q,M[m],(x*hx,-.42-r*.4,z*hz-(0 if z>0 else -.02)))
    lm=mat('lamp',(1,.62,.22),.3,emit=38,ecol=(1,.55,.17)); ls=sphere('l',.026,16); ls.materials.append(lm)
    def lamp(x,y,z):
        o=bpy.data.objects.new('l',ls); sc.collection.objects.link(o); o.location=(x,y,z)
    for i in range(70 if k>=1 else 44):
        t=random.uniform(-1,1); t=math.copysign(abs(t)**.7,t); lamp(t*hx,random.uniform(-.55,-.3),hz-.02-.62*abs(t)**5+random.gauss(0,.13))
    for s in (-1,1):
        for i in range(22): 
            t=random.random(); lamp(s*(hx-t*(1.7 if k>=1 else .9)),random.uniform(-.55,-.3),-hz+.05+(1-t)**2*.6*random.random())
        for i in range(12): lamp(s*(hx-random.random()*.22),-.4,random.uniform(-hz,hz))
    # velvet curtains
    vm=mat('velvet',(.2,.007,.024),.85,0,sheen=.9)
    for s in (-1,1):
        nx,nz=420,60; v=[];f=[]; x0=hx*.70; x1=hx*1.5
        for j in range(nz+1):
            zz=j/nz
            for i in range(nx+1):
                u=i/nx; pin=1-.0*zz
                x=x0+(x1-x0)*u + .16*math.sin(zz*2.2)*(1-u)
                y=2.3+.17*math.sin(u*62+.7*math.sin(zz*2+u*5))+.07*math.sin(u*141+zz*1.5)
                v.append((s*x,y,-hz*1.6+zz*hz*3.4))
        for j in range(nz):
            for i in range(nx):
                a=j*(nx+1)+i; f.append((a,a+1,a+nx+2,a+nx+1))
        me=bpy.data.meshes.new('cur'); me.from_pydata(v,[],f); 
        for p in me.polygons:p.use_smooth=True
        obj('cur',me,vm)
    # far bokeh + dark green wall
    wall=mat('wall',(.006,.045,.028),.9); me=bpy.data.meshes.new('wall'); me.from_pydata([(-40,22,-20),(40,22,-20),(40,22,20),(-40,22,20)],[],[(0,1,2,3)]); obj('wall',me,wall)
    bs=[]
    for col,e in (((1,.55,.18),7),((1,.72,.38),5),((.9,.12,.08),4),((.25,.8,.4),1.6)):
        s=sphere('k',.055,12); s.materials.append(mat('k',col,.5,emit=e*2.6,ecol=col)); bs.append(s)
    for i in range(170):
        o=bpy.data.objects.new('k',random.choices(bs,[5,4,2,1.5])[0]); sc.collection.objects.link(o)
        y=random.uniform(9,18); sx=hx*(12+y)/12*.8; sz=hz*(12+y)/12
        # keep the middle, where text sits, calmer
        while True:
            x=random.uniform(-sx,sx); z=random.uniform(-sz,sz)
            if random.random()<.05+abs(x/sx)**2+.55*max(0,z/sz)**2: break
        o.location=(x,y,z)
    area((-5,-8,6),(0,0,0),3,820,(1,.84,.62)); area((6,-7,2),(0,0,0),2,330,(1,.7,.45)); area((0,-3,6),(0,3,0),4,260,(1,.75,.5)); area((0,14,-6),(0,22,0),12,900,(.35,1,.65))
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA' if mode!='stage' else 'RGB'
sc.render.filepath=out; bpy.ops.render.render(write_still=True)
