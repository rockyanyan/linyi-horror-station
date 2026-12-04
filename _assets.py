# -*- coding: utf-8 -*-
"""
邻驿 · 素材处理管线
真实照片（Pexels 免费授权，可商用免署名）→ 游戏用图。
处理：裁切 16:10 → 调色压暗 → 噪点 → 扫描线 → 暗角 → 监控叠加层。
"""
import os, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

W, H = 1280, 800
SRC = r"E:\rule34\linyi\src"
OUT = r"E:\rule34\linyi\img"
os.makedirs(OUT, exist_ok=True)

random.seed(404)


def F(sz, bold=False):
    p = r"C:\Windows\Fonts\msyhbd.ttc" if bold else r"C:\Windows\Fonts\msyh.ttc"
    return ImageFont.truetype(p, sz)


def load(name):
    return Image.open(os.path.join(SRC, name)).convert("RGB")


def cover(img, w=W, h=H, focus=(0.5, 0.5)):
    """等比缩放并裁切到目标尺寸，focus 指定裁切重心（0-1）。"""
    sw, sh = img.size
    scale = max(w / sw, h / sh)
    nw, nh = int(sw * scale + 0.5), int(sh * scale + 0.5)
    img = img.resize((nw, nh), Image.LANCZOS)
    x = int((nw - w) * focus[0])
    y = int((nh - h) * focus[1])
    return img.crop((x, y, x + w, y + h))


def grade(img, bright=1.0, contrast=1.0, sat=1.0, tint=None, tint_amt=0.0):
    img = ImageEnhance.Brightness(img).enhance(bright)
    img = ImageEnhance.Contrast(img).enhance(contrast)
    img = ImageEnhance.Color(img).enhance(sat)
    if tint and tint_amt > 0:
        overlay = Image.new("RGB", img.size, tint)
        img = Image.blend(img, overlay, tint_amt)
    return img


def grain(img, amount=0.06, seed=0):
    rnd = random.Random(seed)
    w, h = img.size
    n = Image.new("L", (w // 2, h // 2))
    px = n.load()
    for y in range(h // 2):
        for x in range(w // 2):
            px[x, y] = 128 + rnd.randint(-70, 70)
    n = n.resize((w, h), Image.BILINEAR)
    noise = Image.merge("RGB", (n, n, n))
    return Image.blend(img, noise, amount)


def scanlines(img, spacing=4, darkness=14):
    w, h = img.size
    layer = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(layer)
    for y in range(0, h, spacing):
        d.line([(0, y), (w, y)], fill=darkness, width=1)
    dark = Image.new("RGB", (w, h), (0, 0, 0))
    return Image.composite(img, dark, layer.point(lambda v: 255 - v * 2 if v else 255))


def scanlines2(img, spacing=4, alpha=26):
    """更稳的扫描线：直接在图上减亮。"""
    w, h = img.size
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    for y in range(0, h, spacing):
        d.line([(0, y), (w, y)], fill=alpha, width=1)
    dark = Image.new("RGB", (w, h), (0, 0, 0))
    return Image.composite(dark, img, mask)


def vignette(img, strength=8):
    w, h = img.size
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    steps = 60
    for i in range(steps):
        t = i / steps
        inset = int(t * min(w, h) * 0.72)
        v = int(255 * (t ** 2.4))
        d.rectangle([-inset + 0, -inset, w + inset, h + inset], outline=None)
    # 用径向渐变代替
    mask = Image.new("L", (w, h), 0)
    px = mask.load()
    cx, cy = w / 2, h / 2
    maxd = math.hypot(cx, cy)
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            dd = math.hypot(x - cx, y - cy) / maxd
            v = int(min(255, max(0, (dd ** 2.2) * 255 * (strength / 10))))
            px[x, y] = v
            if x + 1 < w: px[x + 1, y] = v
            if y + 1 < h: px[x, y + 1] = v
            if x + 1 < w and y + 1 < h: px[x + 1, y + 1] = v
    dark = Image.new("RGB", (w, h), (0, 0, 0))
    return Image.composite(dark, img, mask)


def cctv(img, cam, ts, rec=True):
    """监控叠加层：左上 CAM 编号+时间，右上 REC 红点。"""
    img = img.convert("RGB")
    img = grade(img, 1.0, 1.06, 0.42, (34, 74, 52), 0.30)
    d = ImageDraw.Draw(img, "RGBA")
    f1, f2 = F(21, True), F(17)
    d.text((22, 16), cam, font=f1, fill=(196, 236, 204, 230))
    d.text((22, 44), ts, font=f2, fill=(150, 200, 160, 200))
    if rec:
        d.text((W - 78, 18), "REC", font=f1, fill=(214, 54, 44, 240))
        d.ellipse([W - 32, 22, W - 16, 38], fill=(214, 54, 44, 240))
    # 四角取景框
    L = 26
    for (x0, y0, dx, dy) in [(14, 14, 1, 1), (W - 14, 14, -1, 1), (14, H - 14, 1, -1), (W - 14, H - 14, -1, -1)]:
        d.line([(x0, y0), (x0 + dx * L, y0)], fill=(180, 220, 190, 90), width=2)
        d.line([(x0, y0), (x0, y0 + dy * L)], fill=(180, 220, 190, 90), width=2)
    img = grain(img, 0.09, 11)
    img = scanlines2(img, 4, 30)
    img = vignette(img, 6.5)
    return img


def save(img, name, q=88):
    p = os.path.join(OUT, name)
    img.save(p, "JPEG", quality=q, optimize=True)
    print("  wrote", name, img.size)


# ==================== 生成 ====================

print("generating from real photos...")

# ---- 门脸白天 ----
# 用真实的上海社区底商（卷帘门 + 电动车 + 自行车），再叠自己的门头
img = cover(load("pexels_32603672.jpg"), focus=(0.62, 0.52))
img = grade(img, 1.06, 1.06, 0.58, (206, 212, 204), 0.20)

d = ImageDraw.Draw(img, "RGBA")
d.rectangle([300, 74, 1010, 168], fill=(24, 28, 30, 236))
d.rectangle([300, 74, 1010, 78], fill=(198, 42, 40, 255))
f1 = F(46, True)
f2 = F(19, False)
t = "邻 驿 · 智 慧 社 区 驿 站"
tw = d.textlength(t, font=f1)
d.text((655 - tw / 2, 88), t, font=f1, fill=(238, 236, 230))
t2 = "LINYI COMMUNITY STATION   NO.404"
tw2 = d.textlength(t2, font=f2)
d.text((655 - tw2 / 2, 140), t2, font=f2, fill=(150, 148, 142))

d.rectangle([1016, 330, 1162, 424], fill=(232, 230, 222, 232))
f3 = F(17, False)
d.text((1030, 342), "营业时间", font=f3, fill=(40, 44, 48))
d.text((1030, 366), "08:00 - 21:00", font=f3, fill=(40, 44, 48))
d.text((1030, 390), "无 休", font=f3, fill=(150, 40, 38))

img = grain(img, 0.075, 3)
img = vignette(img, 5.0)
save(img, "station_day.jpg")

# ---- 驿站门脸（夜）----
# 同一张底商照片压成夜景，比换一张陌生店面更连贯
img = cover(load("pexels_32603672.jpg"), focus=(0.62, 0.52))
img = grade(img, 0.34, 1.16, 0.30, (10, 16, 26), 0.42)

d = ImageDraw.Draw(img, "RGBA")
d.rectangle([300, 74, 1010, 168], fill=(14, 16, 20, 240))
d.rectangle([300, 74, 1010, 78], fill=(150, 30, 28, 255))
f1, f2 = F(46, True), F(19, False)
t = "邻 驿 · 智 慧 社 区 驿 站"
d.text((655 - d.textlength(t, font=f1) / 2, 88), t, font=f1, fill=(206, 204, 198))
t2 = "LINYI COMMUNITY STATION   NO.404"
d.text((655 - d.textlength(t2, font=f2) / 2, 140), t2, font=f2, fill=(110, 108, 104))

# 门头灯：招牌下方一小片冷白反光
glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.rectangle([300, 168, 1010, 214], fill=(180, 200, 210, 46))
glow = glow.filter(ImageFilter.GaussianBlur(26))
img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")

# 卷帘门后透出的室内灯（那家五金店还开着）
d = ImageDraw.Draw(img, "RGBA")
d.rectangle([610, 300, 980, 640], fill=(120, 116, 82, 30))

img = grain(img, 0.10, 5)
img = vignette(img, 11.5)
save(img, "station_night.jpg")

# ---- 快递柜（正常）----
# 与 b404 同一组信箱柜，不同裁切，保持空间一致
img = cover(load("pexels_18725637.jpg"), focus=(0.5, 0.62))
img = grade(img, 0.60, 1.10, 0.36, (22, 20, 16), 0.30)

d = ImageDraw.Draw(img, "RGBA")
# 格口编号（灰底黑字小贴纸），和 b404 的 404 同款
f = F(22, True)
rows_y = [118, 400, 682]
cols_x = [300, 625, 950]
n = 101
for gy in rows_y:
    for gx in cols_x:
        d.text((gx, gy), str(n), font=f, fill=(40, 38, 34, 205))
        n += 1

# 左侧取件屏
d.rectangle([20, 300, 150, 500], fill=(28, 32, 34, 245))
d.rectangle([20, 300, 150, 306], fill=(120, 40, 36, 255))
fs = F(15, False)
d.text((34, 322), "取 件", font=fs, fill=(210, 208, 200))
d.rectangle([34, 352, 136, 402], fill=(14, 20, 24, 255))
d.text((44, 364), "输入取件码", font=F(13), fill=(96, 140, 120))
for i in range(4):
    d.rectangle([34 + i * 26, 418, 54 + i * 26, 442], outline=(110, 108, 100), width=1)
d.text((34, 462), "扫码 / 刷脸", font=F(13), fill=(130, 128, 120))

img = grain(img, 0.07, 7)
img = vignette(img, 7.5)
save(img, "locker.jpg")


# ---- 快递柜（异常）：全部门都变成 404 ----
img = cover(load("pexels_18725637.jpg"), focus=(0.5, 0.5))
img = grade(img, 0.46, 1.18, 0.30, (26, 8, 6), 0.42)
d = ImageDraw.Draw(img, "RGBA")
f = F(26, True)
# 在格子上写 404
for gy in range(6):
    for gx in range(3):
        x = 40 + gx * 415
        y = 46 + gy * 132
        d.text((x + 150, y + 44), "404", font=f, fill=(186, 42, 34, 210))
img = grain(img, 0.11, 9)
img = vignette(img, 10)
save(img, "locker_ghost.jpg")

# ---- B-404 格口特写（滞留件）----
img = cover(load("pexels_18725637.jpg"), focus=(0.5, 0.42))
img = grade(img, 0.58, 1.12, 0.34, (30, 12, 8), 0.38)
d = ImageDraw.Draw(img, "RGBA")
d.rectangle([0, 0, W, 132], fill=(0, 0, 0, 150))
d.text((44, 34), "B - 404", font=F(64, True), fill=(238, 232, 226, 245))
d.text((44, 108), "滞 留 404 天 · 收件人 周素云", font=F(24), fill=(206, 150, 142, 230))
# 红色格口指示灯
for i in range(3):
    d.ellipse([W - 96, 36 + i * 34, W - 74, 58 + i * 34], fill=(200, 40, 32, 235))
img = grain(img, 0.10, 13)
img = vignette(img, 9.5)
save(img, "b404.jpg")

# ---- B-404 打开了（黑洞）----
# 教训：上一版把中心压成纯黑，整张图失去可读性，看起来只是坏图。
# 改法：用走廊照片，保留两侧墙面和地面反光，只把正中央那扇门做成纯黑。
img = cover(load("pexels_11570561.jpg"), focus=(0.5, 0.50))
img = grade(img, 0.72, 1.10, 0.34, (12, 16, 22), 0.26)

# 只把门洞位置压黑（走廊尽头那扇门）
mask = Image.new("L", (W, H), 0)
px = mask.load()
cx, cy = W * 0.50, H * 0.50
for y in range(0, H, 2):
    for x in range(0, W, 2):
        dx = abs(x - cx) / 130.0
        dy = abs(y - cy) / 210.0
        dd = max(dx, dy)
        v = int(max(0, min(255, (1.35 - dd) * 230)))
        px[x, y] = v
        if x + 1 < W: px[x + 1, y] = v
        if y + 1 < H: px[x, y + 1] = v
        if x + 1 < W and y + 1 < H: px[x + 1, y + 1] = v
mask = mask.filter(ImageFilter.GaussianBlur(34))
img = Image.composite(Image.new("RGB", (W, H), (0, 0, 1)), img, mask)

# 门缝里透出的一点点冷光，让黑洞有深度
d = ImageDraw.Draw(img, "RGBA")
d.ellipse([cx - 60, cy + 40, cx + 60, cy + 150], fill=(18, 26, 34, 70))
img = grain(img, 0.12, 17)
img = vignette(img, 8.5)
save(img, "b404_open.jpg")

# ---- 站长（正常）----
img = cover(load("pexels_3136182.jpg"), focus=(0.52, 0.30))
img = grade(img, 0.90, 1.04, 0.28, (200, 204, 198), 0.10)
img = grain(img, 0.06, 19)
img = vignette(img, 7)
save(img, "clerk.jpg")

# ---- 站长（异常）：红光 ----
img = cover(load("pexels_7186333.jpg"), focus=(0.5, 0.40))
img = grade(img, 0.86, 1.12, 0.72, (60, 6, 6), 0.30)
img = grain(img, 0.10, 23)
img = vignette(img, 10)
save(img, "clerk_ghost.jpg")

# ---- 面单 / 包裹 ----
img = cover(load("pexels_16158536.jpg"), focus=(0.5, 0.5))
img = grade(img, 0.86, 1.06, 0.52, (26, 24, 20), 0.20)
img = grain(img, 0.07, 29)
img = vignette(img, 8)
save(img, "parcel.jpg")

# ---- 跳脸 ----
img = cover(load("pexels_13987316.jpg"), focus=(0.5, 0.62))
img = grade(img, 1.02, 1.42, 0.10, (40, 6, 6), 0.22)
img = grain(img, 0.20, 31)
img = scanlines2(img, 4, 46)
img = vignette(img, 7)
save(img, "face.jpg")

# ---- 监控四路 ----
img = cover(load("pexels_41243779.jpg"), focus=(0.5, 0.55))
save(cctv(img, "CAM-01  门口", "2025-10-25 23:41:07"), "cam_gate.jpg")

img = cover(load("pexels_27814188.jpg"), focus=(0.5, 0.5))
img = grade(img, 0.55, 1.05, 0.3)
save(cctv(img, "CAM-02  柜前", "2025-10-25 23:44:19"), "cam_locker.jpg")

img = cover(load("pexels_5933191.jpg"), focus=(0.5, 0.5))
img = grade(img, 0.85, 1.10, 0.2)
save(cctv(img, "CAM-03  楼道", "2025-10-25 23:51:40"), "cam_hall.jpg")

img = cover(load("pexels_11570561.jpg"), focus=(0.5, 0.5))
img = grade(img, 0.80, 1.08, 0.3)
save(cctv(img, "CAM-04  取件区", "2025-10-25 23:52:03"), "cam_self.jpg")

print("done.")
