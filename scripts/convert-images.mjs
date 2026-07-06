import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOTS = ["public"];
const EXTENSIONS = new Set([".jpg", ".jpeg", ".png"]);
const QUALITY = 80;

const walk = async (dir, extensions) => {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath, extensions)));
      continue;
    }
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!extensions || extensions.has(ext)) files.push(fullPath);
  }
  return files;
};

const convertFile = async (filePath) => {
  const ext = path.extname(filePath);
  const base = filePath.slice(0, -ext.length);
  const outPath = `${base}.webp`;
  const sourceStat = await stat(filePath);

  try {
    const outStat = await stat(outPath);
    if (outStat.mtimeMs >= sourceStat.mtimeMs) return { filePath, outPath, skipped: true };
  } catch {
    // output does not exist
  }

  try {
    await sharp(filePath).webp({ quality: QUALITY }).toFile(outPath);
    return { filePath, outPath, skipped: false };
  } catch (error) {
    return { filePath, outPath, skipped: true, error };
  }
};

const main = async () => {
  const targets = [];
  const counts = { jpg: 0, jpeg: 0, png: 0, webp: 0 };
  for (const root of ROOTS) {
    targets.push(...(await walk(root, EXTENSIONS)));
  }

  for (const filePath of targets) {
    const ext = path.extname(filePath).toLowerCase();
    if (ext === ".jpg") counts.jpg += 1;
    if (ext === ".jpeg") counts.jpeg += 1;
    if (ext === ".png") counts.png += 1;
  }

  const webpTargets = [];
  for (const root of ROOTS) {
    const entries = await walk(root);
    for (const filePath of entries) webpTargets.push(filePath);
  }
  for (const filePath of webpTargets) {
    if (path.extname(filePath).toLowerCase() === ".webp") counts.webp += 1;
  }

  const results = [];
  for (const filePath of targets) {
    results.push(await convertFile(filePath));
  }

  const converted = results.filter((r) => !r.skipped);
  const failed = results.filter((r) => r.error);
  console.log(
    `Scan summary: ${counts.jpg} .jpg, ${counts.jpeg} .jpeg, ${counts.png} .png, ${counts.webp} .webp`,
  );
  console.log(`Converted ${converted.length} files to .webp (quality ${QUALITY}).`);
  if (converted.length) {
    converted.slice(0, 20).forEach((r) => console.log(`${r.filePath} -> ${r.outPath}`));
    if (converted.length > 20) console.log(`...and ${converted.length - 20} more`);
  }
  if (failed.length) {
    console.log(`Failed conversions: ${failed.length}`);
    failed.slice(0, 10).forEach((r) => console.log(`- ${r.filePath}`));
  }
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
