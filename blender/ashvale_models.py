"""Ashvale models, built in Blender (bpy 5.x) by script.

    python3 blender/ashvale_models.py samples   # render approval samples to /tmp/ashvale-samples
    python3 blender/ashvale_models.py export    # export .glb files to assets/models

Style: crisp low-poly. Organic shapes are modelled smooth (skin modifier, metaballs,
displacement) then decimated, so the facets look hand-cut rather than boxy.
Blender is Z-up with characters facing -Y; glTF export turns that into the game's Y-up, +Z forward.
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix, Euler

R = random.Random(7)
_M = {}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------- basics
def reset():
    _M.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]

_M = {}
def mat(hexc, rough=.8, metal=0., emit=None, strength=2.):
    key = (hexc, rough, metal, emit)
    if key in _M: return _M[key]
    m = bpy.data.materials.new('c' + hexc.lstrip('#'))
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = lin(hexc)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    if emit:
        bs.inputs['Emission Color'].default_value = lin(emit)
        bs.inputs['Emission Strength'].default_value = strength
    m.diffuse_color = lin(hexc)
    _M[key] = m
    return m

def link(obj, col=None):
    (col or bpy.context.scene.collection).objects.link(obj); return obj

def new_obj(name, me, col=None):
    return link(bpy.data.objects.new(name, me), col)

def apply_all(obj):
    """Bake every modifier into the mesh (works for meshes and metaballs)."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    if obj.type == 'MESH':
        obj.modifiers.clear(); obj.data = me; return obj
    o = bpy.data.objects.new(obj.name + '_m', me)
    o.matrix_world = obj.matrix_world.copy()
    for c in obj.users_collection: c.objects.link(o)
    bpy.data.objects.remove(obj)
    return o

def flat(obj):
    for p in obj.data.polygons: p.use_smooth = False
    return obj

def setmat(obj, m):
    obj.data.materials.clear(); obj.data.materials.append(m); return obj

def decimate(obj, ratio):
    if ratio < 1:
        d = obj.modifiers.new('dec', 'DECIMATE'); d.ratio = ratio
    return obj

def subsurf(obj, lv=1):
    s = obj.modifiers.new('sub', 'SUBSURF'); s.levels = lv; s.render_levels = lv; return obj

def bevel(obj, w=.01, seg=1):
    b = obj.modifiers.new('bev', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; return obj

def displace(obj, strength=.1, size=.4, kind='CLOUDS'):
    t = bpy.data.textures.new('n', kind)
    if hasattr(t, 'noise_scale'): t.noise_scale = size
    d = obj.modifiers.new('dis', 'DISPLACE'); d.texture = t; d.strength = strength; d.texture_coords = 'GLOBAL'
    return obj

def prim(kind, name='p', **kw):
    """Create a primitive mesh object without touching selection-dependent operators."""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    if kind == 'cube':
        bmesh.ops.create_cube(bm, size=1)
    elif kind == 'cyl':
        bmesh.ops.create_cone(bm, cap_ends=True, segments=kw.get('seg', 8), radius1=kw.get('r1', .5), radius2=kw.get('r2', .5), depth=kw.get('h', 1))
    elif kind == 'uv':
        bmesh.ops.create_uvsphere(bm, u_segments=kw.get('u', 12), v_segments=kw.get('v', 8), radius=kw.get('r', .5))
    elif kind == 'ico':
        bmesh.ops.create_icosphere(bm, subdivisions=kw.get('sub', 1), radius=kw.get('r', .5))
    elif kind == 'torus':
        R1, r, U, V = kw.get('R', .5), kw.get('r', .1), kw.get('u', 16), kw.get('v', 6)
        verts = []
        for i in range(U):
            a = i / U * math.tau
            ring = []
            for j in range(V):
                b = j / V * math.tau
                ring.append(bm.verts.new(((R1 + r * math.cos(b)) * math.cos(a), (R1 + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
            verts.append(ring)
        for i in range(U):
            for j in range(V):
                bm.faces.new((verts[i][j], verts[(i+1) % U][j], verts[(i+1) % U][(j+1) % V], verts[i][(j+1) % V]))
    bm.to_mesh(me); bm.free()
    return new_obj(name, me)

def place(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    o.location = loc; o.rotation_euler = rot
    o.scale = scale if hasattr(scale, '__len__') else (scale,) * 3
    return o

def part(kind, m, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None, name='p', **kw):
    o = place(prim(kind, name, **kw), loc, rot, scale); setmat(o, m); flat(o)
    if parent: o.parent = parent
    return o

def limb(a, b, r1, r2, m, seg=7, parent=None):
    a, b = Vector(a), Vector(b); d = b - a
    o = prim('cyl', 'limb', seg=seg, r1=r1, r2=r2, h=d.length)
    o.location = (a + b) / 2
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    setmat(o, m); flat(o)
    if parent: o.parent = parent
    return o

def blobs(name, balls, m, res=.03, dec=.35, parent=None):
    """Metaball cluster -> mesh -> decimate: soft organic masses (hair, beards, foliage)."""
    mb = bpy.data.metaballs.new(name); mb.resolution = res; mb.render_resolution = res; mb.threshold = .6
    for (x, y, z, r, *sc) in balls:
        e = mb.elements.new(type='ELLIPSOID' if sc else 'BALL'); e.co = (x, y, z); e.radius = r
        if sc: e.size_x, e.size_y, e.size_z = sc
    o = link(bpy.data.objects.new(name, mb))
    o = apply_all(o); setmat(o, m)
    decimate(o, dec); o = apply_all(o); flat(o)
    if parent: o.parent = parent
    return o

def join(objs, name):
    """Join several objects into one mesh (keeps materials)."""
    objs = [o for o in objs if o]
    bpy.context.view_layer.update()
    for o in objs:
        if o.modifiers: apply_all(o)
    me = bpy.data.meshes.new(name); bm = bmesh.new(); mats = []
    for o in objs:
        mw = o.matrix_world
        tmp = bmesh.new(); tmp.from_mesh(o.data); tmp.transform(mw)
        remap = []
        for mm in o.data.materials:
            if mm not in mats: mats.append(mm)
            remap.append(mats.index(mm))
        for f in tmp.faces:
            f.material_index = remap[f.material_index] if remap else 0
        tmp.to_mesh(o.data)  # write transformed copy into a scratch mesh
        bm.from_mesh(o.data); tmp.free()
    bm.to_mesh(me); bm.free()
    for mm in mats: me.materials.append(mm)
    out = new_obj(name, me)
    for o in objs: bpy.data.objects.remove(o)
    return flat(out)

# ---------------------------------------------------------------- characters
def skin_body(spec, name='body'):
    """spec: list of (pos, radius(x,y)), edges: list of index pairs. Returns a decimated organic mesh."""
    verts, radii, edges = spec
    me = bpy.data.meshes.new(name); me.from_pydata(verts, edges, []); me.update()
    o = new_obj(name, me)
    o.modifiers.new('skin', 'SKIN')
    sv = me.skin_vertices[0].data
    for i, r in enumerate(radii):
        sv[i].radius = r
    sv[0].use_root = True
    subsurf(o, 2)
    decimate(o, .32)
    return flat(apply_all(o))

def regions(obj, rules):
    """Assign a material per face by its centre: rules = [(material, test(center))...], first match wins."""
    ms = []
    for m, _ in rules:
        if m not in ms: ms.append(m)
    obj.data.materials.clear()
    for m in ms: obj.data.materials.append(m)
    for p in obj.data.polygons:
        c = p.center
        for m, test in rules:
            if test(c):
                p.material_index = ms.index(m); break
    return obj

def body_spec(robe=False):
    V = [(0, 0, .6), (0, 0, .73), (0, 0, .9), (0, 0, 1.03), (0, 0, 1.12)]
    Rr = [(.15, .11), (.13, .1), (.17, .12), (.15, .1), (.05, .05)]
    E = [(0, 1), (1, 2), (2, 3), (3, 4)]
    for s in (-1, 1):
        b = len(V)
        V += [(s*.09, 0, .58), (s*.095, 0, .33), (s*.1, .01, .09), (s*.1, -.11, .04)]
        Rr += [(.085, .085), (.062, .062), (.058, .058), (.048, .04)]
        E += [(0, b), (b, b+1), (b+1, b+2), (b+2, b+3)]
        a = len(V)
        V += [(s*.2, 0, 1.02), (s*.245, 0, .79), (s*.265, -.01, .57), (s*.27, -.015, .5)]
        Rr += [(.066, .066), (.052, .052), (.042, .042), (.05, .036)]
        E += [(3, a), (a, a+1), (a+1, a+2), (a+2, a+3)]
    return V, Rr, E

def head(skin, hair, eyes, par, hairstyle='short', beard=None, hood=None):
    H = []
    hd = part('uv', mat(skin, .7), (0, 0, 1.31), scale=(1, 1.03, 1.1), u=14, v=10, r=.155)
    decimate(hd, .55); hd = flat(apply_all(hd)); H.append(hd)
    H.append(part('uv', mat(skin, .7), (0, -.06, 1.22), scale=(1.25, 1, .75), u=10, v=6, r=.07))          # jaw
    H.append(part('ico', mat(skin, .7), (0, -.158, 1.3), scale=(.75, 1, .85), sub=1, r=.032))              # nose
    for s in (-1, 1):
        H.append(part('uv', mat('#f6f2ea', .4), (s*.055, -.132, 1.33), scale=(1, .55, 1.1), u=10, v=6, r=.03))
        H.append(part('uv', mat(eyes, .25), (s*.055, -.148, 1.328), u=8, v=6, r=.018))
        H.append(part('uv', mat('#ffffff', .1, emit='#ffffff', strength=.6), (s*.05, -.162, 1.336), u=6, v=4, r=.005))
        H.append(part('cube', mat(hair if not hood else '#d8d8d8', .9), (s*.056, -.142, 1.395), (0, s*.06, 0), (.065, .02, .016)))
        H.append(part('uv', mat(skin, .7), (s*.155, 0, 1.31), scale=(.45, .8, 1), u=8, v=6, r=.036))
    H.append(part('cube', mat('#8a4a3a', .6), (0, -.15, 1.235), scale=(.055, .01, .012)))
    if hood:
        hb = part('uv', mat(hood, .9), (0, .015, 1.33), scale=(1.18, 1.18, 1.18), u=16, v=12, r=.17)
        bm = bmesh.new(); bm.from_mesh(hb.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y < -.06 and f.calc_center_median().z > -.12], context='FACES')
        bm.to_mesh(hb.data); bm.free()
        sol = hb.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = .025; decimate(hb, .6); hb = flat(apply_all(hb)); H.append(hb)
        H.append(part('cyl', mat(hood, .9), (0, .06, 1.12), scale=(1, .75, 1), seg=12, r1=.25, r2=.13, h=.18))
    elif hairstyle == 'short':
        balls = [(0, .03, 1.39, .26, 1, 1, .7), (0, .08, 1.31, .22, 1, .85, 1.05), (.1, .04, 1.36, .17), (-.1, .04, 1.36, .17)]
        for k in range(8):
            a = -1.1 + k * .31
            balls.append((math.sin(a)*.12, -.09 + abs(math.sin(a))*.05, 1.45 - abs(math.sin(a))*.03 + R.random()*.02, .1))
        H.append(blobs('hair', balls, mat(hair, .85), dec=.3))
    if beard:
        bl = [(0, -.15, 1.2, .17, 1.05, .6, 1.2), (0, -.17, 1.09, .13, .95, .55, 1.25), (0, -.16, .99, .09), (-.07, -.15, 1.24, .1, .9, .6, .8), (.07, -.15, 1.24, .1, .9, .6, .8)]
        bl += [(-.055, -.175, 1.255, .065, 1.5, .7, .5), (.055, -.175, 1.255, .065, 1.5, .7, .5)]
        H.append(blobs('beard', bl, mat(beard, .9), dec=.35))
    return H

def axe(tier='#b07840'):
    parts = [limb((0, 0, -.32), (0, 0, .38), .026, .02, mat('#7a5430', .85)),
             part('cyl', mat('#3a2616', .9), (0, 0, -.26), seg=8, r1=.03, r2=.03, h=.13)]
    me = bpy.data.meshes.new('blade'); bm = bmesh.new()
    pts = [(0, .05), (.06, .065), (.13, .1), (.18, .05), (.19, 0), (.18, -.05), (.13, -.1), (.06, -.065), (0, -.05)]
    vs = [bm.verts.new((x, 0, .3 + z)) for x, z in pts]; bm.faces.new(vs)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.024)
    bm.to_mesh(me); bm.free()
    bl = new_obj('blade', me); bl.location = (0, .012, 0); setmat(bl, mat(tier, .35, .6)); parts.append(flat(bl))
    parts.append(part('cube', mat('#5a4a3a', .6, .3), (0, 0, .3), scale=(.05, .07, .08)))
    return join(parts, 'axe')

def adventurer():
    V, Rr, E = body_spec()
    b = skin_body((V, Rr, E), 'adventurer_body')
    SH, TR, BT, GL, SK = mat('#ece0c4', .85), mat('#5a4a3a', .9), mat('#4a2e18', .7), mat('#7a5030', .75), mat('#f0c49a', .7)
    regions(b, [(BT, lambda c: c.z < .2), (TR, lambda c: c.z < .66 and abs(c.x) < .2),
                (GL, lambda c: abs(c.x) > .18 and c.z < .68), (SK, lambda c: c.z > 1.08), (SH, lambda c: True)])
    P = [b]
    # boot cuffs and soles
    for s in (-1, 1):
        P.append(part('cyl', mat('#5e3a20', .7), (s*.1, .0, .2), seg=10, r1=.072, r2=.072, h=.045))
        P.append(part('cube', mat('#2a1c12', .9), (s*.1, -.04, .015), scale=(.13, .27, .03)))
    # vest: a shell taken from the torso surface, pushed out and opened at the front
    v = b.copy(); v.data = b.data.copy(); link(v); bm = bmesh.new(); bm.from_mesh(v.data)
    kill = [f for f in bm.faces if not (.66 < f.calc_center_median().z < 1.05 and abs(f.calc_center_median().x) < .185) or (f.calc_center_median().y < -.02 and abs(f.calc_center_median().x) < .055)]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    for vv in bm.verts: vv.co += vv.normal * .014
    bm.to_mesh(v.data); bm.free(); setmat(v, mat('#2f5a9a', .75)); s_ = v.modifiers.new('sol', 'SOLIDIFY'); s_.thickness = .016; P.append(flat(apply_all(v)))
    # belt, buckle, pouch, satchel strap, satchel, scarf
    P.append(part('torus', mat('#3a2616', .8), (0, 0, .7), scale=(1, .74, 1), R=.168, r=.03, u=20, v=4))
    P.append(part('cube', mat('#d8a830', .35, .7), (0, -.127, .7), scale=(.06, .015, .05)))
    P.append(part('cube', mat('#7a5030', .8), (.14, -.07, .64), (0, 0, .5), (.08, .05, .09)))
    P.append(limb((-.17, -.12, 1.02), (.15, -.12, .68), .014, .014, mat('#5a3a1e', .8), seg=4))
    P.append(part('cube', mat('#7a5030', .8), (.19, .03, .62), (0, 0, -.4), (.07, .17, .15)))
    P.append(part('cube', mat('#6a4426', .8), (.2, .03, .69), (0, 0, -.4), (.075, .175, .05)))
    P.append(part('torus', mat('#b8342a', .85), (0, -.005, 1.09), R=.075, r=.032, u=14, v=5))
    P.append(part('cube', mat('#b8342a', .85), (.05, -.09, 1.0), (.15, 0, .25), (.06, .025, .17)))
    # sleeve cuffs
    for s in (-1, 1):
        P.append(part('torus', mat('#5e3a20', .75), (s*.258, -.006, .66), (0, math.radians(-s*5), 0), R=.048, r=.018, u=12, v=4))
    P += head('#f0c49a', '#7a4422', '#3a5a7a', None, 'short')
    a = axe(); a.location = (.275, -.05, .72); a.rotation_euler = (math.radians(22), 0, 0); P.append(a)
    return join(P, 'adventurer')

def fennick():
    V, Rr, E = body_spec()
    b = skin_body((V, Rr, E), 'fennick_body')
    RB, SK = mat('#5a4a8a', .9), mat('#e8b890', .7)
    regions(b, [(SK, lambda c: c.z > 1.08 or (abs(c.x) > .2 and c.z < .56)), (RB, lambda c: True)])
    P = [b]
    # robe: lathe a profile with the screw modifier
    me = bpy.data.meshes.new('robe'); prof = [(.29, 0, .0), (.27, 0, .18), (.22, 0, .45), (.19, 0, .62), (.2, 0, .8), (.21, 0, .95), (.16, 0, 1.06), (.07, 0, 1.11)]
    me.from_pydata(prof, [(i, i+1) for i in range(len(prof)-1)], []); robe = new_obj('robe', me)
    sc = robe.modifiers.new('scr', 'SCREW'); sc.steps = 18; sc.render_steps = 18; sc.use_normal_calculate = True
    robe.modifiers.new('sol', 'SOLIDIFY').thickness = .015
    robe.scale = (1, .8, 1); setmat(robe, RB); robe = flat(apply_all(robe)); P.append(robe)
    P.append(part('torus', mat('#3e3266', .9), (0, 0, .03), scale=(1, .8, 1), R=.285, r=.025, u=20, v=4))
    # wide sleeves, sash, rope belt
    for s in (-1, 1):
        P.append(limb((s*.21, 0, 1.0), (s*.255, -.01, .62), .07, .1, RB, seg=10))
        P.append(part('torus', mat('#3e3266', .9), (s*.255, -.01, .62), R=.1, r=.018, u=12, v=4))
    P.append(part('torus', mat('#c8a040', .7), (0, 0, .73), scale=(1, .76, 1), R=.18, r=.022, u=18, v=4))
    P.append(limb((-.16, -.14, 1.04), (.17, -.15, .74), .022, .022, mat('#c8a040', .7), seg=6))
    P.append(limb((.1, -.16, .73), (.13, -.18, .52), .02, .016, mat('#c8a040', .7), seg=6))
    P.append(part('ico', mat('#c8a040', .7), (.13, -.18, .5), sub=1, r=.03))
    P += head('#e8b890', '#dadada', '#3a4a6a', None, beard='#ececec', hood='#3e3266')
    # staff with a glowing crystal
    st = [limb((-.3, -.06, -.05), (-.3, -.06, 1.62), .022, .028, mat('#6a4a2a', .85)),
          part('torus', mat('#b08a3a', .35, .7), (-.3, -.06, 1.52), R=.045, r=.012, u=12, v=4),
          part('ico', mat('#7fe0ff', .1, emit='#3ac8f0', strength=3), (-.3, -.06, 1.62), scale=(1, 1, 1.7), sub=0, r=.06)]
    P += st
    return join(P, 'fennick')

# ---------------------------------------------------------------- nature
LEAF = {'tree': ('#4a8a30', '#5fa040'), 'oak': ('#4f6e22', '#62832c'), 'pine': ('#2f6a32', '#3a7a3a'), 'bush': ('#4c7f30', '#5a9038')}

def canopy(name, centres, kind):
    """Leafy masses: metaball clusters, gently displaced, then decimated."""
    balls = []
    for (x, y, z, r) in centres:
        balls.append((x, y, z, r))
        for k in range(4):
            a = R.random() * math.tau; e = R.random() * .6
            balls.append((x + math.cos(a)*r*.6, y + math.sin(a)*r*.6, z + (e - .2)*r*.6, r*.55))
    o = blobs(name, balls, mat(LEAF[kind][0], .9), res=.06, dec=.22)
    # two-tone: top faces lighter
    o.data.materials.append(mat(LEAF[kind][1], .9))
    for p in o.data.polygons:
        if p.normal.z > .45 and R.random() < .8: p.material_index = 1
    return o

def trunk(name, pts, radii, branches=(), roots=4, bark='#6b4423'):
    V, Rr, E = [], [], []
    for p, r in zip(pts, radii):
        V.append(p); Rr.append((r, r))
    E = [(i, i+1) for i in range(len(pts)-1)]
    for (fi, tip, r) in branches:
        V.append(tip); Rr.append((r, r)); E.append((fi, len(V)-1))
    for k in range(roots):
        a = k / roots * math.tau + R.random()*.5
        V.append((math.cos(a)*radii[0]*2.3, math.sin(a)*radii[0]*2.3, -.03)); Rr.append((radii[0]*.35,)*2); E.append((0, len(V)-1))
    me = bpy.data.meshes.new(name); me.from_pydata(V, E, []); o = new_obj(name, me)
    o.modifiers.new('skin', 'SKIN'); sv = me.skin_vertices[0].data
    for i, r in enumerate(Rr): sv[i].radius = r
    sv[0].use_root = True
    subsurf(o, 1); decimate(o, .5); o = flat(apply_all(o)); setmat(o, mat(bark, .95))
    return o

def tree(kind='tree'):
    if kind == 'pine':
        P = [trunk('pt', [(0, 0, 0), (0, 0, .9)], [.16, .1], roots=5, bark='#5a3c22')]
        for i, (r, h, z) in enumerate([(1.0, 1.1, .85), (.82, 1.0, 1.4), (.6, .9, 1.9), (.38, .75, 2.35)]):
            c = part('cyl', mat(LEAF['pine'][i % 2], .9), (0, 0, z + h/2), seg=9, r1=r, r2=0.0, h=h)
            displace(c, .07, .3); bpy.context.view_layer.update(); P.append(flat(apply_all(c)))
        return join(P, 'pine')
    if kind == 'oak':
        pts = [(0, 0, 0), (.05, 0, .5), (-.02, .03, 1.0), (0, 0, 1.3)]
        br = [(2, (.75, .1, 1.55), .06), (2, (-.6, .4, 1.5), .06), (3, (.1, -.65, 1.6), .055), (3, (-.3, -.4, 1.75), .05)]
        t = trunk('ot', pts, [.27, .2, .16, .12], br, roots=5, bark='#5a3a1c')
        c = canopy('oc', [(0, 0, 1.95, .55), (.75, .1, 1.75, .42), (-.6, .4, 1.7, .42), (.1, -.65, 1.8, .4), (-.3, -.35, 2.1, .38), (.2, .3, 2.25, .4)], 'oak')
        return join([t, c], 'oak')
    pts = [(0, 0, 0), (.03, 0, .55), (-.02, .02, 1.05), (0, 0, 1.35)]
    br = [(2, (.5, .1, 1.45), .045), (2, (-.4, .3, 1.42), .045), (3, (.05, -.45, 1.55), .04)]
    t = trunk('tt', pts, [.17, .13, .1, .07], br, roots=4)
    c = canopy('tc', [(0, 0, 1.75, .46), (.45, .1, 1.55, .34), (-.38, .28, 1.55, .34), (.05, -.42, 1.62, .32), (0, .05, 2.08, .32)], 'tree')
    return join([t, c], 'tree')

def bush(berries=True):
    c = canopy('bu', [(0, 0, .25, .28), (.25, .08, .2, .2), (-.22, -.05, .18, .2)], 'bush')
    P = [c]
    if berries:
        for k in range(12):
            a = R.random() * math.tau; P.append(part('uv', mat('#c8243a', .4), (math.cos(a)*.32, math.sin(a)*.25, .15 + R.random()*.3), u=6, v=4, r=.025))
    return join(P, 'bush')

ORE = {'copper': ('#d8773a', .45, .35), 'tin': ('#d8dcd4', .3, .6), 'iron': ('#9a4a30', .55, .3), 'coal': ('#1c1c1e', .95, 0)}
def rock(kind='copper'):
    P = []
    for (x, y, z, sx, sy, sz) in [(0, 0, .22, .5, .44, .34), (.32, .2, .14, .27, .24, .21), (-.3, .2, .1, .2, .18, .14), (-.1, -.32, .12, .23, .2, .16)]:
        r = part('ico', mat('#847e74', .9), (x, y, z), scale=(sx, sy, sz), sub=3, r=1)
        displace(r, .22, .5); decimate(r, .14); r = flat(apply_all(r))
        r.data.materials.append(mat('#6f8a4a', .95)); r.data.materials.append(mat('#6a655c', .9))
        for p in r.data.polygons:
            if p.normal.z > .75 and R.random() < .55: p.material_index = 1
            elif p.normal.z < -.2: p.material_index = 2
        P.append(r)
    c, rough, metal = ORE[kind]
    for k in range(11):
        a = k * .6 + R.random()*.3; z = .1 + R.random()*.3; rr = (.52 - z*.4)
        if kind == 'coal':
            o = part('ico', mat(c, rough), (math.cos(a)*rr, math.sin(a)*rr*.9, z), scale=(.08, .07, .06), sub=1, r=1); decimate(o, .5); o = flat(apply_all(o))
        else:
            o = part('ico', mat(c, rough, metal), (math.cos(a)*rr, math.sin(a)*rr*.9, z), (R.random()-.5, R.random()-.5, a), (.06, .06, .13), sub=0, r=1)
        P.append(o)
    return join(P, 'rock_' + kind)

# ---------------------------------------------------------------- village
def cottage():
    P = []; WOOD, WALL, ST, ROOF = mat('#5a3a1e', .85), mat('#ece2c8', .9), mat('#8e887c', .9), mat('#a44a32', .75)
    base = part('cube', ST, (0, 0, .08), scale=(2.1, 2.1, .16)); P.append(base)
    for k in range(30):
        side = k % 4; t = (k // 4) / 7 * 2 - 1 + .14
        x = t if side < 2 else (-1.06 if side == 2 else 1.06); y = (1.06 if side else -1.06) if side < 2 else t
        s = part('ico', mat('#8e887c' if k % 3 else '#7a756a', .9), (x, y, .17), (0, 0, R.random()*6), (.14, .12, .1), sub=1, r=1); P.append(s)
    w = part('cube', WALL, (0, 0, .82), scale=(1.92, 1.92, 1.25)); P.append(w)
    for x, y in [(-.96, -.96), (.96, -.96), (-.96, .96), (.96, .96)]: P.append(part('cube', WOOD, (x, y, .82), scale=(.11, .11, 1.3)))
    for y in (-.975, .975):
        for z, h in [(1.44, .09), (.84, .07), (.2, .08)]: P.append(part('cube', WOOD, (0, y, z), scale=(2.02, .06, h)))
    for x in (-.975, .975):
        for z, h in [(1.44, .09), (.84, .07)]: P.append(part('cube', WOOD, (x, 0, z), scale=(.06, 2.02, h)))
    for s in (-1, 1):
        P.append(part('cube', WOOD, (s*.7, -.99, 1.14), (0, s*.55, 0), (.05, .05, .72)))
    # gable walls
    for y in (-.96, .96):
        me = bpy.data.meshes.new('gab'); me.from_pydata([(-1, y, 1.48), (1, y, 1.48), (0, y, 2.43)], [], [(0, 1, 2)]); g = new_obj('gab', me)
        g.modifiers.new('sol', 'SOLIDIFY').thickness = .04; setmat(g, WALL); P.append(flat(apply_all(g)))
    # shingled roof: rows of thick slats, alternating shade
    ang = math.atan2(1.14, 1.2); L = math.hypot(1.2, 1.14) / 6 + .06
    for s in (-1, 1):
        for r in range(6):
            t = (r + .5) / 6
            m = ROOF if r % 2 else mat('#8e3e2a', .75)
            for q in range(8):
                P.append(part('cube', m, (s*t*1.2, -1.23 + q*.31 + (r % 2)*.08, 2.43 - t*1.14 + .05 + r*.006), (0, s*ang, 0), (L, .3, .07)))
    P.append(part('cyl', mat('#7a3a28', .8), (0, 0, 2.48), (math.pi/2, 0, 0), seg=8, r1=.07, r2=.07, h=2.6))
    # chimney of stacked stones
    for k in range(7):
        P.append(part('cube', mat('#7d776c' if k % 2 else '#8a847a', .95), (.55, .4, 1.85 + k*.16), (0, 0, R.random()*.1), (.36, .36, .16)))
    P.append(part('cube', mat('#5a554e', .9), (.55, .4, 2.98), scale=(.42, .42, .08)))
    # plank door with hinges and knob, step
    P.append(part('cube', mat('#3a2412', .9), (0, -.975, .6), scale=(.56, .04, .86)))
    for k in range(4): P.append(part('cube', mat('#5e3a1c' if k % 2 else '#6a4422', .85), (-.165 + k*.11, -.99, .57), scale=(.11, .045, .76)))
    for z in (.35, .8): P.append(part('cube', mat('#2e2e30', .4, .7), (0, -1.01, z), scale=(.4, .03, .035)))
    P.append(part('uv', mat('#d8a830', .3, .8), (.14, -1.02, .58), u=8, v=6, r=.025))
    P.append(part('cube', ST, (0, -1.12, .07), scale=(.7, .25, .06)))
    # windows: glass, frame, mullions, shutters, flower box
    for (x, y, rz) in [(.62, -.975, 0), (-.62, -.975, 0), (.975, -.3, math.pi/2), (-.975, .3, -math.pi/2)]:
        M = Matrix.Translation((x, y, 1.02)) @ Matrix.Rotation(rz, 4, 'Z')
        def wp(loc, sc, m, rot=(0, 0, 0)):
            o = part('cube', m); o.matrix_world = M @ Matrix.LocRotScale(Vector(loc), Euler(rot), Vector(sc)); return o
        P += [wp((0, 0, 0), (.36, .03, .34), mat('#ffe7a8', .2, emit='#e8b860', strength=1.2)),
              wp((0, -.01, .18), (.42, .05, .04), WOOD), wp((0, -.01, -.18), (.42, .05, .04), WOOD),
              wp((.19, -.01, 0), (.04, .05, .38), WOOD), wp((-.19, -.01, 0), (.04, .05, .38), WOOD),
              wp((0, -.015, 0), (.025, .04, .34), WOOD), wp((0, -.015, 0), (.36, .04, .025), WOOD),
              wp((-.3, -.02, 0), (.16, .03, .38), mat('#3f6a3a', .8), (0, 0, -.25)), wp((.3, -.02, 0), (.16, .03, .38), mat('#3f6a3a', .8), (0, 0, .25)),
              wp((0, -.06, -.24), (.44, .12, .09), mat('#6a4520', .85)), wp((0, -.07, -.19), (.4, .08, .05), mat('#4a7a2a', .9))]
        for k in range(5):
            f = part('uv', mat(['#f06a8a', '#ffe04a', '#ffffff', '#b07af0', '#ff8a3a'][k], .6), u=6, v=4, r=.032); f.matrix_world = M @ Matrix.Translation((-.16 + k*.08, -.08, -.16)); P.append(f)
    # lantern
    P += [part('cube', mat('#2e2e30', .4, .6), (.42, -1.06, 1.3), scale=(.05, .18, .05)),
          part('cube', mat('#ffd27a', .3, emit='#ffb040', strength=3), (.42, -1.15, 1.2), scale=(.12, .12, .16)),
          part('cyl', mat('#2e2e30', .4, .6), (.42, -1.15, 1.32), (0, 0, math.pi/4), seg=4, r1=.1, r2=0, h=.08)]
    return join(P, 'cottage')

def grass_blade():
    me = bpy.data.meshes.new('blade'); bm = bmesh.new()
    for k in range(5):
        a = k / 5 * math.tau + R.random(); h = .18 + R.random()*.14; lean = .05
        b0 = bm.verts.new((math.cos(a)*.03 - .012, math.sin(a)*.03, 0)); b1 = bm.verts.new((math.cos(a)*.03 + .012, math.sin(a)*.03, 0))
        tp = bm.verts.new((math.cos(a)*(.03 + lean), math.sin(a)*(.03 + lean), h)); bm.faces.new((b0, b1, tp))
    bm.to_mesh(me); bm.free(); return me

# ---------------------------------------------------------------- scenes
def lights(strength=4.0):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = lin('#a9d2f2'); bg.inputs[1].default_value = 1.05
    s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.data.energy = strength; s.data.angle = math.radians(4)
    s.data.color = (1, .93, .82); s.rotation_euler = (math.radians(48), math.radians(8), math.radians(35)); link(s)
    f = bpy.data.objects.new('fill', bpy.data.lights.new('fill', 'SUN')); f.data.energy = .8; f.data.color = (.75, .85, 1); f.rotation_euler = (math.radians(60), 0, math.radians(-150)); link(f)

def camera(loc, look, lens=50):
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); c.data.lens = lens; link(c); c.location = loc
    d = Vector(look) - Vector(loc); c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = c

def plinth(r=3, col='#8dbb5a'):
    g = part('cyl', mat(col, .95), (0, 0, -.09), seg=64, r1=r, r2=r*1.01, h=.18)
    for p in g.data.polygons: p.use_smooth = True
    s = part('cyl', mat('#7a5a3a', .95), (0, 0, -.43), seg=64, r1=r*1.01, r2=r*.95, h=.5)
    return g

def grass(r, n, avoid=None):
    me = grass_blade(); cols = [mat('#5f9a3a', .9), mat('#6aa844', .9), mat('#548a32', .9)]
    for k in range(n):
        a = R.random()*math.tau; d = math.sqrt(R.random())*r; x, y = math.cos(a)*d, math.sin(a)*d
        if avoid and any(math.hypot(x-ax, y-ay) < ar for ax, ay, ar in avoid): continue
        o = new_obj('g', me); o.location = (x, y, 0); o.rotation_euler = (0, 0, R.random()*6); o.scale = (1,)*3 if R.random() < .7 else (1.3,)*3
        o.material_slots and None
        if not me.materials: me.materials.append(cols[0])

def flowers(r, n, avoid=None):
    for k in range(n):
        a = R.random()*math.tau; d = math.sqrt(R.random())*r; x, y = math.cos(a)*d, math.sin(a)*d
        if avoid and any(math.hypot(x-ax, y-ay) < ar for ax, ay, ar in avoid): continue
        c = ['#f06a8a', '#ffe04a', '#ffffff', '#b07af0'][k % 4]
        limb((x, y, 0), (x, y, .16), .006, .005, mat('#4a7a2a', .9), seg=4)
        for q in range(5):
            b = q / 5 * math.tau; part('uv', mat(c, .6), (x + math.cos(b)*.022, y + math.sin(b)*.022, .165), scale=(1, 1, .45), u=6, v=4, r=.02)
        part('uv', mat('#ffd23a', .5), (x, y, .175), u=6, v=4, r=.014)

def render(path, w=1400, h=950, samples=48):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples
    try: s.cycles.use_denoising = True
    except Exception: pass
    s.render.resolution_x, s.render.resolution_y = w, h; s.render.film_transparent = False
    try: s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Punchy'
    except Exception:
        try: s.view_settings.view_transform = 'Filmic'
        except Exception: pass
    s.render.filepath = path; bpy.ops.render.render(write_still=True); print('rendered', path, flush=True)

def sample_characters(out):
    reset(); lights(); plinth(2.4); grass(2.3, 140); flowers(2.2, 10)
    a1 = adventurer(); a1.location = (-1.25, 0, 0); a1.rotation_euler = (0, 0, math.radians(-15))
    a2 = adventurer(); a2.location = (0, .1, 0); a2.rotation_euler = (0, 0, math.radians(-55))
    a3 = adventurer(); a3.location = (1.25, 0, 0); a3.rotation_euler = (0, 0, math.radians(180))
    camera((0, -5.6, 1.35), (0, 0, .78), 50); render(out + '/sample-1-adventurer.png')
    reset(); lights(); plinth(2.4); grass(2.3, 140); flowers(2.2, 10)
    f1 = fennick(); f1.location = (-.7, 0, 0); f1.rotation_euler = (0, 0, math.radians(-10))
    f2 = fennick(); f2.location = (.75, .1, 0); f2.rotation_euler = (0, 0, math.radians(-60))
    camera((0, -4.8, 1.4), (0, 0, .85), 50); render(out + '/sample-2-old-fennick.png')

def sample_environment(out):
    reset(); lights(4.4)
    plinth(5.6)
    pond = part('cyl', mat('#3f86c0', .08, .0), (2.2, 1.3, .012), seg=40, r1=1.5, r2=1.5, h=.03)
    part('cyl', mat('#d8c68e', .95), (2.2, 1.3, .003), seg=40, r1=1.85, r2=1.85, h=.012)
    for k in range(5): part('cyl', mat('#4a8a3a', .7), (2.2 + (R.random()-.5)*1.8, 1.3 + (R.random()-.5)*1.6, .035), seg=10, r1=.18, r2=.18, h=.012)
    for k in range(16):
        a = k / 16 * math.tau
        if k % 3 == 0: continue
        for q in range(5):
            x, y = 2.2 + math.cos(a)*1.62 + (R.random()-.5)*.15, 1.3 + math.sin(a)*1.62 + (R.random()-.5)*.15
            limb((x, y, 0), (x + (R.random()-.5)*.08, y, .5 + R.random()*.35), .012, .006, mat('#6a8a3a', .9), seg=4)
    path = part('cube', mat('#9a7c56', .95), (-.3, .3, .006), (0, 0, .45), (1.0, 11, .012))
    c = cottage(); c.location = (-2.3, 1.9, 0); c.rotation_euler = (0, 0, math.radians(-25))
    for kind, loc, rz in [('tree', (1.0, 2.6, 0), .3), ('oak', (3.4, -.3, 0), 1), ('tree', (-4.2, -.6, 0), 2), ('pine', (-.9, 4.2, 0), 0), ('oak', (-3.3, -2.9, 0), 2.5)]:
        t = tree(kind); t.location = loc; t.rotation_euler = (0, 0, rz)
    r1 = rock('copper'); r1.location = (-1.5, -1.8, 0); r2 = rock('tin'); r2.location = (-.2, -2.8, 0); r2.rotation_euler = (0, 0, 2)
    b = bush(); b.location = (4.1, 1.6, 0)
    p = adventurer(); p.location = (.55, 1.85, 0); p.rotation_euler = (0, 0, math.radians(200))
    grass(5.4, 900, avoid=[(2.2, 1.3, 1.9), (-2.3, 1.9, 1.5)]); flowers(5.2, 30, avoid=[(2.2, 1.3, 1.9), (-2.3, 1.9, 1.5)])
    camera((7.6, -8.6, 7.6), (0, .2, .4), 35); render(out + '/sample-3-environment.png', 1400, 1000, 40)
    # close-up on resources
    camera((-.6, -5.2, 1.4), (-.9, -2.2, .5), 50); render(out + '/sample-4-resources.png', 1400, 950, 40)

def export(dirpath):
    os.makedirs(dirpath, exist_ok=True)
    for name, fn in [('adventurer', adventurer), ('fennick', fennick), ('tree', lambda: tree('tree')), ('oak', lambda: tree('oak')), ('pine', lambda: tree('pine')),
                     ('rock_copper', lambda: rock('copper')), ('rock_tin', lambda: rock('tin')), ('rock_iron', lambda: rock('iron')), ('rock_coal', lambda: rock('coal')),
                     ('bush', bush), ('cottage', cottage)]:
        reset(); o = fn()
        for x in bpy.context.scene.objects: x.select_set(x == o)
        bpy.context.view_layer.objects.active = o
        bpy.ops.export_scene.gltf(filepath=os.path.join(dirpath, name + '.glb'), export_format='GLB', use_selection=True, export_apply=True)
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        print('exported', name, tris, 'tris', flush=True)

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'samples'
    out = '/tmp/ashvale-samples'; os.makedirs(out, exist_ok=True)
    if what in ('samples', 'chars'): sample_characters(out)
    if what in ('samples', 'env'): sample_environment(out)
    if what == 'export': export(os.path.join(ROOT, 'assets', 'models'))
    if what == 'test':
        reset(); o = adventurer(); print('adventurer tris', sum(len(p.vertices)-2 for p in o.data.polygons))
        reset(); o = fennick(); print('fennick tris', sum(len(p.vertices)-2 for p in o.data.polygons))
        reset(); [print(k, sum(len(p.vertices)-2 for p in tree(k).data.polygons)) for k in ('tree', 'oak', 'pine')]
        reset(); print('rock', sum(len(p.vertices)-2 for p in rock('copper').data.polygons))
        reset(); print('cottage', sum(len(p.vertices)-2 for p in cottage().data.polygons))
