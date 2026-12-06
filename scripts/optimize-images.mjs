/**
 * public/images の写真を、横幅 1600px まで・品質 82 で圧縮し直して上書きする（手動で使う道具。ビルドでは使わない）。
 * リポジトリの直下で `node scripts/optimize-images.mjs` と実行する。対象は TARGETS に書いた写真だけ。
 * いま TARGETS にある写真は圧縮済みで、もう一度かけてもほとんど小さくならず（0〜1%）、画質だけが落ちる。
 * 新しく入れた写真を圧縮するときは、TARGETS をその写真だけに書き換えてから実行する。
 */
import sharp from 'sharp';
import { stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const IMAGES_DIR = path.resolve('public/images');
const MAX_WIDTH = 1600;
const JPEG_QUALITY = 82;
const PNG_QUALITY = 82;

const TARGETS = [
  'ceo-1.jpg',
  'sns-marketing.jpg',
  'threads-program.jpg',
  'AdobeStock_1848977828.jpg',
  'kaigo.jpg',
];

function fmt(bytes) {
  if (bytes > 1024 * 1024) return (bytes / 1024 / 1024).toFixed(2) + 'MB';
  return (bytes / 1024).toFixed(1) + 'KB';
}

for (const rel of TARGETS) {
  const abs = path.join(IMAGES_DIR, rel);
  try {
    const before = await stat(abs);
    const meta = await sharp(abs).metadata();
    const ext = path.extname(rel).toLowerCase();
    const width = Math.min(meta.width ?? MAX_WIDTH, MAX_WIDTH);

    let pipeline = sharp(abs).rotate().resize({ width, withoutEnlargement: true });

    if (ext === '.png') {
      pipeline = pipeline.png({ quality: PNG_QUALITY, compressionLevel: 9 });
    } else {
      pipeline = pipeline.jpeg({ quality: JPEG_QUALITY, mozjpeg: true });
    }

    const buf = await pipeline.toBuffer();
    await writeFile(abs, buf);
    const after = await stat(abs);
    console.log(`${rel}: ${fmt(before.size)} -> ${fmt(after.size)} (-${Math.round((1 - after.size / before.size) * 100)}%)`);
  } catch (e) {
    console.error(`FAIL ${rel}: ${e.message}`);
  }
}
