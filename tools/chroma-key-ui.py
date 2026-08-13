#!/usr/bin/env python3
"""把洋红背景的 UI 素材抠成透明 PNG，并裁剪到内容边界。
用法: chroma-key-ui.py 输入.png 输出.png [padding]
"""
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageFilter


def is_bg(arr):
    """洋红/粉红背景判定：R高、G低、B中高"""
    r = arr[..., 0].astype(int)
    g = arr[..., 1].astype(int)
    b = arr[..., 2].astype(int)
    return (r > 170) & (g < 130) & (b > 100) & ((r - g) > 60)


def main(src, dst, pad=12):
    img = Image.open(src).convert("RGBA")
    arr = np.array(img)
    h, w = arr.shape[:2]
    bg = is_bg(arr)

    # 从四条边做洪水填充，只把与边缘相连的背景抠掉（保护蘑菇上的红点）
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and bg[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0, 255).astype(np.uint8)
    # 抹掉右下角 AI 水印区（约 280x110），再柔化边缘
    alpha[h - 110:, w - 280:] = 0
    a_img = Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(1.2))
    arr[..., 3] = np.array(a_img)

    out = Image.fromarray(arr)
    bbox = out.getbbox()
    if bbox:
        l, t, r_, b_ = bbox
        l = max(0, l - pad); t = max(0, t - pad)
        r_ = min(w, r_ + pad); b_ = min(h, b_ + pad)
        out = out.crop((l, t, r_, b_))
    out.save(dst)
    print(f"{dst}: {out.size[0]}x{out.size[1]}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 12)
