#!/bin/zsh
# トップの動画（public/videos/hero-pc.mp4 / hero-sp.mp4 と、各場面の静止画 hero-*-poster.jpg・-2.jpg・-3.jpg）を、
# 動画素材「トップページ①」「トップページ②」「トップページ③」から作り直す。作り方と理由は README.md。
#
# usage: scripts/hero-video/build.sh [動画素材のフォルダ（省略すると HP/動画素材）] [出力先フォルダ（省略すると public/videos）]
set -euo pipefail

HERE=${0:A:h}
SRC=${1:-$HERE/../../../動画素材}
OUT=${2:-$HERE/../../public/videos}
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

C1="$SRC/トップページ①.mov"
C2="$SRC/トップページ②.mov"
C3="$SRC/トップページ③.mov"
for clip in "$C1" "$C2" "$C3"; do
  [[ -f $clip ]] || { echo "動画素材が見つかりません: $clip" >&2; exit 1; }
done

# Objective-C の道具をコンパイル（Xcode は不要。Command Line Tools の clang で足りる）
FW=(-framework Foundation -framework AVFoundation -framework CoreImage -framework CoreMedia -framework CoreVideo
    -framework ImageIO -framework UniformTypeIdentifiers -framework CoreGraphics)
clang -fobjc-arc -O2 -Wno-deprecated-declarations $FW "$HERE/make_reel.m" -o "$WORK/make_reel"

# 30 fps。1 本 90 コマ（3 秒）ずつ順に流し、次へは 15 コマ（0.5 秒）重ねて切り替える。q は画質（0〜1）。
# 各素材の後ろの数字: 使い始め（秒）、切り抜き（元動画の上での x・y・幅・高さ。左上が 0）。
# 静止画: 1 コマ目（① の場面）のほか、STILLS のコマも静止画にする（自動再生できないときに切り替えて見せる）。
#   120 コマ目 = 動画の 4.0 秒目（② 手を組んで笑う）、180 コマ目 = 6.0 秒目（③ ハイタッチの直前）
export STILLS=120,180

# PC: ① は全体。② ③ は見出し（左）が顔にかからないよう、少し寄せて人物を右・上へずらす
#     （② は左上を基準に 1.2 倍、③ は左下を基準に約 1.16 倍）
"$WORK/make_reel" "$OUT/hero-pc.mp4" "$OUT/hero-pc-poster.jpg" 2560 1440 30 90 15 q0.67 0.75 \
  "$C1" 0 0 0 3840 2160 \
  "$C2" 0 0 0 3200 1800 \
  "$C3" 0 0 300 3307 1860

# スマホ: 人物の周りを縦長（幅 1440 × 高さ 2160）に切り抜く。
#         ③ は左の女性と真ん中の男性が 2 人とも入るよう、少し引いて映す（幅 1800 × 高さ 2700。
#         元動画より下にはみ出す分は白になり、その手前から白へぼかす。人物は ①② より 8 割の大きさ）
"$WORK/make_reel" "$OUT/hero-sp.mp4" "$OUT/hero-sp-poster.jpg" 1080 1620 30 90 15 q0.7 0.75 \
  "$C1" 0 1600 0 1440 2160 \
  "$C2" 0 1450 0 1440 2160 \
  "$C3" 0 450 0 1800 2700
