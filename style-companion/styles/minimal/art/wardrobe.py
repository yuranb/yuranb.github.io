"""衣柜：每个函数画一件。坐标单位约等于毫米，中线 x=0。运行 python wardrobe.py 输出目录 [名字…]"""
import math
import sys
import numpy as np
from scipy.ndimage import gaussian_filter
from cloth import Piece, curve, mirror, flip, hexrgb

GOLD, STEEL = '#d9a441', '#c9ccd0'


def shade(color, f):
    c = hexrgb(color)
    c = c * f if f <= 1 else c + (1 - c) * (f - 1)
    return '#' + ''.join('%02x' % int(round(255 * min(1, v))) for v in c)


# ---------------------------------------------------------------- 上装
def body_half(nw, nd, sw, sd, bw, ay, hw, L, vx=0, vd=None):
    neck = [(vx, vd if vd is not None else nd, 1), (nw * (.62 if vd is None else .55), nd * .62 if vd is None else vd * .5), (nw, 0, 1)]
    if vd is not None:
        neck = [(vx, vd, 1), (nw, 0, 1)]
    return neck + [(sw * .62, sd * .5), (sw, sd, 1), (sw - 16, sd + (ay - sd) * .45), (bw - 8, ay - 26), (bw, ay, 1),
                   (bw - 5, (ay + L) / 2), (hw, L, 1), (hw * .5, L + 8), (0, L + 10, 1)]


def sleeve(sw, sd, bw, ay, out, sl, cw, wide=1.0):
    ym = (sd + sl) * .52
    xo = sw + 30 * wide + (out + cw / 2 - 30 * wide) * .46
    return [(sw - 40, sd - 2, 1), (sw + 2, sd + 4), (sw + 38 * wide, sd + 84), (xo, ym), (sw + out + cw / 2, sl, 1),
            (sw + out - cw / 2, sl + 18, 1), (xo - cw * 1.14 * (.75 + .25 * wide), ym + 22), (bw - 8, ay + 14), (bw - 60, ay - 30, 1)]


def sleeve_folds(sw, sd, bw, ay, out, sl, a=9):
    ex, ey = sw + out * .5 - 14, (sd + sl) * .54
    return [([(ex - 48, ey - 18), (ex, ey - 2), (ex + 52, ey - 34)], 24, a),
            ([(ex - 40, ey + 34), (ex + 8, ey + 30), (ex + 54, ey + 2)], 20, a * .8),
            ([(bw + 4, ay + 8), (sw + 18, ay - 40), (sw + 40, sd + 74)], 34, a * .9),
            ([(ex - 10, ey + 90), (ex + 26, ey + 84), (ex + 62, ey + 60)], 20, a * .6)]


def body_folds(bw, ay, L, a=8, s=1):
    return [([(s * (bw - 10), ay + 4), (s * bw * .80, ay - 54), (s * bw * .70, ay - 120)], 26, a * .6),
            ([(s * (bw - 6), ay + 90), (s * bw * .84, ay + 190), (s * bw * .62, ay + 330)], 50, a * .7),
            ([(s * bw * .8, L - 150), (s * bw * .74, L - 70), (s * bw * .78, L - 8)], 40, a * .9),
            ([(s * bw * .36, L - 210), (s * bw * .42, L - 100), (s * bw * .34, L - 6)], 48, a * .7)]


def leaf_collar(p, color, kind, nw=74, tip=(58, 118), stitch=None, spread=20, **kw):
    for sgn in (-1, 1):
        half = [(4, 40, 1), (nw * .55, 14), (nw - 4, -16, 1), (nw + spread + 6, 22), (nw + spread + 2, 62), (tip[0] + 22, tip[1], 1), (tip[0] - 40, tip[1] * .66)]
        q = half if sgn > 0 else flip(half)
        p.part(q, color, kind, puff=(16, 8), rumple=.6, drop=.4, dropsize=7, **kw)
        if stitch:
            e = [(tip[0] - 36, tip[1] * .66 - 3), (tip[0] + 14, tip[1] - 10, 1), (nw + spread - 4, 62), (nw + spread - 3, 24)]
            p.seam(e if sgn > 0 else flip(e), 1.4, .05, stitch)


def top(p, color, kind, nw=74, nd=60, sw=205, sd=42, bw=212, ay=250, hw=212, L=690, out=128, sl=640, cw=92,
        inner=None, puff=(24, 10), fold=8, rumple=1.8, open_front=False, vx=0, vd=None, short=False, wide=1.0,
        cuff=None, hem=None, sleeve_kw=None, body_kw=None, back=True, **kw):
    inner = inner or shade(color, .62)
    sleeve_kw, body_kw = {**kw, **(sleeve_kw or {})}, {**kw, **(body_kw or {})}
    if back:
        bottom = vd + 16 if vd else nd + 26
        p.part(mirror([(0, -16), (nw * .6, -13), (nw + 6, 0, 1), (max(nw * .8, abs(vx) + 12), bottom * .6), (abs(vx) + 12, bottom, 1), (0, bottom, 1)]), inner, kind, puff=(8, 3), rumple=.6, drop=0, **{k: v for k, v in kw.items() if k == 'grain'})
    for sgn in (-1, 1):
        o, s = (out, sl) if sgn > 0 else (out + 14, sl - 8)
        S = sleeve(sw, sd, bw, ay, o, s, cw, wide)
        if short:
            S = [(sw - 40, sd - 2, 1), (sw + 2, sd + 4), (sw + 62, sd + 84), (sw + 122, 246, 1), (sw + 26, 300, 1), (bw - 8, ay + 14), (bw - 60, ay - 30, 1)]
        F = [] if short else sleeve_folds(sw, sd, bw, ay, o, s, fold * 1.15)
        ang = math.degrees(math.atan2(o, s - sd)) * -sgn
        p.part(S if sgn > 0 else flip(S), color, kind, puff=puff, folds=[(q if sgn > 0 else flip(q), w, a) for q, w, a in F], rumple=rumple, ang=ang, **sleeve_kw)
        if cuff:
            cl, cc, ck, cr = cuff
            ax, ay_ = sw + o, s
            dx, dy = o / math.hypot(o, s - sd) * cl * .9, cl
            C = [(ax + cw / 2 + 3, ay_ - 6, 1), (ax + cw / 2 - 2 + dx, ay_ + dy - 6, 1), (ax - cw / 2 + 6 + dx, ay_ + dy + 8, 1), (ax - cw / 2 - 2, ay_ + 10, 1)]
            p.part(C if sgn > 0 else flip(C), cc, ck, puff=(14, 9), rumple=.7, ang=ang, drop=.3, dropsize=5, **({'grain': cr} if cr else {}))
    B = body_half(nw, nd, sw, sd, bw, ay, hw, L, vx, vd)
    folds = body_folds(bw, ay, L, fold) + body_folds(bw, ay, L - 14, fold, -1)
    if open_front:
        Lh = [(q if i else (-0, q[1], *q[2:])) for i, q in enumerate(B)]
        left = flip([(-vx if i == 0 else q[0], *q[1:]) for i, q in enumerate(Lh)][:-1] + [(-vx, L + 10, 1)])
        p.part(left, color, kind, puff=puff, folds=folds, rumple=rumple, **body_kw)
        right = B[:-1] + [(vx, L + 10, 1)]
        right[0] = (vx, B[0][1], 1)
        p.part(right, color, kind, puff=puff, folds=folds, rumple=rumple, drop=.5, dropsize=5, **{k: v for k, v in body_kw.items() if k not in ('drop', 'dropsize')})
    else:
        p.part(mirror(B), color, kind, puff=puff, folds=folds, rumple=rumple, **body_kw)
    if hem:
        hl, hc, hk, hr = hem
        H = [(0, L - 2), (hw * .5, L - 2), (hw + 2, L - 8, 1), (hw - 6, L + hl * .5), (hw - 14, L + hl, 1), (hw * .5, L + hl + 7), (0, L + hl + 9)]
        p.part(mirror(H), hc, hk, puff=(16, 10), rumple=.7, drop=.3, dropsize=5, **({'grain': hr} if hr else {}))


def neck_rib(p, color, nw, nd, w=20, kind='rib', grain=.6):
    pts = [(-nw - 1, 0), (-nw * .72, nd * .66), (0, nd + 2), (nw * .72, nd * .66), (nw + 1, 0)]
    p.stroke([(-nw, 0), (-nw * .5, -14), (nw * .5, -14), (nw, 0)], w * .8, shade(color, .82), kind, grain=grain, drop=.2)
    p.stroke(pts, w, color, kind, grain=grain, drop=.32, dropsize=5)


def tee(color='#f4f2ec', stripe=None, seed=3):
    p = Piece((-400, -50, 400, 640), 1000, seed)

    def pat(pc, base):
        if not stripe:
            return base
        y = pc.yy / pc.k + pc.org[1] + 5 * np.sin(pc.xx / pc.k / 95)
        on = ((y % 54) < 17) & (y > 120)
        on = gaussian_filter(on.astype(float), .8)[..., None]
        return base * (1 - on) + hexrgb(stripe) * on
    top(p, color, 'cotton', nw=78, nd=66, sw=208, sd=44, bw=214, ay=236, hw=216, L=668, out=74, sl=268, cw=150, short=True, fold=10, rumple=1.7, rscale=(48, 90),
        inner=shade(color, .8), pattern=pat)
    neck_rib(p, color, 78, 66, 19)
    p.seam([(-212, 650), (0, 580), (212, 650)], 1.5, .12, None)
    p.seam([(-212, 656), (0, 666), (212, 656)], 1.5, .1, None)
    return p


def shirt(color='#bcd3ea', seed=5, stitch='#ffffff'):
    p = Piece((-400, -60, 400, 640), 1050, seed)
    top(p, color, 'cotton', nd=70, L=700, out=122, sl=600, cw=84, fold=11, rumple=3, cuff=(56, color, 'cotton', None), inner=shade(color, .78))
    p.part([(-21, 66, 1), (21, 66, 1), (22, 708, 1), (-20, 709, 1)], color, 'cotton', puff=(6, 3), rumple=.8, drop=.3, dropsize=4)
    p.seam([(-15, 80), (-14, 700)], 1.2, .08, stitch)
    p.seam([(16, 80), (17, 700)], 1.2, .08, stitch)
    p.part([(74, 210, 1), (166, 210, 1), (166, 300, 1), (120, 326, 1), (74, 300, 1)], color, 'cotton', puff=(5, 3), rumple=.8, drop=.24, dropsize=4)
    p.seam([(78, 228), (163, 228)], 1.2, .1)
    leaf_collar(p, color, 'cotton', tip=(66, 128))
    for y in (118, 214, 312, 410, 508, 606):
        p.disc(0, y, 7.5, '#fbfaf5', 'plain', holes=4)
    return p


def turtleneck(color='#f7ebcf', seed=7, kind='cable'):
    p = Piece((-400, -110, 400, 620), 1050, seed)
    top(p, color, kind, nw=80, nd=20, L=640, out=126, sl=590, cw=92, fold=12, rumple=2.4, cuff=(62, color, 'rib', .8), hem=(54, color, 'rib', .8), back=False, puff=(34, 18))
    p.part(mirror([(0, -92), (60, -90), (84, -78, 1), (88, -20), (104, 24), (60, 54), (0, 62)]), color, 'rib', puff=(20, 14), rumple=1, grain=.8, drop=.4)
    p.part(mirror([(0, -96), (62, -94), (90, -84), (94, -40), (92, -8), (50, 8), (0, 12)]), color, 'rib', puff=(16, 12), rumple=1, grain=.8, drop=.4, dropsize=6)
    return p


def crewknit(color='#7c1f2b', seed=8):
    p = Piece((-400, -60, 400, 620), 1050, seed)
    top(p, color, 'cable', nw=82, nd=58, L=640, out=126, sl=590, cw=92, fold=12, rumple=2.4, cuff=(58, color, 'rib', .8), hem=(52, color, 'rib', .8), puff=(34, 18))
    neck_rib(p, color, 84, 58, 30, grain=.8)
    return p


def hoodie(color='#a9adb0', seed=9):
    p = Piece((-400, -150, 400, 640), 1050, seed)
    top(p, color, 'cotton', nw=96, nd=70, L=650, out=130, sl=596, cw=100, wide=1.3, fold=14, rumple=3, cuff=(56, shade(color, .95), 'rib', .7), hem=(54, shade(color, .95), 'rib', .7), puff=(34, 18), sw=212)
    p.part(mirror([(0, 372), (100, 372, 1), (150, 470), (158, 600, 1), (0, 604)]), color, 'cotton', puff=(10, 6), rumple=1.6, drop=.34)
    p.part(mirror([(0, -126), (84, -112), (136, -40), (132, 40), (84, 96), (0, 124)]), color, 'cotton', puff=(40, 26), rumple=2.4, drop=.4)
    p.part(mirror([(0, -78), (56, -62), (78, -6), (52, 58), (0, 112, 1)]), shade(color, .52), 'cotton', puff=(20, -12), rumple=1.2, drop=0)
    p.seam([(-96, -36), (-84, 36), (-36, 92), (0, 118)], 2, .2)
    p.seam([(96, -36), (84, 36), (36, 92), (0, 118)], 2, .2)
    for s in (-1, 1):
        p.stroke([(s * 34, 88), (s * 40, 170), (s * 30, 262), (s * 38, 300 + 14 * s)], 9, '#f3f1ec', 'canvas', drop=.4, dropsize=5)
        p.disc(s * 36, 92, 8, STEEL, 'metal')
    return p


def denim(color='#4f79a8', seed=11):
    p = Piece((-400, -60, 400, 690), 1100, seed)
    st = '#dca45c'
    top(p, color, 'denim', nd=60, L=560, bw=218, hw=206, out=134, sl=560, cw=100, open_front=True, vx=-14, vd=70, wear=.24, fold=12, rumple=3.4, wide=1.2,
        cuff=(58, color, 'denim', None), hem=(56, color, 'denim', None), inner=shade(color, 1.25))
    p.seam([(-14, 80), (-14, 612)], 2.2, .4)
    p.seam([(30, 84), (31, 612)], 1.6, .12, st)
    for s in (-1, 1):
        p.seam([(s * 208, 172), (s * 110, 168), (s * 26, 176)], 2.4, .3, st, 0)
        for x in (74, 122):
            p.seam([(s * x, 180), (s * (x - 14), 380), (s * (x - 28), 556)], 2, .24, st, (-3, 4))
        fl = [(s * 52, 176, 1), (s * 162, 172, 1), (s * 162, 214, 1), (s * 107, 240, 1), (s * 52, 218, 1)]
        p.part(fl, color, 'denim', puff=(8, 5), rumple=.8, wear=.3, drop=.4, dropsize=5)
        p.seam([(s * 58, 214), (s * 107, 233, 1), (s * 156, 210)], 1.4, .05, st)
        p.disc(s * 107, 222, 8.5, '#c98d4a', 'metal')
        p.seam([(s * 206, 60), (s * 192, 150), (s * 204, 226)], 2.4, .3, st, -5 * s)
        p.seam([(s * 200, 560), (s * 100, 566), (s * 10, 568)], 2, .3, st)
    leaf_collar(p, color, 'denim', nw=78, tip=(74, 134), stitch=st, wear=.3)
    for y in (142, 236, 330, 424, 512, 588):
        p.disc(8, y, 9.5, '#c98d4a', 'metal')
    return p


def sleeve_x(i):
    return 238 + i * 3


def lapels(p, color, kind, nw, vd, vx, wide=100, y0=112, **kw):
    for s in (-1, 1):
        x = vx if s > 0 else -vx
        lap = [(nw - 14, 70, 1), (nw + 14, y0, 1), (nw + wide * .62, y0 - 16, 1), (nw + wide * .60, y0 + 70), (nw * .62 + 26, vd * .72), (s * x * s + 2 if s > 0 else 2, vd + 4, 1), (nw * .34, vd * .56)]
        col = [(nw * .60, -14), (nw - 8, -22, 1), (nw + 34, 10), (nw + wide * .56, y0 - 34, 1), (nw + 14, y0 + 2, 1), (nw - 26, 62)]
        if s < 0:
            lap, col = flip(lap), flip(col)
        p.part(lap, color, kind, puff=(14, 8), rumple=.7, drop=.5, dropsize=9, **kw)
        p.part(col, color, kind, puff=(14, 8), rumple=.6, drop=.34, dropsize=6, **kw)


def blazer(color='#bb8450', seed=13, lining='#e6d6bd', button='#5d4026', kind='wool', pattern=None):
    p = Piece((-400, -60, 400, 790), 1100, seed)
    kw = {'pattern': pattern}
    top(p, color, kind, nw=72, L=720, sw=208, sd=36, bw=206, hw=224, out=86, sl=648, cw=96, vx=-22, vd=350, open_front=True, inner=lining, fold=8, rumple=2, body_kw=kw, sleeve_kw=kw)
    p.seam([(-22, 356), (-24, 640), (-4, 722)], 2, .32)
    for s in (-1, 1):
        fl = [(s * 78, 470, 1), (s * 190, 464, 1), (s * 194, 504, 1), (s * 80, 512, 1)]
        p.part(fl, color, kind, puff=(8, 5), rumple=.6, drop=.4, dropsize=5, pattern=pattern)
        p.seam([(s * 100, 250), (s * 92, 380), (s * 104, 468)], 2, .18)
        for i in range(3):
            p.disc(s * (sleeve_x(i)), 566 + i * 24, 7, button, 'plain', holes=4)
    p.part([(92, 226, 1), (168, 214, 1), (170, 234, 1), (94, 246, 1)], color, kind, puff=(5, 3), rumple=.3, drop=.3, dropsize=3, pattern=pattern)
    lapels(p, color, kind, 72, 350, -22, pattern=pattern)
    for y in (386, 476):
        p.disc(0, y, 12.5, button, 'plain', holes=4)
    return p


def coat(color='#c69a66', seed=17, lining='#7d5a38', button='#4a3220'):
    p = Piece((-400, -60, 400, 1010), 1200, seed)
    top(p, color, 'wool', nw=74, L=940, sw=214, sd=38, bw=212, hw=244, out=82, sl=668, cw=106, vx=-74, vd=330, open_front=True, inner=lining, fold=10, rumple=2.4)
    p.seam([(-74, 336), (-77, 640), (-76, 944)], 2.4, .36)
    for s in (-1, 1):
        fl = [(s * 96, 560, 1), (s * 208, 552, 1), (s * 214, 604, 1), (s * 98, 614, 1)]
        p.part(fl, color, 'wool', puff=(10, 6), rumple=.6, drop=.42, dropsize=6)
        C = [(s * 232, 592, 1), (s * 338, 576, 1), (s * 342, 600, 1), (s * 236, 618, 1)]
        p.part(C, color, 'wool', puff=(6, 5), rumple=.3, drop=.35, dropsize=5)
    lapels(p, color, 'wool', 74, 330, -40, wide=128, y0=124)
    for y in (372, 474, 576):
        for x in (-46, 58):
            p.disc(x, y, 15, button, 'plain', holes=4)
    return p


def puffer(color='#ee6a2c', seed=19, inner='#2b2b30'):
    p = Piece((-400, -120, 400, 640), 1100, seed)
    n = 7

    def qb(pc):
        y = (pc.yy / pc.k + pc.org[1])
        x = (pc.xx / pc.k + pc.org[0])
        return (y - 40 + 14 * np.cos(x / 120)) / 86

    def qs(pc):
        y = (pc.yy / pc.k + pc.org[1])
        x = np.abs(pc.xx / pc.k + pc.org[0])
        return ((y - 30) * .93 + (x - 200) * .36) / 80
    top(p, color, 'nylon', nw=88, nd=40, sw=226, sd=44, bw=240, ay=262, hw=238, L=640, out=134, sl=596, cw=120, wide=1.7, open_front=True, vx=-4, vd=60,
        inner=inner, puff=(46, 26), fold=5, rumple=1.2, sleeve_kw={'quilt': qs}, body_kw={'quilt': qb}, cuff=(34, shade(color, .7), 'rib', .7), hem=(34, shade(color, .7), 'rib', .7))
    p.part([(-16, 50, 1), (18, 50, 1), (18, 668, 1), (-16, 668, 1)], shade(color, .86), 'nylon', puff=(8, 6), rumple=.8, drop=.4, dropsize=5)
    p.stroke([(2, 54), (2, 666)], 9, '#2a2a2e', 'metal', drop=.2, dropsize=3)
    p.part([(-4, 96, 1), (9, 96, 1), (12, 142), (2, 150), (-7, 142)], STEEL, 'metal', puff=(4, 4), rumple=0, drop=.4, dropsize=4)

    def qc(pc):
        return (pc.yy / pc.k + pc.org[1] + 100) / 74
    p.part(mirror([(0, -96), (84, -92), (122, -62), (130, 10), (108, 66), (54, 84), (0, 88)]), color, 'nylon', puff=(40, 26), rumple=1, quilt=qc, drop=.5)
    p.part(mirror([(0, -72), (68, -68), (92, -44), (70, -22), (0, -12)]), inner, 'nylon', puff=(14, -8), rumple=.8, drop=0)
    p.stroke([(2, -10), (2, 88)], 9, '#2a2a2e', 'metal', drop=.2, dropsize=3)
    for s in (-1, 1):
        p.seam([(s * 120, 430), (s * 178, 540)], 7, .55)
    return p


def cardigan(color='#f8ecd2', seed=23, button='#b98d5a'):
    p = Piece((-400, -60, 400, 700), 1080, seed)
    top(p, color, 'cable', nw=82, L=580, sw=206, bw=214, hw=206, out=128, sl=560, cw=96, vx=-18, vd=270, open_front=True, fold=12, rumple=2.4, puff=(34, 18), inner=shade(color, .72),
        cuff=(60, color, 'rib', .8), hem=(56, color, 'rib', .8), wide=1.3)
    band = [(-84, -6), (-62, 90), (-22, 230), (-4, 290), (-2, 640)]
    p.stroke([(84, -6), (62, 90), (24, 230), (0, 290), (0, 636)], 34, color, 'rib', grain=.6, drop=.42, dropsize=6)
    p.stroke([(-84, -6), (-62, 90), (-26, 226), (-10, 272)], 34, color, 'rib', grain=.6, drop=.42, dropsize=6)
    p.stroke([(-84, -4), (-50, -24), (50, -24), (84, -4)], 28, color, 'rib', grain=.6, drop=.3, dropsize=5)
    for y in (306, 388, 470, 552, 616):
        p.disc(0, y, 12, button, 'plain', holes=4)
    return p


def overshirt(color='#8a5a36', seed=29, kind='suede', button='#3a2516'):
    p = Piece((-400, -60, 400, 770), 1080, seed)
    top(p, color, kind, nd=62, L=690, bw=220, hw=220, sw=212, out=128, sl=610, cw=98, open_front=True, vx=-20, vd=74, fold=10, rumple=2.6, cuff=(54, color, kind, None), wide=1.2, inner=shade(color, .6))
    p.seam([(-20, 84), (-20, 698)], 2.2, .4)
    p.seam([(24, 88), (25, 698)], 1.6, .2)
    for s in (-1, 1):
        for y, h, a, b in ((196, 110, 62, 166), (460, 150, 54, 178)):
            p.part([(s * a, y + 12, 1), (s * b, y + 8, 1), (s * (b + 2), y + h, 1), (s * (a + 2), y + h + 4, 1)], color, kind, puff=(8, 5), rumple=1, drop=.34, dropsize=5)
            p.part([(s * (a - 4), y, 1), (s * (b + 4), y - 4, 1), (s * (b + 4), y + 30, 1), (s * (a + b) / 2, y + 48, 1), (s * (a - 4), y + 34, 1)], color, kind, puff=(7, 5), rumple=.5, drop=.42, dropsize=5)
            p.disc(s * (a + b) / 2, y + 30, 8, button, 'plain', holes=4)
    leaf_collar(p, color, kind, nw=78, tip=(74, 134))
    for y in (150, 254, 358, 462, 566, 580):
        p.disc(3, y, 9.5, button, 'plain', holes=4)
    return p


# ---------------------------------------------------------------- 下装
def trousers(color='#ece3d1', kind='cotton', seed=31, ww=128, hip=172, knee=88, hem=80, L=980, spread=96, crease=True, belt=None, stitch=None, wear=0, button='#f5efe2', rumple=2.4, cuffs=False):
    p = Piece((-300, -40, 300, L + 40), 1200, seed)
    p.part(mirror([(0, -12), (ww * .7, -10), (ww, 2, 1), (ww * .7, 26), (0, 34)]), shade(color, .6), kind, puff=(6, -3), rumple=.4, drop=0)
    for s in (-1, 1):
        cx = spread
        leg = [(-7, 14, 1), (ww * .5, 10), (ww, 4, 1), (hip - 6, 120), (hip, 220), (cx + knee + 6, L * .58), (cx + hem, L, 1), (cx, L + 8), (cx - hem, L + 4, 1), (cx - knee + 2, L * .6), (6, 318), (-9, 262, 1)]
        F = [([(8, 258), (70, 232), (150, 238)], 28, 9), ([(12, 288), (76, 292), (150, 330)], 34, 8), ([(26, 330), (80, 372), (120, 440)], 40, 7),
             ([(cx - 70, L * .56), (cx, L * .585), (cx + 66, L * .55)], 34, 7), ([(cx - 66, L * .63), (cx, L * .645), (cx + 60, L * .62)], 30, 5), ([(cx - 58, L - 60), (cx, L - 44), (cx + 60, L - 70)], 26, 6)]
        if crease:
            F = [(q, w, a * .55) for q, w, a in F] + [([(cx - 20, 60), (cx + 4, 400), (cx + 2, L * .7), (cx, L)], 11, 7)]
        p.part(leg if s > 0 else flip(leg), color, kind, puff=(30, 13), folds=[(q if s > 0 else flip(q), w, a) for q, w, a in F], rumple=rumple, rscale=(30, 80), wear=wear, drop=.5, dropsize=8)
        pk = [(ww * .62, 34), (ww * .8, 92), (hip - 12, 122)]
        p.seam(pk if s > 0 else flip(pk), 3, .36, stitch)
        if cuffs:
            C = [(cx - hem - 3, L - 44, 1), (cx + hem + 3, L - 48, 1), (cx + hem + 2, L + 4, 1), (cx, L + 12), (cx - hem - 2, L + 8, 1)]
            p.part(C if s > 0 else flip(C), color, kind, puff=(10, 7), rumple=.8, wear=wear, drop=.4, dropsize=5)
    p.seam([(4, 38), (30, 120), (20, 190), (-4, 236)], 1.8, .16, stitch)
    p.part(mirror([(0, 2), (ww * .6, 0), (ww, -8, 1), (ww + 2, 30, 1), (ww * .6, 38), (0, 40)]), color, kind, puff=(10, 6), rumple=.6, wear=wear, drop=.36, dropsize=5)
    for x in (-ww * .62, ww * .62):
        p.part([(x - 7, -9, 1), (x + 7, -9, 1), (x + 7, 44, 1), (x - 7, 44, 1)], color, kind, puff=(5, 5), rumple=.2, wear=wear, drop=.4, dropsize=4)
    p.disc(4, 20, 10, '#c98d4a' if stitch else button, 'metal' if stitch else 'plain', holes=0 if stitch else 4)
    return p


def jeans(color='#5c7fa6', seed=33):
    return trousers(color, 'denim', seed, knee=80, hem=70, crease=False, stitch='#dca45c', wear=.26, rumple=3.2, cuffs=True, L=960)


def pleated(color='#26262b', seed=35, kind='wool'):
    p = Piece((-330, -30, 330, 700), 1100, seed)
    n = 17

    def pleat(pc):
        y = pc.yy / pc.k + pc.org[1]
        x = pc.xx / pc.k + pc.org[0]
        w = 128 + (290 - 128) * np.clip((y - 20) / 640, 0, 1) ** .9
        t = (x / w + 1) / 2 * n + .06 * np.sin(y / 90)
        f = t % 1
        return 15 * (np.clip(f / .84, 0, 1) ** 1.6 * (f < .84) + (1 - (f - .84) / .16) * (f >= .84)) * np.clip((y - 30) / 140, .35, 1)
    hem = []
    for i in range(n + 1):
        x = -290 + 580 * i / n
        y = 660 - 20 * (abs(x) / 290) ** 2
        hem += [(x, y + 7, 1), (x + 4, y - 3, 1)] if 0 < i < n else [(x, y, 1)]
    p.part([(128, 20, 1), (212, 330), (290, 640, 1)] + hem[::-1][1:-1] + [(-290, 640, 1), (-212, 330), (-128, 20, 1)], color, kind, puff=(14, 7), rumple=1.6, field=pleat, contrast=1.15)
    p.part(mirror([(0, 2), (80, 0), (128, -6, 1), (130, 34, 1), (80, 40), (0, 42)]), color, kind, puff=(10, 7), rumple=.5, drop=.45, dropsize=6)
    return p


def satin(color='#1f5a49', seed=37):
    p = Piece((-290, -30, 290, 700), 1150, seed)
    F = []
    for x0, x1, w, a in ((-70, -170, 60, 26), (-30, -84, 46, 22), (12, 4, 54, 26), (52, 96, 48, 22), (88, 178, 60, 26), (-104, -226, 40, 16), (112, 232, 40, 16)):
        F.append(([(x0, 60), ((x0 * 1.2 + x1) / 2.1, 360), (x1 * .92, 640), (x1, 830)], w, a))
    p.part(mirror([(0, 14), (118, 10, 1), (176, 170), (200, 420), (250, 800, 1), (170, 816), (80, 808), (0, 820)]), color, 'satin', puff=(30, 14), folds=F, rumple=3.2, rscale=(40, 120), contrast=1.1)
    p.part(mirror([(0, 0), (70, -2), (118, -8, 1), (121, 22, 1), (70, 28), (0, 30)]), color, 'satin', puff=(8, 6), rumple=1.4, drop=.4, dropsize=6)
    return p


# ---------------------------------------------------------------- 鞋
def sneaker(color='#f7f5ef', accent='#2f6b52', sole='#ffffff', seed=41):
    p = Piece((-230, -260, 230, 262), 900, seed, warp=1.5)
    for s, x, r in ((-1, -106, -5), (1, 108, 7)):
        p.place(x, 0 if s < 0 else -6, r, 1, s < 0)
        so = [(6, -238), (58, -218), (86, -140), (82, -40), (66, 60), (74, 150), (52, 220), (0, 236), (-50, 220), (-68, 150), (-64, 60), (-84, -50), (-80, -150), (-46, -218)]
        p.part(so, sole, 'plain', puff=(16, 14), rumple=0, drop=.5)
        up = [(x * .88 + 1, y * .935) for x, y in so]
        p.part(up, color, 'leather', puff=(44, 34), rumple=.7, folds=[([(-60, -96), (0, -84), (62, -96)], 14, -6), ([(-58, -118), (0, -108), (60, -120)], 12, -4)], drop=.34, dropsize=4)
        p.seam([(-68, -118), (-34, -146), (6, -154), (44, -144), (72, -112)], 2.4, .24)
        for q in (-1, 1):
            p.part([(q * 14, -84, 1), (q * 46, -70), (q * 52, 20), (q * 50, 66, 1), (q * 24, 60, 1), (q * 18, 0)], color, 'leather', puff=(10, 7), rumple=.3, drop=.35, dropsize=4)
            p.stroke([(q * 70, -40), (q * 58, 10), (q * 56, 52)], 13, accent, 'leather', drop=.2, dropsize=3)
        p.part([(0, 214), (34, 204), (46, 150), (40, 84), (30, 58, 1), (0, 52), (-30, 58, 1), (-40, 84), (-46, 150), (-34, 204)], shade(color, .93), 'cotton', puff=(14, 12), rumple=.6, drop=.25)
        p.part([(0, 194), (22, 186), (31, 146), (27, 96), (0, 86), (-27, 96), (-31, 146), (-22, 186)], '#cfcabf', 'cotton', puff=(20, -22), rumple=.5, drop=0, edge=.5)
        p.part([(-20, -78), (0, -86), (20, -78), (25, 40), (22, 98, 1), (-22, 98, 1), (-25, 40)], color, 'cotton', puff=(10, 9), rumple=.8, drop=.3, dropsize=4)
        p.part([(-15, 62, 1), (15, 62, 1), (15, 90, 1), (-15, 90, 1)], accent, 'canvas', puff=(3, 2), rumple=0, drop=.1)
        for i in range(6):
            y = -66 + i * 23
            p.stroke([(-31, y), (0, y - 4 + (i % 2) * 6), (31, y)], 9.5, '#ffffff', 'canvas', drop=.45, dropsize=3)
        p.stroke([(-6, 50), (-44, 76), (-62, 58), (-26, 48), (4, 50)], 7, '#ffffff', 'canvas', drop=.45, dropsize=4)
        p.stroke([(6, 50), (40, 82), (64, 66), (30, 48), (-2, 50)], 7, '#ffffff', 'canvas', drop=.45, dropsize=4)
        p.part([(-24, 196), (0, 188), (24, 196), (30, 218), (0, 226), (-30, 218)], accent, 'leather', puff=(8, 7), rumple=.2, drop=.25, dropsize=3)
    return p


def loafer(color='#2a1b16', seed=43, sole='#1b1310', lining='#b98f63'):
    p = Piece((-210, -252, 210, 252), 880, seed, warp=1.5)
    for s, x, r in ((-1, -98, -5), (1, 100, 8)):
        p.place(x, 0 if s < 0 else -4, r, 1, s < 0)
        so = [(8, -230), (54, -206), (76, -136), (72, -40), (56, 60), (60, 150), (44, 212), (0, 226), (-42, 212), (-56, 150), (-54, 60), (-72, -50), (-68, -146), (-38, -210)]
        p.part(so, sole, 'leather', puff=(8, 9), rumple=0, drop=.5)
        p.part([(x * .925, y * .96) for x, y in so], color, 'leather', puff=(44, 36), rumple=.6, folds=[([(-54, -70), (0, -62), (56, -72)], 10, -4)], drop=.2, dropsize=3)
        ap = [(-36, -20), (-44, -100), (-30, -162), (4, -178), (38, -160), (50, -100), (38, -20)]
        p.stroke(ap, 9, shade(color, 1.05), 'leather', drop=.35, dropsize=3)
        p.part([(0, 202), (30, 190), (40, 140), (36, 60), (30, 8), (0, -4), (-30, 8), (-36, 60), (-40, 140), (-30, 190)], lining, 'leather', puff=(26, -28), rumple=.6, drop=0, edge=.6)
        p.stroke([(0, 204), (32, 190), (43, 140), (38, 60), (34, 6)], 7, color, 'leather', drop=.3, dropsize=4)
        p.stroke([(0, 204), (-32, 190), (-43, 140), (-38, 60), (-34, 6)], 7, color, 'leather', drop=.3, dropsize=4)
        p.part([(-58, -44, 1), (-24, -54), (0, -56), (26, -54), (62, -44, 1), (58, 2, 1), (28, 14), (0, 16), (-28, 14), (-54, 2, 1)], color, 'leather', puff=(12, 9), rumple=.4, drop=.45, dropsize=5)
        p.part([(-18, -30), (0, -26), (18, -30), (20, -12), (0, -16), (-20, -12)], shade(color, .35), 'leather', puff=(4, -4), rumple=0, drop=0)
    return p


def maryjane(color='#7b1626', seed=45, lining='#e2c9a8', buckle=GOLD):
    p = Piece((-200, -250, 200, 252), 880, seed, warp=1.5)
    for s, x, r in ((-1, -94, -6), (1, 96, 9)):
        p.place(x, 0 if s < 0 else -4, r, 1, s < 0)
        so = [(8, -226), (44, -200), (66, -136), (62, -46), (44, 60), (46, 150), (36, 208), (0, 222), (-34, 208), (-44, 150), (-42, 60), (-62, -56), (-58, -146), (-30, -206)]
        p.part(so, color, 'patent', puff=(38, 30), rumple=.3, drop=.5)
        p.part([(0, 202), (24, 192), (31, 144), (29, 60), (44, -40), (42, -96), (0, -118), (-40, -96), (-42, -40), (-28, 60), (-30, 144), (-24, 192)], lining, 'leather', puff=(26, -24), rumple=.5, drop=0, edge=.55)
        p.stroke([(0, 204), (26, 193), (34, 144), (32, 60), (47, -40), (44, -98), (0, -121), (-43, -98), (-45, -40), (-31, 60), (-33, 144), (-26, 193)], 6, color, 'patent', closed=True, drop=.3, dropsize=3)
        p.stroke([(-52, 22), (0, 4), (50, 20)], 17, color, 'patent', drop=.5, dropsize=6)
        p.stroke([(36, 4), (58, 10), (54, 32), (33, 26)], 4.5, buckle, 'metal', closed=True, drop=.4, dropsize=3)
    return p


def boots(color='#5b3a24', seed=47, sole='#2a1c14', elastic='#2d2420'):
    p = Piece((-300, -262, 300, 240), 1000, seed, warp=2)
    for x, y, r, m in ((104, -14, 4, False), (-40, 14, -3, False)):
        p.place(x, y, r, 1, m)
        sh = [(-68, -224, 1), (0, -216), (74, -226, 1), (76, -100), (88, 20), (92, 130), (84, 178, 1), (-60, 177), (-190, 178), (-218, 152), (-212, 108), (-160, 66), (-102, 14), (-74, -56)]
        so = [(96, 164, 1), (90, 212, 1), (18, 212, 1), (8, 192), (-110, 194), (-196, 198), (-224, 184), (-222, 158, 1), (-100, 164)]
        p.part(so, sole, 'leather', puff=(10, 9), rumple=.2, drop=.5)
        p.part(sh, color, 'suede' if sole == '#c9a77a' else 'leather', puff=(56, 40), rumple=1.1, folds=[([(-120, 40), (-90, 74), (-104, 120)], 20, -7), ([(-84, 6), (-50, 34), (-10, 38)], 22, 8), ([(-140, 62), (-118, 92), (-130, 130)], 18, 6), ([(80, 40), (30, 54), (-10, 50)], 26, 7)], drop=.45)
        el = [(-14, -200, 1), (42, -202, 1), (30, -90), (16, -34), (2, -90)]
        p.part(el, elastic, 'rib', puff=(6, 4), rumple=.3, grain=.5, drop=.25, dropsize=3)
        p.seam([(16, -34), (22, 60), (44, 170)], 2.2, .24)
        p.part([(58, -238, 1), (76, -238, 1), (80, -186, 1), (62, -184, 1)], elastic, 'canvas', puff=(5, 5), rumple=.2, drop=.4, dropsize=4)
    return p


# ---------------------------------------------------------------- 包
def tote(color='#efe5cf', strap='#efe5cf', seed=51, kind='canvas', band=None):
    p = Piece((-240, -330, 240, 300), 950, seed, warp=4)
    p.stroke([(-104, -96), (-96, -220), (-40, -296), (40, -290), (92, -214), (100, -96)], 24, shade(strap, .86), kind, drop=.3)
    p.part([(-196, -110, 1), (0, -104), (194, -112, 1), (206, 60), (212, 262, 1), (110, 276), (0, 272), (-110, 278), (-214, 264, 1), (-206, 60)], color, kind, puff=(26, 14), rumple=4.2, folds=[([(-90, -60), (-110, 80), (-150, 230)], 50, 11), ([(100, -60), (84, 90), (130, 240)], 50, 11), ([(0, 20), (20, 130), (-10, 250)], 60, 8)])
    if band:
        p.part([(-213, 176, 1), (0, 188), (212, 174, 1), (212, 262, 1), (110, 276), (0, 272), (-110, 278), (-214, 264, 1)], band, kind, puff=(12, 9), rumple=2, drop=.2, dropsize=4)
    p.seam([(-196, -78), (0, -72), (196, -80)], 2, .22, shade(color, .7))
    p.stroke([(-100, 20), (-102, -100), (-120, -210), (-60, -300), (30, -314), (104, -226), (98, -100), (98, 20)], 24, strap, kind, drop=.5, dropsize=10)
    for x in (-101, 98):
        p.seam([(x - 8, 8), (x + 8, 24)], 2, .2, shade(color, .6))
        p.seam([(x + 8, 8), (x - 8, 24)], 2, .2, shade(color, .6))
    return p


def briefcase(color='#6d4327', seed=53, hw=GOLD):
    p = Piece((-290, -230, 290, 230), 1000, seed, warp=2)
    p.stroke([(-86, -120), (-84, -186), (-50, -206), (50, -206), (84, -186), (86, -120)], 24, shade(color, .8), 'leather', drop=.45)
    p.part([(-262, -134, 1), (0, -140), (262, -134, 1), (268, 40), (260, 190), (236, 206), (0, 208), (-236, 206), (-260, 190), (-268, 40)], color, 'leather', puff=(24, 22), rumple=1.6)
    p.part([(-266, -138, 1), (0, -146), (266, -138, 1), (268, 26), (240, 50), (0, 56), (-240, 50), (-268, 26)], color, 'leather', puff=(18, 14), rumple=1.4, drop=.5)
    p.seam([(-256, -120), (-256, 20), (-234, 38), (0, 44), (234, 38), (256, 20), (256, -120)], 1.4, .1, shade(color, 1.35))
    for x in (-150, 150):
        p.part([(x - 20, -20, 1), (x + 20, -20, 1), (x + 20, 96), (x, 108), (x - 20, 96)], shade(color, .86), 'leather', puff=(8, 7), rumple=.4, drop=.45, dropsize=5)
        p.stroke([(x - 27, 44, 1), (x + 27, 44, 1), (x + 27, 76, 1), (x - 27, 76, 1)], 6, hw, 'metal', closed=True, drop=.4, dropsize=4)
    return p


def crossbody(color='#a5562f', seed=55, hw=GOLD):
    p = Piece((-230, -330, 230, 210), 950, seed, warp=2)
    p.stroke([(-168, -80), (-196, -200), (-120, -304), (20, -300), (140, -254), (190, -160), (168, -80)], 15, shade(color, .85), 'leather', drop=.5, dropsize=8)
    p.part([(-170, -96, 1), (0, -102), (170, -96, 1), (186, 60), (164, 160), (0, 180), (-164, 160), (-186, 60)], color, 'leather', puff=(34, 30), rumple=1.8)
    p.part([(-174, -100, 1), (0, -108), (174, -100, 1), (184, 0), (120, 78), (0, 98), (-120, 78), (-184, 0)], color, 'leather', puff=(20, 16), rumple=1.2, drop=.5)
    p.seam([(-164, -84), (-172, -4), (-114, 66), (0, 86), (114, 66), (172, -4), (164, -84)], 1.4, .1, shade(color, 1.4))
    p.disc(0, 66, 17, hw, 'metal')
    for s in (-1, 1):
        p.stroke([(s * 158, -100), (s * 180, -100), (s * 180, -72), (s * 158, -72)], 6, hw, 'metal', closed=True, drop=.4, dropsize=3)
    return p


def minibag(color='#c4242b', seed=57, hw=GOLD):
    p = Piece((-220, -250, 220, 190), 900, seed, warp=1.5)
    p.stroke([(-104, -40), (-96, -150), (-40, -216), (40, -216), (96, -150), (104, -40)], 21, color, 'patent', drop=.5, dropsize=9)
    p.part([(-150, -60, 1), (0, -66), (150, -60, 1), (186, 60), (180, 146), (150, 164), (0, 168), (-150, 164), (-180, 146), (-186, 60)], color, 'patent', puff=(36, 32), rumple=1.0)
    p.part([(-154, -64, 1), (0, -72), (154, -64, 1), (170, 10), (100, 48), (0, 58), (-100, 48), (-170, 10)], color, 'patent', puff=(18, 14), rumple=.8, drop=.5)
    p.part([(-28, 30, 1), (28, 30, 1), (28, 76, 1), (-28, 76, 1)], hw, 'metal', puff=(8, 7), rumple=0, drop=.5, dropsize=5)
    p.disc(0, 54, 8, shade(hw, .7), 'metal')
    for x in (-102, 102):
        p.disc(x, -38, 12, hw, 'metal')
    return p


def backpack(color='#2c4a3e', seed=59, trim='#b98452', hw=GOLD):
    p = Piece((-250, -330, 250, 310), 1000, seed, warp=3)
    p.stroke([(-50, -250), (-40, -304), (40, -304), (50, -250)], 18, trim, 'leather', drop=.4)
    p.part([(-150, -236), (0, -262), (150, -236), (196, -150), (206, 60), (198, 230), (150, 278), (0, 284), (-150, 278), (-198, 230), (-206, 60), (-196, -150)], color, 'canvas', puff=(54, 40), rumple=3.2, folds=[([(-180, -60), (-120, -30), (-60, -50)], 34, 8), ([(180, -40), (120, -6), (50, -20)], 34, 8)])
    p.part([(-136, 60, 1), (0, 54), (136, 60, 1), (146, 150), (134, 240), (0, 254), (-134, 240), (-146, 150)], color, 'canvas', puff=(28, 24), rumple=2.2, drop=.5)
    p.part([(-160, -246), (0, -268), (160, -246), (192, -160), (182, -30), (140, 10), (0, 20), (-140, 10), (-182, -30), (-192, -160)], color, 'canvas', puff=(34, 26), rumple=2.8, drop=.55, dropsize=11)
    for x in (-76, 76):
        p.part([(x - 15, -110, 1), (x + 15, -110, 1), (x + 15, 116), (x, 126), (x - 15, 116)], trim, 'leather', puff=(7, 7), rumple=.4, drop=.5, dropsize=6)
        p.stroke([(x - 23, 26, 1), (x + 23, 26, 1), (x + 23, 56, 1), (x - 23, 56, 1)], 6, hw, 'metal', closed=True, drop=.4, dropsize=4)
    return p


# ---------------------------------------------------------------- 帽子与配饰
def cap(color='#e8d3ac', seed=61):
    p = Piece((-210, -200, 210, 200), 800, seed, warp=2)
    p.part([(0, -168), (104, -142), (166, -50), (170, 44), (120, 74), (0, 88), (-120, 74), (-170, 44), (-166, -50), (-104, -142)], color, 'canvas', puff=(110, 74), rumple=1.8, contrast=1.1)
    for q in ([(0, -168), (0, -40), (0, 86)], [(0, -166), (-76, -100), (-116, 72)], [(0, -166), (76, -100), (116, 72)]):
        p.seam(q, 2, .24, shade(color, .72), 5)
    p.disc(0, -164, 13, color, 'canvas')
    for s in (-1, 1):
        p.disc(s * 74, -46, 6, shade(color, .7), 'canvas')
    p.part([(-150, 58, 1), (-80, 78), (0, 84), (80, 78), (150, 58, 1), (176, 116), (110, 168), (0, 184), (-110, 168), (-176, 116)], color, 'canvas', puff=(26, 18), rumple=.8, drop=.4, folds=[([(-120, 90), (0, 118), (120, 90)], 70, 14)])
    for o in (0, 18, 36):
        p.seam([(-150 + o * .6, 104 - o * .2), (-90, 146 - o), (0, 164 - o), (90, 146 - o), (150 - o * .6, 104 - o * .2)], 1.4, .14, shade(color, .74))
    return p


def beanie(color='#f0e4cd', seed=63):
    p = Piece((-190, -200, 190, 200), 800, seed, warp=3)
    p.part([(0, -176), (92, -150), (152, -50), (164, 80), (0, 96), (-164, 80), (-152, -50), (-92, -150)], color, 'rib', puff=(110, 70), rumple=1.6, grain=1.3)
    p.part([(-168, 40, 1), (0, 56), (168, 40, 1), (176, 110), (166, 168), (0, 186), (-166, 168), (-176, 110)], color, 'rib', puff=(30, 26), rumple=1, grain=1.3, drop=.5)
    return p


def beret(color='#23232a', seed=65):
    p = Piece((-220, -180, 220, 180), 800, seed, warp=3)
    p.part([(-20, -140), (110, -128), (192, -40), (186, 60), (110, 128), (-30, 142), (-150, 104), (-198, 10), (-150, -92)], color, 'wool', puff=(130, 62), rumple=3, folds=[([(-120, 60), (-20, 90), (90, 70)], 50, 9), ([(100, -80), (140, -10), (120, 60)], 40, 8)])
    p.part([(-150, 84), (-60, 118), (50, 124), (120, 104), (112, 134), (30, 154), (-70, 148), (-152, 112)], shade(color, .9), 'wool', puff=(12, 8), rumple=.5, drop=.4)
    p.stroke([(0, -20), (6, -40), (18, -54)], 13, color, 'wool', drop=.5, dropsize=5)
    return p


def glasses(color='#4a2c18', lens='#ffffff', tint=.20, seed=67):
    p = Piece((-230, -110, 230, 130), 800, seed, warp=.5)
    for s in (-1, 1):
        p.stroke([(s * 194, -36), (s * 176, -58), (-s * 40, -74 - 7 * s), (-s * 112, -66 - 7 * s)], 9, color, 'patent', drop=.35)
    for s in (-1, 1):
        ring = [(s * (104 + 82 * math.cos(a)), 16 + 72 * math.sin(a) - 5 * math.sin(2 * a) * 0) for a in np.linspace(0, 2 * math.pi, 14, endpoint=False)]
        p.part(ring, lens, 'patent', puff=(70, 12), rumple=0, drop=0, opacity=tint, edge=.1)
        p.stroke(ring, 17, color, 'patent', closed=True, drop=.45, dropsize=5)
        p.stroke([(s * 180, -14), (s * 200, -30)], 17, color, 'patent', drop=.3)
    p.stroke([(-24, 0), (0, -14), (24, 0)], 14, color, 'patent', drop=.3)
    return p


def scarf(color='#a81f28', seed=69, stripe=None, plaid=None):
    p = Piece((-230, -330, 230, 360), 1050, seed, warp=6)

    def pat(pc, base):
        y, x = pc.yy / pc.k + pc.org[1], pc.xx / pc.k + pc.org[0]
        out = base
        if stripe:
            on = gaussian_filter((((y > 170) & (y < 192)) | ((y > 208) & (y < 230))).astype(float), .8)[..., None]
            out = out * (1 - on) + hexrgb(stripe) * on
        if plaid:
            for v, per, w, c, a in ((x + y * .1, 74, 26, plaid[0], .55), (y - x * .1, 74, 26, plaid[0], .55), (x + y * .1 + 26, 74, 6, plaid[1], .8), (y - x * .1 + 26, 74, 6, plaid[1], .8)):
                on = gaussian_filter(((v % per) < w).astype(float), .8)[..., None] * a
                out = out * (1 - on) + hexrgb(c) * on
        return out

    def tail(a, b, w, seedy):
        dx, dy = b[0] - a[0], b[1] - a[1]
        l = math.hypot(dx, dy)
        nx, ny = -dy / l * w / 2, dx / l * w / 2
        for i in range(15):
            t = -1 + 2 * (i + .5) / 15
            sx, sy = b[0] + nx * t * .94, b[1] + ny * t * .94
            j = p.rng.uniform(-6, 6)
            p.stroke([(sx, sy - 6), (sx + dx / l * 22 + j * .4, sy + dy / l * 22), (sx + dx / l * 48 + j, sy + dy / l * 48)], 7.5, color, 'canvas', drop=.3, dropsize=4)
        q = [(a[0] + nx, a[1] + ny, 1), ((a[0] + b[0]) / 2 + nx * .94, (a[1] + b[1]) / 2 + ny * .94), (b[0] + nx, b[1] + ny, 1), (b[0] - nx, b[1] - ny, 1), ((a[0] + b[0]) / 2 - nx * .94, (a[1] + b[1]) / 2 - ny * .94), (a[0] - nx, a[1] - ny, 1)]
        F = [([(a[0] + nx * f, a[1] + ny * f), ((a[0] + b[0]) / 2 + nx * f * 1.2, (a[1] + b[1]) / 2), (b[0] + nx * f, b[1] + ny * f)], 24, 9) for f in (-.6, -.05, .5)]
        p.part(q, color, 'wool', puff=(20, 15), rumple=2, folds=F, pattern=pat, drop=.55, dropsize=10, ang=math.degrees(math.atan2(-dx, dy)))
    tail((-96, -220), (84, 290), 132, 1)
    tail((100, -220), (-92, 240), 132, 2)
    p.stroke([(-112, -170), (-86, -262), (0, -292), (86, -262), (112, -170)], 104, color, 'wool', pattern=pat, folds=[([(-120, -190), (-70, -270), (0, -300), (70, -270), (120, -190)], 22, 10), ([(-84, -180), (-52, -232), (0, -250), (52, -232), (84, -180)], 20, -9)], rumple=2, puff=(26, 22), drop=.5)
    return p


def belt(color='#3a2418', seed=73, hw=GOLD):
    p = Piece((-180, -180, 180, 180), 800, seed, warp=1.5)
    c = []
    for i in range(60):
        a = i / 59 * 2 * math.pi * 1.9 - .4
        r = 74 + i * 1.35
        c.append((r * math.cos(a), r * math.sin(a) * .92))
    p.stroke(c, 34, color, 'leather', drop=.6, dropsize=8, puff=(6, 4), rumple=.4)
    x, y = c[-1]
    p.place(x, y, 18)
    p.part([(-24, -22, 1), (26, -22, 1), (26, 26, 1), (-24, 26, 1)], color, 'leather', puff=(8, 8), rumple=.2, drop=.5, dropsize=6)
    p.stroke([(-32, -8, 1), (32, -8, 1), (32, 50, 1), (-32, 50, 1)], 11, hw, 'metal', closed=True, drop=.6, dropsize=6)
    p.stroke([(0, -4), (0, 48)], 8, hw, 'metal', drop=.5, dropsize=4)
    return p


def watch(color='#7a4a2a', seed=75, metal=STEEL, dial='#fbfaf6'):
    p = Piece((-100, -240, 100, 240), 850, seed, warp=1)
    p.part([(-26, -218, 1), (26, -218, 1), (32, -60, 1), (-32, -60, 1)], color, 'leather', puff=(10, 10), rumple=.6)
    p.part([(-32, 60, 1), (32, 60, 1), (27, 190), (14, 222), (-14, 222), (-27, 190)], color, 'leather', puff=(10, 10), rumple=.6)
    for i in range(4):
        p.disc(0, 128 + i * 20, 4, shade(color, .3), 'plain')
    p.stroke([(-32, -196, 1), (32, -196, 1), (32, -232, 1), (-32, -232, 1)], 7, metal, 'metal', closed=True, drop=.4, dropsize=4)
    p.disc(74, 0, 9, metal, 'metal')
    p.disc(0, 0, 70, metal, 'metal', drop=.6, dropsize=8, puff=(14, 14))
    p.disc(0, 0, 56, dial, 'plain', drop=0, puff=(4, -3))
    for i in range(12):
        a = i * math.pi / 6
        r0 = 42 if i % 3 else 36
        p.stroke([(r0 * math.cos(a), r0 * math.sin(a)), (49 * math.cos(a), 49 * math.sin(a))], 3.2, '#2b2b2b', 'plain', drop=0)
    p.stroke([(0, 0), (-20, -17)], 5, '#1d1d1d', 'plain', drop=.4, dropsize=2)
    p.stroke([(0, 0), (24, -30)], 3.6, '#1d1d1d', 'plain', drop=.4, dropsize=2)
    p.disc(0, 0, 4.5, '#1d1d1d', 'plain')
    return p


def necklace(seed=77, metal=GOLD, gem='#f7f1e6'):
    p = Piece((-160, -190, 160, 210), 850, seed, warp=1)
    c = curve([(-20, -160), (-104, -110), (-126, -10), (-70, 92), (0, 128), (74, 88), (124, -14), (98, -112), (26, -156)], False, 40)
    acc, last = 0, c[0]
    for q in c:
        acc += math.dist(q, last)
        last = q
        if acc > 8.4:
            acc = 0
            p.disc(q[0], q[1], 4.7, metal, 'metal', drop=.35, dropsize=3)
    p.disc(3, -160, 9, metal, 'metal')
    p.disc(0, 140, 10, metal, 'metal')
    p.disc(0, 170, 24, gem, 'patent', puff=(24, 20), drop=.5)
    return p


def earrings(seed=79, metal=GOLD):
    p = Piece((-150, -90, 150, 100), 700, seed, warp=.5)
    for x, r in ((-68, -10), (72, 16)):
        p.place(x, 0, r)
        p.stroke([(52 * math.cos(a), 8 + 56 * math.sin(a)) for a in np.linspace(-1.35, 4.2, 14)], 19, metal, 'metal', drop=.55, dropsize=6)
        p.disc(8, -50, 6, metal, 'metal')
    return p


def comb(seed=81, color='#8a4a1c'):
    p = Piece((-230, -90, 230, 110), 850, seed, warp=.4)

    def tort(pc, base):
        n = pc.noise(16, 12)
        t = np.clip((n + .1) * 1.6, 0, 1)[..., None]
        return base * (1 - t) + hexrgb('#2a1108') * t
    x = -196
    m = p.mask(curve([(-210, -58), (-170, -74), (0, -78), (170, -74), (210, -58), (212, -18, 1), (-212, -18, 1)]))
    i = 0
    while x < 200:
        w = 8 if x < 0 else 5
        g = 8 if x < 0 else 5
        m = np.maximum(m, p.mask(curve([(x, -24, 1), (x + w, -24, 1), (x + w - 1, 70), (x + w / 2, 82), (x + 1, 70)])))
        x += w + g
    m = np.maximum(m, p.mask(curve([(-214, -30, 1), (-198, -30, 1), (-200, 80), (-210, 80)])))
    m = np.maximum(m, p.mask(curve([(198, -30, 1), (214, -30, 1), (210, 80), (200, 80)])))
    p.part(m, color, 'patent', puff=(12, 9), rumple=0, pattern=tort)
    return p


def swatches(seed=83, colors=('#e9d9bd', '#c69a66', '#9b2c2f', '#1f5a49', '#2b3a55')):
    p = Piece((-220, -220, 220, 220), 850, seed, warp=1.5)
    for i, (c, r) in enumerate(zip(colors, (-56, -28, 0, 28, 56))):
        a = math.radians(r)
        p.place(0 + 6 * math.sin(a), 150, r)
        q = []
        for j in range(12):
            q += [(-52 + j * 9.4, -312, 1), (-47.5 + j * 9.4, -304, 1)]
        p.part(q + [(56, -300, 1), (50, 0, 1), (-50, 0, 1), (-56, -300, 1)], c, ('canvas', 'wool', 'wool', 'denim', 'wool')[i], puff=(8, 6), rumple=1.2, drop=.5, dropsize=8)
    p.place()
    p.disc(0, 118, 15, GOLD, 'metal')
    return p


def tang(color='#2f4652', seed=85, knot='#d8b98a', lining='#c9b48c'):
    """新中式：立领、对襟、盘扣。"""
    p = Piece((-400, -80, 400, 740), 1080, seed)
    top(p, color, 'wool', nw=70, nd=44, L=670, sw=206, sd=42, bw=214, hw=222, out=118, sl=606, cw=104, open_front=True, vx=-2, vd=52, fold=9, rumple=2.2, wide=1.2, inner=lining, cuff=(44, lining, 'cotton', None))
    p.seam([(-2, 60), (-2, 678)], 2.4, .42)
    for s in (-1, 1):
        half = [(3, 58, 1), (40, 42), (74, 4, 1), (73, -20), (66, -31), (42, -6), (6, 12, 1)]
        p.part(half if s > 0 else flip(half), color, 'wool', puff=(10, 8), rumple=.5, drop=.42, dropsize=6)
        p.seam([(s * 8, 22), (s * 40, 2), (s * 66, -22)], 1.6, .1, knot)
        p.part([(s * 70, 470, 1), (s * 178, 466, 1), (s * 182, 606, 1), (s * 74, 612, 1)], color, 'wool', puff=(8, 5), rumple=.9, drop=.34, dropsize=5)
        p.seam([(s * 76, 486), (s * 176, 482)], 1.6, .14)
    for y in (76, 190, 304, 418, 532):
        for s in (-1, 1):
            p.stroke([(s * 10, y - 3), (s * 40, y - 5), (s * 66, y - 1)], 7.5, knot, 'satin', drop=.5, dropsize=4)
            p.stroke([(s * 10, y + 5), (s * 40, y + 5), (s * 66, y + 3)], 7.5, knot, 'satin', drop=.5, dropsize=4)
            p.disc(s * 70, y + 1, 7, knot, 'satin')
        p.disc(0, y + 1, 11, knot, 'satin', drop=.55)
    return p


def shorts(color='#b58d5d', seed=87):
    ww, hip, L = 130, 178, 440
    p = Piece((-260, -40, 260, L + 40), 900, seed)
    p.part(mirror([(0, -12), (ww * .7, -10), (ww, 2, 1), (ww * .7, 26), (0, 34)]), shade(color, .6), 'cotton', puff=(6, -3), rumple=.4, drop=0)
    for s in (-1, 1):
        leg = [(-7, 14, 1), (ww * .5, 10), (ww, 4, 1), (hip - 8, 120), (hip + 4, 230), (hip + 24, L, 1), (108, L + 10), (14, L + 6, 1), (8, 300), (-9, 252, 1)]
        F = [([(8, 250), (74, 226), (156, 236)], 30, 9), ([(14, 284), (84, 300), (160, 350)], 36, 8), ([(66, 330), (78, 390), (70, L)], 44, 8), ([(130, 280), (150, 360), (150, L)], 40, 7)]
        fl = lambda q: q if s > 0 else flip(q)
        p.part(fl(leg), color, 'cotton', puff=(30, 13), folds=[(fl(q), w, a) for q, w, a in F], rumple=2.8, rscale=(34, 70), drop=.5, dropsize=8)
        p.seam(fl([(ww * .62, 34), (ww * .8, 92), (hip - 12, 122)]), 3, .36, shade(color, 1.4))
        p.seam(fl([(16, L - 26), (108, L - 22), (hip + 20, L - 32)]), 1.6, .14, shade(color, .7))
        p.seam(fl([(40, 44), (46, 110), (44, 160)]), 2.6, .3)
    p.part(mirror([(0, 2), (ww * .6, 0), (ww, -8, 1), (ww + 2, 30, 1), (ww * .6, 38), (0, 40)]), color, 'cotton', puff=(10, 6), rumple=.8, drop=.36, dropsize=5)
    for s in (-1, 1):
        p.stroke([(s * 5, 22), (s * 20, 70), (s * 14, 128 + 10 * s)], 7, '#f3f1ec', 'canvas', drop=.5, dropsize=4)
    p.stroke([(-20, 14), (0, 24), (20, 14)], 7, '#f3f1ec', 'canvas', drop=.4, dropsize=3)
    return p


def sandals(color='#6d3c20', seed=89, foot='#c79f70', hw=GOLD):
    """两条宽带的平底凉鞋，男女都能穿。"""
    p = Piece((-220, -252, 220, 252), 880, seed, warp=1.2)
    for s, x, r in ((-1, -102, -5), (1, 104, 7)):
        p.place(x, 0 if s < 0 else -4, r, 1, s < 0)
        so = [(10, -230), (58, -206), (80, -136), (74, -40), (56, 60), (62, 150), (46, 212), (0, 228), (-46, 212), (-60, 150), (-56, 60), (-74, -50), (-72, -146), (-40, -210)]
        p.part(so, '#3a2a1e', 'plain', puff=(10, 12), rumple=0, drop=.5)
        p.part([(x * .95, y * .965) for x, y in so], foot, 'suede', puff=(26, 14), rumple=.8, drop=.1, folds=[([(-30, 110), (0, 160), (30, 110)], 50, -8), ([(-34, -120), (4, -150), (40, -120)], 60, -7)])
        for y, bx in ((-112, 84), (-6, 74)):
            p.part([(-bx, y - 26, 1), (0, y - 40), (bx, y - 30, 1), (bx + 1, y + 24, 1), (0, y + 16), (-bx, y + 28, 1)], color, 'leather', puff=(24, 24), rumple=.6, drop=.6, dropsize=8)
            p.seam([(-bx + 6, y - 18), (0, y - 31), (bx - 6, y - 21)], 1.4, .12, shade(color, 1.35))
            p.seam([(-bx + 6, y + 20), (0, y + 8), (bx - 6, y + 16)], 1.4, .12, shade(color, 1.35))
            p.stroke([(30, y - 32, 1), (58, y - 30, 1), (58, y + 18, 1), (30, y + 16, 1)], 5.5, hw, 'metal', closed=True, drop=.5, dropsize=4)
    return p


def sunhat(color='#dcc08c', seed=91, ribbon='#2a2629'):
    """草编宽檐帽，从正上方看。"""
    p = Piece((-250, -220, 250, 220), 900, seed, warp=3)

    def braid(cy, sq):
        def f(pc):
            x, y = pc.xx / pc.k + pc.org[0], pc.yy / pc.k + pc.org[1] - cy
            r = np.hypot(x, y / sq)
            a = np.arctan2(y / sq, x)
            return 2.6 * np.abs(np.sin(np.pi * r / 13)) + 1.0 * np.sin(a * 90 + np.floor(r / 13) * np.pi)
        return f
    ring = lambda rx, ry, cy, n=22, wob=0: [((rx + wob * math.sin(3 * a)) * math.cos(a), cy + (ry + wob * math.cos(2 * a)) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    p.part(ring(232, 188, 6, wob=5), color, 'plain', puff=(60, 16), rumple=1.6, field=braid(6, .82), folds=[([(-200, 60), (-150, 120), (-60, 160)], 60, 9), ([(120, 140), (190, 80), (212, 10)], 60, 9)])
    p.stroke(ring(228, 184, 6, wob=5), 9, shade(color, .84), 'canvas', closed=True, drop=.2, dropsize=3)
    p.part(ring(124, 104, -8), ribbon, 'canvas', puff=(20, 26), rumple=.6, drop=.6, dropsize=14)
    p.part(ring(112, 92, -16), color, 'plain', puff=(70, 44), rumple=1.2, field=braid(-16, .82), drop=.4, dropsize=5, folds=[([(-40, -40), (0, -14), (44, -38)], 46, -9)])
    return p


ALL = {
    # 日常
    'denim': (denim, {}, 640), 'tee-stripe': (tee, {'stripe': '#24456e'}, 620), 'tee': (tee, {}, 620),
    'pants-cream': (trousers, {'color': '#f0e7d6', 'knee': 100, 'hem': 104, 'spread': 108}, 640), 'chino': (trousers, {'color': '#b58d5d', 'seed': 32}, 640),
    'sneaker': (sneaker, {}, 480), 'cap': (cap, {'color': '#2f6b52'}, 380), 'tote': (tote, {'band': '#c4442c'}, 520),
    # 通勤
    'blazer-camel': (blazer, {}, 640), 'blazer-navy': (blazer, {'color': '#26344f', 'lining': '#8d9ab3', 'button': '#c2a878', 'seed': 14}, 640),
    'shirt': (shirt, {}, 640), 'shirt-white': (shirt, {'color': '#f5f4f0', 'seed': 6}, 640), 'pants-char': (trousers, {'color': '#3b3c42', 'kind': 'wool', 'knee': 98, 'hem': 100, 'spread': 106, 'seed': 34, 'button': '#222222'}, 640),
    'pants-grey': (trousers, {'color': '#85898d', 'kind': 'wool', 'seed': 36, 'button': '#444444'}, 640), 'loafer': (loafer, {}, 440), 'loafer-brown': (loafer, {'color': '#6d3c20', 'sole': '#3a2114', 'seed': 44}, 440),
    'glasses': (glasses, {}, 340), 'belt': (belt, {}, 320), 'briefcase': (briefcase, {}, 560), 'tote-black': (tote, {'color': '#2a2629', 'strap': '#2a2629', 'kind': 'leather', 'seed': 52}, 520),
    # 旅行
    'puffer': (puffer, {}, 640), 'puffer-cream': (puffer, {'color': '#f1e6d0', 'inner': '#b98452', 'seed': 20}, 640), 'turtle': (turtleneck, {}, 640), 'hoodie': (hoodie, {}, 580),
    'jeans': (jeans, {}, 640), 'jeans-dark': (jeans, {'color': '#2b3c58', 'seed': 38}, 640), 'boots': (boots, {'color': '#a86e3c', 'sole': '#c9a77a'}, 500), 'boots-black': (boots, {'color': '#2b2524', 'sole': '#151213', 'seed': 48}, 500),
    'beanie': (beanie, {'color': '#b9331f'}, 380), 'beanie-green': (beanie, {'color': '#2c5a48', 'seed': 64}, 380), 'backpack': (backpack, {}, 540), 'crossbody': (crossbody, {}, 500), 'scarf-plaid': (scarf, {'color': '#d8b98a', 'plaid': ('#7a2a22', '#f6efe0')}, 560),
    'sunnies': (glasses, {'color': '#1c1a1b', 'lens': '#15130f', 'tint': .82, 'seed': 68}, 340),
    # 过年
    'coat': (coat, {}, 600), 'coat-cream': (coat, {'color': '#f5e9d0', 'lining': '#c9b08a', 'button': '#a98352', 'seed': 18}, 700), 'crew-wine': (crewknit, {}, 640), 'pleated': (pleated, {}, 640),
    'mary-black': (maryjane, {'color': '#1c1a1c'}, 430), 'beret': (beret, {}, 380), 'scarf': (scarf, {'color': '#8e1720'}, 560),
    # 约会
    'cardigan': (cardigan, {}, 600), 'satin': (satin, {}, 640), 'mary': (maryjane, {}, 430), 'minibag': (minibag, {}, 430), 'overshirt': (overshirt, {}, 620),
    'watch': (watch, {}, 360), 'necklace': (necklace, {}, 330), 'earrings': (earrings, {}, 260),
    # 热天、新中式
    'tang': (tang, {}, 640), 'shorts': (shorts, {}, 480), 'sandals': (sandals, {}, 440), 'sunhat': (sunhat, {}, 460),
    # 服务
    'comb': (comb, {}, 380), 'swatches': (swatches, {}, 420),
}

def make(job):
    name, out = job
    fn, kw, size = ALL[name]
    fn(**kw).save(f'{out}/{name}.webp', round(size * .9))
    return name


if __name__ == '__main__':
    from multiprocessing import Pool
    out = sys.argv[1]
    with Pool(4) as pool:
        for done in pool.imap_unordered(make, [(n, out) for n in sys.argv[2:] or ALL]):
            print(done, flush=True)
