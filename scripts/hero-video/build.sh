#!/bin/zsh
# トップの動画（public/videos/hero-pc.mp4 / hero-sp.mp4 と、最初の場面の静止画 2 枚）を、元動画から作り直す。
# 作り方と理由は README.md。
#
# usage: scripts/hero-video/build.sh <元動画.mp4> [出力先フォルダ（省略すると public/videos）]
set -euo pipefail

HERE=${0:A:h}
SRC=${1:?元動画（例: ../動画素材/HP動画_1.mp4）のパスを指定してください}
OUT=${2:-$HERE/../../public/videos}
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

# Objective-C の道具をコンパイル（Xcode は不要。Command Line Tools の clang で足りる）
FW=(-framework Foundation -framework AVFoundation -framework CoreImage -framework CoreMedia -framework CoreVideo
    -framework ImageIO -framework UniformTypeIdentifiers -framework VideoToolbox -framework CoreGraphics)
for tool in decode540 sr540 make_hero; do
  clang -fobjc-arc -O2 -Wno-deprecated-declarations $FW "$HERE/$tool.m" -o "$WORK/$tool"
done

# 1. 重複コマを除き、960x540 に縮める（元動画は 24 fps を 30 fps に水増ししてあり、細かさも 960x540 相当しかない）
"$WORK/decode540" "$SRC" "$WORK/f540"
# 2. 空・シャツの圧縮ブロックをならす（顔・髪・木はそのまま）
python3 "$HERE/deblock.py" "$WORK/f540" "$WORK/f540db" 2.5
# 3. 超解像で 4 倍（3840x2160）にする。24 fps の中間ファイル
"$WORK/sr540" "$WORK/f540db" "$WORK/sr4k.mov" 24
# 4. サイト用に書き出す（最初の 15 コマ = 0.625 秒を最後に重ねてループの継ぎ目を消す）
#    PC: 全体を 2560x1440 / スマホ: 人物の周り（4K 上で x=1700 から幅 1440 の縦長）を 1080x1620
"$WORK/make_hero" "$WORK/sr4k.mov" "$OUT/hero-pc.mp4" "$OUT/hero-pc-poster.jpg" 2560 1440 0 0 3840 2160 15 8000000 h264 0.75
"$WORK/make_hero" "$WORK/sr4k.mov" "$OUT/hero-sp.mp4" "$OUT/hero-sp-poster.jpg" 1080 1620 1700 0 1440 2160 15 4000000 h264 0.75
