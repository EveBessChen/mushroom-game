#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
批量生成「采蘑菇的小姑娘」蘑菇图鉴 2D 立绘 —— 忠于真实物种版。
用即梦 dreamina CLI 的 text2image。外形/颜色/纹理按真实菌种写 prompt，
再卡通化(low-poly 游戏资产、圆润可爱)。输出中文命名保存到 assets/textures/mushrooms/。
"""
import subprocess, re, os, sys, shutil
from concurrent.futures import ThreadPoolExecutor, as_completed
import urllib.request

DREAMINA = "/Users/eve/.local/bin/dreamina"
OUT_DIR = "/Users/eve/Desktop/游戏/采蘑菇的小姑娘/assets/textures/mushrooms"
CACHE_DIR = "/Users/eve/.workbuddy/cache/dreamina/mushroom-all"

STYLE = ("A cute stylized low-poly 3D cartoon game asset of a real mushroom species, "
         "botanically accurate and recognizable, soft rounded shapes, friendly for kids. "
         "Single mushroom centered on plain pure white background, front 3/4 view, "
         "warm soft lighting, no text, no people, no decorations")

# 每个蘑菇: (中文名, 忠于真实物种的特征描述)
MUSHROOMS = [
    ("七彩菌王",
     "A majestic legendary rainbow mushroom with a large rounded cap showing a smooth iridescent "
     "rainbow gradient (red, orange, yellow, green, blue, purple) across the cap, thick white stem, "
     "softly glowing, tiny sparkles around it, divine treasure look."),
    ("松茸",
     "A matsutake pine mushroom (Tricholoma matsutake): brownish-tan to cinnamon cap covered in fine "
     "fibrous scales with slightly curled edges, thick sturdy white stem with a skirt-like ring (annulus) "
     "near the top, stocky elegant look."),
    ("松露",
     "A black truffle (Tuber indicum): irregular lumpy round blackish-dark brown body with a rough surface "
     "covered in small pyramidal warts and bumps, like a dark lumpy potato dug from underground."),
    ("干巴菌",
     "A ganbajun mushroom (Thelephora ganbajun): a dense cluster of dark charcoal-grey to blackish wrinkled, "
     "shriveled coral-like ruffled lobes and folds, looks like a piece of black charcoal or dried beef jerky."),
    ("虎掌菌",
     "A tiger-paw mushroom (Sarcodon aspratus): chunky brown cap densely covered with raised darker brown "
     "scale-like teeth arranged in concentric rings, resembling a tiger paw, thick stubby stem."),
    ("鸡枞菌",
     "A termite mushroom (Termitomyces): greyish-brown pointed conical cap like a little bell, long slender "
     "smooth white stem tapering to a pointed root at the base, tall elegant umbrella shape."),
    ("竹荪",
     "A veiled lady / bamboo fungus (Dictyophora indusiata): slender white hollow stem, a white lacy net-like "
     "skirt (veil) flaring out from below a small dark olive-green cap at the top, like a fairy in a lace dress."),
    ("羊肚菌",
     "A morel mushroom (Morchella esculenta): conical honeycomb-like cap with deep irregular honeycomb pits "
     "(dark tan-brown) separated by lighter pale ridges, pale cream hollow stem."),
    ("老人头菌",
     "An imperial cat mushroom (Catathelasma imperiale): large smooth dome-shaped pale tan-brown cap like a bald "
     "head, thick sturdy white stem with a double ring near the top."),
    ("红菇",
     "A vinous russula mushroom (Russula vinosa): bright ruby-red to wine-red flat-round smooth cap, clean white "
     "solid stem, glossy gemstone-like red surface."),
    ("见手青",
     "A blue-staining bolete mushroom (Neoboletus, 'Jian Shou Qing'): rose-red to wine-red dome-shaped cap with "
     "fine velvety fuzz, stem yellow on the upper part and rose-red below, with a few blue-green bruising patches "
     "where the flesh oxidized (its signature color-change when touched)."),
    ("鸡油菌",
     "A chanterelle mushroom (Cantharellus cibarius): golden-yellow to egg-yolk trumpet-shaped cap with wavy "
     "ruffled edges, shallow ridge-like gills running down the stem, smooth golden stem."),
    ("牛肝菌",
     "A porcini mushroom (Boletus edulis): brownish toast-brown smooth rounded cap like baked bread, very thick "
     "pale cream stem with fine white net-like reticulation on the upper stem."),
    ("青头菌",
     "A green russula mushroom (Russula virescens): green to grey-green flat cap whose surface is cracked into "
     "small pale angular patches like a mosaic, smooth white stem."),
    ("奶浆菌",
     "A milk cap mushroom (Lactarius): pale orange to salmon rounded cap, with white milky sap (latex) oozing "
     "from a cut on the gills, clean short stem."),
    ("扫把菌",
     "A coral fungus (Ramaria / Clavaria): a branching cluster of slender coral-like fronds growing upward like "
     "underwater coral or a broom, pale cream to soft yellow with pinkish tips."),
    ("喇叭菌",
     "A black trumpet mushroom (Craterellus cornucopioides): deep funnel-shaped trumpet with wavy rolled edges, "
     "dark grey to black-brown color, velvety wrinkled surface."),
    ("米汤菌",
     "A lilac clitocybe mushroom: soft pale lavender to lilac-grey rounded flat cap with a slightly wavy edge, "
     "clean short pale stem."),
    ("谷熟菌",
     "A saffron milk cap (Lactarius deliciosus): orange to carrot-orange cap with faint concentric ring-like "
     "banding like tree rings, slightly depressed center, darker orange gills, short pale stem."),
    ("马屁泡",
     "A puffball mushroom (Lycoperdon): round ball-shaped white to light-tan body like a potato or steamed bun, "
     "smooth to slightly warty surface, plump."),
    ("野生木耳",
     "A wood ear jelly fungus (Auricularia auricula-judae): soft ear-shaped dark brown-black jelly-like cup with "
     "wavy ruffled edges and glossy translucent surface, like a little dark ear."),
]


def run_one(name, feature):
    prompt = f"{STYLE}. {feature}"
    cmd = [DREAMINA, "text2image", "--prompt", prompt, "--ratio", "1:1",
           "--resolution_type", "2k", "--poll", "120"]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=200)
    except subprocess.TimeoutExpired:
        return (name, "TIMEOUT")
    out = r.stdout or ""
    m = re.search(r'"image_url"\s*:\s*"([^"]+)"', out)
    if not m:
        return (name, "NO_URL: " + out[-200:].replace("\n", " "))
    url = m.group(1)
    cache_path = os.path.join(CACHE_DIR, f"{name}.png")
    try:
        urllib.request.urlretrieve(url, cache_path)
    except Exception as e:
        return (name, f"DL_ERR {e}")
    final = os.path.join(OUT_DIR, f"{name}.png")
    shutil.copyfile(cache_path, final)
    return (name, "OK")


def main():
    os.makedirs(CACHE_DIR, exist_ok=True)
    os.makedirs(OUT_DIR, exist_ok=True)
    # 强制重新生成全部(覆盖旧版)
    todo = [(n, f) for n, f in MUSHROOMS]
    print(f"待生成 {len(todo)} 个(覆盖旧版)", flush=True)
    results = []
    with ThreadPoolExecutor(max_workers=5) as ex:
        futs = [ex.submit(run_one, n, f) for n, f in todo]
        for fut in as_completed(futs):
            name, status = fut.result()
            results.append((name, status))
            print(f"[{status}] {name}", flush=True)
    ok = [n for n, s in results if s == "OK"]
    bad = [(n, s) for n, s in results if s != "OK"]
    print(f"\n完成:成功 {len(ok)} / {len(results)}", flush=True)
    for n, s in bad:
        print(f"失败: {n} -> {s}", flush=True)


if __name__ == "__main__":
    main()
