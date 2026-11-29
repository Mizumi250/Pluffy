#!/usr/bin/env python3
"""Pixel art for the Godot tatemonos (crystal cave, sky islands, block arena).

Run from the repo root:  python3 engine/game/godot/tools/make_art.py
Needs Pillow. Everything is drawn from code, so the art is reproducible and easy to tweak.
Characters use the same 6x8 sheet layout as godot-game: rows 0-3 idle (down,left,right,up), rows 4-7 walk.
"""
import math
import os
import random
import sys

from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
TATE = os.path.join(ROOT, 'tatemonos')


def hx(value, alpha=255):
    value = value.lstrip('#')
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4)) + (alpha,)


def shade(color, factor):
    return tuple(max(0, min(255, int(c * factor))) for c in color[:3]) + (color[3],)


def out_dir(name):
    path = os.path.join(TATE, name, 'assets', 'images')
    os.makedirs(path, exist_ok=True)
    return path


def save(img, name, filename):
    img.save(os.path.join(out_dir(name), filename))


# ---------------------------------------------------------------- helpers
def outline(img, color):
    """1px dark outline around every opaque shape (the classic pixel-art read)."""
    w, h = img.size
    src = img.copy()
    px, dst = src.load(), img.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 20:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] > 120:
                    dst[x, y] = color
                    break
    return img


def glow(img, cx, cy, radius, color, strength=70):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for step in range(radius, 0, -2):
        a = int(strength * (1 - step / radius) ** 1.6)
        d.ellipse((cx - step, cy - step * 0.8, cx + step, cy + step * 0.8), fill=color[:3] + (a,))
    return Image.alpha_composite(layer, img)


def wrap_px(px, x, y, color, size=32):
    px[x % size, y % size] = color


def speckle(px, rng, palette, count, size=32, clump=1):
    for _ in range(count):
        x, y = rng.randrange(size), rng.randrange(size)
        c = rng.choice(palette)
        for dx in range(rng.randint(1, clump + 1)):
            for dy in range(rng.randint(1, clump)):
                wrap_px(px, x + dx, y + dy, c, size)


# ---------------------------------------------------------------- characters
def draw_character(direction, bob, step, pal, accessory):
    """One 32x32 frame. direction: down/left/right/up. step: -1,0,1 leg swing."""
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    skin, hair, hair_d = pal['skin'], pal['hair'], shade(pal['hair'], 0.7)
    coat, coat_d, coat_l = pal['coat'], shade(pal['coat'], 0.72), shade(pal['coat'], 1.2)
    pants, boots = pal['pants'], pal['boots']
    accent = pal['accent']
    y0 = bob  # whole body shifts up/down with the bob
    side = direction in ('left', 'right')
    flip = direction == 'right'

    def X(x):  # mirror helper for the "right" frames (drawn as left, then flipped at the end)
        return x

    # legs
    lf = step
    if side:
        d.rectangle((13, 25 + y0, 15, 28 + y0 - (1 if lf > 0 else 0)), fill=pants)
        d.rectangle((16, 25 + y0, 18, 28 + y0 - (1 if lf < 0 else 0)), fill=shade(pants, 0.8))
        d.rectangle((12 - lf, 28, 15 - lf, 29), fill=boots)
        d.rectangle((16 + lf, 28, 19 + lf, 29), fill=shade(boots, 0.85))
    else:
        d.rectangle((12, 25 + y0, 14, 28 + y0 - (1 if lf > 0 else 0)), fill=pants)
        d.rectangle((17, 25 + y0, 19, 28 + y0 - (1 if lf < 0 else 0)), fill=shade(pants, 0.85))
        d.rectangle((11, 28 - (1 if lf > 0 else 0), 14, 29), fill=boots)
        d.rectangle((17, 28 - (1 if lf < 0 else 0), 20, 29), fill=boots)

    # backpack (visible from side/back)
    if pal.get('pack') and direction in ('left', 'right', 'up'):
        px0 = 19 if side else 11
        pw = 4 if side else 10
        d.rectangle((px0, 19 + y0, px0 + pw, 26 + y0), fill=pal['pack'])
        d.rectangle((px0, 19 + y0, px0 + pw, 20 + y0), fill=shade(pal['pack'], 1.25))

    # body
    if side:
        d.rounded_rectangle((11, 17 + y0, 20, 26 + y0), 2, fill=coat)
        d.rectangle((11, 17 + y0, 20, 18 + y0), fill=coat_l)
        d.rectangle((18, 19 + y0, 20, 26 + y0), fill=coat_d)
        d.rectangle((11, 23 + y0, 20, 24 + y0), fill=accent)
    else:
        d.rounded_rectangle((10, 17 + y0, 21, 26 + y0), 2, fill=coat)
        d.rectangle((10, 17 + y0, 21, 18 + y0), fill=coat_l)
        d.rectangle((19, 19 + y0, 21, 26 + y0), fill=coat_d)
        d.rectangle((10, 23 + y0, 21, 24 + y0), fill=accent)
        if direction == 'down':
            d.rectangle((15, 18 + y0, 16, 22 + y0), fill=coat_d)

    # arms (swing opposite to the legs)
    sw = -step
    if side:
        d.rectangle((14, 19 + y0 + sw, 17, 24 + y0 + sw), fill=coat_d)
        d.rectangle((14, 24 + y0 + sw, 17, 25 + y0 + sw), fill=skin)
    else:
        d.rectangle((8, 18 + y0 + sw, 9, 23 + y0 + sw), fill=coat_d)
        d.rectangle((22, 18 + y0 - sw, 23, 23 + y0 - sw), fill=coat_d)
        d.rectangle((8, 23 + y0 + sw, 9, 24 + y0 + sw), fill=skin)
        d.rectangle((22, 23 + y0 - sw, 23, 24 + y0 - sw), fill=skin)

    # head
    hx0, hx1 = (8, 23) if not side else (9, 22)
    d.ellipse((hx0, 3 + y0, hx1, 19 + y0), fill=skin)
    d.ellipse((hx0 + 2, 15 + y0, hx1 - 2, 19 + y0), fill=shade(skin, 0.92))

    # hair + face by direction
    if direction == 'down':
        d.pieslice((hx0 - 1, 2 + y0, hx1 + 1, 17 + y0), 180, 360, fill=hair)
        d.rectangle((hx0 - 1, 9 + y0, hx0 + 1, 13 + y0), fill=hair)
        d.rectangle((hx1 - 1, 9 + y0, hx1 + 1, 13 + y0), fill=hair)
        for fx in (9, 12, 15, 18):
            d.rectangle((fx, 8 + y0, fx + 2, 10 + y0), fill=hair)
        d.rectangle((10, 12 + y0, 12, 15 + y0), fill=(30, 24, 40, 255))
        d.rectangle((19, 12 + y0, 21, 15 + y0), fill=(30, 24, 40, 255))
        d.point((10, 12 + y0), fill=(255, 255, 255, 255))
        d.point((19, 12 + y0), fill=(255, 255, 255, 255))
        d.rectangle((8, 15 + y0, 10, 16 + y0), fill=(255, 150, 150, 160))
        d.rectangle((21, 15 + y0, 23, 16 + y0), fill=(255, 150, 150, 160))
        d.rectangle((15, 16 + y0, 16, 16 + y0), fill=shade(skin, 0.65))
    elif direction == 'up':
        d.ellipse((hx0 - 1, 2 + y0, hx1 + 1, 18 + y0), fill=hair)
        d.rectangle((hx0 + 3, 14 + y0, hx1 - 3, 16 + y0), fill=hair_d)
        d.arc((hx0 + 2, 5 + y0, hx1 - 2, 14 + y0), 200, 340, fill=shade(hair, 1.3))
    else:  # left (right is mirrored later)
        d.pieslice((hx0 - 1, 2 + y0, hx1 + 1, 17 + y0), 180, 360, fill=hair)
        d.rectangle((15, 5 + y0, hx1 + 1, 16 + y0), fill=hair)
        d.rectangle((hx0 - 1, 8 + y0, hx0 + 3, 11 + y0), fill=hair)
        d.rectangle((10, 12 + y0, 12, 15 + y0), fill=(30, 24, 40, 255))
        d.point((10, 12 + y0), fill=(255, 255, 255, 255))
        d.rectangle((9, 15 + y0, 11, 16 + y0), fill=(255, 150, 150, 160))

    # accessories
    if accessory == 'miner':
        helmet, lamp = hx('#f2c230'), hx('#fff6b0')
        d.pieslice((hx0 - 1, 0 + y0, hx1 + 1, 14 + y0), 180, 360, fill=helmet)
        d.rectangle((hx0 - 2, 7 + y0, hx1 + 2, 8 + y0), fill=shade(helmet, 0.8))
        d.rectangle((hx0 + 2, 1 + y0, hx0 + 4, 2 + y0), fill=shade(helmet, 1.25))
        if direction == 'down':
            d.rectangle((14, 3 + y0, 17, 6 + y0), fill=lamp)
            d.rectangle((15, 4 + y0, 16, 5 + y0), fill=(255, 255, 255, 255))
        elif side:
            d.rectangle((9, 4 + y0, 11, 7 + y0), fill=lamp)
        d.rectangle((10, 17 + y0, 21, 18 + y0), fill=hx('#e8742a'))  # scarf
    elif accessory == 'pilot':
        cap = hx('#8a5a35')
        d.pieslice((hx0 - 1, 1 + y0, hx1 + 1, 15 + y0), 180, 360, fill=cap)
        d.rectangle((hx0 - 1, 7 + y0, hx1 + 1, 8 + y0), fill=shade(cap, 0.8))
        lens, rim = hx('#7fe6ff'), hx('#d9a441')
        if direction == 'down':
            d.rectangle((9, 6 + y0, 14, 9 + y0), fill=rim)
            d.rectangle((17, 6 + y0, 22, 9 + y0), fill=rim)
            d.rectangle((10, 7 + y0, 13, 8 + y0), fill=lens)
            d.rectangle((18, 7 + y0, 21, 8 + y0), fill=lens)
            d.rectangle((14, 7 + y0, 17, 8 + y0), fill=rim)
        elif side:
            d.rectangle((9, 6 + y0, 14, 9 + y0), fill=rim)
            d.rectangle((10, 7 + y0, 13, 8 + y0), fill=lens)
        d.rectangle((10, 17 + y0, 21, 19 + y0), fill=hx('#f4ecd8'))  # scarf
        if side:
            d.rectangle((19, 18 + y0, 23, 19 + y0 + (1 if step else 0)), fill=hx('#f4ecd8'))
        elif direction == 'up':
            d.rectangle((11, 19 + y0, 14, 24 + y0), fill=hx('#f4ecd8'))
    if flip:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    return img


def character_sheet(pal, accessory):
    # frames are 32x48 like godot-game's character sheet (6 columns x 8 rows = 192x384); the 32x32 figure
    # stands at the bottom of each frame so its feet sit on the ground
    sheet = Image.new('RGBA', (192, 384), (0, 0, 0, 0))
    directions = ['down', 'left', 'right', 'up']
    for row, direction in enumerate(directions):
        for col in range(4):
            bob = [0, 0, -1, 0][col]
            sheet.paste(outline(draw_character(direction, bob, 0, pal, accessory), hx('#1d1626')), (col * 32, row * 48 + 16))
        for col in range(6):
            bob = [0, -1, 0, 0, -1, 0][col]
            step = [0, 1, 1, 0, -1, -1][col]
            sheet.paste(outline(draw_character(direction, bob, step, pal, accessory), hx('#1d1626')), (col * 32, (row + 4) * 48 + 16))
    return sheet


# ---------------------------------------------------------------- tiles
def tile_cave_floor(seed, moss=False):
    rng = random.Random(seed)
    base = hx('#2a2a48') if moss else hx('#1d2a3d')
    img = Image.new('RGBA', (32, 32), base)
    px = img.load()
    # cobbles: voronoi cells with darker borders
    pts = [(rng.randrange(32), rng.randrange(32)) for _ in range(9)]
    tones = [shade(base, rng.uniform(0.85, 1.35)) for _ in pts]
    for y in range(32):
        for x in range(32):
            best, second, bi = 1e9, 1e9, 0
            for i, (cx, cy) in enumerate(pts):
                for ox in (-32, 0, 32):
                    for oy in (-32, 0, 32):
                        dist = math.hypot(x - cx - ox, y - cy - oy)
                        if dist < best:
                            second, best, bi = best, dist, i
                        elif dist < second:
                            second = dist
            c = tones[bi]
            if second - best < 1.6:
                c = shade(base, 0.55)
            elif second - best < 2.6:
                c = shade(c, 1.12)
            px[x, y] = c
    cyan = hx('#6fe3ff')
    palette = [hx('#3fd0a0'), hx('#7cffb8'), hx('#2f8f7a')] if moss else [cyan, hx('#3c9fc0'), hx('#27506a')]
    speckle(px, rng, palette, 26 if moss else 18, clump=2)
    speckle(px, rng, [shade(base, 0.7)], 14)
    return img


def tile_cave_rock(seed):
    rng = random.Random(seed)
    img = Image.new('RGBA', (32, 32), hx('#232a3c'))
    px = img.load()
    for y in range(32):
        band = int(math.sin(y * 0.55 + math.sin(y * 0.2) * 2) * 2)
        for x in range(32):
            px[x, y] = shade(hx('#232a3c'), 1.0 + band * 0.07 + rng.uniform(-0.05, 0.05))
    speckle(px, rng, [hx('#3a4660'), hx('#151a28')], 40, clump=2)
    return img


def tile_grass(seed):
    rng = random.Random(seed)
    base = hx('#59ad47')
    img = Image.new('RGBA', (32, 32), base)
    px = img.load()
    speckle(px, rng, [hx('#4a9a3e'), hx('#67bd52')], 140, clump=3)
    for _ in range(46):  # grass blades
        x, y = rng.randrange(32), rng.randrange(32)
        h = rng.randint(2, 4)
        c = rng.choice([hx('#8ee066'), hx('#a7f07a'), hx('#3f8a37')])
        for k in range(h):
            wrap_px(px, x, y - k, c)
    for _ in range(4):  # tiny flowers
        x, y = rng.randrange(2, 30), rng.randrange(2, 30)
        c = rng.choice([hx('#ffd96b'), hx('#ff9ec4'), hx('#ffffff')])
        wrap_px(px, x, y, c)
        wrap_px(px, x + 1, y, shade(c, 0.85))
    for _ in range(3):
        wrap_px(px, rng.randrange(32), rng.randrange(32), hx('#2f7a30'))
    return img


def tile_stone(seed):
    rng = random.Random(seed)
    base = hx('#a79f95')
    img = Image.new('RGBA', (32, 32), base)
    px = img.load()
    speckle(px, rng, [hx('#8e867b'), hx('#bdb5a8'), hx('#c9c1b3')], 150, clump=3)
    for row in range(0, 32, 8):  # strata
        for x in range(32):
            if rng.random() < 0.8:
                wrap_px(px, x, row + int(math.sin(x * 0.4 + row) * 1.2), hx('#7d756b'))
    for _ in range(5):  # cracks
        x, y = rng.randrange(32), rng.randrange(32)
        for _ in range(rng.randint(4, 9)):
            wrap_px(px, x, y, hx('#6a635a'))
            x += rng.choice([-1, 0, 1])
            y += 1
    return img


def tile_arena_floor():
    img = Image.new('RGBA', (32, 32))
    px = img.load()
    rng = random.Random(5)
    for y in range(32):
        for x in range(32):
            checker = ((x // 16) + (y // 16)) % 2
            base = hx('#d9dff0') if checker == 0 else hx('#a9b3cc')
            px[x, y] = shade(base, 1 + rng.uniform(-0.03, 0.03))
    for i in range(32):
        for k in (0, 15, 16, 31):
            px[i, k] = shade(hx('#7d88a6'), 1.0)
            px[k, i] = shade(hx('#7d88a6'), 1.0)
    for _ in range(26):
        x, y = rng.randrange(32), rng.randrange(32)
        px[x, y] = shade(px[x, y], 0.85)
    return img


def tile_arena_wall():
    img = Image.new('RGBA', (32, 32), hx('#2b3247'))
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 31, 31), outline=hx('#171b29'))
    d.rectangle((2, 2, 29, 22), outline=hx('#3d4766'))
    d.rectangle((3, 3, 28, 4), fill=hx('#46517a'))
    for rx, ry in ((4, 5), (27, 5), (4, 20), (27, 20)):
        d.rectangle((rx, ry, rx + 1, ry + 1), fill=hx('#8590b3'))
    for k in range(-8, 40, 8):  # hazard stripe
        d.polygon([(k, 31), (k + 4, 31), (k + 8, 25), (k + 4, 25)], fill=hx('#ffcf3f'))
    d.rectangle((0, 24, 31, 24), fill=hx('#171b29'))
    return img


def tile_crate():
    img = Image.new('RGBA', (32, 32), hx('#b57d3f'))
    d = ImageDraw.Draw(img)
    for y in range(0, 32, 8):
        d.line((0, y, 31, y), fill=hx('#8a5a2a'))
    d.rectangle((0, 0, 31, 31), outline=hx('#6a4220'))
    d.rectangle((2, 2, 29, 29), outline=hx('#8a5a2a'))
    d.line((2, 2, 29, 29), fill=hx('#6a4220'), width=2)
    d.line((29, 2, 2, 29), fill=hx('#6a4220'), width=2)
    for cx, cy in ((3, 3), (28, 3), (3, 28), (28, 28)):
        d.rectangle((cx - 1, cy - 1, cx, cy), fill=hx('#d8d2c2'))
    rng = random.Random(3)
    px = img.load()
    for _ in range(40):
        x, y = rng.randrange(32), rng.randrange(32)
        px[x, y] = shade(px[x, y], rng.choice([0.9, 1.1]))
    return img


def tile_arena_pillar():
    img = Image.new('RGBA', (32, 32), hx('#5b647f'))
    d = ImageDraw.Draw(img)
    for x in range(0, 32, 8):
        d.line((x, 0, x, 31), fill=hx('#48506a'))
    d.rectangle((0, 0, 31, 3), fill=hx('#8590b3'))
    d.rectangle((0, 28, 31, 31), fill=hx('#3a4157'))
    d.rectangle((13, 8, 18, 22), fill=hx('#3cf0ff'))
    d.rectangle((14, 9, 17, 21), fill=hx('#b7fbff'))
    return img


# ---------------------------------------------------------------- props (32x32, feet at the bottom)
def crystal_prop(col_hex, seed):
    base = hx(col_hex)
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    img = glow(img, 16, 18, 15, base, 90)
    d = ImageDraw.Draw(img)

    def crystal(cx, by, w, h, tone):
        c, light, dark = tone, shade(tone, 1.35), shade(tone, 0.62)
        l, r = cx - w // 2, cx + w // 2
        top = by - h
        d.polygon([(l, by), (l, top + h * 0.3), (cx, top), (r, top + h * 0.3), (r, by)], fill=c)
        d.polygon([(cx, top), (r, top + h * 0.3), (r, by), (cx + 1, by)], fill=dark)
        d.polygon([(l, by), (l, top + h * 0.3), (cx, top), (cx - 1, by - h * 0.35)], fill=light)
        d.line((l + 1, by - 2, l + 1, top + h * 0.35), fill=shade(tone, 1.8))
        d.point((cx - 1, top + 2), fill=(255, 255, 255, 255))

    crystal(10, 30, 7, 14, shade(base, 0.9))
    crystal(22, 30, 7, 12, shade(base, 0.95))
    crystal(16, 31, 10, 24, base)
    d.polygon([(6, 31), (26, 31), (23, 28), (9, 28)], fill=hx('#2a3248'))
    return outline(img, hx('#0b1020'))


def mushroom_prop(cap_hex, seed):
    cap = hx(cap_hex)
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    img = glow(img, 16, 20, 13, cap, 80)
    d = ImageDraw.Draw(img)

    def shroom(cx, by, r, stem_h):
        d.rectangle((cx - 2, by - stem_h, cx + 1, by), fill=hx('#e8e0cc'))
        d.rectangle((cx + 1, by - stem_h, cx + 1, by), fill=hx('#b8b09a'))
        d.pieslice((cx - r, by - stem_h - r, cx + r, by - stem_h + r), 180, 360, fill=cap)
        d.pieslice((cx - r, by - stem_h - r, cx + r, by - stem_h + r), 270, 360, fill=shade(cap, 0.72))
        d.line((cx - r + 1, by - stem_h, cx + r - 1, by - stem_h), fill=shade(cap, 0.55))
        for sx, sy in ((cx - r // 2, by - stem_h - r // 2), (cx + 1, by - stem_h - r + 2)):
            d.rectangle((sx, sy, sx + 1, sy + 1), fill=hx('#fffbe0'))

    shroom(11, 30, 8, 8)
    shroom(23, 30, 5, 5)
    return outline(img, hx('#0b1020'))


def stalagmite_prop():
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.polygon([(5, 31), (11, 12), (14, 4), (18, 12), (27, 31)], fill=hx('#4c5873'))
    d.polygon([(14, 4), (18, 12), (27, 31), (17, 31)], fill=hx('#323b52'))
    d.polygon([(5, 31), (11, 12), (14, 4), (13, 16)], fill=hx('#6a7894'))
    d.polygon([(21, 31), (24, 20), (28, 31)], fill=hx('#3b445d'))
    rng = random.Random(9)
    for _ in range(18):
        x, y = rng.randrange(8, 24), rng.randrange(10, 30)
        d.point((x, y), fill=rng.choice([hx('#2a3248'), hx('#7d8cab')]))
    return outline(img, hx('#0b1020'))


def ore_prop():
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.polygon([(4, 31), (3, 20), (9, 11), (19, 8), (27, 14), (29, 24), (27, 31)], fill=hx('#3f4963'))
    d.polygon([(9, 11), (19, 8), (27, 14), (20, 17), (11, 16)], fill=hx('#5c6a8a'))
    d.polygon([(20, 17), (27, 14), (29, 24), (27, 31), (19, 31)], fill=hx('#2c3449'))
    for fx, fy, c in ((9, 22, '#ffd24a'), (15, 26, '#ffb61e'), (21, 21, '#ffe27a'), (13, 15, '#6fe3ff'), (24, 27, '#ffd24a')):
        d.rectangle((fx, fy, fx + 2, fy + 1), fill=hx(c))
        d.point((fx, fy), fill=(255, 255, 255, 255))
    return outline(img, hx('#0b1020'))


def lamp_prop():
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    img = glow(img, 16, 9, 14, hx('#ffb44a'), 120)
    d = ImageDraw.Draw(img)
    d.rectangle((15, 10, 17, 31), fill=hx('#6b4423'))
    d.rectangle((15, 10, 15, 31), fill=hx('#8a5a2f'))
    d.rectangle((9, 8, 23, 10), fill=hx('#6b4423'))
    d.rectangle((12, 10, 20, 17), fill=hx('#ffb44a'))
    d.rectangle((13, 11, 19, 16), fill=hx('#fff2a8'))
    d.rectangle((11, 17, 21, 18), fill=hx('#3a2a1a'))
    d.rectangle((11, 6, 21, 8), fill=hx('#3a2a1a'))
    d.rectangle((12, 30, 20, 31), fill=hx('#4a331c'))
    return outline(img, hx('#0b1020'))


def tree_prop(kind):
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle((14, 20, 18, 31), fill=hx('#7a4a26'))
    d.rectangle((14, 20, 15, 31), fill=hx('#98602f'))
    d.rectangle((17, 22, 18, 31), fill=hx('#5c3a1e'))
    if kind == 'round':
        for cx, cy, r, c in ((16, 12, 11, '#3f9a45'), (10, 15, 7, '#46a84b'), (22, 15, 7, '#378a3d'), (16, 8, 8, '#5cc063')):
            d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=hx(c))
        rng = random.Random(2)
        for _ in range(26):
            x, y = rng.randrange(6, 27), rng.randrange(2, 22)
            if d.im.getpixel((x, y))[3]:
                d.point((x, y), fill=rng.choice([hx('#7ddc7a'), hx('#2d7a34')]))
        for fx, fy in ((9, 12), (22, 10), (15, 17)):
            d.rectangle((fx, fy, fx + 1, fy + 1), fill=hx('#ff9ec4'))
    else:
        for i, (w, top) in enumerate(((7, 14), (10, 8), (13, 2))):
            d.polygon([(16 - w, top + 12), (16, top), (16 + w, top + 12)], fill=hx(['#2f7d4a', '#378a52', '#3f9a5c'][i]))
            d.polygon([(16, top), (16 + w, top + 12), (16, top + 12)], fill=hx('#27663d'))
        d.rectangle((15, 1, 16, 3), fill=hx('#e8f6ff'))
    return outline(img, hx('#1a2a1c'))


def flowers_prop():
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rng = random.Random(4)
    for x in range(4, 29, 3):
        h = rng.randint(4, 9)
        d.line((x, 31, x, 31 - h), fill=hx('#3a8f3d'))
    for x, y, c in ((6, 20, '#ff8fb8'), (12, 17, '#ffd96b'), (18, 21, '#ffffff'), (24, 18, '#b99bff'), (9, 24, '#ffd96b'), (21, 25, '#ff8fb8')):
        d.rectangle((x - 1, y, x + 1, y + 2), fill=hx(c))
        d.point((x, y + 1), fill=hx('#fff3a0'))
        d.line((x, y + 3, x, 30), fill=hx('#3a8f3d'))
    return outline(img, hx('#1a2a1c'))


def mossy_rock_prop():
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.polygon([(3, 31), (4, 20), (11, 12), (21, 11), (28, 19), (29, 31)], fill=hx('#8f8a84'))
    d.polygon([(11, 12), (21, 11), (28, 19), (19, 19), (10, 18)], fill=hx('#aaa59d'))
    d.polygon([(19, 19), (28, 19), (29, 31), (20, 31)], fill=hx('#6d6963'))
    d.polygon([(7, 17), (13, 12), (22, 12), (18, 16), (11, 17)], fill=hx('#58b24a'))
    d.rectangle((8, 16, 10, 17), fill=hx('#7fd868'))
    return outline(img, hx('#1a2a1c'))


def lantern_post_prop():
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    img = glow(img, 16, 9, 14, hx('#ffc766'), 120)
    d = ImageDraw.Draw(img)
    d.rectangle((15, 12, 17, 31), fill=hx('#5b4636'))
    d.rectangle((14, 28, 18, 31), fill=hx('#46372a'))
    d.rectangle((11, 5, 21, 7), fill=hx('#3a2e24'))
    d.rectangle((12, 7, 20, 14), fill=hx('#ffc766'))
    d.rectangle((13, 8, 19, 13), fill=hx('#fff5b8'))
    d.rectangle((11, 14, 21, 15), fill=hx('#3a2e24'))
    d.polygon([(11, 5), (16, 1), (21, 5)], fill=hx('#3a2e24'))
    return outline(img, hx('#1a1a22'))


# ---------------------------------------------------------------- sky layers (576x324 equirect, horizon at y=162)
def sky_gradient(stops, size=(576, 324)):
    w, h = size
    img = Image.new('RGBA', size)
    px = img.load()
    for y in range(h):
        t = y / (h - 1)
        for i in range(len(stops) - 1):
            t0, c0 = stops[i]
            t1, c1 = stops[i + 1]
            if t0 <= t <= t1:
                f = (t - t0) / (t1 - t0)
                col = tuple(int(c0[k] + (c1[k] - c0[k]) * f) for k in range(3)) + (255,)
                break
        for x in range(w):
            px[x, y] = col
    return img


def cave_wall_layer(color, seed, top_min, top_max, drip_min, drip_max, glint=None):
    rng = random.Random(seed)
    w, h = 576, 324
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = img.load()
    phases = [rng.uniform(0, 6.28) for _ in range(4)]
    for x in range(w):
        t = x / w * 6.2831853
        wall = top_min + (top_max - top_min) * (0.5 + 0.25 * math.sin(t * 3 + phases[0]) + 0.15 * math.sin(t * 7 + phases[1]) + 0.1 * math.sin(t * 17 + phases[2]))
        drip = drip_min + (drip_max - drip_min) * (0.5 + 0.3 * math.sin(t * 4 + phases[3]) + 0.2 * math.sin(t * 13 + phases[1]))
        spike = max(0.0, math.sin(t * 41 + phases[0])) ** 8 * 38
        for y in range(h):
            if y > wall - spike * 0.4 or y < drip + spike:
                shade_f = 1.0 + 0.1 * math.sin(x * 0.07 + y * 0.03)
                px[x, y] = shade(color, shade_f)
    if glint:
        for _ in range(70):
            x, y = rng.randrange(w), rng.randrange(h)
            if px[x, y][3] > 0:
                px[x, y] = glint
                if x + 1 < w:
                    px[x + 1, y] = glint[:3] + (150,)
    return img


def colorize_clouds(src_path, dark, light):
    img = Image.open(src_path).convert('RGBA')
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            lum = (r * 0.3 + g * 0.5 + b * 0.2) / 255.0
            t = min(1.0, max(0.0, (lum - 0.45) * 3.2))
            px[x, y] = tuple(int(dark[k] + (light[k] - dark[k]) * t) for k in range(3)) + (a,)
    return img


# ---------------------------------------------------------------- build everything
def build_cave():
    name = 'godot-crystal-cave'
    pal = dict(skin=hx('#f3c9a5'), hair=hx('#5a3320'), coat=hx('#2f7f9a'), pants=hx('#3b3552'), boots=hx('#5a3a22'), accent=hx('#e8742a'), pack=hx('#8a5a2a'))
    save(character_sheet(pal, 'miner'), name, 'explorer-sheet.png')
    save(tile_cave_floor(11), name, 'cave-floor.png')
    save(tile_cave_floor(23, moss=True), name, 'cave-moss.png')
    save(tile_cave_rock(5), name, 'cave-rock.png')
    save(crystal_prop('#4cc9ff', 1), name, 'crystal-cyan.png')
    save(crystal_prop('#b26bff', 2), name, 'crystal-violet.png')
    save(crystal_prop('#ffb347', 3), name, 'crystal-amber.png')
    save(mushroom_prop('#3fe0c0', 1), name, 'mushroom-teal.png')
    save(mushroom_prop('#c26bff', 2), name, 'mushroom-purple.png')
    save(stalagmite_prop(), name, 'stalagmite.png')
    save(ore_prop(), name, 'ore.png')
    save(lamp_prop(), name, 'lamp.png')
    # remove the old 16px placeholders
    for old in ('crystal.png', 'mushroom.png'):
        path = os.path.join(out_dir(name), old)
        if os.path.exists(path):
            os.remove(path)
    save(sky_gradient([(0.0, (4, 5, 12)), (0.42, (10, 18, 40)), (0.5, (22, 40, 70)), (0.62, (12, 20, 44)), (1.0, (6, 9, 22))]), name, 'sky-layer-0.png')
    save(cave_wall_layer(hx('#1a2c4a'), 1, 118, 140, 40, 70, hx('#6fe3ff', 190)), name, 'sky-layer-1.png')
    save(cave_wall_layer(hx('#101c36'), 2, 130, 156, 60, 96, hx('#b26bff', 170)), name, 'sky-layer-2.png')
    save(cave_wall_layer(hx('#080d1c'), 3, 150, 176, 82, 118, None), name, 'sky-layer-3.png')


def build_islands():
    name = 'godot-sky-islands'
    pal = dict(skin=hx('#f6d1b0'), hair=hx('#3a2a5a'), coat=hx('#c7507a'), pants=hx('#34456b'), boots=hx('#5a3a22'), accent=hx('#ffd96b'), pack=None)
    save(character_sheet(pal, 'pilot'), name, 'pilot-sheet.png')
    save(tile_grass(31), name, 'island-grass.png')
    save(tile_stone(7), name, 'island-stone.png')
    save(tree_prop('round'), name, 'tree-round.png')
    save(tree_prop('pine'), name, 'tree-pine.png')
    save(flowers_prop(), name, 'flowers.png')
    save(mossy_rock_prop(), name, 'rock.png')
    save(lantern_post_prop(), name, 'lantern.png')
    for old in ('cloud.png', 'sky-gradient.png'):
        path = os.path.join(out_dir(name), old)
        if os.path.exists(path):
            os.remove(path)
    save(sky_gradient([(0.0, (32, 52, 128)), (0.3, (86, 92, 190)), (0.46, (255, 160, 140)), (0.5, (255, 214, 160)), (0.56, (255, 190, 170)), (1.0, (150, 120, 200))]), name, 'sky-layer-0.png')
    src = os.path.join(out_dir('godot-game'), 'sky-layer-%d.png')
    save(colorize_clouds(src % 1, hx('#d98aa8'), hx('#ffd6c4')), name, 'sky-layer-1.png')
    save(colorize_clouds(src % 2, hx('#f0a7b8'), hx('#ffe4d0')), name, 'sky-layer-2.png')
    save(colorize_clouds(src % 3, hx('#ffc4bd'), hx('#fff1e2')), name, 'sky-layer-3.png')


def build_arena():
    name = 'godot-block-arena'
    save(tile_arena_floor(), name, 'arena-checker.png')
    save(tile_arena_wall(), name, 'wall-checker.png')
    save(tile_crate(), name, 'crate.png')
    save(tile_arena_pillar(), name, 'pillar.png')


if __name__ == '__main__':
    targets = sys.argv[1:] or ['cave', 'islands', 'arena']
    if 'cave' in targets:
        build_cave()
    if 'islands' in targets:
        build_islands()
    if 'arena' in targets:
        build_arena()
    print('art written for', ', '.join(targets))
