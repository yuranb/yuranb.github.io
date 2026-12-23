"""把几何形状算成“有厚度的布”：高度场 -> 法线 -> 打光 -> 投影。只用 numpy/scipy/Pillow，不用任何照片。"""
import math
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, distance_transform_edt

LIGHT = np.array([-0.46, -0.62, 0.80])
LIGHT = LIGHT / np.linalg.norm(LIGHT)
HALF = LIGHT + np.array([0, 0, 1.0])
HALF = HALF / np.linalg.norm(HALF)


def blur(a, sigma, dy=0, dx=0):
    """大半径模糊先缩小再算；dy/dx 为向下、向右的位移。"""
    f = max(1, int(sigma / 2.5))
    h, w = a.shape
    if f > 1:
        im = Image.fromarray(a.astype(np.float32)).resize((max(2, w // f), max(2, h // f)), Image.BOX)
        b = gaussian_filter(np.asarray(im), sigma / f, truncate=3, mode='nearest')
        b = np.asarray(Image.fromarray(b).resize((w, h), Image.BICUBIC))
    else:
        b = gaussian_filter(a, sigma, truncate=3)
    dy, dx = int(round(dy)), int(round(dx))
    if dy or dx:
        out = np.zeros_like(b)
        out[dy:, dx:] = b[:h - dy, :w - dx]
        b = out
    return b


def hexrgb(value):
    value = value.lstrip('#')
    return np.array([int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def curve(points, closed=True, step=10):
    """经过各点的平滑曲线；点写成 (x, y, 1) 表示尖角。"""
    pts = [(p[0], p[1]) for p in points]
    hard = [len(p) > 2 for p in points]
    n = len(pts)
    out = []
    for i in range(n if closed else n - 1):
        p1, p2 = pts[i], pts[(i + 1) % n]
        p0 = p1 if hard[i] or (not closed and i == 0) else pts[(i - 1) % n]
        j = (i + 1) % n
        p3 = p2 if hard[j] or (not closed and i == n - 2) else pts[(i + 2) % n]
        for k in range(step):
            t = k / step
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t
                                    + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2
                                    + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3) for a in (0, 1)))
    if not closed:
        out.append(pts[-1])
    return out


def mirror(half):
    """右半边从上到下的点 -> 左右对称的闭合形状。"""
    left = [(-p[0], *p[1:]) for p in reversed(half) if abs(p[0]) > 0.01]
    return list(half) + left


def flip(points):
    return [(-p[0], *p[1:]) for p in points]


class Piece:
    def __init__(self, box, size=1100, seed=1, warp=5.0):
        x0, y0, x1, y1 = box[0] - 70, box[1] - 60, box[2] + 80, box[3] + 250
        self.k = size / max(x1 - x0, y1 - y0)
        self.org = (x0, y0)
        self.W, self.H = int((x1 - x0) * self.k), int((y1 - y0) * self.k)
        self.rgb = np.zeros((self.H, self.W, 3), np.float32)
        self.a = np.zeros((self.H, self.W), np.float32)
        self.rng = np.random.default_rng(seed)
        self.warp = warp
        self.phase = self.rng.uniform(0, 6.28, 8)
        self.M = np.eye(3)
        self.YY, self.XX = np.mgrid[0:self.H, 0:self.W].astype(np.float32)
        self.full()

    # ---- 只算零件所在的窗口，其余不动 ----
    def full(self):
        self.window(0, 0, self.W, self.H)

    def window(self, x0, y0, x1, y1):
        self.ox, self.oy, self.w, self.h = x0, y0, x1 - x0, y1 - y0
        self.sl = (slice(y0, y1), slice(x0, x1))
        self.yy, self.xx = self.YY[self.sl], self.XX[self.sl]

    def frame(self, pts, pad):
        q = self.px(pts)
        xs, ys = [a[0] for a in q], [a[1] for a in q]
        clamp = lambda v, hi: int(max(0, min(hi, v)))
        self.window(clamp(min(xs) - pad, self.W - 8), clamp(min(ys) - pad, self.H - 8), clamp(max(xs) + pad, self.W) or 8, clamp(max(ys) + pad, self.H) or 8)

    # ---- 坐标 ----
    def place(self, x=0, y=0, rot=0, scale=1, mirror_x=False):
        c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        fx = -1 if mirror_x else 1
        self.M = np.array([[c * scale * fx, -s * scale, x], [s * scale * fx, c * scale, y], [0, 0, 1]])
        return self

    def px(self, pts):
        ph, w = self.phase, self.warp
        out = []
        for x, y in pts:
            q = self.M @ np.array([x, y, 1])
            x, y = q[0], q[1]
            dx = w * (math.sin(y / 150 + ph[0]) + .6 * math.sin(y / 63 + x / 170 + ph[1]))
            dy = w * (math.sin(x / 170 + ph[2]) + .6 * math.sin(x / 71 + y / 140 + ph[3]))
            out.append(((x + dx - self.org[0]) * self.k, (y + dy - self.org[1]) * self.k))
        return out

    def mask(self, pts, closed_curve=True):
        im = Image.new('L', (self.w * 2, self.h * 2))
        ImageDraw.Draw(im).polygon([((x - self.ox) * 2, (y - self.oy) * 2) for x, y in self.px(pts)], fill=255)
        return np.asarray(im.resize((self.w, self.h), Image.BOX), np.float32) / 255

    def line(self, pts, width, taper=False, dash=None):
        im = Image.new('F', (self.w, self.h))
        d = ImageDraw.Draw(im)
        q = [(x - self.ox, y - self.oy) for x, y in self.px(pts)]
        w = max(1, int(round(width * self.k)))
        n = len(q) - 1
        if dash:
            fine = []
            for i in range(n):
                m = max(1, int(math.dist(q[i], q[i + 1]) / 1.5))
                fine += [(q[i][0] + (q[i + 1][0] - q[i][0]) * j / m, q[i][1] + (q[i + 1][1] - q[i][1]) * j / m) for j in range(m)]
            q = fine + [q[-1]]
            n = len(q) - 1
        run = 0
        for i in range(n):
            v = math.sin(math.pi * (i + .5) / n) ** .7 if taper else 1.0
            if dash:
                run += math.dist(q[i], q[i + 1])
                if (run / self.k) % (dash * 2) > dash * 1.25:
                    continue
            d.line([q[i], q[i + 1]], fill=v, width=w)
            if not dash and w > 3:
                r = w / 2
                d.ellipse([q[i][0] - r, q[i][1] - r, q[i][0] + r, q[i][1] + r], fill=v)
        return np.asarray(im, np.float32)

    def noise(self, sx, sy=None, ang=0):
        """平滑噪声：先在粗网格上生成，再双三次放大。"""
        sy = sy or sx
        gx, gy = max(1, sx * self.k / 3), max(1, sy * self.k / 3)
        n = self.rng.standard_normal((int(self.h / gy) + 9, int(self.w / gx) + 9)).astype(np.float32)
        n = gaussian_filter(n, 3, mode='wrap', truncate=3)
        n = np.asarray(Image.fromarray(n).resize((int(n.shape[1] * gx) + 1, int(n.shape[0] * gy) + 1), Image.BICUBIC))
        n = n[:self.h, :self.w]
        return n / (n.std() + 1e-9)

    def fine(self, sigma):
        n = gaussian_filter(self.rng.standard_normal((self.h, self.w)).astype(np.float32), sigma, mode='wrap', truncate=2.5)
        return n / (n.std() + 1e-9)

    # ---- 面料：返回 (微高度, 颜色倍率) ----
    def fabric(self, kind, ang=0, grain=1.0):
        c, s = math.cos(math.radians(ang)), math.sin(math.radians(ang))
        u = self.xx * c + self.yy * s
        v = -self.xx * s + self.yy * c
        one = np.ones((self.h, self.w), np.float32)
        if kind == 'knit' or kind == 'rib' or kind == 'cable':
            p = (13 if kind == 'knit' else 17) * grain
            fu = (u / p) % 1
            col = np.sin(np.pi * fu) ** .8
            if kind == 'rib':
                st = .5 + .5 * np.cos(2 * np.pi * (v / (p * .42) + np.abs(fu - .5) * .9))
                return col * (.86 + .14 * st) * 2.8, 0.90 + .12 * col
            st = .5 + .5 * np.cos(2 * np.pi * (v / (p * .82) + np.abs(fu - .5) * 1.3))
            h = col * (.5 + .5 * st)
            return h * 1.35, .94 + .09 * h
        if kind == 'denim':
            t = np.sin(2 * np.pi * (u + v * .8) / 5.2)
            slub = self.fine((7, .7))
            slub /= slub.std()
            return t * .22, 1 + .035 * t + .055 * slub
        if kind == 'wool':
            n = self.fine(1.1)
            f = self.fine((1, 4))
            n = n / n.std() + f / f.std()
            return n * .11, 1 + .022 * n
        if kind == 'canvas':
            t = np.sin(2 * np.pi * u / 5) * np.sin(2 * np.pi * v / 5)
            n = self.fine((1, 3))
            return t * .2, 1 + .03 * t + .03 * n / n.std()
        if kind == 'leather':
            n = self.fine(1.7)
            return n / n.std() * .07, one
        if kind == 'suede':
            n = self.fine(2.2)
            m = self.fine(16)
            return n / n.std() * .12, 1 + .025 * n / n.std() + .05 * m / m.std()
        if kind == 'cotton':
            n = self.fine(.9)
            return n / n.std() * .035, 1 + .010 * n / n.std()
        return one * 0, one  # nylon / satin / metal / plain

    SPEC = {'leather': (.34, 26), 'nylon': (.30, 22), 'satin': (.42, 13), 'metal': (.95, 34), 'patent': (.7, 60)}

    # ---- 一片布 ----
    def part(self, shape, color, kind='cotton', puff=(26, 9), folds=(), rumple=1.6, rscale=(34, 60), rang=0,
             ang=0, grain=1.0, drop=.42, dropsize=9, quilt=None, pattern=None, opacity=1.0, wear=0, contrast=1.0,
             clip=None, field=None, edge=.16):
        if isinstance(shape, np.ndarray):
            self.full()
            m = shape
        elif shape[0] == 'line':
            self.frame(shape[1], (shape[2] + 5 * dropsize) * self.k + 6)
            im = Image.new('L', (self.w * 3, self.h * 3))
            q = [((x - self.ox) * 3, (y - self.oy) * 3) for x, y in self.px(shape[1])]
            wd = max(1, int(round(shape[2] * self.k * 3)))
            pen = ImageDraw.Draw(im)
            pen.line(q, fill=255, width=wd)
            for x, y in q:
                pen.ellipse([x - wd / 2, y - wd / 2, x + wd / 2, y + wd / 2], fill=255)
            m = np.asarray(im.resize((self.w, self.h), Image.BOX), np.float32) / 255
        else:
            c = curve(shape)
            self.frame(c, 5 * dropsize * self.k + 6)
            m = self.mask(c)
        try:
            return self._part(m, color, kind, puff, folds, rumple, rscale, rang, ang, grain, drop, dropsize, quilt, pattern, opacity, wear, contrast, clip, field, edge)
        finally:
            self.full()

    def _part(self, m, color, kind, puff, folds, rumple, rscale, rang, ang, grain, drop, dropsize, quilt, pattern, opacity, wear, contrast, clip, field, edge):
        if clip is not None:
            m = m * clip
        k = self.k
        inside = m > .5
        if not inside.any():
            return m
        d = distance_transform_edt(inside)
        r, h0 = puff[0] * k, puff[1] * k
        t = np.clip(d / max(r, 1), 0, 1)
        h = h0 * np.sin(np.pi / 2 * t)
        if h0 > 12 * k:  # 鼓起来的东西：抹掉中轴线上的硬棱
            soft = np.clip(d / (r * .5), 0, 1)
            h = h * (1 - soft) + blur(h, r * .34) * soft
        if rumple:
            n = self.noise(rscale[0], rscale[1], rang)
            ridge = 1 - np.abs(self.noise(rscale[0] * 1.5, rscale[1] * 1.5, rang))
            h = h + rumple * k * (n * 1.1 + ridge * .8) * np.clip(d / (14 * k), .25, 1)
        for f in folds:
            pts, w, amp = f[0], f[1], f[2]
            g = blur(self.line(curve(pts, False), w * .5, taper=True), w * .42 * k)
            g = g / (g.max() + 1e-9)
            h = h + amp * k * g
        if quilt is not None:
            q = quilt(self)
            band = np.sqrt(np.clip(np.sin(np.pi * (q % 1)), 0, 1))
            pucker = self.noise(7, 34)
            pucker2 = self.noise(16, 22)
            h = h * .5 + 12 * k * band * np.clip(d / (16 * k), .2, 1) + (1.15 - band) * pucker * 2.3 * k + pucker2 * 1.2 * k * band
        if field is not None:
            h = h + field(self) * k
        h = gaussian_filter(h, 1.1)
        mh, mc = self.fabric(kind, ang, grain)
        hh = h + mh
        gy, gx = np.gradient(hh)
        nz = 1 / np.sqrt(gx * gx + gy * gy + 1)
        nx, ny = -gx * nz, -gy * nz
        dif = (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / LIGHT[2]
        base = np.ones((self.h, self.w, 3), np.float32) * hexrgb(color) if isinstance(color, str) else color
        if pattern is not None:
            base = pattern(self, base)
        col = base * mc[..., None]
        if wear:
            hi = np.clip((h - blur(h, 9 * k)) / (4 * k), -1, 1)
            e = np.exp(-d / (5 * k))
            col = col + (wear * (hi * .5 + e * .5))[..., None] * (1 - col)
        s = 1 + (dif - 1) * 1.0 * contrast
        dark = np.clip(.30 + .70 * s, .30, 1)[..., None]
        out = col * dark ** np.array([.92, 1.04, 1.14])  # 暗部偏暖，浅色布不发灰
        lift = np.clip(s - 1, 0, .8)[..., None]
        out = out + lift * (.42 * (1 - out) * (.35 + col))
        out *= (1 - edge * np.exp(-d / (4.5 * k)))[..., None]
        if kind in self.SPEC:
            ks, p = self.SPEC[kind]
            sp = np.clip(nx * HALF[0] + ny * HALF[1] + nz * HALF[2], 0, 1) ** p
            if kind == 'metal':
                out = out * (.45 + .9 * np.clip(dif, 0, 1.3))[..., None] + (ks * sp)[..., None] * (.35 + .65 * col)
            else:
                out = out + (ks * sp ** 1.6)[..., None] * (.6 + .4 * col)
        out = np.clip(out, 0, 1)
        if drop:
            sh = blur(m, dropsize * k, dropsize * .9 * k, dropsize * .6 * k)
            self.rgb[self.sl] *= (1 - drop * sh * (1 - m))[..., None]
        am = m * opacity
        a0 = self.a[self.sl]
        na = am + a0 * (1 - am)
        w0 = np.where(na > 0, am / np.maximum(na, 1e-6), 0)[..., None]
        self.rgb[self.sl] = out * w0 + self.rgb[self.sl] * (1 - w0)
        self.a[self.sl] = na

    def stroke(self, pts, width, color, kind='leather', closed=False, puff=None, **kw):
        c = curve(pts, closed)
        if closed:
            c = c + c[:1]
        kw.setdefault('rumple', 0)
        return self.part(('line', c, width), color, kind, puff=puff or (width * .5, width * .42), **kw)

    def seam(self, pts, width=2.2, dark=.34, stitch=None, off=0, dash=7):
        self.frame(curve(pts, False), (width + 14) * self.k + 8)
        rgb = self.rgb[self.sl]
        g = np.clip(gaussian_filter(self.line(curve(pts, False), width), .8), 0, 1)
        rgb *= (1 - dark * g)[..., None]
        hi = np.roll(g, (2, 1), (0, 1))
        rgb += (hi * (1 - g) * .07)[..., None]
        if stitch:
            for o in (off if isinstance(off, (list, tuple)) else [off]):
                q = [(p[0] + o, *p[1:]) for p in pts]
                t = np.clip(gaussian_filter(self.line(curve(q, False, 24), 2.2, dash=dash), .5), 0, 1)[..., None] * .9
                rgb[:] = rgb * (1 - t) + hexrgb(stitch) * t
        self.full()

    def disc(self, x, y, r, color, kind='plain', holes=0, **kw):
        c = [(x + r * math.cos(a / 28 * 2 * math.pi), y + r * math.sin(a / 28 * 2 * math.pi)) for a in range(28)]
        kw.setdefault('puff', (r * .55, r * .3))
        kw.setdefault('dropsize', 4)
        self.part(c, color, kind, rumple=0, **kw)
        for i in range(holes):
            a = math.pi / 4 + i * 2 * math.pi / holes
            hx, hy = x + r * .32 * math.cos(a), y + r * .32 * math.sin(a)
            hole = [(hx + r * .12 * math.cos(b), hy + r * .12 * math.sin(b)) for b in np.linspace(0, 6.28, 10)]
            self.frame(hole, 4)
            self.rgb[self.sl] *= (1 - .75 * self.mask(hole))[..., None]
            self.full()

    # ---- 落地投影并输出 ----
    def save(self, path, size, shadow=1.0, quality=58):
        k = self.k
        a = self.a
        s1 = blur(a, 5 * k, 7 * k, 5 * k)
        s2 = blur(a, 20 * k, 22 * k, 15 * k)
        sh = np.clip(1 - (1 - .38 * shadow * s1) * (1 - .30 * shadow * s2), 0, 1)
        na = a + sh * (1 - a)
        ink = np.array([.055, .04, .05])
        rgb = (self.rgb * a[..., None] + ink * (sh * (1 - a))[..., None]) / np.maximum(na, 1e-6)[..., None]
        im = np.dstack([np.clip(rgb, 0, 1), np.clip(na, 0, 1)])
        im = Image.fromarray((im * 255 + .5).astype('uint8'), 'RGBA')
        im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox())
        f = size / max(im.size)
        im = im.convert('RGBa').resize((round(im.width * f), round(im.height * f)), Image.LANCZOS).convert('RGBA')
        im.save(path, 'WEBP', quality=quality, alpha_quality=84, method=6)
        return im
