# 960x540 の全コマ（RGBA half float の生データ。decode540 が書き出したもの）のうち、
# 空・シャツのような青い所だけ、圧縮のブロック（四角いムラ）を輪郭を残したままならす（ガイデッドフィルタ）。
# 顔・髪・木には手を入れない（ほくろなどの小さな特徴を消さないため）。
# usage: python3 deblock.py <inDir> <outDir> [sigma=2.5]
import glob
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, uniform_filter


def box(x, r):
    return uniform_filter(x, size=2 * r + 1, mode='reflect')


def guided_self(p, r, eps):
    """自分自身をガイドにしたガイデッドフィルタ。ばらつきが eps より小さい所ほど強くならす"""
    m = box(p, r)
    v = box(p * p, r) - m * m
    a = v / (v + eps)
    b = m - a * m
    return box(a, r) * p + box(b, r)


def sky_mask(rgb, lo=18 / 255, hi=36 / 255):
    """青い所（青 - 赤 が大きい所）だけ 1。境目は少しぼかす"""
    t = np.clip((rgb[..., 2] - rgb[..., 0] - lo) / (hi - lo), 0, 1)
    return gaussian_filter(t * t * (3 - 2 * t), 1.0)


def deblock_sky(rgb, r=6, sigma=2.5 / 255):
    smooth = np.stack([guided_self(rgb[..., c], r, sigma * sigma) for c in range(3)], -1)
    m = sky_mask(rgb)[..., None]
    return rgb * (1 - m) + smooth * m


if __name__ == '__main__':
    src_dir, out_dir = sys.argv[1], sys.argv[2]
    sigma = float(sys.argv[3]) if len(sys.argv) > 3 else 2.5
    os.makedirs(out_dir, exist_ok=True)
    files = sorted(glob.glob(os.path.join(src_dir, '*.rgha')))
    for f in files:
        a = np.fromfile(f, dtype=np.float16).reshape(540, 960, 4).astype(np.float32)
        a[..., :3] = np.clip(deblock_sky(a[..., :3], sigma=sigma / 255), 0, 1)
        a[..., 3] = 1
        a.astype(np.float16).tofile(os.path.join(out_dir, os.path.basename(f)))
    print(f'{len(files)} frames deblocked (sigma {sigma})')
