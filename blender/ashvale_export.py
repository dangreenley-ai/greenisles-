"""Export every game model to assets/models/*.glb (Blender 5.x).

    python3 blender/ashvale_export.py            # everything
    python3 blender/ashvale_export.py preview    # contact sheet of the village props

Sizes are in game units (1 tile = 1). Blender -Y (front) becomes +Z in the game.
"""
import bpy, math, os, sys, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ashvale_classic as C
import ashvale_heroes as Hh
import ashvale_rig as RG
from ashvale_classic import box, cyl, limb, ico, poly, Part, T
from mathutils import Vector, Matrix
D = math.radians
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'models')
WOOD, DARK, STONE, PLASTER, ROOF, THATCH = '#6a4a2c', '#4e3420', '#8e887c', '#d8cfb4', '#9a4632', '#a8843e'

# ---------------------------------------------------------------- village props (game coords: x right, Blender y = -game z)
def cottage():
    """Taller than the concept so doors clear a 1.6 m character; 3x3 tile footprint."""
    P = []; W, Dd, H = 2.9, 2.9, 2.1; top = .24 + H; ridge = top + 1.5
    P += [box('#8a847a', (0, 0, .12), (W + .12, Dd + .12, .24), jit=.1), box(PLASTER, (0, 0, .24 + H/2), (W, Dd, H), jit=.04)]
    for x, y in [(-W/2, -Dd/2), (W/2, -Dd/2), (-W/2, Dd/2), (W/2, Dd/2)]: P.append(box(DARK, (x, y, .24 + H/2), (.14, .14, H + .02)))
    for y in (-Dd/2 - .005, Dd/2 + .005):
        P += [box(DARK, (0, y, .3), (W, .08, .1)), box(DARK, (0, y, top), (W + .05, .08, .12)), box(DARK, (0, y, .24 + H*.62), (W, .08, .08))]
    for x in (-W/2 - .005, W/2 + .005): P.append(box(DARK, (x, 0, top), (.08, Dd, .12)))
    P.append(C.gable_prism(PLASTER, W, Dd, top, ridge))
    ang = math.atan2(ridge - top, W/2); L = math.hypot(W/2 + .35, (ridge - top) * (W/2 + .35) / (W/2))
    for s in (-1, 1):
        for r in range(4):
            t = (r + .5) / 4; P.append(box(THATCH if r % 2 else '#98763a', (s*t*(W/2 + .35), 0, ridge + .07 - t*(W/2 + .35)*math.tan(ang)), (L/4 + .06, Dd + .6, .16), rot=(0, s*ang, 0), jit=.1))
    P += [cyl('#8a6a32', (0, 0, ridge + .08), .12, .12, Dd + .65, seg=5, rot=(math.pi/2, 0, 0), jit=.1),
          box('#7a746a', (.7, .6, ridge - .1), (.4, .4, 1.5), jit=.12), box('#5a554e', (.7, .6, ridge + .68), (.48, .48, .08))]
    P += [box('#3e2a18', (0, -Dd/2 - .03, .24 + .86), (.8, .06, 1.72)), box('#5e3e22', (0, -Dd/2 - .05, .24 + .84), (.7, .04, 1.64), jit=.12), box('#c8a038', (.24, -Dd/2 - .08, 1.05), (.05, .03, .05), jit=0),
          box('#8a847a', (0, -Dd/2 - .3, .06), (1.0, .4, .12), jit=.1)]
    for (x, y, rz) in [(.95, -Dd/2, 0), (-.95, -Dd/2, 0), (W/2, -.4, math.pi/2), (-W/2, .4, -math.pi/2), (W/2, .7, math.pi/2)]:
        M = T((x, y, 1.45), (0, 0, rz))
        for loc, sc, c in [((0, -.02, 0), (.55, .03, .6), '#1e2228'), ((0, -.04, .32), (.66, .06, .07), DARK), ((0, -.05, -.32), (.66, .1, .07), DARK),
                           ((.31, -.04, 0), (.07, .06, .7), DARK), ((-.31, -.04, 0), (.07, .06, .7), DARK), ((0, -.04, 0), (.04, .05, .6), DARK), ((0, -.04, 0), (.55, .05, .04), DARK)]:
            p = box(c, loc, sc, jit=.04); p.mw = M @ p.mw; P.append(p)
    return P

def bank_hall():
    """Open-fronted stone hall over the 5x4 bank floor. Origin = centre of the floor; back wall at game z=-1.5."""
    P = []; y0 = .3
    for i in range(5):
        x = -2 + i
        P += [box(STONE, (x, 1.35, y0 + 1.1), (1.0, .32, 2.2), jit=.12), box('#7d776c', (x, 1.35, y0 + .1), (1.02, .38, .2), jit=.08)]
    for x in (-2.15, 2.15):
        for z in (.5, -.5): P.append(box(STONE, (x, z, y0 + 1.1), (.32, 1.0, 2.2), jit=.12))
    for x in (-2, 2):
        P += [cyl('#bcb4a4', (x, -2, y0 + 1.1), .17, .2, 2.2, seg=8, jit=.06), box('#bcb4a4', (x, -2, y0 + 2.25), (.48, .48, .14)), box('#bcb4a4', (x, -2, y0 + .07), (.48, .48, .14))]
    top = y0 + 2.32; ridge = top + 1.3
    P.append(box('#7d776c', (0, -.2, top - .05), (5.4, 4.4, .14), jit=.06))
    ang = math.atan2(ridge - top, 2.2); L = math.hypot(2.2, ridge - top) + .1
    for s in (-1, 1):
        for r in range(4):
            t = (r + .5) / 4; P.append(box(ROOF if r % 2 else '#8a3e2c', (0, -.2 + s*t*2.2, ridge - t*(ridge - top) + .06), (5.6, L/4 + .28, .16), rot=(s*ang, 0, 0), jit=.08))
    P.append(C.Part(lambda bm: _gable_x(bm, 5.4, 4.4, top, ridge), PLASTER, .04, T((0, -.2, 0))))
    P += [box('#c8a038', (0, -2.45, top - .02), (5.5, .1, .16), jit=0), cyl('#e0b030', (0, -2.48, top + .45), .32, .32, .06, seg=10, rot=(math.pi/2, 0, 0), jit=0)]
    return P

def _gable_x(bm, W, Dd, top, ridge):
    import bmesh
    a = [bm.verts.new((-W/2, -Dd/2, top)), bm.verts.new((-W/2, Dd/2, top)), bm.verts.new((-W/2, 0, ridge))]
    b = [bm.verts.new((W/2, -Dd/2, top)), bm.verts.new((W/2, Dd/2, top)), bm.verts.new((W/2, 0, ridge))]
    bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(3): bm.faces.new((a[i], b[i], b[(i+1) % 3], a[(i+1) % 3]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])

def chest():
    return [box('#6e4520', (0, 0, .24), (.8, .56, .46), jit=.08), cyl('#7a4e26', (0, 0, .47), .29, .29, .84, seg=6, rot=(0, math.pi/2, 0), sc=(1, 1, .9), jit=.08),
            box('#d8a830', (0, 0, .44), (.86, .6, .05), jit=0), box('#d8a830', (-.3, 0, .4), (.05, .6, .5), jit=0), box('#d8a830', (.3, 0, .4), (.05, .6, .5), jit=0), box('#d8a830', (0, -.29, .4), (.12, .04, .14), jit=0)]

def stall():
    P = [box('#8a5a2b', (0, 0, .32), (1.0, .62, .64), jit=.1), box('#a8743a', (0, 0, .66), (1.06, .7, .06), jit=.06)]
    for x, y in [(-.9, .8), (.9, .8), (-.9, -.85), (.9, -.85)]: P.append(cyl(WOOD, (x, y, 1.0), .05, .05, 2.0, seg=5))
    for k in range(6): P.append(box('#f0e6d0' if k % 2 else '#b8342a', (-.75 + k*.3, -.02, 1.96), (.3, 2.0, .06), rot=(D(-10), 0, 0), jit=.04))
    for k in range(3): P.append(box(['#8c8c8c', '#b07840', '#4a5a9a'][k], (-.3 + k*.3, 0, .74), (.13, .17, .08), rot=(0, 0, k*.4)))
    return P

def well():
    P = []
    for r in range(3):
        for k in range(10):
            a = (k + (r % 2) * .5) / 10 * math.tau; P.append(box(STONE if (k + r) % 3 else '#7d776c', (math.cos(a)*.44, math.sin(a)*.44, .09 + r*.17), (.3, .17, .17), rot=(0, 0, a + math.pi/2), jit=.1))
    P += [cyl('#2a5a8a', (0, 0, .4), .36, .36, .02, seg=10, jit=0)]
    for s in (-1, 1): P.append(box(WOOD, (s*.48, 0, .95), (.08, .08, 1.3)))
    P += [cyl(WOOD, (0, 0, 1.3), .035, .035, 1.0, seg=6, rot=(0, math.pi/2, 0)), cyl('#c8b08a', (0, 0, 1.3), .06, .06, .22, seg=6, rot=(0, math.pi/2, 0)), cyl('#7a5230', (0, 0, .85), .08, .07, .14, seg=7)]
    for s in (-1, 1): P.append(box('#9a4632' if s > 0 else '#8a3e2c', (0, s*.28, 1.82), (1.3, .62, .07), rot=(s*D(40), 0, 0), jit=.06))
    return P

def range_():
    P = [box('#6d6a64', (0, 0, .35), (.9, .8, .7), jit=.1), box('#2a2622', (0, 0, .72), (.94, .84, .06), jit=.04), box('#1a1210', (0, -.41, .3), (.5, .02, .3), jit=0),
         box('#ff6a1a', (0, -.42, .26), (.36, .02, .14), jit=.1), box('#5d5a54', (.25, .25, 1.15), (.25, .25, .9), jit=.1), cyl('#333333', (-.18, -.05, .82), .12, .1, .14, seg=7)]
    for x, y in [(-1.3, -1.3), (1.3, -1.3), (-1.3, 1.3), (1.3, 1.3)]: P.append(cyl(WOOD, (x, y, .97), .07, .08, 1.95, seg=5))
    for s in (-1, 1):
        for r in range(3): P.append(box(THATCH if r % 2 else '#98763a', (s*(.25 + r*.5), 0, 2.25 - r*.22), (.6, 3.1, .14), rot=(0, s*D(24), 0), jit=.1))
    return P

def furnace():
    """Stone smelting furnace, mouth facing -Y (south in the game), chimney at the back, bellows on the left."""
    P = []
    for r in range(4):           # rough coursed stone, staggered
        for k in range(4):
            x = -.45 + k * .3 + (r % 2) * .15
            if x > .5: continue
            for y, ry in ((-.48, 0), (.48, 0)): P.append(box(STONE if (k + r) % 3 else '#7d776c', (x, y, .14 + r * .26), (.3, .1, .26), jit=.1))
        for s_ in (-1, 1): P.append(box(STONE if r % 2 else '#7d776c', (s_ * .52, 0, .14 + r * .26), (.1, 1.0, .26), jit=.1))
    P += [box('#6d6a64', (0, 0, .5), (.96, .9, 1.0), jit=.06),                       # core
          box('#7a756c', (0, 0, 1.1), (1.16, 1.08, .12), jit=.06), box('#6d6a64', (0, .05, 1.28), (.86, .8, .24), jit=.08),
          box('#5d5a54', (0, .22, 1.8), (.38, .38, .9), jit=.08), box('#3a3836', (0, .22, 2.26), (.44, .44, .06), jit=.04),
          box('#1a1210', (0, -.53, .42), (.46, .04, .42), jit=0),                      # mouth
          box('#ff6a1a', (0, -.545, .36), (.36, .02, .24), jit=.08), box('#ffc24a', (0, -.55, .32), (.2, .02, .1), jit=.05),
          box('#8e887c', (0, -.56, .66), (.58, .1, .1), jit=.06),                      # lintel
          box(WOOD, (-.78, -.1, .3), (.34, .5, .1), rot=(0, D(10), 0)), box('#7a5a3a', (-.78, -.1, .36), (.3, .46, .12), jit=.08),
          box(WOOD, (-.74, -.4, .32), (.06, .3, .04), rot=(0, 0, D(10)))]
    return P

def anvil():
    """Anvil on a wooden block. Long axis (horn) along X; the face is ~.6 up."""
    I, I2 = '#45464a', '#56585c'
    return [cyl(WOOD, (0, 0, .17), .2, .23, .34, seg=7, jit=.08), cyl('#d8b27a', (0, 0, .345), .17, .17, .01, seg=7, jit=.04),
            box(I, (0, 0, .39), (.26, .18, .08), jit=.03), box(I, (0, 0, .47), (.14, .11, .1), jit=.03), box(I2, (-.02, 0, .56), (.4, .17, .09), jit=.02),
            cyl(I2, (.27, 0, .565), .065, .005, .2, seg=6, rot=(0, D(90), 0), jit=.02), box(I, (-.24, 0, .55), (.08, .13, .07), jit=.02)]

def bridge():
    """Side rails, posts and stone footings for a 2-tile-wide plank bridge; the deck itself is plank terrain. Spans 5 tiles along Y."""
    P = []
    for s_ in (-1, 1):
        x = s_ * 1.08
        for k in range(6):
            y = -2.5 + k
            P += [cyl(WOOD, (x, y, .32), .06, .07, .7, seg=5), cyl('#7a756c', (x, y, -.25), .16, .2, .6, seg=6, jit=.1)]
        P += [box('#7a5530', (x, 0, .62), (.08, 5.1, .08)), box('#6a4a2c', (x, 0, .38), (.06, 5.1, .06))]
        for k in range(5): P.append(box('#6a4a2c', (x, -2 + k, .5), (.05, .9, .05), rot=(D(14) * (1 if k % 2 else -1), 0, 0)))
    for k in range(10): P.append(box('#8a6a40' if k % 2 else '#7a5a36', (0, -2.25 + k * .5, .02), (2.1, .46, .06), jit=.08))
    return P

def ruin_tower():
    """A broken old watchtower: a ring of coursed stone, highest at the back, with fallen blocks."""
    P = []; R = 1.25
    for r in range(9):
        for k in range(14):
            a = (k + (r % 2) * .5) / 14 * math.tau; top = 9 - 6 * max(0, math.cos(a - .6)) ** 2   # the side facing the road has crumbled
            if r >= top or (r < 2 and abs(math.sin(a)) < .2 and math.cos(a) < 0): continue
            P.append(box(STONE if (k + r) % 3 else '#7d776c', (math.cos(a) * R, math.sin(a) * R, .17 + r * .34), (.6, .34, .34), rot=(0, 0, a + math.pi / 2), jit=.12))
    for k in range(7):
        a = k * 1.9; d = 1.8 + (k % 3) * .4
        P.append(box('#857f74', (math.cos(a) * d, math.sin(a) * d, .14), (.5, .32, .28), rot=(D(k * 13), D(k * 7), a), jit=.15))
    P.append(box('#6a6458', (0, 0, .05), (1.9, 1.9, .1), jit=.1))
    return P

def standing_stone():
    return [box('#8a857a', (0, 0, .85), (.5, .32, 1.7), rot=(D(3), D(-4), 0), jit=.18), box('#7a756c', (0, 0, .08), (.7, .5, .16), jit=.2)]

def rowboat():
    P = [cyl('#6a4a2c', (0, 0, .2), .42, .3, .36, seg=8, sc=(1, 2.6, 1), jit=.06), cyl('#3a5a7a', (0, 0, .36), .36, .36, .02, seg=8, sc=(1, 2.5, 1), jit=0),
         box('#8a6a40', (0, .35, .34), (.66, .16, .04)), box('#8a6a40', (0, -.45, .34), (.6, .16, .04))]
    P += [box('#a8875a', (.22, 0, .45), (.05, 1.4, .04), rot=(0, D(30), D(8))), box('#a8875a', (-.22, .1, .45), (.05, 1.4, .04), rot=(0, D(-30), D(-8)))]
    return P

def pier():
    """Posts and a rail for a 1-tile pier section (the deck is plank terrain)."""
    return [cyl(DARK, (x, y, -.15), .07, .08, 1.0, seg=5) for x in (-.48, .48) for y in (-.45, .45)] + [box('#7a5530', (.5, 0, .55), (.06, 1.0, .06)), cyl(DARK, (.5, 0, .3), .05, .05, .55, seg=5)]

def lighthouse():
    P = [cyl('#7d776c', (0, 0, .4), 1.6, 1.8, .8, seg=9, jit=.15)]
    for r in range(6): P.append(cyl('#e8e2d6' if r % 2 == 0 else '#b8342a', (0, 0, 1.2 + r * .9), .82 - r * .05, .85 - r * .05, .9, seg=10, jit=.03))
    P += [cyl('#3a3a3c', (0, 0, 6.65), .75, .75, .12, seg=10, jit=0), cyl('#ffe49a', (0, 0, 7.05), .45, .45, .7, seg=8, jit=0),
          cyl('#3a3a3c', (0, 0, 7.55), .62, .05, .5, seg=8, jit=0)]
    for k in range(8):
        a = k / 8 * math.tau; P.append(cyl('#3a3a3c', (math.cos(a) * .72, math.sin(a) * .72, 6.95), .02, .02, .5, seg=4))
    return P

def bench():
    return [box('#8a6a40', (0, 0, .42), (1.2, .36, .06)), box('#7a5a36', (0, .16, .7), (1.2, .06, .3))] + [box(DARK, (x, 0, .2), (.06, .32, .42)) for x in (-.5, .5)]

def inn_sign():
    return [cyl(WOOD, (0, 0, 1.1), .05, .06, 2.2, seg=5), box(WOOD, (.35, 0, 2.05), (.75, .06, .06)), box('#2e4a6a', (.5, 0, 1.68), (.5, .04, .42), jit=.04),
            box('#d8a830', (.5, -.03, 1.7), (.26, .02, .18), jit=0), cyl('#d8a830', (.5, -.03, 1.7), .12, .12, .02, seg=8, rot=(D(90), 0, 0), jit=0)]

def lamp():
    return [cyl('#333336', (0, 0, .85), .05, .07, 1.7, seg=6), cyl('#333336', (0, 0, .05), .13, .15, .1, seg=6), box('#333336', (.12, 0, 1.62), (.3, .04, .04)),
            box('#ffd27a', (.26, 0, 1.5), (.16, .16, .2), jit=0), cyl('#333336', (.26, 0, 1.65), .13, 0, .1, seg=4, rot=(0, 0, math.pi/4))]

def barrel():
    return [cyl('#7a5230', (0, 0, .28), .22, .24, .56, seg=8, jit=.08), cyl('#4a4a4c', (0, 0, .12), .245, .245, .04, seg=8, jit=0), cyl('#4a4a4c', (0, 0, .44), .235, .235, .04, seg=8, jit=0)]

def crate():
    return [box('#8a6a3a', (0, 0, .28), (.56, .56, .56), jit=.08), box('#6a4e2a', (0, 0, .48), (.58, .58, .06)), box('#6a4e2a', (0, 0, .08), (.58, .58, .06)), box('#6a4e2a', (0, -.285, .28), (.06, .02, .5), rot=(0, D(45), 0))]

def woodpile():
    P = []
    for k in range(6): P.append(cyl('#7a5530' if k % 2 else '#6a4a2c', (0, (k % 3 - 1)*.15 + (k > 2)*.07, .08 + (k // 3)*.13), .07, .07, .7, seg=6, rot=(0, math.pi/2, 0)))
    return P

def coop():
    return [box('#8a6238', (0, 0, .42), (.8, .7, .56), jit=.08), cyl('#9a4632', (0, 0, .85), .55, .0, .4, seg=4, rot=(0, 0, math.pi/4), sc=(1, .9, 1)), box('#2a1a0a', (0, -.36, .38), (.2, .02, .22), jit=0),
            *[box(WOOD, (x, y, .07), (.06, .06, .14)) for x in (-.35, .35) for y in (-.3, .3)]]

def scarecrow():
    return [cyl(WOOD, (0, 0, .65), .03, .035, 1.3, seg=5), cyl(WOOD, (0, 0, 1.0), .025, .025, .9, seg=5, rot=(0, math.pi/2, 0)), cyl('#8a6a3a', (0, 0, .95), .12, .16, .4, seg=6),
            ico('#d8c08a', (0, 0, 1.28), (.11, .11, .11), sub=1), cyl('#6a5a3a', (0, 0, 1.42), .18, .0, .2, seg=6), cyl('#6a5a3a', (0, 0, 1.36), .23, .23, .02, seg=8)]

def signpost():
    return [cyl(WOOD, (0, 0, .7), .04, .05, 1.4, seg=5), box('#9a7448', (.2, 0, 1.25), (.5, .04, .12)), box('#9a7448', (0, -.2, 1.05), (.04, .5, .12)), box('#9a7448', (-.18, .1, .85), (.46, .04, .12), rot=(0, 0, -.4))]

def stump():
    # felled at waist-ish height (the game cuts trees at y = .48): bark, pale cut face, a little hinge splinter and root flare
    return [cyl('#7a5530', (0, 0, .24), .16, .22, .48, seg=7, jit=.1), cyl('#d8b27a', (0, 0, .485), .145, .145, .012, seg=7, jit=.04),
            box('#c8a06a', (.03, -.02, .51), (.12, .02, .05), jit=.05)] + \
           [cyl('#6a4828', (math.sin(a) * .2, math.cos(a) * .2, .05), .06, .02, .12, seg=5, rot=(math.cos(a) * 1.1, 0, -math.sin(a) * 1.1)) for a in (.4, 2.3, 4.4)]

def chicken():
    W = '#f2eee4'
    return [ico(W, (0, 0, .3), (.17, .21, .15), sub=1, jit=.06), ico(W, (0, -.16, .45), (.08, .08, .09), sub=1, jit=.05), cyl('#e8a33a', (0, -.25, .44), .025, 0, .07, seg=4, rot=(D(90), 0, 0)),
            box('#d23a2a', (0, -.16, .55), (.025, .1, .05), jit=0), box('#d23a2a', (0, -.22, .39), (.02, .02, .05), jit=0), cyl('#ece6d8', (0, .2, .4), .08, .0, .2, seg=4, rot=(D(-50), 0, 0)),
            ico('#e6dfd0', (.15, 0, .32), (.03, .14, .08), sub=1), ico('#e6dfd0', (-.15, 0, .32), (.03, .14, .08), sub=1),
            cyl('#e8a33a', (.05, 0, .09), .012, .012, .18, seg=4), cyl('#e8a33a', (-.05, 0, .09), .012, .012, .18, seg=4),
            box('#1a1a1a', (.045, -.22, .47), (.012, .01, .015), jit=0), box('#1a1a1a', (-.045, -.22, .47), (.012, .01, .015), jit=0)]

def fence_post(): return [cyl('#6a4a2a', (0, 0, .35), .05, .05, .7, seg=4), cyl('#6a4a2a', (0, 0, .73), .05, .0, .06, seg=4)]
def fence_rail(): return [box('#7a5530', (0, 0, 0), (1.0, .05, .07))]

STATIC = {
    'tree_tree': lambda: C.tree('tree'), 'tree_oak': lambda: C.tree('oak'), 'tree_willow': lambda: C.tree('willow'), 'tree_pine': lambda: C.tree('pine'), 'stump': stump,
    'rock_empty': lambda: C.rock(None), 'cottage': cottage, 'bank_hall': bank_hall, 'chest': chest, 'stall': stall, 'well': well, 'range': range_,
    'lamp': lamp, 'barrel': barrel, 'crate': crate, 'woodpile': woodpile, 'coop': coop, 'scarecrow': scarecrow, 'signpost': signpost, 'chicken': chicken,
    'fence_post': fence_post, 'fence_rail': fence_rail, 'furnace': furnace, 'anvil': anvil,
    'bridge': bridge, 'ruin_tower': ruin_tower, 'standing_stone': standing_stone, 'rowboat': rowboat, 'pier': pier, 'lighthouse': lighthouse, 'bench': bench, 'inn_sign': inn_sign}

def gltf_export(path, objs, anim=False):
    for o in bpy.context.scene.objects: o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=not anim, export_animations=anim, export_yup=True)
    if anim: kw.update(export_animation_mode='ACTIONS', export_skins=True, export_force_sampling=True, export_frame_step=1)
    for k, v in [('export_vertex_color', 'ACTIVE'), ('export_all_vertex_colors', True)]:
        try: bpy.ops.export_scene.gltf.get_rna_type().properties[k]; kw[k] = v
        except Exception: pass
    bpy.ops.export_scene.gltf(**kw)

def glb_summary(path):
    d = open(path, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl])
    return {'kb': len(d) // 1024, 'meshes': len(J.get('meshes', [])), 'anims': [a.get('name') for a in J.get('animations', [])], 'skins': len(J.get('skins', [])),
            'color': any('COLOR_0' in p['attributes'] for m in J.get('meshes', []) for p in m['primitives'])}

def export_all():
    os.makedirs(OUT, exist_ok=True); report = {}
    only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
    for name, fn in STATIC.items():
        if only and name not in only: continue
        C.reset(); o = C.model(name, fn()); gltf_export(os.path.join(OUT, name + '.glb'), [o]); report[name] = glb_summary(os.path.join(OUT, name + '.glb'))
    for kind in ('copper', 'tin', 'iron', 'coal'):
        if only and 'rock_' + kind not in only: continue
        C.reset(); C.R.seed(4); o = C.model('rock_' + kind, C.rock(kind)); C.color_ore(o, kind); p = os.path.join(OUT, 'rock_' + kind + '.glb'); gltf_export(p, [o]); report['rock_' + kind] = glb_summary(p)
    for kind in ('axe', 'pickaxe', 'net', 'rod', 'pot', 'pan', 'tinderbox', 'hammer', 'knife'):
        if only and 'prop_' + kind not in only: continue
        C.reset(); o = RG.prop(kind); p = os.path.join(OUT, 'prop_' + kind + '.glb'); gltf_export(p, [o]); report['prop_' + kind] = glb_summary(p)
    for nm, c in [('adventurer', Hh.ADVENTURER), ('fennick', Hh.FENNICK), ('mara', Hh.MARA), ('wren', Hh.WREN)]:
        if only and nm not in only: continue
        C.reset(); arm, mesh, k = RG.build_rigged(c, nm)
        RG.all_anims(arm, k, None if nm == 'adventurer' else ['idle', 'walk'])
        arm.animation_data.action = None
        for pb in arm.pose.bones: pb.rotation_euler = (0, 0, 0); pb.location = (0, 0, 0)
        p = os.path.join(OUT, nm + '.glb'); gltf_export(p, [arm, mesh], anim=True); report[nm] = glb_summary(p)
    for k, v in report.items(): print(k, v, flush=True)

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what == 'all': export_all()
    if what == 'preview':
        C.reset(); Hh.light(); C.terrain(16)
        x = -7
        for name in ['cottage', 'bank_hall', 'stall', 'well', 'range', 'lamp', 'barrel', 'crate', 'woodpile', 'coop', 'scarecrow', 'signpost', 'stump', 'chicken', 'chest']:
            o = C.model(name, STATIC[name]()); w = {'cottage': 3.6, 'bank_hall': 5.8, 'range': 3, 'stall': 2.2}.get(name, 1.2); o.location = (x + w/2, 0, .05); x += w + .2
        o = RG.build_rigged(Hh.ADVENTURER, 'adv')[0]; o.location = (-1.0, -2.5, .05)
        C.camera((0, -16, 6.5), (0, 0, 1.2), 32); C.render('/tmp/ashvale-samples/village-props.png', 1600, 700, 24)
