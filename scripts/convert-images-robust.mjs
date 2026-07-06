import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOTS = ['public/images'];
const EXTENSIONS = new Set(['.jpg', '.jpeg', '.png']);
const QUALITY = 80;

const walk = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath)));
      continue;
    }
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (EXTENSIONS.has(ext)) files.push(fullPath);
  }
  return files;
};

const convertFile = async (filePath) => {
  const ext = path.extname(filePath);
  const base = filePath.slice(0, -ext.length);
  const outPath = \\.webp\;
  try {
    await sharp(filePath).webp({ quality: QUALITY }).toFile(outPath);
    return { filePath, outPath, error: null };
  } catch (err) {
    return { filePath, outPath, error: err.message };
  }
};

const main = async () => {
  const targets = await walk(ROOTS[0]);
  let successCount = 0;
  let failCount = 0;
  for (const filePath of targets) {
    const res = await convertFile(filePath);
    if (res.error) {
      console.error('Error converting ' + filePath + ': ' + res.error);
      failCount++;
    } else {
      successCount++;
    }
  }
  console.log('Successfully converted: ' + successCount);
  console.log('Failed to convert: ' + failCount);
};

main();
