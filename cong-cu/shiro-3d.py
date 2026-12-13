"""Run bash cong-cu/shiro-sheets.sh /tmp/shiro to render and package all outfits.
For pose checks use blender -b -t 4 -P cong-cu/shiro-3d.py -- /tmp/shiro n5 [actions] 0 16 35
"""
import bpy, math, sys, os
from math import sin, cos, radians, pi
from mathutils import Vector
folder,look,*frames=sys.argv[sys.argv.index('--')+1:]
assert look in ('n5','n4','n3','n2','kaiwa')
actions=bool(frames and frames[0]=='actions')
if actions: frames=frames[1:]
out=os.path.join(folder,look+('-actions' if actions else ''))
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=26
scene.cycles.use_denoising=False
scene.cycles.max_bounces=3
scene.render.resolution_x=scene.render.resolution_y=224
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
cam.rotation_euler=(Vector((0,0,1.85 if look=="n4" else 1.74))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=3.99 if look=="n4" else 3.81;scene.camera=cam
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
# Clothing is modelled in local space. Each sleeve follows its own shoulder,
# headwear follows the neck and the jacket follows the breathing torso.
def dye(hexcode, rough=.68):
    return material(hexcode, tuple(((int(hexcode[i:i+2],16)/255+.055)/1.055)**2.4
                                  for i in (0,2,4)),rough)

cream=dye('fff3d3')
gold=dye('ffb51e',.4)
lemon=dye('ffdf43',.34)
red=dye('d92936')
ink=dye('162943')
blue=dye('2063ae')
jade=dye('008580')
mint=dye('40ecd4')
pink=dye('f75f86')
peach=dye('ffc9c7')
berry=dye('a6154f')
sea=dye('00b5ce',.4)
orange=dye('ff7218')
pine=dye('185246')
olive=dye('689859')
stone=dye('8eaac6',.33)

def cloth(parent,name,rows,mat,depth=.89):
    # Lathed profiles (height, radius), including rolled edges.
    n=48
    pts=[(r*cos(2*pi*i/n),depth*r*sin(2*pi*i/n),z) for z,r in rows for i in range(n)]
    faces=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i)
           for j in range(len(rows)-1) for i in range(n)]
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(pts,[],faces)
    obj=bpy.data.objects.new(name,geo)
    scene.collection.objects.link(obj)
    obj.parent=parent
    geo.materials.append(mat)
    for face in geo.polygons: face.use_smooth=True
    obj.modifiers.new('Soft edge','SUBSURF').render_levels=2
    return obj

def band(parent,z,r,h,mat,depth=.89):
    a=min(.056,h*.22)
    return cloth(parent,'Fold',[(z-h/2,r-.15),(z-h/2,r-a),(z-h/2+a,r),
          (z+h/2-a,r),(z+h/2,r-a),(z+h/2,r-.15)],mat,depth)

def coat(mat,cuff,sleeve=None):
    cloth(body,'Jacket',[(.205,.8),(.21,1),(.25,1.04),(.61,1.116),
          (1.07,1.115),(1.4,1.075),(1.69,.997),(1.725,.952),(1.73,.78)],mat)
    for arm in arms:
        cloth(arm,'Sleeve',[(-.48,.25),(-.47,.352),(-.32,.385),(-.05,.365),
              (.18,.26),(.26,.14),(.26,0)],sleeve or mat,1.03)
        band(arm,-.435,.389,.134,cuff,1.03)

def blossom(parent,x,y,z,r,color):
    for i in range(5):
        a=2*pi*i/5
        oval('Sakura',parent,(x+r*.54*sin(a),y,z+r*.54*cos(a)),
             (r*.34,r*.17,r*.5),color,360*i/5)
    oval('Pollen',parent,(x,y-r*.17,z),(r*.28,r*.18,r*.28),gold)

def zipper(mat):
    line(body,[(0,-.965,.32),(0,-.985,.84),(0,-.968,1.26),(0,-.902,1.66)],.038,mat)
    oval('Zipper pull',body,(0,-1.006,1.37),(.069,.055,.12),gold)

if look=='n5':
    coat(pink,berry)
    band(body,.29,1.06,.082,berry)
    band(body,1.695,1.018,.105,cream)
    for s in (-1,1):
        lapel=[(s*.56,-.736,1.717),(s*.29,-.876,1.49),(0,-.964,1.27),(-s*.5,-.892,.93)]
        if s<0: lapel=lapel[:-1]
        else: lapel=[(x,y-.041,z) for x,y,z in lapel]
        line(body,lapel,.087,berry)
        line(body,[(x,y-.022,z+.047) for x,y,z in lapel],.053,cream)
    band(body,.87,1.144,.35,gold)
    band(body,.881,1.16,.067,berry)
    blossom(body,.01,-1.044,.88,.134,cream)
    for x,z,r in [(-.46,.53,.145),(-.23,.42,.072),(.61,.48,.10),(.43,1.27,.115)]:
        blossom(body,x,-.976*(1-(x/1.105)**2)**.5,z,r,peach)
    sprig=pivot('Kanzashi',(-.713,-.431,1.005),head)
    sprig.rotation_euler.z=-.42
    for i in range(2):
        x=-.13-i*.098
        line(sprig,[(0,0,.01),(x,0,-.15),(x,0,-.34+i*.09)],.015,gold)
        oval('Silk tassel',sprig,(x,0,-.36+i*.09),(.046,.05,.086),berry)
    blossom(sprig,.02,0,0,.259,pink)
    blossom(sprig,.213,-.066,.079,.119,cream)
elif look=='n4':
    coat(blue,cream)
    band(body,.302,1.082,.141,cream)
    band(body,.581,1.119,.064,sea)
    for i in range(-3,4):
        x=.217*i
        y=-.984*(1-(x/1.1)**2)**.5
        for a in (45,-45):
            oval('Snow stitch',body,(x,y,.821),(.027,.05,.088),cream,a)
        if i%2==0:
            oval('Snow stitch',body,(x,y+.003,1.058),(.054,.048,.054),cream)
    # Red wool scarf with a double stripe and fringed tail.
    tail=pivot('Scarf tail',(.39,-1.024,1.34),body)
    tail.rotation_euler.y=-.204
    oval('Scarf end',tail,(0,0,-.071),(.187,.094,.455),red)
    for h in (-.318,-.399):
        oval('Snow stripe',tail,(0,-.047,h),(.165,.049,.024),cream)
    for x in (-.105,-.034,.034,.105):
        oval('Fringe',tail,(x,0,-.511),(.029,.043,.078),red)
    band(body,1.577,1.125,.356,red)
    band(body,1.726,1.101,.18,red)
    oval('Knot',body,(.332,-.955,1.56),(.241,.154,.187),red)
    cloth(head,'Wool cap',[(1.045,.662),(1.068,.76),(1.29,.697),(1.487,.451),(1.563,.12),(1.567,0)],blue)
    band(head,1.101,.802,.203,sea)
    band(head,1.297,.698,.057,cream)
    oval('Pom pom',head,(0,0,1.59),(.183,.171,.18),cream)
    for a in (0,60,120):
        oval('Snowflake',head,(0,-.707,1.11),(.024,.03,.10),cream,a)
elif look=='n3':
    coat(orange,pine)
    band(body,.313,1.08,.14,pine)
    band(body,1.658,1.042,.218,orange)
    zipper(ink)
    for s in (-1,1):
        oval('Pack side',body,(s*.854,.321,1.05),(.4,.45,.718),pine)
        oval('Bed roll',body,(s*.88,.36,1.646),(.281,.329,.265),olive)
        line(body,[(s*.726,.23,1.829),(s*.71,-.4,1.792),(s*.526,-.839,1.411),
                   (s*.43,-.917,.909),(s*.586,-.786,.36)],.111,pine)
        oval('Buckle',body,(s*.451,-1.005,.969),(.138,.066,.087),gold)
        oval('Pocket',body,(s*.259,-.973,.63),(.157,.069,.152),orange)
    # Alpine hat with rolled brim, ribbon and Fuji badge.
    hat=pivot('Sun hat',(0,0,.075),head)
    cloth(hat,'Trail hat',[(1.005,.576),(1.01,.779),(1.17,.741),(1.456,.571),(1.473,.418),(1.465,0)],olive)
    cloth(hat,'Brim',[(1.046,.646),(.981,1.073),(1.03,1.097),(1.125,.696)],pine)
    band(hat,1.177,.757,.135,gold)
    oval('Peak badge',hat,(0,-.667,1.229),(.189,.045,.155),pine)
    line(hat,[(-.112,-.714,1.18),(0,-.716,1.29),(.112,-.714,1.18)],.028,cream)
elif look=='n2':
    coat(ink,lemon,sea)
    band(body,1.661,1.036,.14,sea)
    zipper(sea)
    for s in (-1,1):
        oval('Cylinder',body,(s*1.039,.22,1.031),(.234,.268,.731),gold)
        oval('Valve',body,(s*1.039,.22,1.73),(.115,.128,.124),stone)
        line(body,[(s*.737,-.56,1.66),(s*.491,-.873,1.293),(s*.31,-.947,.84),
                   (s*.542,-.821,.367)],.076,sea)
        fin=oval('Flipper',root,(s*.494,-.511,.126),(.424,.75,.14),gold)
        fin.rotation_euler.z=s*.17
        fin.rotation_euler.x=-.112
        oval('Fin strap',root,(s*.466,-.35,.211),(.379,.34,.097),ink)
        # Dive mask rims are open so the animated eyes and brows stay visible.
        rim=[(s*(.317+.284*cos(i*pi/8)),-.831+.08*cos(i*pi/8),.68+.193*sin(i*pi/8)) for i in range(17)]
        line(head,[(x,y+.029,z) for x,y,z in rim],.062,ink)
        line(head,[(x,y-.025,z) for x,y,z in rim],.039,lemon)
        line(head,[(s*.604,-.737,.685),(s*.801,-.354,.614),(s*.84,.032,.619)],.075,sea)
    line(head,[(-.085,-.9,.705),(0,-.904,.723),(.085,-.9,.705)],.045,lemon)
    line(head,[(-.407,-.85,.128),(-.698,-.631,.09),(-.902,-.381,.361),(-1.021,-.299,1.183)],.064,ink)
    line(head,[(-.935,-.352,.515),(-.997,-.31,.957),(-1.063,-.286,1.319)],.075,lemon)
    oval('Snorkel tip',head,(-1.064,-.287,1.329),(.094,.097,.119),orange,-10)
    oval('Regulator',head,(-.388,-.88,.109),(.137,.087,.127),sea)
    oval('Vent',head,(-.388,-.955,.109),(.084,.044,.079),ink)
elif look=='kaiwa':
    coat(red,ink)
    band(body,.289,1.06,.096,ink)
    for s in (-1,1):
        line(body,[(s*.424,-.801,1.698),(s*.261,-.934,1.39),
                   (s*.163,-.98,.951),(s*.188,-.973,.29)],.099,ink)
        for j in range(3):
            oval('Happi stitches',body,(s*(.191+j*.03),-1.045,1.078+j*.135),(.049,.041,.034),cream)
    band(body,.789,1.146,.233,ink)
    band(body,.796,1.157,.081,cream)
    oval('Sash knot',body,(0,-1.03,.79),(.138,.092,.119),cream)
    for s in (-1,1):
        oval('Sash loop',body,(s*.153,-1,.69),(.094,.075,.17),cream,-s*51)
    cloth(head,'Hachimaki',[(.986,.62),(1.0,.785),(1.075,.763),(1.18,.68),
          (1.209,.61),(1.21,.42),(1.19,.32)],cream)
    band(head,1.024,.762,.043,red)
    oval('Rising sun',head,(0,-.638,1.12),(.11,.03,.106),red)
    for a in (35,68):
        ang=radians(a)
        oval('Twisted hachimaki',head,(.673+.237*sin(ang),-.31,1.01+.272*cos(ang)),(.093,.08,.319),red,a)
    oval('Headband knot',head,(.7,-.36,1.024),(.146,.104,.137),cream)
    # Indigo waves at the hem, a nod to Osaka's waterways.
    for i in (-2,-1,1,2):
        x=(.208*abs(i)+.111)*(1 if i>0 else -1)
        crest=[(x+.111*cos(a),-.96*(1-((x+.111*cos(a))/1.09)**2)**.5,.368+.116*sin(a)) for a in (0,.78,1.57,2.36,pi)]
        line(body,crest,.021,cream)
    for x in (-.049,.049):
        oval('Octopus eyes',body,(x,-1.016,.479),(.024,.022,.03),ink)
    oval('Takoyaki pin',body,(0,-.953,.453),(.136,.059,.112),gold)
    oval('Mouth',body,(0,-1.022,.415),(.047,.018,.031),berry)

def clamp(v):return max(0,min(1,v))
def smooth(v):
    x=clamp(v)
    return x*x*(3-2*x)
# The first 24 frames are a quick answer reaction, the last 40 a full clear.
# Rotations are around the bear's centre of mass, not the camera plane.
if actions:
    scene.render.resolution_x=scene.render.resolution_y=160
    scene.cycles.samples=20
    for s in (-1,1):
        line(head,[(0,-1.017,.224),(s*.054,-1.010,.174),(s*.104,-1.003,.177),
                   (s*.147,-.991,.213)],.014,nose)
    if look=='kaiwa':
        # The uchiwa stays in Shiro's paw throughout both festival dances.
        fan=pivot('Festival fan',(.05,-.47,-.55),arms[1])
        line(fan,[(0,0,.05),(0,0,-.487)],.043,gold)
        oval('Uchiwa',fan,(0,0,-.655),(.334,.044,.36),ink)
        oval('Paper',fan,(0,-.02,-.655),(.307,.046,.334),cream)
        oval('Hi',fan,(0,-.058,-.703),(.138,.026,.141),red)
        for i in (-1,0,1):
            line(fan,[(0,-.04,-.321),(i*.122,-.059,-.501)],.012,gold)

def celebrate(frame):
    final=frame>=24
    u=(frame-24)/39 if final else frame/23
    rise=smooth((u-.05)/.21)*smooth((1-u)/.21)
    hit=sin(pi*u)**2
    beat=sin((6 if final else 4)*pi*u)*rise
    dip=math.exp(-((u-.115)/.069)**2)+.72*math.exp(-((u-.825)/.061)**2)
    pitch=yaw=tilt=lean=0
    up=0
    left=right=0
    if look=='n5':
        # Kyoto: a curtsy, then a petal-like pirouette on the clear.
        left=(130+16*beat)*rise
        right=(101-25*beat)*rise
        yaw=360*smooth((u-.17)/.57) if final else -24*beat
        lean=-13*beat
        tilt=9*beat
        up=hit*.16
        pitch=17*dip
    elif look=='n4':
        # Spring from a crouch, double hop and spread both paws.
        bounce=sin(pi*u*(2 if final else 1))**2
        left=right=154*bounce
        up=(.315 if final else .215)*bounce
        lean=8*beat
        tilt=-11*sin(2*pi*u)*rise
        yaw=29*sin(2*pi*u)*rise
        dip=1-bounce
        dip*=smooth(u*10)*smooth((1-u)*10)
    elif look=='n3':
        # A summit fist pump. Twist at the hips, then punch skyward.
        drive=rise*(.5-.5*cos((6 if final else 2)*pi*u))
        right=rise*88+86*drive
        left=(144-92*drive)*rise if final else 55*rise
        lean=-14*drive
        tilt=-9*drive+5*beat
        yaw=rise*23-47*drive
        pitch=-7*drive+9*dip
        up=.24*drive
    elif look=='n2':
        # Paddle, then tumble head over fins in three dimensions.
        left=(91+54*beat)*rise
        right=(91-54*beat)*rise
        pitch=360*smooth((u-.145)/.635) if final else -21*hit
        yaw=-20*beat
        tilt=17*sin(2*pi*u)*rise
        lean=9*beat
        up=.15*hit
    else:
        # Osaka: lead with the festival fan, then switch arms on the beat.
        left=(94-67*beat)*rise
        right=(107+48*beat)*rise
        yaw=30*beat
        tilt=14*beat
        lean=11*beat
        up=.2*abs(beat)
        fan.rotation_euler=(radians(23*(1-rise)+9),radians(-15*beat),0)
    centre=Vector((0,0,1.74))
    root.rotation_euler=tuple(map(radians,(pitch,tilt,yaw)))
    root.location=centre-root.rotation_euler.to_matrix() @ centre
    root.location.z+=up-.07*dip
    body.scale.z=1-.105*dip+.035*hit
    head.rotation_euler=(radians(-6*rise+8*dip),radians(lean),radians(-6*beat))
    # Frame the whole gesture, including the tips of the fan and flippers.
    cam.data.ortho_scale=(4.09 if look=='n4' else 3.94)+(.99 if look=='kaiwa' else .58)*rise
    if look=="kaiwa":cam.data.ortho_scale=4.90
    for s,arm,arc in zip((-1,1),arms,(left,right)):
        arm.rotation_euler=(radians(-38+24*rise),radians(s*(16-arc)),0)
    blink=max(math.exp(-((u-s)/.045)**2) for s in (.12,.82))
    for e in eyes:e.scale.z=.096*(1-.90*blink)
    for s,b in zip((-1,1),brows):
        b.rotation_euler=(0,radians(-s*(19-32*rise)),radians(22*s))
        b.location.z=(.95 if look=='n2' else .895)+.035*rise-.025*blink

for f in (map(int,frames) if frames else range(64)):
    t=2*pi*f/64
    wave=smooth((f-2)/10)*smooth((36-f)/10)
    nod=math.exp(-((f-46)/4.8)**2)
    root.rotation_euler.z=radians(8*sin(t))
    root.location.x=-.064*wave
    body.scale.z=1+.013*sin(2*t)-.058*nod
    head.rotation_euler=(radians(14*nod-3*wave),radians(-8*wave+2*sin(t)),radians(5*sin(2*t)))
    arms[1].rotation_euler=(radians(-36+20*wave-8*nod),radians(16-wave*(138+21*sin(5*t))),0)
    arms[0].rotation_euler=(radians(-36-8*nod),radians(-16+12*wave+4*sin(2*t)),0)
    blink=max(math.exp(-((f-s)/1.23)**2) for s in [10,46])
    for e in eyes:e.scale.z=.098*(1-.91*blink)
    for s,b in zip([-1,1],brows):
        b.rotation_euler=(0,radians(-s*(20-9*wave)),radians(22*s))
        b.location.z=(.951 if look=="n2" else .895)+.029*wave-.025*blink
    if actions: celebrate(f)
    # Blend neck rotation along the body to keep its surface continuous.
    for v,co in zip(mesh.vertices,verts):
        orig=Vector(co)
        moved=head.rotation_euler.to_matrix() @ (orig-head.location) + head.location
        v.co=orig.lerp(moved,smooth((co[2]-1.07)/.95))
    mesh.update()
    scene.render.filepath=os.path.join(out,'%03d.png'%f)
    bpy.ops.render.render(write_still=True)
