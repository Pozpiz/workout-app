"""
Generates src/pixel/sprites.ts: 24x24 pixel-art sprites with outlines and shading.

Each sprite is drawn with simple shapes on a grid of palette keys, then an
outline and a light/shadow pass are added automatically. Run:

    python3 scripts/sprites.py

Hand-tuning is fine too: edit the generated grids in sprites.ts directly,
but re-running this script overwrites them.
"""
import math

N = 24
INK = '#1b1a2e'

# Base colours; each gets a highlight (upper case of the key is NOT used:
# we use separate keys) — see SHADES below.
class Canvas:
    def __init__(self):
        self.g = [['.'] * N for _ in range(N)]
        self.noshade = set()

    def px(self, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < N and 0 <= y < N:
            self.g[y][x] = c

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, c)

    def disc(self, cx, cy, r, c):
        for y in range(N):
            for x in range(N):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                    self.px(x, y, c)

    def ring(self, cx, cy, r, w, c):
        for y in range(N):
            for x in range(N):
                d = math.hypot(x - cx, y - cy)
                if r - w < d <= r:
                    self.px(x, y, c)

    def line(self, x0, y0, x1, y1, c, w=1):
        steps = int(max(abs(x1 - x0), abs(y1 - y0)) * 3) + 1
        for i in range(steps + 1):
            t = i / steps
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * t
            if w == 1:
                self.px(x, y, c)
            else:
                for dy in range(w):
                    for dx in range(w):
                        self.px(x - (w - 1) / 2 + dx, y - (w - 1) / 2 + dy, c)

    def limb(self, pts, c, w=2):
        """A jointed limb through a list of points."""
        for a, b in zip(pts, pts[1:]):
            self.line(a[0], a[1], b[0], b[1], c, w)

    def poly(self, pts, c):
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            for x in range(N):
                if inside(x + 0.5, y + 0.5, pts):
                    self.px(x, y, c)

    def outline(self, key='k', bare=''):
        """Draws a 1px ink outline around everything except decoration keys listed in `bare`."""
        src = [r[:] for r in self.g]
        for y in range(N):
            for x in range(N):
                if src[y][x] != '.':
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < N and 0 <= yy < N and src[yy][xx] != '.' and src[yy][xx] not in bare:
                        self.g[y][x] = key
                        break

    def shade(self, shades):
        """shades: base key -> (highlight key, shadow key). Light comes from the top left."""
        src = [r[:] for r in self.g]
        for y in range(N):
            for x in range(N):
                c = src[y][x]
                if c not in shades:
                    continue
                hi, lo = shades[c]
                def same(dx, dy):
                    xx, yy = x + dx, y + dy
                    return 0 <= xx < N and 0 <= yy < N and src[yy][xx] == c
                thick = same(0, -1) or same(0, 1)
                if lo and not same(1, 0) and not same(0, 1) and (same(-1, 0) or same(0, -1)):
                    self.g[y][x] = lo
                elif lo and not same(0, 1) and same(0, -1):
                    self.g[y][x] = lo
                elif hi and not same(-1, 0) and not same(0, -1) and (same(1, 0) or same(0, 1)) and thick:
                    self.g[y][x] = hi

    def rows(self):
        return [''.join(r) for r in self.g]


def inside(x, y, pts):
    c = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            c = not c
        j = i
    return c


SKIN = {'s': '#f2b48a', 'S': '#ffd3b0', 't': '#c47a55', 'u': '#e39a6c'}

BARE = 'mfzyYl'  # sparkles, motion lines, foam, Zs: no outline


def finish(cv, shades):
    cv.shade(shades)
    cv.outline(bare=BARE)
    return cv.rows()


def runner():
    cv = Canvas()
    # back leg, back arm (darker tones drawn first so the front limbs overlap)
    cv.line(11, 14, 7, 17, 'b', 2); cv.line(7, 17, 4, 15, 's', 2)
    cv.rect(2, 14, 4, 15, 'w')
    cv.line(10, 8, 7, 11, 't', 2); cv.line(7, 11, 9, 13, 't', 2)
    # torso
    cv.poly([(9, 7), (14, 6.5), (14, 13), (10, 13)], 'a')
    # shorts
    cv.poly([(9.5, 12.5), (14.5, 12.5), (15, 15.5), (10, 15.5)], 'b')
    # front leg: thigh forward, shin down
    cv.line(13, 15, 16, 18, 's', 2); cv.line(16, 18, 15, 21, 's', 2)
    cv.rect(14, 21, 18, 22, 'w'); cv.rect(14, 22, 18, 22, 'g')
    # front arm swinging forward
    cv.limb([(13, 8.5), (16, 10.5), (18.5, 8)], 's')
    # head and hair
    cv.disc(12.5, 3.8, 2.6, 's')
    cv.poly([(9.8, 1.5), (14.5, 1.2), (15.2, 3), (12, 3.2), (10.5, 4.5)], 'h')
    cv.px(14, 4, 'k')
    # sweatband
    cv.line(10, 2.8, 15, 2.6, 'a')
    # motion lines
    for y, x0 in ((7, 2), (10, 1), (13, 3)):
        cv.line(x0, y, x0 + 2, y, 'm')
    return finish(cv, {'a': ('A', 'd'), 'b': ('B', 'e'), 's': ('S', 't'), 'w': (None, 'g')}), {
        'k': INK, 'a': '#ef5350', 'A': '#ff8a80', 'd': '#b0303a', 'b': '#3e5ccf', 'B': '#6f8cf0', 'e': '#26388a',
        'h': '#4a2c22', 'w': '#f5f5f5', 'g': '#b9bfd0', 'm': '#9aa3c7', **SKIN}


def cyclist():
    cv = Canvas()
    # wheels
    for cx in (5.5, 18.5):
        cv.ring(cx, 17.5, 5, 1.6, 'r')
        cv.px(cx, 17.5, 'g')
        cv.line(cx - 3, 17.5, cx + 3, 17.5, 'p'); cv.line(cx, 14.5, cx, 20.5, 'p')
    # frame
    cv.line(5.5, 17.5, 10, 17.5, 'a', 2)   # chainstay
    cv.line(10, 17.5, 8, 11, 'a', 2)        # seat tube
    cv.line(8, 11, 16, 11.5, 'a', 2)        # top tube
    cv.line(10, 17.5, 16, 11.5, 'a', 2)     # down tube
    cv.line(16, 11, 18.5, 17.5, 'a', 2)     # fork
    cv.line(5.5, 17.5, 8, 11, 'a')          # seat stay
    cv.rect(6, 9, 9, 9, 'k')                # saddle
    cv.line(16, 11, 17, 9, 'g'); cv.rect(16, 8, 18, 8, 'g')  # bars
    cv.disc(10, 17.5, 1.4, 'g')             # chainring
    # rider: leg, torso leaning forward, arm, helmet
    cv.line(9, 8.5, 12, 12.5, 'b', 2); cv.line(12, 12.5, 10, 16, 's', 2)
    cv.poly([(7.5, 8.5), (10, 4.5), (15, 4.8), (10, 9)], 'c')
    cv.line(14, 5.5, 17, 8, 's', 2)
    cv.disc(16, 3.6, 2.2, 's')
    cv.poly([(13.2, 3.2), (15, 0.8), (18.5, 1.2), (19, 2.8)], 'y')
    cv.px(17, 4, 'k')
    return finish(cv, {'a': ('A', 'd'), 'c': ('C', 'e'), 'r': (None, None), 's': ('S', 't'), 'y': (None, 'e')}), {
        'k': INK, 'a': '#f6b12c', 'A': '#ffd76e', 'd': '#b7700e', 'r': '#2b2f45', 'p': '#7c86a8', 'g': '#9aa3c7',
        'c': '#2bb3a3', 'C': '#6be0cf', 'e': '#16766c', 'b': '#2b2f45', 'y': '#f5f5f5', **SKIN}


def swimmer():
    cv = Canvas()
    # back breaking the surface, then the recovering arm arcing forward over the head
    cv.poly([(2, 14), (7, 12), (14, 12), (15, 14)], 's')
    # head turned to breathe, cap and goggles
    cv.disc(17.5, 11.8, 2.6, 's')
    cv.poly([(14.7, 11.4), (15.5, 9), (19, 8.8), (20.3, 10.8)], 'c')
    cv.rect(18, 11, 20, 11, 'o')
    cv.limb([(12, 13), (10, 7), (15.5, 4), (19.5, 4.5)], 'u')
    # water
    cv.rect(0, 14, 23, 22, 'w')
    for x0 in range(-2, 24, 6):
        cv.line(x0, 15, x0 + 2, 14, 'f'); cv.line(x0 + 2, 14, x0 + 4, 15, 'f')
    for x0 in range(1, 24, 7):
        cv.line(x0, 18, x0 + 3, 18, 'l')
    for x0 in range(4, 24, 8):
        cv.line(x0, 21, x0 + 2, 21, 'l')
    cv.rect(0, 22, 23, 23, 'd')
    for x, y in ((21, 12), (22, 13), (20, 4), (1, 12), (3, 11)):
        cv.px(x, y, 'f')
    rows = finish(cv, {'s': ('S', 't'), 'c': ('C', 'e')})
    return rows, {'k': INK, 'w': '#2f8fd8', 'd': '#1d5d9e', 'l': '#56b4f0', 'f': '#e8f6ff', 'c': '#ef5350', 'C': '#ff8a80',
                  'e': '#b0303a', 'o': '#2b2f45', **SKIN}


def dumbbell():
    cv = Canvas()
    cv.rect(6, 11, 17, 12, 'g')               # handle
    for x in (7, 9, 11, 13, 15):
        cv.px(x, 11, 'G')                     # knurling
    for x0, h in ((1, 4), (4, 6)):
        cv.rect(x0, 12 - h, x0 + 2, 11 + h, 'p')
        cv.rect(22 - x0 - 2, 12 - h, 22 - x0, 11 + h, 'p')
    cv.rect(5, 9, 5, 14, 'c'); cv.rect(18, 9, 18, 14, 'c')  # collars
    return finish(cv, {'p': ('P', 'd'), 'g': ('G', 'e')}), {
        'k': INK, 'p': '#5d6a9c', 'P': '#97a4d6', 'd': '#3a4470', 'g': '#b9bfd0', 'G': '#eef0f7', 'e': '#7c86a8',
        'c': '#ef5350'}


def mountain():
    cv = Canvas()
    cv.disc(18.5, 4.5, 2.5, 'u')                             # sun
    cv.poly([(0, 21), (8, 5), (13, 13), (16, 9), (24, 21)], 'm')
    cv.poly([(5.5, 10), (8, 5), (10.5, 10), (9, 9), (8, 10.5), (7, 9)], 'w')
    cv.poly([(14.5, 11), (16, 9), (17.6, 11.2), (16, 10.5)], 'w')
    cv.poly([(0, 21), (4, 15), (9, 17), (14, 14), (24, 18), (24, 21)], 'h')  # hills
    for tx, ty in ((4, 13), (19, 13), (21.5, 15)):          # pines
        cv.poly([(tx - 2.2, ty + 5), (tx, ty), (tx + 2.2, ty + 5)], 't')
        cv.rect(int(tx), ty + 5, int(tx), ty + 6, 'r')
    cv.rect(0, 21, 23, 22, 'h')
    return finish(cv, {'m': ('M', 'n'), 'h': ('H', 'e'), 't': ('T', 'e'), 'u': ('U', None)}), {
        'k': INK, 'm': '#6d7aa6', 'M': '#98a5cf', 'n': '#4a5480', 'w': '#f5f7ff', 'h': '#5cc46a', 'H': '#8de398',
        'e': '#2f8a45', 't': '#2f9e57', 'T': '#5cc46a', 'r': '#6b4226', 'u': '#ffd23f', 'U': '#fff1a8'}


def walker():
    cv = Canvas()
    cv.line(11, 14, 9, 18, 'b', 2); cv.line(9, 18, 8, 21, 'b', 2); cv.rect(6, 21, 9, 22, 'w')
    cv.line(10, 8, 8.5, 12, 't', 2)
    cv.poly([(9, 7), (14, 7), (14.5, 14.5), (9.5, 14.5)], 'a')
    cv.line(13, 14, 14, 18, 'b', 2); cv.line(14, 18, 15, 21, 'b', 2); cv.rect(14, 21, 17, 22, 'w')
    cv.limb([(13.5, 8.5), (15, 12.5)], 's')
    cv.disc(12, 3.8, 2.6, 's')
    cv.poly([(9.2, 3.5), (9.6, 1.4), (14.6, 1.2), (14.6, 2.6)], 'h')
    cv.px(14, 4, 'k')
    # cap brim
    cv.line(14, 2, 16, 2.4, 'h')
    return finish(cv, {'a': ('A', 'd'), 'b': ('B', 'e'), 's': ('S', 't'), 'w': (None, 'g')}), {
        'k': INK, 'a': '#7ccf8a', 'A': '#b2efbb', 'd': '#3f9450', 'b': '#5a4a7a', 'B': '#8573a8', 'e': '#3a2f52',
        'h': '#2f9e57', 'w': '#f5f5f5', 'g': '#b9bfd0', **SKIN}


def rower():
    cv = Canvas()
    cv.line(3, 4, 20, 20, 'o', 1)                       # oar
    cv.poly([(18, 18), (21.5, 19), (22, 22), (19, 21)], 'O')  # blade
    cv.poly([(6, 9), (10, 7), (12.5, 13), (8, 14)], 'a')  # torso leaning back
    cv.line(10, 8.5, 13, 11, 's', 2)                     # arms to oar
    cv.disc(7.5, 5.2, 2.5, 's')
    cv.poly([(5, 4.5), (6, 2.5), (10, 3), (9.5, 4)], 'h')
    cv.px(9, 5.5, 'k')
    cv.poly([(1, 14), (20, 14), (17, 18), (4, 18)], 'b')  # hull
    cv.line(1, 14, 20, 14, 'B')
    cv.rect(0, 18, 23, 23, 'w')
    for x0 in range(0, 24, 5):
        cv.line(x0, 19, x0 + 2, 19, 'f')
    for x0 in range(2, 24, 6):
        cv.line(x0, 21, x0 + 2, 21, 'l')
    return finish(cv, {'a': ('A', 'd'), 'b': (None, 'e'), 's': ('S', 't')}), {
        'k': INK, 'a': '#5b7cfa', 'A': '#93a9ff', 'd': '#3448a8', 'b': '#b5651d', 'B': '#e3a15b', 'e': '#7a3f10',
        'o': '#e3c08b', 'O': '#ef5350', 'h': '#2b2f45', 'w': '#2f8fd8', 'f': '#e8f6ff', 'l': '#56b4f0', **SKIN}


def yogi():
    cv = Canvas()
    cv.rect(2, 21, 21, 22, 'm')                           # mat
    cv.line(11.5, 15, 11.5, 21, 'b', 2)                   # standing leg
    cv.line(11, 16, 8, 17.5, 'b', 2); cv.line(8, 17.5, 10.5, 19, 'b', 2)  # tree-pose leg
    cv.poly([(9.5, 9), (13.5, 9), (13, 15.5), (10, 15.5)], 'a')
    cv.disc(11.5, 6.8, 2.2, 's')
    cv.limb([(9.5, 9.5), (6.5, 5.5), (10.5, 1)], 's')    # arms overhead, palms together
    cv.limb([(13.5, 9.5), (16.5, 5.5), (12.5, 1)], 's')
    cv.poly([(9.3, 6.5), (9.7, 4.4), (13.4, 4.4), (13.7, 6.5), (12.5, 5.4), (10.5, 5.4)], 'h')
    cv.px(10, 7, 'k'); cv.px(13, 7, 'k')
    for x, y in ((3, 6), (20, 6), (3, 14), (20, 14)):     # sparkles
        cv.px(x, y, 'y'); cv.px(x - 1, y, 'Y'); cv.px(x + 1, y, 'Y'); cv.px(x, y - 1, 'Y'); cv.px(x, y + 1, 'Y')
    return finish(cv, {'a': ('A', 'd'), 'b': ('B', 'e'), 'm': (None, 'n')}), {
        'k': INK, 'a': '#b36bf0', 'A': '#d6a6ff', 'd': '#7438b0', 'b': '#2b2f45', 'B': '#4a5070', 'e': '#16182a',
        'm': '#2bb3a3', 'n': '#16766c', 'h': '#4a2c22', 'y': '#fff1a8', 'Y': '#ffd23f', **SKIN}


def skier():
    cv = Canvas()
    cv.poly([(0, 18), (24, 23), (24, 24), (0, 24)], 'w')       # slope
    cv.line(1, 16, 22, 21, 'r', 1); cv.line(2, 17, 23, 22, 'R', 1)  # skis
    cv.line(10, 13, 8, 17, 'b', 2); cv.line(13, 13, 14, 18.5, 'b', 2)  # legs bent
    cv.poly([(9, 7.5), (13.5, 6.5), (14, 13), (9.5, 13.5)], 'a')     # jacket
    cv.line(13, 8, 17, 11, 'a', 2)                            # arm
    cv.line(17, 11, 20, 18, 'g', 1)                           # pole
    cv.line(10, 8, 7, 11, 'a', 2); cv.line(7, 11, 4, 16, 'g', 1)
    cv.disc(12.5, 4, 2.5, 's')
    cv.poly([(9.8, 3.5), (11, 1), (15, 1.3), (15.3, 3)], 'c')  # beanie
    cv.px(12, 0, 'C'); cv.px(13, 0, 'C')
    cv.rect(12, 3, 15, 4, 'o')                                # goggles
    for x, y in ((3, 4), (7, 2), (20, 4), (22, 9)):  # snowflakes
        cv.px(x, y, 'l')
    return finish(cv, {'a': ('A', 'd'), 'b': ('B', 'e'), 's': ('S', 't'), 'c': (None, 'd')}), {
        'k': INK, 'a': '#ef5350', 'A': '#ff8a80', 'd': '#b0303a', 'b': '#2b2f45', 'B': '#4a5070', 'e': '#16182a',
        'r': '#f6b12c', 'R': '#b7700e', 'g': '#9aa3c7', 'w': '#e8f3ff', 'c': '#3e5ccf', 'C': '#f5f5f5',
        'o': '#ffd23f', 'l': '#9cc8f0', **SKIN}


def star():
    cv = Canvas()
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        r = 10.5 if i % 2 == 0 else 4.4
        pts.append((11.5 + r * math.cos(ang), 12.3 + r * math.sin(ang)))
    cv.poly(pts, 'a')
    cv.px(9, 10, 'k'); cv.px(14, 10, 'k')
    cv.line(10, 14, 13, 14, 'k')
    rows = finish(cv, {'a': ('A', 'd')})
    return rows, {'k': INK, 'a': '#ffc83d', 'A': '#fff1a8', 'd': '#d48a0e'}


def moon(zs=True):
    cv = Canvas()
    cv.disc(10, 13, 8, 'a')
    cv.disc(14, 10, 7, '.')
    if zs:
        for (x, y, s) in ((15, 1, 5), (19, 9, 4)):
            cv.line(x, y, x + s - 1, y, 'z'); cv.line(x + s - 1, y, x, y + s - 1, 'z'); cv.line(x, y + s - 1, x + s - 1, y + s - 1, 'z')
    else:
        for x, y in ((17, 4), (20, 9), (15, 15)):
            cv.px(x, y, 'y'); cv.px(x - 1, y, 'Y'); cv.px(x + 1, y, 'Y'); cv.px(x, y - 1, 'Y'); cv.px(x, y + 1, 'Y')
        cv.disc(8, 20, 3, 'c'); cv.disc(12.5, 19, 3.5, 'c'); cv.disc(17, 20.5, 2.5, 'c')
        cv.rect(6, 20, 19, 22, 'c')
    return finish(cv, {'a': ('A', 'd'), 'c': (None, 'e')}), {
        'k': INK, 'a': '#ffd76e', 'A': '#fff1a8', 'd': '#d48a0e', 'z': '#7c9cff', 'y': '#fff1a8', 'Y': '#ffd23f',
        'c': '#dfe6f5', 'e': '#9aa3c7'}


def trophy():
    cv = Canvas()
    cv.ring(4.5, 7.5, 3.5, 1.4, 'a'); cv.ring(18.5, 7.5, 3.5, 1.4, 'a')   # handles
    cv.poly([(5, 2), (18, 2), (17, 9), (14, 13), (9, 13), (6, 9)], 'a')    # cup
    cv.rect(10, 13, 13, 16, 'a')
    cv.rect(7, 17, 16, 18, 'b'); cv.rect(6, 19, 17, 21, 'b')               # base
    cv.rect(9, 19, 14, 20, 'p')                                            # plaque
    cv.line(7, 3, 7, 7, 'w'); cv.px(8, 8, 'w')
    cv.px(11, 6, 'y'); cv.px(12, 6, 'y'); cv.px(11, 7, 'y'); cv.px(12, 7, 'y')
    return finish(cv, {'a': ('A', 'd'), 'b': ('B', 'e')}), {
        'k': INK, 'a': '#ffc83d', 'A': '#fff1a8', 'd': '#c4790c', 'b': '#6b4226', 'B': '#9a6a45', 'e': '#3f2515',
        'p': '#ffd76e', 'w': '#ffffff', 'y': '#d48a0e'}


SPRITES = {
    'run': runner, 'bike': cyclist, 'swim': swimmer, 'strength': dumbbell, 'hike': mountain, 'walk': walker,
    'row': rower, 'yoga': yogi, 'ski': skier, 'other': star, 'rest': lambda: moon(True),
    'sleep': lambda: moon(False), 'trophy': trophy,
}

out = ["import type { Sport } from '../domain/types'", '', '/**',
       ' * 24x24 pixel-art sprites, one character per pixel. GENERATED by scripts/sprites.py:',
       ' * change the shapes there and re-run it rather than editing these grids by hand.',
       " * '.' is transparent; every other character is a key in the sprite's palette.",
       ' */', 'export interface Sprite {', '  palette: Record<string, string>', '  rows: string[]', '}', '',
       'export const SPRITE_SIZE = 24', '',
       "export const SPRITES: Record<Sport | 'rest' | 'sleep' | 'trophy', Sprite> = {"]
for name, fn in SPRITES.items():
    rows, pal = fn()
    used = set(''.join(rows)) - {'.'}
    pal = {k: v for k, v in pal.items() if k in used}
    missing = used - set(pal)
    assert not missing, (name, missing)
    out.append(f'  {name}: {{')
    out.append('    palette: { ' + ', '.join(f"{k}: '{v}'" for k, v in pal.items()) + ' },')
    out.append('    rows: [')
    out += [f"      '{r}'," for r in rows]
    out.append('    ],')
    out.append('  },')
out.append('}')
open('src/pixel/sprites.ts', 'w').write('\n'.join(out) + '\n')
print('ok')
