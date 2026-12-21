"""Ashvale - 'classic' direction: old-school MMO modelling style (original models, not copies).

    python3 blender/ashvale_classic.py chars|env|samples|export

Rules of the style:
- very low poly, chunky proportions (big hands and feet, blocky head)
- no textures: every face has its own colour, jittered slightly in lightness
- one vertex-coloured material for everything (cheap in the game: one shader)
- tile terrain: grass colours blend between vertices, paths have hard edges
- bright, flat lighting: one directional light, strong ambient, no cast shadows
"""
import bpy, bmesh, math, random, sys, os, colorsys
from mathutils import Vector, Matrix, Euler

R = random.Random(5)
_VC = [None]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def reset():
    _VC[0] = None
    bpy.ops.wm.read_factory_settings(use_empty=True)

def srgb2lin(c): return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
def hexrgb(h): h = h.lstrip('#'); return [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]

# ---------------------------------------------------------------- parts: every part carries its colour
class Part:
    def __init__(self, bm_builder, col, jit=.06, mw=Matrix.Identity(4), smooth=False):
        self.build, self.col, self.jit, self.mw, self.smooth = bm_builder, col, jit, mw, smooth

def T(loc=(0, 0, 0), rot=(0, 0, 0), sc=(1, 1, 1)):
    return Matrix.LocRotScale(Vector(loc), Euler(rot), Vector(sc if hasattr(sc, '__len__') else (sc,)*3))

def box(col, loc, sc, rot=(0, 0, 0), jit=.06):
    return Part(lambda bm: bmesh.ops.create_cube(bm, size=1), col, jit, T(loc, rot, sc))

def cyl(col, loc, r1, r2, h, seg=6, rot=(0, 0, 0), sc=(1, 1, 1), jit=.06, smooth=False):
    return Part(lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h), col, jit, T(loc, rot, sc), smooth)

def ico(col, loc, sc, sub=1, rot=(0, 0, 0), jit=.06, rough=0., smooth=False):
    def b(bm):
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
        if rough:
            for v in bm.verts: v.co *= 1 + R.uniform(-rough, rough)
    return Part(b, col, jit, T(loc, rot, sc), smooth)

def limb(col, a, b, r1, r2, seg=5, jit=.06):
    a, b = Vector(a), Vector(b); d = b - a
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return Part(lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=d.length), col, jit,
                Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4())

def poly(col, pts, thick, jit=.06, loc=(0, 0, 0), rot=(0, 0, 0)):
    """A flat outline (x,z) extruded along y: blades, wedges, beards."""
    def b(bm):
        vs = [bm.verts.new((x, 0, z)) for x, z in pts]; bm.faces.new(vs)
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
        for v in bm.verts: v.co.y -= thick / 2
    return Part(b, col, jit, T(loc, rot))

def model(name, parts, at=Matrix.Identity(4)):
    """Build all parts into ONE mesh with a per-corner colour attribute 'Col'."""
    bm = bmesh.new(); face_cols = []
    for p in parts:
        sub = bmesh.new(); p.build(sub); sub.transform(at @ p.mw)
        base = hexrgb(p.col)
        h, l, s = colorsys.rgb_to_hls(*base)
        m = {}
        for v in sub.verts: m[v] = bm.verts.new(v.co)
        for f in sub.faces:
            try: nf = bm.faces.new([m[v] for v in f.verts])
            except ValueError: continue
            nf.smooth = p.smooth
            ll = max(0, min(1, l + R.uniform(-p.jit, p.jit) * (.6 + l)))
            face_cols.append((nf, colorsys.hls_to_rgb(h, ll, s)))
        sub.free()
    bm.faces.index_update()
    me = bpy.data.meshes.new(name); fc = {f.index: c for f, c in face_cols}
    bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for poly_ in me.polygons:
        c = fc.get(poly_.index, (1, 0, 1))
        for li in poly_.loop_indices: ca.data[li].color = (srgb2lin(c[0]), srgb2lin(c[1]), srgb2lin(c[2]), 1)
    me.materials.append(vc_material())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return o

def vc_material():
    if _VC[0]: return _VC[0]
    m = bpy.data.materials.new('vertex_colour'); nt = m.node_tree; bs = nt.nodes['Principled BSDF']
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'Col'
    nt.links.new(at.outputs['Color'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 1.0; bs.inputs['Specular IOR Level'].default_value = .15
    _VC[0] = m; return m

# ---------------------------------------------------------------- people (chunky, ~1.5 tall)
def person(o):
    """o: shirt legs boots skin hair vest scarf belt gloves apron robe hood beard staff axe hairstyle"""
    P = []; sk = o['skin']
    for s in (-1, 1):
        x = s * .095
        P += [box(o['boots'], (x, -.04, .045), (.13, .27, .09)), cyl(o['boots'], (x, 0, .17), .07, .065, .16),
              cyl(o['legs'], (x, 0, .37), .062, .072, .24, seg=5), cyl(o['legs'], (x, 0, .61), .078, .088, .26, seg=5)]
    if o.get('robe'):
        P += [cyl(o['shirt'], (0, 0, .48), .31, .2, .96, seg=7, sc=(1, .8, 1)), cyl(o.get('trim', o['shirt']), (0, 0, .03), .315, .31, .06, seg=7, sc=(1, .8, 1))]
    P += [box(o['legs'], (0, 0, .76), (.3, .19, .13)),
          cyl(o['shirt'], (0, 0, .98), .2, .245, .42, seg=4, rot=(0, 0, math.pi/4), sc=(1.0, .62, 1)),
          box(o.get('belt', '#3a2616'), (0, 0, .81), (.33, .21, .06)), box('#c8a038', (0, -.106, .81), (.06, .02, .045))]
    if o.get('vest'):
        for s in (-1, 1): P.append(box(o['vest'], (s*.11, -.02, 1.0), (.13, .2, .37)))
        P.append(box(o['vest'], (0, .04, 1.0), (.35, .12, .37)))
    if o.get('apron'): P += [box(o['apron'], (0, -.1, .7), (.26, .02, .42)), box(o['apron'], (0, -.11, .98), (.2, .02, .14))]
    if o.get('sash'): P.append(box(o['sash'], (.02, -.11, 1.0), (.07, .02, .5), rot=(0, .6, 0)))
    for s in (-1, 1):
        sleeve = o['shirt']
        P += [box(o['shirt'], (s*.225, 0, 1.14), (.11, .14, .11)),
              cyl(sleeve, (s*.235, 0, 1.0), .058, .064, .27, seg=5),
              cyl(o.get('gloves', sk) if not o.get('robe') else o['shirt'], (s*.245, 0, .76), .048, .056, .24, seg=5)]
        if o.get('robe'): P.append(cyl(o['shirt'], (s*.245, 0, .68), .1, .065, .2, seg=6))
        P.append(box(o.get('gloves', sk), (s*.25, -.01, .6), (.09, .09, .13)))
    P += [cyl(sk, (0, 0, 1.24), .055, .06, .07, seg=5)]
    if o.get('scarf'): P += [cyl(o['scarf'], (0, 0, 1.22), .09, .095, .06, seg=6), box(o['scarf'], (.05, -.08, 1.14), (.06, .025, .14), rot=(0, .3, 0))]
    # blocky head: tapered prism for jaw, cap on top, wedge nose, dark eye faces
    P += [cyl(sk, (0, 0, 1.38), .115, .135, .2, seg=6, rot=(0, 0, math.pi/6), sc=(1, 1.08, 1)),
          cyl(sk, (0, 0, 1.51), .135, .11, .07, seg=6, rot=(0, 0, math.pi/6), sc=(1, 1.08, 1)),
          cyl(sk, (0, -.145, 1.4), .0, .03, .07, seg=3, rot=(math.pi/2, 0, 0)),
          box('#2a1e18', (-.045, -.128, 1.44), (.035, .01, .022), jit=0), box('#2a1e18', (.045, -.128, 1.44), (.035, .01, .022), jit=0)]
    for s in (-1, 1): P.append(box(sk, (s*.13, 0, 1.41), (.03, .06, .08)))
    if o.get('hood'):
        P += [box(o['hood'], (0, .07, 1.44), (.31, .16, .36)), box(o['hood'], (0, -.02, 1.585), (.31, .3, .07)),
              box(o['hood'], (-.15, -.03, 1.43), (.035, .26, .32)), box(o['hood'], (.15, -.03, 1.43), (.035, .26, .32)),
              cyl(o['hood'], (0, .1, 1.66), .1, .0, .14, seg=5, rot=(-.6, 0, 0)), cyl(o['hood'], (0, .02, 1.24), .2, .17, .08, seg=7)]
    elif o.get('hair'):
        hc = o['hair']
        P += [cyl(hc, (0, .02, 1.53), .145, .12, .09, seg=6, rot=(0, 0, math.pi/6), sc=(1, 1.1, 1), jit=.1),
              box(hc, (0, .07, 1.43), (.26, .12, .2), jit=.1),
              poly(hc, [(-.12, 0), (.12, 0), (.09, -.07), (.03, -.04), (-.02, -.08), (-.08, -.05)], .03, .1, loc=(0, -.12, 1.535), rot=(-.25, 0, 0))]
        for s in (-1, 1): P.append(box(hc, (s*.125, .01, 1.45), (.03, .15, .12), jit=.1))
    if o.get('beard'):
        bl = o.get('beardLen', .12)
        P += [poly(o['beard'], [(-.11, 0), (.11, 0), (.08, -bl*.6), (0, -bl), (-.08, -bl*.6)], .07, .1, loc=(0, -.1, 1.33)),
              box(o['beard'], (0, -.135, 1.365), (.12, .03, .02), jit=.08)]
    if o.get('staff'):
        P += [limb('#5a3e24', (-.32, -.06, .0), (-.34, -.06, 1.75), .022, .026), ico('#7ad0ee', (-.34, -.06, 1.82), (.05, .05, .09), sub=0, jit=.15), cyl('#b08a3a', (-.34, -.06, 1.74), .04, .04, .03, seg=6)]
    if o.get('axe'):
        P += [limb('#7a5430', (.3, -.12, .5), (.3, .02, 1.12), .02, .018),
              poly('#8c8c90', [(0, .05), (.07, .07), (.13, .02), (.13, -.06), (.07, -.09), (0, -.05)], .02, .08, loc=(.3, .0, 1.04)),
              box('#5a4a3a', (.3, -.005, 1.05), (.04, .05, .07))]
    return P

ADVENTURER = dict(shirt='#d8ccb0', legs='#5a4a3a', boots='#4a2e18', skin='#d29a72', hair='#6a3e20', vest='#2f5a9a', scarf='#b8342a', gloves='#7a5030', axe=True)
FENNICK = dict(shirt='#4a3e7a', trim='#c8a040', legs='#3a2a4a', boots='#3a2616', skin='#d29a72', hood='#3a3066', robe=True, beard='#e8e8e8', beardLen=.26, staff=True, sash='#c8a040', belt='#c8a040')
MARA = dict(shirt='#4a7a3a', legs='#4a3a2a', boots='#3a2616', skin='#d8a07a', hair='#c89030', apron='#e8dcc0')

# ---------------------------------------------------------------- nature
def tree(kind='tree'):
    P = []
    if kind == 'pine':
        P.append(cyl('#4e3420', (0, 0, .45), .15, .11, .9, seg=6))
        for i, (r, h, z) in enumerate([(.95, 1.0, 1.25), (.78, .9, 1.8), (.58, .8, 2.3), (.36, .7, 2.75)]):
            P.append(cyl(['#2e5a2a', '#356630'][i % 2], (0, 0, z), r, .05, h, seg=7, jit=.1))
        return P
    trunk = {'tree': ('#5a4028', .17, .12, 1.3), 'oak': ('#4a3420', .26, .18, 1.25), 'willow': ('#5e4e30', .18, .13, 1.5)}[kind]
    c, r1, r2, h = trunk
    P += [cyl(c, (0, 0, h/2), r1, r2, h, seg=6, jit=.08)]
    for a in (0, 2.3, 4.2):
        P.append(limb(c, (0, 0, h*.8), (math.cos(a)*.45, math.sin(a)*.45, h + .25), r2*.55, .04, seg=4))
    for k in range(4):
        a = k / 4 * math.tau + .4; P.append(limb(c, (0, 0, .1), (math.cos(a)*r1*2.2, math.sin(a)*r1*2.2, -.02), r1*.45, .03, seg=4))
    greens = {'tree': ['#3a6a26', '#447a2c', '#33602a'], 'oak': ['#3a5620', '#445f24', '#334d1c'], 'willow': ['#6a8a34', '#7a9a3c', '#5e7e30']}[kind]
    clumps = {'tree': [(0, 0, 1.85, .62), (.42, .1, 1.6, .45), (-.4, .2, 1.62, .45), (.05, -.38, 1.7, .42), (0, .05, 2.25, .42)],
              'oak': [(0, 0, 1.95, .8), (.62, .1, 1.7, .55), (-.58, .3, 1.68, .55), (.1, -.6, 1.78, .52), (-.2, -.3, 2.35, .5), (.25, .35, 2.3, .5)],
              'willow': [(0, 0, 2.05, .62), (.3, .1, 2.35, .4), (-.25, -.1, 2.3, .4)]}[kind]
    for i, (x, y, z, r) in enumerate(clumps):
        P.append(ico(greens[i % 3], (x, y, z), (r, r, r*.82), sub=2, rot=(R.random(), R.random(), R.random()*6), jit=.12, rough=.18))
    if kind == 'willow':
        for k in range(18):
            a = k / 18 * math.tau; rr = .55 + R.uniform(0, .15); L = R.uniform(.9, 1.4)
            P.append(cyl(greens[k % 3], (math.cos(a)*rr, math.sin(a)*rr, 2.05 - L/2), .1, .03, L, seg=3, rot=(0, 0, a), jit=.1))
    return P

ORE = {'copper': '#c87a3c', 'tin': '#b8b8b0', 'iron': '#8a4030', 'coal': '#202022', None: None}
def rock(kind='copper'):
    P = []
    for (x, y, z, sx, sy, sz) in [(0, 0, .26, .5, .45, .36), (.34, .2, .15, .28, .25, .22), (-.3, .22, .12, .22, .2, .16)]:
        P.append(ico('#76726a', (x, y, z), (sx, sy, sz), sub=2, rot=(R.random(), R.random(), R.random()*6), jit=.1, rough=.16))
    return P

def color_ore(obj, kind, frac=.3):
    """Old-school ore: recolour a scatter of upward/outward faces."""
    if not kind: return
    c = hexrgb(ORE[kind]); ca = obj.data.color_attributes['Col']
    for p in obj.data.polygons:
        if p.center.z > .12 and p.normal.z > -.2 and R.random() < frac:
            j = R.uniform(-.08, .08)
            for li in p.loop_indices: ca.data[li].color = tuple(srgb2lin(max(0, min(1, x + j))) for x in c) + (1,)

# ---------------------------------------------------------------- buildings
def cottage():
    P = []; W, D, H = 3.0, 3.0, 1.8
    P += [box('#8a847a', (0, 0, .12), (W + .1, D + .1, .24), jit=.1)]
    P += [box('#d8cfb4', (0, 0, .24 + H/2), (W, D, H), jit=.04)]
    for x, y in [(-W/2, -D/2), (W/2, -D/2), (-W/2, D/2), (W/2, D/2)]: P.append(box('#4e3420', (x, y, .24 + H/2), (.14, .14, H + .02)))
    for y in (-D/2 - .005, D/2 + .005):
        P += [box('#4e3420', (0, y, .3), (W, .08, .1)), box('#4e3420', (0, y, .24 + H), (W + .05, .08, .12)), box('#4e3420', (0, y, .24 + H*.55), (W, .08, .08))]
    for x in (-W/2 - .005, W/2 + .005): P += [box('#4e3420', (x, 0, .24 + H), (.08, D, .12))]
    top, ridge = .24 + H, .24 + H + 1.45
    P.append(gable_prism('#d8cfb4', W, D, top, ridge, .04))
    ang = math.atan2(ridge - top, W/2); L = math.hypot(W/2 + .35, (ridge - top) * (W/2 + .35) / (W/2))
    for s in (-1, 1):  # thatched roof: thick slab built from rows
        for r in range(4):
            t = (r + .5) / 4
            P.append(box('#a8843e' if r % 2 else '#98763a', (s*t*(W/2 + .35), 0, ridge + .07 - t*(W/2 + .35)*math.tan(ang)), (L/4 + .06, D + .6, .16), rot=(0, s*ang, 0), jit=.1))
    P.append(cyl('#8a6a32', (0, 0, ridge + .08), .12, .12, D + .65, seg=5, rot=(math.pi/2, 0, 0), jit=.1))
    P += [box('#7a746a', (.7, .6, ridge - .1), (.4, .4, 1.4), jit=.12), box('#5a554e', (.7, .6, ridge + .62), (.48, .48, .08))]
    P += [box('#3e2a18', (0, -D/2 - .03, .24 + .62), (.62, .06, 1.24)), box('#5e3e22', (0, -D/2 - .05, .24 + .6), (.54, .04, 1.16), jit=.12), box('#c8a038', (.18, -D/2 - .08, .8), (.05, .03, .05), jit=0)]
    for (x, y, rz) in [(.95, -D/2, 0), (-.95, -D/2, 0), (W/2, -.5, math.pi/2), (-W/2, .5, -math.pi/2)]:
        M = T((x, y, 1.3), (0, 0, rz))
        for loc, sc, c in [((0, -.02, 0), (.5, .03, .5), '#1e2228'), ((0, -.04, .27), (.6, .06, .07), '#4e3420'), ((0, -.04, -.27), (.6, .08, .07), '#4e3420'),
                           ((.28, -.04, 0), (.07, .06, .6), '#4e3420'), ((-.28, -.04, 0), (.07, .06, .6), '#4e3420'), ((0, -.04, 0), (.04, .05, .5), '#4e3420')]:
            p = box(c, loc, sc, jit=.04); p.mw = M @ p.mw; P.append(p)
    return P

def gable_prism(col, W, D, top, ridge, jit=.04):
    """Solid triangular prism under the roof: both gable ends in one closed shape."""
    def b(bm):
        f = [bm.verts.new((-W/2, -D/2, top)), bm.verts.new((W/2, -D/2, top)), bm.verts.new((0, -D/2, ridge))]
        k = [bm.verts.new((-W/2, D/2, top)), bm.verts.new((W/2, D/2, top)), bm.verts.new((0, D/2, ridge))]
        bm.faces.new(f); bm.faces.new(k[::-1])
        for a in range(3): bm.faces.new((f[a], k[a], k[(a+1) % 3], f[(a+1) % 3]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return Part(b, col, jit)

def fence(n=4):
    P = []
    for k in range(n + 1): P.append(cyl('#6a4a2a', (k, 0, .35), .05, .05, .7, seg=4, rot=(0, 0, R.random())))
    for k in range(n):
        for z in (.25, .5): P.append(box('#7a5530', (k + .5, 0, z), (1.0, .05, .07), rot=(0, R.uniform(-.03, .03), 0)))
    return P

# ---------------------------------------------------------------- terrain
def terrain(n=14, path=(), water=(), sand=()):
    """Tile terrain. Grass/sand colours blend per vertex; path tiles have hard edges."""
    hgt = {}
    for j in range(n + 1):
        for i in range(n + 1): hgt[i, j] = R.uniform(-.04, .06) + .08 * math.sin(i * .5) * math.cos(j * .4)
    for (i, j) in water:
        for a in (0, 1):
            for b in (0, 1): hgt[i+a, j+b] = -.25
    vcol = {}
    for k in hgt:
        g = [x * (1 + R.uniform(-.09, .09)) for x in hexrgb('#4c7a2c')]
        near_sand = any((k[0]-a, k[1]-b) in sand for a in (0, 1) for b in (0, 1))
        if near_sand: g = hexrgb('#b8a670')
        vcol[k] = g
    bm = bmesh.new(); fc = []
    V = {k: bm.verts.new((k[0] - n/2, k[1] - n/2, hgt[k])) for k in hgt}
    for j in range(n):
        for i in range(n):
            f = bm.faces.new([V[i, j], V[i+1, j], V[i+1, j+1], V[i, j+1]])
            if (i, j) in path: fc.append(('hard', hexrgb('#7e6440'), f))
            elif (i, j) in water: fc.append(('hard', hexrgb('#3a5a3a'), f))
            else: fc.append(('soft', [(i, j), (i+1, j), (i+1, j+1), (i, j+1)], f))
    bm.faces.index_update(); idx = {f.index: (k, c) for k, c, f in fc}
    me = bpy.data.meshes.new('terrain'); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        k, c = idx[p.index]; p.use_smooth = (k == 'soft')
        for n_, li in enumerate(p.loop_indices):
            col = vcol[c[n_]] if k == 'soft' else [x * (1 + R.uniform(-.05, .05)) for x in c]
            ca.data[li].color = tuple(srgb2lin(max(0, min(1, x))) for x in col) + (1,)
    me.materials.append(vc_material()); o = bpy.data.objects.new('terrain', me); bpy.context.scene.collection.objects.link(o)
    # water surface and a dirt skirt
    if water:
        wb = bmesh.new()
        for (i, j) in water:
            vs = [wb.verts.new((i + a - n/2, j + b - n/2, -.06)) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]; wb.faces.new(vs)
        bmesh.ops.remove_doubles(wb, verts=wb.verts, dist=.001); wm = bpy.data.meshes.new('water'); wb.to_mesh(wm); wb.free()
        wca = wm.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        for p in wm.polygons:
            c = [x * (1 + R.uniform(-.05, .05)) for x in hexrgb('#3a78b0')]
            for li in p.loop_indices: wca.data[li].color = tuple(srgb2lin(x) for x in c) + (1,)
        wm.materials.append(vc_material()); bpy.context.scene.collection.objects.link(bpy.data.objects.new('water', wm))
    sk = model('skirt', [box('#4a3420', (0, 0, -.62), (n, n, .6), jit=.05)])
    return o

# ---------------------------------------------------------------- lighting & render
def classic_light(sky='#8fb0cc'):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = [srgb2lin(x) for x in hexrgb(sky)] + [1]; bg.inputs['Strength'].default_value = 1.15
    s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.data.energy = 2.6; s.data.use_shadow = False; s.data.color = (1, .97, .9)
    s.rotation_euler = (math.radians(50), 0, math.radians(-40)); bpy.context.scene.collection.objects.link(s)

def camera(loc, look, lens=50):
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); c.data.lens = lens; bpy.context.scene.collection.objects.link(c); c.location = loc
    c.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = c

def render(path, w=1400, h=950, samples=24):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples
    s.cycles.max_bounces = 1; s.cycles.diffuse_bounces = 1
    try: s.cycles.use_denoising = True
    except Exception: pass
    s.view_settings.view_transform = 'Standard'
    s.render.resolution_x, s.render.resolution_y = w, h; s.render.filepath = path
    bpy.ops.render.render(write_still=True); print('rendered', path, flush=True)

def at(o, loc, rz=0): o.location = loc; o.rotation_euler = (0, 0, rz); return o

def sample_chars(out):
    reset(); classic_light(); terrain(8)
    at(model('adv_front', person(ADVENTURER)), (-1.6, 0, .05), math.radians(-12))
    at(model('adv_34', person(ADVENTURER)), (-.55, .1, .05), math.radians(-60))
    at(model('adv_back', person(ADVENTURER)), (.5, 0, .05), math.radians(180))
    at(model('fennick', person(FENNICK)), (1.55, .1, .05), math.radians(-20))
    at(model('fennick_34', person(FENNICK)), (2.6, .2, .05), math.radians(-65))
    camera((.5, -6.0, 1.55), (.5, 0, .82), 45); render(out + '/classic-1-characters.png')

def sample_env(out):
    reset(); classic_light()
    path = {(i, 6) for i in range(14)} | {(i, 7) for i in range(3, 9)} | {(6, j) for j in range(0, 6)}
    water = {(i, j) for i in range(9, 13) for j in range(8, 12) if (i - 10.5) ** 2 + (j - 9.5) ** 2 < 4.2}
    sand = {(i, j) for i in range(8, 14) for j in range(7, 13) if (i - 10.5) ** 2 + (j - 9.5) ** 2 < 7.5} - water
    terrain(14, path, water, sand)
    at(model('cottage', cottage()), (-3.2, 3.0, .08), math.radians(0))
    for kind, loc, rz in [('tree', (-5.2, -2.2, .05), .3), ('oak', (2.3, -4.0, .05), 1), ('tree', (-.6, 4.8, .05), 2), ('pine', (-5.6, 5.4, .05), 0), ('willow', (2.0, 3.4, .05), 0), ('tree', (5.5, -1.2, .05), 1.5)]:
        at(model(kind, tree(kind)), loc, rz)
    for kind, loc in [('copper', (-2.2, -3.6, .05)), ('tin', (-1.0, -4.8, .05)), ('iron', (-3.4, -4.9, .05))]:
        r = at(model('rock_' + kind, rock(kind)), loc, R.random() * 6); color_ore(r, kind)
    at(model('fence', fence(4)), (-6.4, -.6, .05))
    at(model('player', person(ADVENTURER)), (.2, -1.2, .08), math.radians(150))
    at(model('fennick', person(FENNICK)), (-1.3, .9, .08), math.radians(-30))
    at(model('mara', person(MARA)), (1.4, -.5, .08), math.radians(120))
    camera((10.5, -11.5, 10.0), (-.3, .2, .3), 38); render(out + '/classic-2-environment.png', 1400, 1000)
    camera((3.2, -7.6, 2.2), (-1.6, -3.2, .6), 42); render(out + '/classic-3-closeup.png', 1400, 950)

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'samples'; out = '/tmp/ashvale-samples'; os.makedirs(out, exist_ok=True)
    if what in ('chars', 'samples'): sample_chars(out)
    if what in ('env', 'samples'): sample_env(out)
    if what == 'test':
        reset()
        for nm, parts in [('adventurer', person(ADVENTURER)), ('fennick', person(FENNICK)), ('tree', tree('tree')), ('oak', tree('oak')), ('willow', tree('willow')), ('pine', tree('pine')), ('rock', rock()), ('cottage', cottage())]:
            o = model(nm, parts); print(nm, sum(len(p.vertices) - 2 for p in o.data.polygons), 'tris', flush=True)
