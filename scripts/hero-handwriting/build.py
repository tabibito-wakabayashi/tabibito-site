"""
トップの見出し「“らしさ”が輝く世界を。」を手書きで書いていくアニメーション用のデータを作る。

- 851tegaki-zatsu-hero.woff2: 851手書き雑フォント（作者: 8:51:22 pm）から見出しの文字だけを
  取り出したもの。利用規約で Web フォントへの変換・改変・商用利用が認められている
  （https://pm85122.onamae.jp/851fontTerm.html）。ここから文字の形（輪郭）を取り出す。
- strokes.json: 1 文字ごとの「書く線」（筆の中心が通る折れ線）を書き順どおりに並べたもの。
  座標はフォントの単位（1 文字 = 1024）で、左上が原点・下向きが y。
  太いペン（HeroTitle.tsx の PEN_WIDTH）でなぞると文字の形がすき間なく埋まるように引いてある。

実行すると app/components/heroHandwritingData.ts を書き出す:
  python3 scripts/hero-handwriting/build.py

見出しの文言を変えるときは、元のフォント（https://pm85122.onamae.jp/851fontpage.html）から
woff2 を作り直し、新しい文字の書く線を strokes.json に足してから実行する:
  python3 -m fontTools.subset 851tegaki_zatsu_normal_0883.ttf --text="“らしさ”が輝く世界を。" \\
    --flavor=woff2 --no-hinting --desubroutinize \\
    --output-file=scripts/hero-handwriting/851tegaki-zatsu-hero.woff2
"""

import json
import math
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / 'app/components/heroHandwritingData.ts'

font = TTFont(HERE / '851tegaki-zatsu-hero.woff2')
strokes = json.loads((HERE / 'strokes.json').read_text(encoding='utf-8'))
ascent = font['hhea'].ascent
cmap = font.getBestCmap()
glyph_set = font.getGlyphSet()


def num(v):
    v = round(v, 1)
    return str(int(v)) if v == int(v) else str(v)


def glyph_path(ch):
    pen = SVGPathPen(glyph_set, ntos=num)
    # y を下向きにし、アセントを 0 にする
    glyph_set[cmap[ord(ch)]].draw(TransformPen(pen, (1, 0, 0, -1, 0, ascent)))
    return pen.getCommands()


def stroke_path(points):
    return 'M' + 'L'.join(f'{x} {y}' for x, y in points)


def stroke_length(points):
    return round(sum(math.dist(a, b) for a, b in zip(points, points[1:])))


lines = [
    '// このファイルは scripts/hero-handwriting/build.py が書き出す。直接編集しないこと。',
    '',
    '/** 1 文字分: 文字の形（輪郭）と、書き順どおりの書く線（d: 折れ線、length: 長さ） */',
    'export type HandwritingGlyph = {',
    '  outline: string;',
    '  strokes: readonly { d: string; length: number }[];',
    '};',
    '',
    f'/** フォントのアセント（座標の y = 0）からベースラインまで */',
    f'export const HANDWRITING_ASCENT = {ascent};',
    '',
    'export const HANDWRITING_GLYPHS: Record<string, HandwritingGlyph> = {',
]
for ch, char_strokes in strokes.items():
    lines.append(f"  '{ch}': {{")
    lines.append(f"    outline: '{glyph_path(ch)}',")
    lines.append('    strokes: [')
    for points in char_strokes:
        lines.append(f"      {{ d: '{stroke_path(points)}', length: {stroke_length(points)} }},")
    lines.append('    ],')
    lines.append('  },')
lines.append('};')
OUT.write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(f'wrote {OUT.relative_to(ROOT)}')
