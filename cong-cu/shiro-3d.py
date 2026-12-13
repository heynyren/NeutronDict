"""Blender 4.3: blender -b -t 4 -P cong-cu/shiro-3d.py -- /tmp/shiro
Render the white polar bear guide with transparent background. Pack with ImageMagick:
magick montage /tmp/shiro/*.png -tile 8x8 -geometry +0+0 -background none -quality 90 extension/jlpt/shiro.webp"""
import bpy, math, sys, os
from math import sin, cos, radians, pi
from mathutils import Vector
out=sys.argv[sys.argv.index('--')+1]
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.cycles.use_denoising=False
scene.cycles.max_bounces=3
scene.render.resolution_x=scene.render.resolution_y=320
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=bpy.data.worlds.new("Studio")
scene.world.color=(.46,.56,.7)
def material(name,col,rough=.55):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    bs=mat.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value=(*col,1)
    bs.inputs['Roughness'].default_value=rough
    return mat
snow=material('Snow',(.94,.958,1))
ice=material('Milk',(.99,.96,.91))
black=material('Bead',(.006,.01,.02),.17)
nose=material('Nose',(.009,.012,.021),.33)
shadow=material("Line",(.105,.145,.195))
def pivot(name,loc,parent=None):
    p=bpy.data.objects.new(name,None)
    scene.collection.objects.link(p)
    p.parent=parent;p.location=loc
    return p
def oval(name,parent,loc,scale,mat,roll=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24)
    ob=bpy.context.object
    ob.name=name
    ob.parent=parent;ob.location=loc;ob.scale=scale
    ob.rotation_euler.y=radians(roll)
    ob.data.materials.append(mat)
    for f in ob.data.polygons:f.use_smooth=True
    return ob
def line(parent,points,radius=.019,mat=nose):
    c=bpy.data.curves.new('smile','CURVE')
    c.dimensions='3D';c.resolution_u=10;c.bevel_depth=radius;c.bevel_resolution=4
    sp=c.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
    for b,v in zip(sp.bezier_points,points):
        b.co=v;b.handle_left_type=b.handle_right_type='AUTO'
    ob=bpy.data.objects.new('Smile',c);scene.collection.objects.link(ob);ob.parent=parent;c.materials.append(mat)
def area(loc,power,size,col):
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=bpy.context.object
    o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=col
    o.rotation_euler=(Vector((0,0,1.4))-o.location).to_track_quat('-Z','Y').to_euler()
area((-3,-4,6),370,4,(1,.9,.82))
area((4,-3,3.2),210,3,(.68,.86,1))
area((1.7,2.7,4),600,3,(.64,.89,1))
bpy.ops.object.camera_add(location=(0,-9,2.5))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,1.64))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=3.62;scene.camera=cam
# A single subdivision surface flows from rump to ears. Top vertices and
# facial features use the same rotation around the neck for each pose.
root=pivot('Balance',(0,0,0))
body=pivot('Breath',(0,0,.12),root)
head=pivot('Neck',(0,0,1.84),body)
rings=[(.032,.03),(.04,.55),(.1,.79),(.28,.996),(.63,1.09),(1.06,1.08),
       (1.4,1.03),(1.95,.87),(2.29,.836),(2.57,.820),(2.84,.70),(3.04,.45),(3.14,.22),(3.16,.01)]
verts=[(r*cos(i*pi/32),r*.89*sin(i*pi/32),z) for z,r in rings for i in range(64)]
faces=[(j*64+i,j*64+(i+1)%64,(j+1)*64+(i+1)%64,(j+1)*64+i) for j in range(len(rings)-1) for i in range(64)]
mesh=bpy.data.meshes.new('Silhouette')
mesh.from_pydata(verts,[],faces)
ob=bpy.data.objects.new('Bear',mesh);scene.collection.objects.link(ob)
ob.parent=body;mesh.materials.append(snow)
for p in mesh.polygons:p.use_smooth=True
sub=ob.modifiers.new('Round','SUBSURF');sub.render_levels=2
eyes=[];arms=[];brows=[]
for s in (-1,1):
    oval('Ear',head,(.741*s,0,.986),(.216,.183,.236),snow,s*24)
    eyes.append(oval('Eye',head,(s*.314,-.696,.676),(.078,.069,.098),black,s*9))
    brow=pivot('Expression',(s*.321,-.616,.895),head)
    brows.append(brow)
    oval('Brow',brow,(0,0,0),(.154,.044,.036),nose)
    leg=pivot('Hind paw',(.461*s,-.219,.134),root)
    oval('Foot',leg,(0,0,.038),(.398,.452,.164),snow)
    for x in [-.071,.071]:
        line(leg,[(x,-.409,.116),(x,-.453,.058),(x,-.426,-.024)],.009,shadow)
    arm=pivot('Shoulder',(s*.847,-.225,1.502),body)
    arms.append(arm)
    oval('Arm',arm,(0,0,-.319),(.326,.335,.568),snow)
    hand=pivot('Wrist',(0,-.12,-.588),arm)
    oval('Paw',hand,(0,0,0),(.34,.298,.315),snow)
    for x in [-.066,.066]:
        line(hand,[(x,-.232,-.197),(x,-.276,-.124),(x,-.294,-.045)],.010,shadow)
oval('Muzzle edge',head,(0,-.776,.278),(.435,.204,.309),shadow)
oval('Muzzle',head,(0,-.794,.283),(.423,.229,.296),ice)
oval('Nose',head,(0,-1.000,.363),(.192,.116,.138),nose)
def clamp(v):return max(0,min(1,v))
def smooth(v):
    x=clamp(v)
    return x*x*(3-2*x)
for f in range(64):
    t=2*pi*f/64
    wave=smooth((f-2)/10)*smooth((36-f)/10)
    nod=math.exp(-((f-46)/4.8)**2)
    root.rotation_euler.z=radians(8*sin(t))
    root.location.x=-.064*wave
    body.scale.z=1+.013*sin(2*t)-.058*nod
    head.rotation_euler=(radians(14*nod-3*wave),radians(-8*wave+2*sin(t)),radians(5*sin(2*t)))
    # Blend neck rotation along the body to keep its surface continuous.
    for v,co in zip(mesh.vertices,verts):
        orig=Vector(co)
        moved=head.rotation_euler.to_matrix() @ (orig-head.location) + head.location
        v.co=orig.lerp(moved,smooth((co[2]-1.07)/.95))
    mesh.update()
    arms[1].rotation_euler=(radians(-36+20*wave-8*nod),radians(16-wave*(138+21*sin(5*t))),0)
    arms[0].rotation_euler=(radians(-36-8*nod),radians(-16+12*wave+4*sin(2*t)),0)
    blink=max(math.exp(-((f-s)/1.23)**2) for s in [10,46])
    for e in eyes:e.scale.z=.098*(1-.91*blink)
    for s,b in zip([-1,1],brows):
        b.rotation_euler=(0,radians(-s*(20-9*wave)),radians(22*s))
        b.location.z=.895+.029*wave-.025*blink
    scene.render.filepath=os.path.join(out,'%03d.png'%f)
    bpy.ops.render.render(write_still=True)
