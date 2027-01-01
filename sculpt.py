"""Build the front-facing Wild bust in Blender. World units normalized to the gameplay camera.
Photo-space landmarks define the UV projection, sculpted depth and strand anchors.
blender -b -t 4 --factory-startup --python-exit-code 1 -P sculpt.py
"""
import bpy, os, math, random,struct
from math import sin,cos,sqrt,exp,pi
random.seed(141)
bpy.ops.wm.read_factory_settings(use_empty=True)
portrait=bpy.data.images.load(os.path.abspath('public/wild-photo.webp'))
portrait.pack()
mat=bpy.data.materials.new('Wild • projected daylight')
mat.use_nodes=True
nodes=mat.node_tree.nodes
links=mat.node_tree.links
tex=nodes.new('ShaderNodeTexImage');tex.image=portrait
tex.location=(-550,250)
bsdf=nodes.get('Principled BSDF')
links.new(tex.outputs['Color'],bsdf.inputs['Base Color'])
links.new(tex.outputs['Alpha'],bsdf.inputs['Alpha'])
bsdf.inputs['Roughness'].default_value=.58
W,H=portrait.size
assert W==1041 and H==1511
def ease(x,a,b):
 t=min(1,max(0,(x-a)/(b-a)))
 return t*t*(3-2*t)
def lerp(a,b,t):return a+(b-a)*t
def knots(x,points):
 if x<=points[0][0]:return points[0][1]
 for (a,u),(b,v) in zip(points,points[1:]):
  if x<=b:return lerp(u,v,(x-a)/(b-a))
 return points[-1][1]
def depth(x,y):
 # Frontal bust with separate brow, zygomatic arches, orbital recesses, lips, jaw and tapered throat
 dx=x-539
 a=abs(dx)
 def bump(xx,yy,w,h):return exp(-((x-xx)/w)**2-((y-yy)/h)**2)
 face=sqrt(max(.02,1-(dx/322)**2-((y-499)/507)**2))
 skull=face*225-25
 jaw=knots(y,[(280,278),(505,287),(700,274),(806,234),(912,160),(990,50)])
 z=skull+22*bump(542,335,197,130)+54*bump(537,905,107,81)
 for s in [-1,1]:
  z+=30*bump(537+s*151,580,75,80)+15*bump(536+s*127,425,94,23)
  z-=21*bump(538+s*132,486,76,39)
  z+=12*bump(536+s*195,511,76,64)
 z+=49*bump(530,539,35,102)+79*bump(530,606,57,42)+23*bump(543,769,127,56)
 z+=20*bump(542,725,120,16)+17*bump(546,806,106,23)
 z+=15*bump(606,616,25,22)+15*bump(468,614,25,22)
 z-=34*ease(a,jaw-27,jaw+30)*ease(y,610,890)
 torso=-40+55*cos(dx*.0043)+41*ease(y,1080,1390)
 torso+=12*cos(dx*.023)*ease(y,1025,1220)
 z=lerp(z,torso,ease(y,904-100*(a/268)**2,1034-83*(a/268)**2))
 # Shoulder-length side locks with rounded sections, ear clearance, and outward sweep at the tips
 border=knots(y,[(0,160),(240,206),(436,279),(554,324),(720,291),(865,225),(1060,205),(1202,265)])
 amp=knots(y,[(0,245),(260,372),(513,436),(844,460),(1130,474)])
 wave=a-15*sin(.014*y+x*.002)
 lock=45+77*sqrt(max(0,1-((wave-(border+amp)/2)/165)**2))+10*sin(wave*.062+.007*y)
 z=lerp(z,lock,ease(a,border-16,border+65)*ease(y,49,340)*(1-ease(y,1084,1230)))
 z+=54*bump(427,129,137,98)+28*bump(743,221,148,152)
 return z
def weights(x,y):
 dx=abs(x-536)
 neck=1-ease(y,795+148*(1-ease(dx,70,235)),1206)
 # Vary the hair line along the part, around the temples, ears and tips above each shoulder
 edge=knots(y,[(50,60),(190,125),(330,262),(460,295),(542,326),(643,315),(742,274),(851,218),(1031,213),(1098,244),(1174,298),(1215,362)])
 r=knots(x,[(0,1099),(85,1144),(163,1183),(239,1200),(309,1116),(410,946),(662,960),(736,1130),(804,1184),(879,1205),(958,1183),(1041,1105)])
 hair=max(ease(dx,edge-4,edge+61),1-ease(y,108,194))* (1-ease(y,r-64,r+8))
 return max(neck,hair),hair
verts=[];tris=[]
def surface(name,vs,fs):
 first=len(verts)
 verts.extend(vs);tris.extend([(i+first,j+first,k+first) for i,j,k in fs])
 me=bpy.data.meshes.new(name)
 me.from_pydata([(v[0],-v[2],v[1]) for v in vs],[],fs)
 me.materials.append(mat);me.update()
 ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob)
 uv=me.uv_layers.new(name='Portrait')
 for loop in me.loops:
  v=vs[loop.vertex_index];uv.data[loop.index].uv=(v[3],1-v[4])
 for p in me.polygons:p.use_smooth=True
 for j,label in [(5,'Head'),(6,'Hair')]:
  group=ob.vertex_groups.new(name=label)
  for i,v in enumerate(vs):
   if v[j]>.001:group.add([i],v[j],'REPLACE')
 return ob
def point(x,y,z,u,v,skel):
 return ((x-527)/301,(550-y)/301,z/301,min(.9999,max(0,u/W)),min(.9999,max(0,v/H)),*skel)
# Cross-sections follow the surface of face and neck. Extra shoulder geometry continues the shirt out of frame.
vs=[];fs=[];nx=152;ny=218
for i in range(ny+1):
 v=i/ny*H
 for j in range(nx+1):
  u=j/nx*W
  wing=ease(v,1088,1260)
  l=1-ease(u,0,73);r=ease(u,968,W)
  x=u+(r-l)*176*wing
  y=v+(l+r)*110*wing
  z=depth(x,y)
  vs.append(point(x,y,z,u,v,weights(u,v)))
  if i and j:
   a=len(vs)-1;b=a-1;c=a-nx-1;d=c-1
   fs.extend([(b,a,c),(c,d,b)])
base=surface('Wild | facial sculpt • neck • shirt',vs,fs)
# Fine 3D locks sweep independently of the mass of hair, with a soft curl at their ends.
for s in [-1,1]:
 vs=[];fs=[]
 for l in range(34):
  n=len(vs);x0=random.uniform(0,1);p=random.uniform(0,6.28)
  width=random.uniform(1.6,5.0);start=random.uniform(201,487);end=random.uniform(944,1140)
  for i in range(52):
   t=i/51;y=lerp(start,end,t)
   d=knots(y,[(180,206),(395,301),(555,357),(737,327),(850,309),(965,288),(1091,347),(1156,297)])
   d+=x0*(63+30*t)+sin(y*.015+p)*14+sin(t*2.3+p)*11
   x=535+s*d
   z=depth(x,y)+6+sin(t*pi)**2*11
   for j in range(3):
    step=(j-1)*width*(.13+.87*sin(t*pi))
    vs.append(point(x+step,y,z-.6*abs(step),x+step,y,(1,1)))
    if i and j:
     a=len(vs)-1;fs.extend([(a-1,a,a-3),(a-3,a-4,a-1)])
 surface('Wild | flowing strands '+('L' if s<0 else 'R'),vs,fs)
with open('public/bust.bin','wb') as f:
 f.write(struct.pack('<II',len(verts),len(tris)*3))
 for x,y,z,u,v,a,b in verts:f.write(struct.pack('<hhhHHBB',round(x*8000),round(y*8000),round(z*8000),round(u*65535),round(v*65535),round(a*255),round(b*255)))
 for tri in tris:f.write(struct.pack('<HHH',*tri))
print('Bust',len(verts),len(tris))
world=bpy.data.worlds.new('Sky');bpy.context.scene.world=world;world.color=(.78,.78,.78)
bpy.ops.object.camera_add(location=(0,-8,-.67),rotation=(pi/2,0,0))
cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=5.22
scene=bpy.context.scene;scene.camera=cam;scene.render.resolution_x=1041;scene.render.resolution_y=1511
scene.render.film_transparent=True
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   area.spaces.active.region_3d.view_perspective='CAMERA'
   area.spaces.active.shading.color_type='TEXTURE'
   area.spaces.active.shading.light='FLAT'
bpy.ops.wm.save_as_mainfile(filepath='/tmp/Wild-Sydney.blend')
