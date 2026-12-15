import bpy,json,math,os,struct,base64
from pathlib import Path
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
out=[]
def mat(ink):
 m=bpy.data.materials.get(ink)
 if m:return m
 m=bpy.data.materials.new(ink)
 m.diffuse_color=[(int(ink[i:i+2],16)/255)**2.2 for i in (1,3,5)]+[1]
 m.roughness=.4
 return m
for row in json.loads(Path('survey.json').read_bytes()):
 x,z=row['centre']; key=row['id']
 verts=[];faces=[];inks=[];colors=[]
 def polygon(points,c):
  if len(points)<3:return
  if c not in inks:inks.append(c)
  faces.append(list(range(len(verts),len(verts)+len(points))))
  verts.extend(points);colors.append(inks.index(c))
 for c,points in row['faces']:
  polygon([(e-x,z-s,h) for e,h,s in points],c)
 # Thin reflective transoms between the diagonal braces.
 if key=='boc':
  for i,(a,b) in enumerate([(207,252),(276,286),(165,195),(72,106)]):
   def pt(u,y):
    angle=math.atan2(.28,.96)+i*math.pi/2
    return (math.cos(angle)*u+23.46*math.sin(angle),23.46*math.cos(angle)-math.sin(angle)*u,y)
   for h in range(6,max(a,b),4):
    t=min(23.3,46.8*(a-h)/(a-b)-23.4) if a>b else 23.3
    l=max(-23.3,46.8*(h-a)/(b-a)-23.4) if b>a else -23.3
    if t>l:polygon([pt(l,h),pt(t,h),pt(t,h+.24),pt(l,h+.24)],'#88afb9')
 # Red obstruction light caps on the twin masts.
  for v in (-4,4):
   for k in range(8):
    def p(j,h):return (5.76-.28*v+.63*math.cos(j*math.pi/4),-1.68-.96*v+.63*math.sin(j*math.pi/4),h)
    polygon([p(k,366.7),p(k+1,366.7),p(k+1,367.4),p(k,367.4)],'#ef593f')
 mesh=bpy.data.meshes.new(key)
 mesh.from_pydata(verts,[],faces)
 for ink in inks:mesh.materials.append(mat(ink))
 for f,c in zip(mesh.polygons,colors):f.material_index=c
 mesh.validate();mesh.update()
 obj=bpy.data.objects.new(row['name'],mesh);bpy.context.collection.objects.link(obj)
 obj.location=(x,-z,0);obj['survey_metres']='East, north, up. Local ground zero'
 mesh.calc_loop_triangles()
 # Packed centimetre offsets keep browser geometry independent of file fetches.
 raw=bytearray()
 for t in mesh.loop_triangles:
  if t.area<.000001:continue
  raw.extend(bytes.fromhex(inks[t.material_index][1:]))
  for j in t.vertices:
   a,b,c=mesh.vertices[j].co
   raw.extend(struct.pack('<hhh',round(a*50),round(c*50),round(-b*50)))
 out.append([key,row['name'],x,z,round(max(v.co.z for v in mesh.vertices),2),base64.b64encode(raw).decode()])
bpy.ops.wm.save_as_mainfile(filepath=str(Path('Harbour.blend').resolve()),compress=True)
bpy.ops.export_scene.gltf(filepath=str(Path('Harbour.glb').resolve()),export_format='GLB',export_yup=True)
Path('models.js').write_text('window.HarbourModelData='+json.dumps(out,separators=(',',':'))+';')
print('BAKED',len(out))
