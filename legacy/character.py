"""Create Wild, an original 3D caricature. blender -b -t 8 -P character.py"""
import bpy,os,math,random,struct,time
from math import sin,cos,pi,tau,sqrt,exp,atan2
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
import numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
R=random.Random(147);U=R.uniform
objs=[];materials={}
def rgb(c):return tuple(bytes.fromhex(c))
def blend(a,b,t):
 t=max(0,min(1,t));return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
def tint(c,t):return tuple(v*t for v in c)
def scl(x):return min(1,max(x,0))
def gp(x,y,wx,wy):return exp(-((x/wx)**2+(y/wy)**2))
def sm(a,b,x):
 s=scl((x-a)/(b-a));return s*s*(3-2*s)
skin=rgb('f8ab81');red=rgb('da6954');lip=rgb('df7b68');tan=rgb('c36b54')
black=rgb('261825');choc=rgb('442536');white=rgb('fff8ea');silver=rgb('b9c2c5');gold=rgb('ffb632')
def pt(x,y,z):return V((x,y,z))
def mesh(name,v,f,c,kind=0,shader=0):
 d=bpy.data.meshes.new(name);d.from_pydata([(x,-z,y) for x,y,z in v],[],f);d.update()
 d.polygons.foreach_set('use_smooth',[True]*len(f))
 o=bpy.data.objects.new(name,d);bpy.context.scene.collection.objects.link(o)
 colors=c if isinstance(c,list) else [c]*len(v)
 objs.append((o,v,f,colors,kind,shader))
 key=(tuple(int(x) for x in colors[len(colors)//2]),shader)
 if key not in materials:
  m=bpy.data.materials.new(name);m.use_nodes=True
  bs=m.node_tree.nodes.get('Principled BSDF')
  bs.inputs['Base Color'].default_value=tuple((max(0,x)/255)**2.2 for x in key[0])+(1,)
  bs.inputs['Roughness'].default_value=[.63,.31,.22,.17,.45][shader]
  if shader==2:bs.inputs['Metallic'].default_value=.68
  materials[key]=m
 d.materials.append(materials[key])
 return o
def sheet(name,n,m,fn,c,kind=0,shader=0,wrap=False,flip=False):
 v=[];f=[];cc=[]
 for j in range(m+1):
  for i in range(n if wrap else n+1):
   w=fn(i/n,j/m);v.append(w);cc.append(c(*w) if callable(c) else c)
 N=n if wrap else n+1
 for j in range(m):
  for i in range(n):
   a=j*N+i;b=j*N+(i+1)%N;h=(a,b,b+N,a+N)
   f.append(h[::-1] if flip else h)
 return mesh(name,v,f,cc,kind,shader)
def oval(name,p,r,c,kind=0,shader=0,rot=0,N=26):
 def fn(u,t):
  a=tau*u;b=(t-.5)*(pi-.001)
  x=sin(a)*cos(b)*r[0];y=sin(b)*r[1]
  return pt(p[0]+x*cos(rot)-y*sin(rot),p[1]+x*sin(rot)+y*cos(rot),p[2]+cos(a)*cos(b)*r[2])
 return sheet(name,N,N//2,fn,c,kind,shader,True)
def cat(P,t):
 s=(len(P)-1)*max(0,min(t,.999999));i=int(s);s-=i
 a,b,c,d=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
 return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)))
def tube(name,ps,r,c,kind=0,shader=0,n=8,flat=1):
 v=[];f=[];cols=[];prev=None
 for j,p in enumerate(ps):
  t=j/(len(ps)-1);p=V(p)
  T=(V(ps[min(j+1,len(ps)-1)])-V(ps[max(0,j-1)])).normalized()
  A=(pt(0,0,1) if abs(T.z)<.93 else pt(1,0,0)) if prev is None else prev
  B=T.cross(A).normalized();A=B.cross(T);prev=A
  d=r(t) if callable(r) else r
  for k in range(n):
   a=k*tau/n;q=p+d*(A*cos(a)*flat+B*sin(a));v.append(q)
   cols.append(c(t,a) if callable(c) else c)
   if j:
    h=(j-1)*n+k;b=(j-1)*n+(k+1)%n
    f.append((h,b,b+n,h+n))
 return mesh(name,v,f,cols,kind,shader)
def path(name,pts,r,c,kind=0,shader=0,n=8,flat=1,samples=24):
 P=list(map(V,pts));return tube(name,[cat(P,i/samples) for i in range(samples+1)],r,c,kind,shader,n,flat)
# A broad, rounded face with high cheeks, a short bridge, and a smiling chin.
def radius(y):
 q=(y-.125)/1.36
 return (max(.0001,1-q*q))**.45*(1.076+.028*math.tanh((y+.69)*4)-.023*gp(y+.85,0,.26,1))
def face(x,y):
 r=radius(y);a=abs(x);h=max(0,1-(a/r)**2)
 z=r*.91*h**.405
 z+=.108*gp(a-.574,y+.15,.324,.258)-.067*gp(a-.43,y-.19,.298,.14)
 z+=.047*gp(a-.43,y-.405,.385,.124)+.083*gp(x,y+.575,.59,.25)+.079*gp(x,y+1,.32,.18)
 z+=.068*gp(x,y-.12,.134,.345)+.151*gp(x,y+.12,.153,.224)
 z+=.202*gp(x,y+.195,.19,.145)+.157*gp(a-.206,y+.209,.09,.089)
 z-=.027*gp(a-.13,y+.271,.058,.033)+.046*gp(a-.45,y+.538,.068,.083)
 z+=.03*gp(x,y+.789,.26,.071)
 return z
def skincolor(x,y,z):
 a=abs(x)
 c=blend(skin,red,.43*gp(a-.605,y+.187,.238,.18)+.36*gp(x,y+.225,.23,.127))
 c=blend(c,rgb("a14331"),.37*gp(a-.43,y-.244,.285,.104)+.50*gp(a-.14,y+.28,.085,.04))
 c=blend(c,rgb("cb5c4c"),.43*gp(a-.436,y+.529,.055,.048)+.31*gp(x,y+.81,.205,.075))
 return blend(c,rgb('ffcf9f'),.15*gp(x,y-.641,.51,.23)+.18*gp(x,y+1,.21,.135))
def head(u,t):
 y=.125-1.359*cos(t*pi);r=radius(y);a=tau*(u-.5)
 x=r*sin(a)
 return pt(x,y,face(x,y) if cos(a)>0 else .97*r*cos(a))
sheet('Wild • face',184,128,head,skincolor,wrap=True)
for side in [-1,1]:
 s=side
 oval('Ear',(s*1.0,-.118,-.015),(.164,.277,.144),skin,rot=-s*.20)
 oval('Ear contour',(s*1.049,-.119,.087),(.09,.163,.052),red,rot=-s*.24)
 oval('Tragus',(s*1.011,-.143,.13),(.063,.13,.045),skin,rot=-s*.21)
 # Curved eye surfaces and eyelids
 def eyeY(u):return .178-.021*u-.040*u*u
 def eye(u,t):
  e=u*2-1;x=s*(.433+.241*e);y=eyeY(e)+(.122*t-.042)*max(.0001,1-e*e)**.70
  return pt(x,y,face(x,y)+.024+.047*(1-e*e))
 sheet('Eye white',32,9,eye,white,2,0,flip=s<0)
 def iris(u,t):
  x=s*(.413+.093*(u*2-1));e=(abs(x)-.433)/.241
  bot=max(eyeY(e)-.042*(1-e*e)**.7,.179-.078*sqrt(1-(u*2-1)**2))
  top=min(eyeY(e)+.080*(1-e*e)**.7,.179+.078*sqrt(1-(u*2-1)**2))
  y=bot+(top-bot)*t
  return pt(x,y,face(x,y)+.034+.047*(1-e*e))
 def eyeColor(x,y,z):
  return blend(black,rgb('8e4727'),sm(.065,.101,hypot(abs(x)-.419,y-.19))*sm(.206,.109,y))
 from math import hypot
 sheet('Chestnut iris',28,12,iris,eyeColor,2,0,flip=s<0)
 for xx,yy,rr in [(s*.421-.021,.219,.017),(s*.425+.026,.167,.008)]:
  oval('Catchlight',(xx,yy,face(xx,yy)+.088),(rr,rr,.010),white,2,3,N=12)
 for j in [0,1]:
  p=[eye(k/32,j)+pt(0,.002,.009) for k in range(33)]
  tube('Eyelid',p,lambda t:.003+(.011 if j else .009)*sin(pi*t)**.66,black if j else tan,2,0,8)
 def at(x,y,d):return (s*x,y,face(x,y)+d)
 path('Brow',[at(.162,.415,.032),at(.27,.466,.035),at(.44,.483,.037),at(.62,.466,.029),at(.729,.42,.019)],lambda t:.004+.041*sin(pi*t)**.45*(1.31-.73*t),rgb('442b29'),0,1,12,.5)
 # nostril
 x=.151*s;y=-.279
 p=[]
 for k in range(13):
  t=k/12;xx=x+s*(t-.5)*.106;yy=y+.016*sin(t*pi)+.008*t
  p.append(pt(xx,yy,face(xx,yy)+.003))
 tube('Nose',p,lambda t:.001+.014*sin(pi*t)**.7,rgb('9e4b3c'))
# curved open smile with warm corners and a scalloped tooth line
def mouth(u,t,d=.013):
 q=u*2-1;x=.484*q
 y=-.677+.175*q*q+.258*t*max(.00001,1-q*q)**.59-.056*(1-q*q)
 return pt(x,y,face(x,y)+d)
sheet('Smile',60,12,mouth,lambda x,y,z:blend(rgb('521e30'),rgb('a73544'),sm(-.56,-.722,y)))
for j in [0,1]:
 tube('Lips',[mouth(i/70,j,.017) for i in range(71)],lambda t:.005+sin(t*pi)**.62*(.043 if not j else .024),lip if not j else rgb('b76353'),0,4,10,.83)
def teeth(u,t):
 a=.5+(u-.5)*.881;q=a*2-1
 low=.285+.041*abs(cos(pi*6*u))**6
 p=mouth(a,low+(.954-low)*t,.037+.014*sin(pi*t))
 return p
sheet('Smile • ivory',120,12,teeth,lambda x,y,z:blend(rgb('fff9e4'),rgb('ddb295'),.56*abs(cos(pi*6*(x/.853+.5)))**18+.4*(x/.42)**4),0,0)
# Steel and dark tortoiseshell semi-rectangular frames
for s in [-1,1]:
 def rim(a):
  x=.487+.404*math.copysign(abs(cos(a))**.628,cos(a));y=.15+.209*math.copysign(abs(sin(a))**.646,sin(a))+.017*cos(a)
  return pt(x*s,y,1.154-.324*x*x)
 tube('Titanium frame',[rim(tau*j/72) for j in range(73)],lambda t:.013+.006*max(0,sin(t*tau)),rgb('888078'),0,2,10)
 tube('Silver edge',[rim(pi*j/42)+pt(0,.009,.014) for j in range(43)],.008,silver,0,2)
 path('Temple',[rim(0),(.943*s,.188,.777),(1.008*s,.179,.47),(1.067*s,.096,.039)],.026,rgb('563634'),0,2)
 oval('Stud',(.865*s,.25,.925),(.019,.014,.015),gold,0,2,N=12)
path('Bridge',[(-.126,.253,1.145),(-.066,.279,1.156),(0,.282,1.157),(.066,.279,1.156),(.126,.253,1.145)],.02,rgb('8f8072'),0,2)
# Neck, collar and printed shirt
oval('Neck',(0,-1.406,-.044),(.516,.72,.49),skin,3)
shirt=rgb('f44527');cream=rgb('fff4bf')
def body(t):
 h=sm(0,1,t)
 return .53+1.165*(1-(1-t)**5)**.62,.48+.31*sm(0,1,t)
def bodypt(a,t):
 w,d=body(t)
 return pt(sin(a)*w,-1.406-t*1.86,d*cos(a)-.16)
def cloth(u,t):
 a=(.157+.39*(1-sm(0,.36,t)))*(1-sm(.32,.39,t))
 return bodypt(a+u*(tau-2*a),t)
sheet('Holiday shirt',106,36,cloth,shirt,3,flip=True)
for s in [-1,1]:
 oval('Sleeve',(1.535*s,-2.577,-.168),(.529,.767,.662),shirt,3,rot=.395*s,N=32)
 def collar(u,t):
  ox=.438+.457*t-.135*t*t;ix=.416*(1-.79*t)
  x=ix+(ox-ix)*u
  return pt(x*s,-1.336-.81*t+.28*u*t-.04*sin(u*pi)*t-.14*u,.189+.482*t+.115*sin(t*pi)+.086*u)
 sheet('Folded collar',18,16,collar,lambda x,y,z:blend(shirt,rgb('ffac49'),.32),3,flip=s==1)
 for j in [0,1]:tube('Piping',[collar(j,i/24) for i in range(25)],.013,rgb('ffb557'),3)
 tube('Piping',[collar(i/18,1) for i in range(19)],.014,rgb('ffbd53'),3)
 for k in range(11):
  a=U(.15,1.25);t=U(.32,.97)
  if k<4:a,t=[(.55,.49),(.82,.66),(.22,.74),(1.14,.44)][k]
  w=U(.081,.191)
  if k>=4:continue
  for j in range(5):
   theta=tau*j/5+t*26
   def flower(u,l):
    x=w*(.06+u*.94);y=(l-.5)*w*.7*sin(pi*u)**.66
    q=bodypt(s*(a+(x*cos(theta)-y*sin(theta))*.76),t+(x*sin(theta)+y*cos(theta))*.55)
    return q+pt(s*.008,.003,.009)
   sheet('Plumeria',6,2,flower,cream,3,flip=s==1)
  oval('Pollen',bodypt(s*a,t)+pt(s*.01,.003,.012),(.035,.035,.021),gold,3,N=10)
 # padded shoulder straps
 strap=[(s*.93,-1.68,-.36),(s*1.1,-1.725,.032),(s*1.19,-1.97,.365),(s*1.255,-2.29,.515),(s*1.235,-2.67,.547),(s*1.19,-3.2,.552)]
 path('Rucksack',strap,.165,rgb('213258'),3,0,14,.56)
 for h in [-.11,.11]:
  path('Stitching',[(x+h,y,z+.075) for x,y,z in strap],.009,rgb('597392'),3,0,6)
 for y in [-2.354,-2.513]:
  path('Buckle',[(s*1.089,y,.571),(s*1.248,y,.632),(s*1.405,y,.571)],.034,rgb('354564'),3,0,8)
 for x in [1.089,1.405]:
  path('Buckle',[(s*x,-2.354,.571),(s*x,-2.513,.571)],.032,rgb('486383'),3)
 for k in range(4):
  x,y=[(1.61,-2.24),(1.86,-2.57),(1.56,-2.88),(1.91,-3.03)][k]
  for j in range(5):
   a=tau*j/5+.3
   def pet(u,l):
    a1=.17*u;b1=(l-.5)*.116*sin(pi*u)**.66
    ax=x+a1*cos(a)-b1*sin(a);ay=y+a1*sin(a)+b1*cos(a)
    dx=ax-1.535;dy=ay+2.577
    dz=.662*sqrt(max(0,1-((dx*cos(.395)+dy*sin(.395))/.529)**2-((dy*cos(.395)-dx*sin(.395))/.767)**2))
    return pt(s*ax,ay,dz-.154)
   sheet('Beach florals',7,2,pet,cream,3,flip=s<0)
for t in [.445,.635,.825]:
 oval('Button',bodypt(0,t)+pt(0,0,.01),(.045,.045,.014),cream,3,4,N=16)
# Layered, swept waves fall over shoulder and animate as separate locks.
hair=rgb('201c2b')
oval('Hair • crown',(.01,1.077,-.319),(1.106,.677,.962),hair,1,1,N=48)
oval('Hair • back',(0,.05,-.634),(1.258,1.565,.686),hair,1,1,N=46)
for s in [-1,1]:
 oval('Hair • side',(s*.967,.295,-.019),(.295,.911,.501),hair,1,1,rot=s*.16)
 for j in range(9):
  x=.28+j*.13
  z=-.81+j*.086
  a=U(-.12,.12)
  pts=[(s*x*.56,1.185,z),(s*x*.88,.631,z-.123),(s*x,.08,z-.055),(s*(x+.061),-.493,z+.03),(s*(x+.017),-.884,z+.096),(s*(x+.196),-1.342,z+.034),(s*(x+.153),-1.676+a,z+.188),(s*(x+.292),-1.774+a,z+.125)]
  path('Hair • back lock',pts,lambda t:.29*(1-t**5)+.008,tint(hair,U(.73,1.23)),1,1,11,.7,32)
 def lock(pts,width,base,j):
  P=list(map(V,pts))
  def cw(t):return width*(.076+.965*sm(0,.14,t))*(1-.23*t)*(1-t**5.4)**.7+.002
  def color(t,a):
   light=.93+.133*cos(a*6+t*2)+.14*cos(a*3-t*2)+.164*cos(a*12)+.1*t
   return tint(base,light)
  def radius(t,a):return cw(t)*(1+.045*cos(a*6+t*2)+.016*cos(12*a))
  v=[];f=[];cols=[];N=24;M=54
  for i in range(M+1):
   t=i/M;p=cat(P,t)
   T=(cat(P,min(t+.006,1))-cat(P,max(0,t-.006))).normalized()
   B=T.cross(pt(0,0,1)).normalized();A=B.cross(T)
   for k in range(N):
    a=tau*k/N;q=p+radius(t,a)*(B*sin(a)+A*.68*cos(a));v.append(q);cols.append(color(t,a))
    if i:
     h=(i-1)*N+k;b=(i-1)*N+(k+1)%N;f.append((h,b,b+N,h+N))
  mesh('Hair • wave',v,f,cols,1,1)
 for j in range(4):
  dz=[.053,.243,.408,.556][j]
  side=[1.388,1.272,1.145,1.033][j]
  end=[1.72,1.905,1.75,1.915][j]+s*.054
  P=[(-.196,1.422,.166),(.506*s,1.472,.176+dz*.6),(s*.97,1.143,.164+dz*.58),(s*(side-.113),.64,dz),(s*side,.074,dz+.023),(s*(side+.032),-.336,dz+.156),(s*(side+.142),-.816,dz+.126),(s*(side+.039),-1.196,dz+.209),(s*(side+.086),-end+.183,dz+.158),(s*(side+.32*s*(1 if j%2==1 else -1)+.085),-end,dz+.18)]
  lock(P,[.185,.21,.196,.157][j],rgb(['191e2a','1f1d22','231e26','28232c'][j]),j)
 # center part
 for j in range(3):
  u=j*.106
  P=[(-.178,1.104,.753-j*.098),(-.187+s*.282,1.279+u,.748-.113*j),(s*.584,1.212+u,.728-.125*j),(s*.856,.934+u,.675-.138*j),(s*(1.006+j*.112),.681,.465-j*.136),(s*(1.106+j*.091),.243,.4-j*.08),(s*(1.056+j*.102),-.24,.549-j*.144)]
  lock(P,.192+.045*j,rgb(['22202c','1c1e29','201f27'][j]),4+j)
 # playful wisps
 for j in range(4):
  x=1.374+j*.035
  path('Hair • wisp',[(x*s,.12,.253),(s*(x+.04),-.29,.411),(s*(x+.17),-.71,.399),(s*(x+.072),-1.07,.46),(s*(x+.154),-1.4-.07*j,.53),(s*(x+.271),-1.384-.07*j,.566)],lambda t:.038*(1-t)**1.2+.001,rgb('2d2433'),1,1,7,.63,30)
# Camera, lights for native Blender file
def lamp(p,power,size):
 d=bpy.data.lights.new('Softbox','AREA');d.energy=power;d.shape='DISK';d.size=size
 o=bpy.data.objects.new('Studio',d);bpy.context.collection.objects.link(o);o.location=p
 o.rotation_euler=(-V(p)).to_track_quat('-Z','Y').to_euler()
lamp((-3,-4,5),580,4);lamp((4,-2,1),230,3);lamp((2,2,4),720,2)
cam=bpy.data.cameras.new('Camera');cam.type='ORTHO';cam.ortho_scale=5.5
ob=bpy.data.objects.new('Hero',cam);bpy.context.collection.objects.link(ob);ob.location=(0,-10,-.74);ob.rotation_euler.x=pi/2
bpy.context.scene.camera=ob
bpy.context.scene.render.film_transparent=True
bpy.ops.wm.save_as_mainfile(filepath='/tmp/Wild.blend')
# Surface light bake: Vogel disk rays on hemisphere, soft contact shadows, sun and rim.
verts=[];tri=[];col=[];flags=[];normal=[];typeList=[]
for o,v,f,c,g,m in objs:
 d=o.data;d.calc_loop_triangles();start=len(verts)
 for t in d.loop_triangles:tri.append(tuple(start+i for i in t.vertices))
 verts.extend(v);col.extend(c)
 flags.extend([g]*len(v));typeList.extend([m]*len(v))
 normal.extend(V((a.normal.x,a.normal.z,-a.normal.y)).normalized() for a in d.vertices)
print(len(verts),len(tri),flush=True)
bvh=BVHTree.FromPolygons(verts,tri,all_triangles=True)
def direction(x,y,z):return pt(x,y,z).normalized()
sun=direction(-.55,.69,.63);fill=direction(.68,.23,.71);rim=direction(.55,.52,-.68);half=direction(-.468,.58,1.2)
samples=int(os.getenv('SAMPLES',12))
rays=[]
for j in range(samples):
 r=sqrt((j+.5)/samples);a=j*2.39996
 rays.append((r*cos(a),r*sin(a),sqrt(1-r*r)))
out=[]
for v,N,C,g,m in zip(verts,normal,col,flags,typeList):
 if N.length<.01:N=pt(0,0,1)
 T=N.cross(pt(0,1,0) if abs(N.y)<.9 else pt(1,0,0)).normalized();B=T.cross(N)
 occ=0;origin=v+N*.002
 for x,y,z in rays:
  dist=bvh.ray_cast(origin,T*x+B*y+N*z,.61)[3]
  if dist!=None:occ+=exp(-dist*6.2)
 ao=1-.80*occ/max(1,samples)
 oc=0
 for X,Y,Z in rays[:min(samples,8)]:
  shadow=bvh.ray_cast(origin,(sun+pt(.42*X,.42*Y,0)).normalized(),1.3)[3]
  if shadow!=None:oc+=1
 sunfactor=1-.70*oc/max(1,min(samples,8))
 k=scl(.21+.79*N.dot(sun))*sunfactor;l=scl(N.dot(fill))
 r=scl(N.dot(rim))**2
 s=scl(N.dot(half))
 shade=.66+.11*N.y+.4*k+.112*l
 spec=15*s**12
 edge=37*r
 if m==1:
  shade=.55+.44*k+.28*l+.083*N.y
  spec=32*s**11+17*scl(N.dot(fill))**14+13*scl(N.dot(sun))**28+15*scl(1-abs(N.y-.4))**9
  edge=181*r+107*scl(N.dot(direction(-.7,.36,-.61)))**3
 if m==2:
  shade=.23+.16*N.y+.48*k+.7*(.5+.5*sin(11*N.x+9*N.y+5*N.z))**2
  spec=92*s**9+50*scl(N.dot(fill))**10
  edge=148*r
 if m==3:ao=1;shade=1.45
 if g==2:ao=.67+.33*ao
 if m==4:spec+=24*s**22
 sRGB=[min(255,max(0,round((C[i]*shade*(1.045 if i==0 else 1 if i==1 else .982)+spec*[.92,.94,1.14][i]+edge*[1,.84,.645][i])*ao))) for i in range(3)]
 out.append((*v,*sRGB,g))
with open('dist/wild.mesh','wb') as f:
 f.write(struct.pack('<II',len(out),len(tri)*3))
 for x,y,z,r,g,b,k in out:
  f.write(struct.pack('<hhhBBBB',round(x*9000),round(y*9000),round(z*9000),r,g,b,k))
 if len(out)%2:f.write(b'\0\0')
 f.write(np.asarray(tri,dtype='<u4').tobytes())
print("Wild baked",flush=True)
