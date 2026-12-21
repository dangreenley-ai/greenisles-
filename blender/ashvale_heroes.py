"""Ashvale characters v4: grown-up low-poly figures that match the old-school environment.

    python3 blender/ashvale_heroes.py chars|scene|samples|test

Adult proportions (~7 heads tall), sculpted then decimated so faces, hands and clothes are faceted,
muted earthy palette, per-face colours with light jitter (same material as the environment).
"""
import bpy, bmesh, math, random, sys, os, colorsys
from mathutils import Vector, Matrix, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ashvale_classic as C
from ashvale_classic import Part, T, hexrgb, srgb2lin, vc_material, camera, at, reset

R = random.Random(21)

# ---------------------------------------------------------------- mesh helpers
def mesh_obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

def apply_all(o):
    dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    if o.type == 'MESH': o.modifiers.clear(); o.data = me; return o
    n = bpy.data.objects.new(o.name + '_m', me); bpy.context.scene.collection.objects.link(n); bpy.data.objects.remove(o); return n

def decim(o, ratio):
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; return apply_all(o)

class Sculpt:
    """An organic mesh whose faces are coloured by a function of the face centre."""
    def __init__(self, obj, colfn, jit=.05):
        self.obj, self.colfn, self.jit = obj, colfn, jit

def build(name, items):
    """Merge classic Parts and Sculpts into one vertex-coloured mesh."""
    bm = bmesh.new(); cols = []
    def add_face(verts, col, jit):
        try: f = bm.faces.new(verts)
        except ValueError: return
        h, l, s = colorsys.rgb_to_hls(*hexrgb(col)); l = max(0, min(1, l + R.uniform(-jit, jit) * (.6 + l)))
        cols.append((f, colorsys.hls_to_rgb(h, l, s)))
    for it in items:
        if isinstance(it, Sculpt):
            o = it.obj; me = o.data; mw = o.matrix_world
            vm = [bm.verts.new(mw @ v.co) for v in me.vertices]
            for p in me.polygons: add_face([vm[i] for i in p.vertices], it.colfn(mw @ p.center), it.jit)
            bpy.data.objects.remove(o)
        else:
            sub = bmesh.new(); it.build(sub); sub.transform(it.mw); m = {v: bm.verts.new(v.co) for v in sub.verts}
            for f in sub.faces: add_face([m[v] for v in f.verts], it.col, it.jit)
            sub.free()
    bm.faces.index_update(); fc = {f.index: c for f, c in cols}
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        c = fc.get(p.index, (1, 0, 1)); p.use_smooth = False
        for li in p.loop_indices: ca.data[li].color = (srgb2lin(c[0]), srgb2lin(c[1]), srgb2lin(c[2]), 1)
    me.materials.append(vc_material()); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

# ---------------------------------------------------------------- body
def body_spec(H=1.6, robe=False, female=False):
    k = H / 1.75; hip = .16 if not female else .17; chest = .165 if not female else .15; sh = .2 if not female else .18
    V = [(0, 0, .98), (0, .005, 1.08), (0, 0, 1.2), (0, -.005, 1.34), (0, 0, 1.44), (0, .01, 1.53)]
    Rr = [(hip, .11), (.14, .095), (.15, .1), (chest, .11), (.13, .09), (.05, .05)]
    E = [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5)]
    for s in (-1, 1):
        b = len(V)
        V += [(s*.095, 0, .95), (s*.1, -.005, .72), (s*.105, 0, .5), (s*.105, .01, .27), (s*.11, .015, .075), (s*.11, -.12, .055)]
        Rr += [(.09, .09), (.076, .076), (.056, .056), (.06, .062), (.048, .05), (.05, .04)]
        E += [(0, b), (b, b+1), (b+1, b+2), (b+2, b+3), (b+3, b+4), (b+4, b+5)]
        a = len(V)
        V += [(s*sh, 0, 1.43), (s*(sh+.025), .0, 1.3), (s*(sh+.055), .0, 1.12), (s*(sh+.075), -.01, .92), (s*(sh+.085), -.02, .83), (s*(sh+.09), -.035, .74)]
        Rr += [(.058, .058), (.054, .052), (.042, .042), (.036, .033), (.034, .028), (.042, .022)]
        E += [(4, a), (a, a+1), (a+1, a+2), (a+2, a+3), (a+3, a+4), (a+4, a+5)]
    V = [(x*k, y*k, z*k) for x, y, z in V]; Rr = [(a*k, b*k) for a, b in Rr]
    me = bpy.data.meshes.new('body'); me.from_pydata(V, E, []); o = bpy.data.objects.new('body', me); bpy.context.scene.collection.objects.link(o)
    o.modifiers.new('skin', 'SKIN'); sv = me.skin_vertices[0].data
    for i, r in enumerate(Rr): sv[i].radius = r
    sv[0].use_root = True
    s = o.modifiers.new('sub', 'SUBSURF'); s.levels = 1
    o = apply_all(o); o = decim(o, .55)
    for v in o.data.vertices:  # flat soles that sit on the ground
        if v.co.z < .035 * k: v.co.z = 0.0
    return o, k

def head(k, HZ):
    """Low-poly sculpted head: narrow jaw, brow ridge, nose, eye sockets, back of skull."""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=11, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        taper = 1 - max(0, -z) * .34; x *= taper; y *= (1 - max(0, -z) * .12)
        if z < -.55: y -= (z + .55) * .15
        if y < -.6 and .1 < z < .4: y -= .06
        if y < -.55 and -.1 < z < .25 and .15 < abs(x) < .65: y += .08
        if y < -.75 and abs(x) < .2 and -.5 < z < .15: y -= .16
        if y > .3 and z > -.2: y += .08
        v.co = (x * .08 * k / .914, y * .1 * k / .914, z * .118 * k / .914)
    bm.transform(Matrix.Translation((0, 0, HZ)))
    return mesh_obj('head', bm)

def shell(src_bm_fn, name):
    bm = bmesh.new(); src_bm_fn(bm); return mesh_obj(name, bm)

def blob_mesh(name, balls, res=.02, dec=.3):
    mb = bpy.data.metaballs.new(name); mb.resolution = res; mb.render_resolution = res; mb.threshold = .55
    for (x, y, z, r, *sc) in balls:
        e = mb.elements.new(type='ELLIPSOID' if sc else 'BALL'); e.co = (x, y, z); e.radius = r
        if sc: e.size_x, e.size_y, e.size_z = sc
    o = bpy.data.objects.new(name, mb); bpy.context.scene.collection.objects.link(o)
    return decim(apply_all(o), dec)

def lathe(name, prof, steps=12, sy=.8, dec=None):
    me = bpy.data.meshes.new(name); me.from_pydata([(r, 0, z) for r, z in prof], [(i, i+1) for i in range(len(prof)-1)], []); o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o); sc = o.modifiers.new('s', 'SCREW'); sc.steps = steps; sc.render_steps = steps
    o.modifiers.new('sol', 'SOLIDIFY').thickness = .012; o = apply_all(o)
    o.data.transform(Matrix.Diagonal((1, sy, 1, 1))); o.scale = (1, 1, 1)
    return decim(o, dec) if dec else o

def offset_shell(src, keep, off, name, thick=.012, dec=None):
    """Clothing layer: copy faces of the body that pass keep(center), push them out, give them thickness."""
    bm = bmesh.new(); bm.from_mesh(src.data); bm.transform(src.matrix_world)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    for v in bm.verts: v.co += v.normal * off
    o = mesh_obj(name, bm); s = o.modifiers.new('sol', 'SOLIDIFY'); s.thickness = thick; o = apply_all(o)
    return decim(o, dec) if dec else o

# ---------------------------------------------------------------- characters
def _seg(items, bone):
    """Tag parts added since the previous call with the bone they follow (None = nearest bone)."""
    st = _seg.__dict__.setdefault('last', [0, None]); start, cur = st
    for it in items[start:]:
        if not hasattr(it, 'bone'): it.bone = cur
    st[0], st[1] = len(items), bone

def character(c):
    _seg.__dict__['last'] = [0, None]
    """c: dict of colours/features. Returns one mesh object (Blender: Z up, facing -Y)."""
    items = []
    b, k = body_spec(c.get('H', 1.6), female=c.get('female'))
    HZ = 1.63 * k
    sk, shirt, legs, boots, gloves = c['skin'], c['shirt'], c['legs'], c['boots'], c.get('gloves', c['skin'])
    def body_col(p):
        z = p.z / k
        if z < .3: return boots
        if abs(p.x) / k > .26 and z < .9: return gloves if z < .8 else shirt
        if z > 1.5: return sk
        if z < .98 and abs(p.x) / k < .22: return legs
        return shirt
    items.append(Sculpt(b, body_col))
    _seg(items, None)
    # boot cuffs
    for s in (-1, 1): items.append(C.cyl(C.ORE.get('x', boots) if False else boots, (s*.105*k, .01*k, .29*k), .072*k, .072*k, .05*k, seg=8, jit=.04))
    if c.get('jerkin'):
        items.append(Sculpt(offset_shell(b, lambda p: .98*k < p.z < 1.47*k and abs(p.x) < .2*k and not (p.y < -.03*k and abs(p.x) < .035*k), .012*k, 'jerkin', .012*k), lambda p: c['jerkin'], .05))
    _seg(items, 'hips')
    if c.get('skirt'):
        sk_ = lathe('skirt', [(.17*k, .99*k), (.2*k, .8*k), (.23*k, .62*k)] if not c.get('long') else [(.17*k, .99*k), (.22*k, .7*k), (.27*k, .35*k), (.3*k, .02*k)], steps=12, sy=.78)
        items.append(Sculpt(sk_, lambda p: c['skirt'], .05))
    if c.get('apron'):
        items.append(C.box(c['apron'], (0, -.14*k, .72*k), (.27*k, .015*k, .5*k), rot=(.08, 0, 0), jit=.04))
    _seg(items, 'hips')
    items.append(C.cyl(c.get('belt', '#2e2218'), (0, 0, 1.0*k), .168*k, .168*k, .05*k, seg=10, sc=(1, .72, 1), jit=.04))
    items.append(C.box('#a08038', (0, -.12*k, 1.0*k), (.045*k, .015*k, .04*k), jit=0))
    if c.get('pouch'): items.append(C.box('#5e4630', (.15*k, -.06*k, .93*k), (.07*k, .05*k, .09*k), rot=(0, 0, .4), jit=.06))
    _seg(items, 'head')
    # head, face colouring: eyes in sockets, brows, lips
    h = head(k, HZ); hz = HZ
    h_shape = h.copy(); h_shape.data = h.data.copy(); bpy.context.scene.collection.objects.link(h_shape)
    def face_col(p):
        x, y, z = p.x / k, p.y / k, (p.z - hz) / k
        return sk
    items.append(Sculpt(h, face_col, .035))
    for s in (-1, 1):  # small set-in eyes and brows as separate pieces
        items.append(C.box(c.get('eyes', '#2a2018'), (s*.031*k, -.093*k, HZ + .015*k), (.022*k, .01*k, .017*k), jit=0))
        items.append(C.box(c.get('brow', c.get('hair', '#4a3a2a')), (s*.032*k, -.094*k, HZ + .036*k), (.036*k, .012*k, .01*k), jit=0))
    items.append(C.box('#8a5444', (0, -.094*k, HZ - .058*k), (.03*k, .008*k, .007*k), jit=0))
    for s in (-1, 1): items.append(C.box(sk, (s*.08*k, .0, HZ), (.018*k, .04*k, .055*k), rot=(0, 0, s*.2), jit=.03))
    if c.get('hair'):  # a cap taken from the head's own surface, so it always covers the skull
        hair = offset_shell(h_shape, lambda p: (p.z > HZ + .045*k) or (p.y > -.02*k and p.z > HZ - .07*k) or (abs(p.x) > .06*k and p.z > HZ + .0*k and p.y > -.07*k), .012*k, 'hair', .018*k)
        items.append(Sculpt(hair, lambda p: c['hair'], .1))
        for q in range(4): items.append(C.ico(c['hair'], ((q - 1.5) * .032*k, -.078*k, HZ + .07*k - abs(q - 1.5) * .006*k), (.03*k, .022*k, .026*k), sub=1, rot=(R.random(), R.random(), R.random()), jit=.1))
        if c.get('bun'): items.append(C.ico(c['hair'], (0, .11*k, HZ + .03*k), (.05*k, .05*k, .05*k), sub=1, jit=.1))
    if c.get('beard'):
        L = c.get('beardLen', .05)
        bl = [(0, -.065*k, HZ - .075*k, .055*k, 1.25, .75, 1.0), (-.045*k, -.055*k, HZ - .045*k, .035*k, .8, .9, 1.1), (.045*k, -.055*k, HZ - .045*k, .035*k, .8, .9, 1.1)]
        if L > .08: bl += [(0, -.075*k, HZ - .16*k, .05*k, 1.0, .7, 1.4), (0, -.07*k, HZ - .24*k, .032*k, .9, .7, 1.5)]
        bl += [(-.02*k, -.09*k, HZ - .035*k, .02*k, 1.6, .7, .5), (.02*k, -.09*k, HZ - .035*k, .02*k, 1.6, .7, .5)]
        items.append(Sculpt(blob_mesh('beard', bl, res=.01*k, dec=.25), lambda p: c['beard'], .08))
    if c.get('headscarf'):
        hs = bmesh.new(); bmesh.ops.create_uvsphere(hs, u_segments=12, v_segments=8, radius=.125*k)
        bmesh.ops.delete(hs, geom=[v for v in hs.verts if v.co.z < .0 or v.co.y < -.09*k and v.co.z < .06*k], context='VERTS')
        hs.transform(Matrix.Translation((0, .008*k, HZ + .012*k))); o = mesh_obj('scarf', hs); o.modifiers.new('sol', 'SOLIDIFY').thickness = .01; items.append(Sculpt(apply_all(o), lambda p: c['headscarf'], .06))
        items.append(C.cyl(c['headscarf'], (0, .12*k, HZ - .02*k), .03*k, .0, .1*k, seg=5, rot=(.5, 0, 0), jit=.05))
    if c.get('hood'):
        hd = bmesh.new(); bmesh.ops.create_uvsphere(hd, u_segments=14, v_segments=10, radius=.15*k)
        bmesh.ops.delete(hd, geom=[f for f in hd.faces if f.calc_center_median().y < -.07*k and f.calc_center_median().z > -.12*k], context='FACES')
        for v in hd.verts:
            if v.co.z > .1*k: v.co.y += (v.co.z - .1*k) * .7
        hd.transform(Matrix.Translation((0, .012*k, HZ + .012*k)) @ Matrix.Diagonal((.95, 1.02, 1.12, 1)))
        o = mesh_obj('hood', hd); o.modifiers.new('sol', 'SOLIDIFY').thickness = .014*k; items.append(Sculpt(apply_all(o), lambda p: c['hood'], .05))
    _seg(items, 'chest')
    if c.get('cloak'):  # hooded cloak worn with the hood down: back panel + rolled hood at the shoulders
        cl = offset_shell(b, lambda p: 1.0*k < p.z < 1.5*k and p.y > .0 and abs(p.x) < .19*k, .03*k, 'cloak', .014*k)
        bm = bmesh.new(); bm.from_mesh(cl.data)
        for v in bm.verts:
            if v.co.z < 1.2*k: v.co.z -= (1.2*k - v.co.z) * 1.6; v.co.y += (1.2*k - v.co.z) * .12
        bm.to_mesh(cl.data); bm.free(); items.append(Sculpt(cl, lambda p: c['cloak'], .06))
        items.append(C.cyl(c['cloak'], (0, .03*k, 1.47*k), .13*k, .15*k, .09*k, seg=10, sc=(1.1, .95, 1), jit=.06))
        items.append(C.box(c.get('clasp', '#a08038'), (-.09*k, -.1*k, 1.42*k), (.03*k, .015*k, .03*k), jit=0))
    _seg(items, 'hips')
    if c.get('robe'):
        items.append(Sculpt(lathe('robe', [(.3*k, .0), (.27*k, .25*k), (.22*k, .6*k), (.19*k, .95*k), (.2*k, 1.2*k), (.21*k, 1.36*k), (.15*k, 1.47*k), (.07*k, 1.52*k)], steps=14, sy=.78), lambda p: c['robe'] if p.z > .05 else c.get('trim', c['robe']), .05))
        for s in (-1, 1):
            sl = C.limb(c['robe'], (s*.215*k, 0, 1.41*k), (s*.29*k, -.02*k, .88*k), .065*k, .11*k, seg=8, jit=.05); sl.bone = None; items.append(sl)
    _seg(items, 'chest')
    if c.get('sash'): items.append(C.limb(c['sash'], (-.15*k, -.15*k, 1.42*k), (.16*k, -.15*k, 1.0*k), .016*k, .016*k, seg=5, jit=.05))
    _seg(items, 'hand.L')
    if c.get('staff'):
        pts = [(-.33*k, -.05*k, 0), (-.34*k, -.06*k, .6*k), (-.32*k, -.05*k, 1.2*k), (-.35*k, -.06*k, 1.7*k), (-.31*k, -.05*k, 1.85*k)]
        for a, b_ in zip(pts, pts[1:]): items.append(C.limb('#4e3622', a, b_, .022*k, .02*k, seg=5, jit=.08))
        items.append(C.ico('#8acbd8', (-.32*k, -.05*k, 1.9*k), (.035*k, .035*k, .06*k), sub=0, jit=.1))
    _seg(items, 'prop')
    if c.get('axe'):
        items += [C.limb('#6a4a2c', (.31*k, -.13*k, .55*k), (.31*k, .0, 1.12*k), .016*k, .014*k, seg=5, jit=.05),
                  C.poly('#8e9094', [(0, .05*k), (.07*k, .07*k), (.12*k, .02*k), (.12*k, -.07*k), (.07*k, -.09*k), (0, -.05*k)], .016*k, .06, loc=(.31*k, .0, 1.05*k)),
                  C.box('#4a3a2a', (.31*k, -.005*k, 1.06*k), (.03*k, .045*k, .06*k))]
    _seg(items, None)
    bpy.data.objects.remove(h_shape)
    return build(c.get('name', 'character'), items)

ADVENTURER = dict(name='adventurer', skin='#c99a78', shirt='#b8aa8c', jerkin='#5e4630', legs='#4a4238', boots='#3a2a1c', gloves='#5a3e28', belt='#2e2218',
                  cloak='#4e5a3a', hair='#4a2e1c', brow='#3a2416', beard='#4a2e1c', beardLen=.05, pouch=True, axe=True)
FENNICK = dict(name='fennick', H=1.58, skin='#c49478', shirt='#3e3a52', legs='#2e2a3a', boots='#2a2018', robe='#3e3a52', trim='#8a7a4a', hood='#34304a',
               beard='#c8c6c0', brow='#b8b6b0', beardLen=.25, sash='#8a7a4a', staff=True)
MARA = dict(name='mara', H=1.52, female=True, skin='#d0a080', shirt='#6a7a52', legs='#4a4238', boots='#3a2a1c', skirt='#6a7a52', long=True, apron='#d8cdb4',
            headscarf='#a8823c', hair='#5a3a22', brow='#4a2e1c', belt='#5a4030')

WREN = dict(name='wren', H=1.64, skin='#b98060', shirt='#8a6a44', jerkin='#3e5a3a', legs='#4a4238', boots='#3a2a1c', gloves='#6a4a2a', belt='#2e2218',
            hair='#2a1c12', brow='#24160e', beard='#2a1c12', beardLen=.03, pouch=True)

def light():
    C.classic_light('#9fc0da'); s = bpy.data.objects['sun']; s.data.use_shadow = True; s.data.angle = math.radians(6); s.data.energy = 2.8
    bpy.context.scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.05

def sample_chars(out):
    reset(); light(); C.terrain(8)
    for c, x, rz in [(ADVENTURER, -1.9, -10), (ADVENTURER, -1.0, -55), (ADVENTURER, -.1, 180), (FENNICK, .95, -15), (MARA, 1.95, -25)]:
        at(character(c), (x, 0, .05), math.radians(rz))
    camera((0, -5.4, 1.3), (0, 0, .78), 45); C.render(out + '/heroes-1-lineup.png', 1400, 900, 32)
    camera((-1.5, -2.3, 1.45), (-1.45, 0, 1.25), 60); C.render(out + '/heroes-2-faces.png', 1400, 900, 32)

def sample_scene(out):
    reset(); light()
    path = {(i, 6) for i in range(14)} | {(i, 7) for i in range(3, 9)} | {(6, j) for j in range(0, 6)}
    water = {(i, j) for i in range(9, 13) for j in range(8, 12) if (i - 10.5) ** 2 + (j - 9.5) ** 2 < 4.2}
    sand = {(i, j) for i in range(8, 14) for j in range(7, 13) if (i - 10.5) ** 2 + (j - 9.5) ** 2 < 7.5} - water
    C.terrain(14, path, water, sand); at(C.model('cottage', C.cottage()), (-3.2, 3.0, .08))
    for kind, loc, rz in [('tree', (-5.2, -2.2, .05), .3), ('oak', (2.3, -4.0, .05), 1), ('tree', (-.6, 4.8, .05), 2), ('pine', (-5.6, 5.4, .05), 0), ('willow', (2.0, 3.4, .05), 0), ('tree', (5.5, -1.2, .05), 1.5)]:
        at(C.model(kind, C.tree(kind)), loc, rz)
    for kind, loc in [('copper', (-2.2, -3.6, .05)), ('tin', (-1.0, -4.8, .05)), ('iron', (-3.4, -4.9, .05))]:
        r = at(C.model('rock_' + kind, C.rock(kind)), loc, R.random() * 6); C.color_ore(r, kind)
    at(C.model('fence', C.fence(4)), (-6.4, -.6, .05))
    at(character(ADVENTURER), (.2, -1.2, .08), math.radians(150)); at(character(FENNICK), (-1.3, .9, .08), math.radians(-30)); at(character(MARA), (1.4, -.5, .08), math.radians(120))
    camera((-3.0, -6.4, 3.0), (.0, -.2, .75), 40); C.render(out + '/heroes-3-scene.png', 1400, 1000, 32)

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'samples'; out = '/tmp/ashvale-samples'; os.makedirs(out, exist_ok=True)
    if what in ('chars', 'samples'): sample_chars(out)
    if what in ('scene', 'samples'): sample_scene(out)
    if what == 'test':
        reset()
        for c in (ADVENTURER, FENNICK, MARA):
            o = character(c); print(c['name'], sum(len(p.vertices) - 2 for p in o.data.polygons), 'tris', flush=True)
