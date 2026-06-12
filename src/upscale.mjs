import { mkdir, readdir, rename, stat } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import sharp from 'sharp';

export const supportedExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export function normalizeOptions(input = {}) {
  const options = {
    scale: Number(input.scale ?? 2),
    max: Number(input.max ?? 4096),
    quality: Number(input.quality ?? 94),
    format: String(input.format ?? 'source').toLowerCase(),
    suffix: input.suffix ?? null,
    sharpen: Number(input.sharpen ?? 0.45),
    outDir: input.outDir,
    replace: Boolean(input.replace),
  };

  if (!(options.scale > 1 && options.scale <= 8)) throw new Error('scale must be greater than 1 and at most 8');
  if (!(options.max >= 1024 && options.max <= 16384)) throw new Error('max must be between 1024 and 16384');
  if (!(options.quality >= 1 && options.quality <= 100)) throw new Error('quality must be between 1 and 100');
  if (!(options.sharpen >= 0 && options.sharpen <= 10)) throw new Error('sharpen must be between 0 and 10');
  if (!['source', 'jpg', 'jpeg', 'png', 'webp'].includes(options.format)) throw new Error('format must be source, jpg, png, or webp');
  if (options.replace && options.outDir) throw new Error('replace and outDir cannot be combined');
  return options;
}

export async function filesFor(input) {
  const absolute = resolve(input);
  const info = await stat(absolute);
  if (info.isFile()) return supportedExtensions.has(extname(absolute).toLowerCase()) ? [absolute] : [];
  if (!info.isDirectory()) return [];
  return (await readdir(absolute, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && supportedExtensions.has(extname(entry.name).toLowerCase()))
    .map((entry) => join(absolute, entry.name))
    .sort();
}

function outputFormat(file, requested) {
  if (requested !== 'source') return requested === 'jpeg' ? 'jpg' : requested;
  const extension = extname(file).slice(1).toLowerCase();
  return extension === 'jpeg' ? 'jpg' : extension;
}

export function targetDimensions(width, height, scale, maximum) {
  const ratio = Math.min(scale, maximum / Math.max(width, height));
  if (ratio <= 1) return { width, height, changed: false };
  return {
    width: Math.round(width * ratio),
    height: Math.round(height * ratio),
    changed: true,
  };
}

export async function upscaleFile(file, rawOptions = {}) {
  const options = normalizeOptions(rawOptions);
  const image = sharp(file, { failOn: 'warning' }).rotate();
  const metadata = await image.metadata();
  if (!metadata.width || !metadata.height) throw new Error(`could not read dimensions for ${file}`);

  const target = targetDimensions(metadata.width, metadata.height, options.scale, options.max);
  const format = outputFormat(file, options.format);
  const suffix = options.suffix ?? `@${options.scale}x`;
  const stem = basename(file, extname(file));
  const outputDir = options.outDir ? resolve(options.outDir) : dirname(file);
  const finalPath = options.replace ? file : join(outputDir, `${stem}${suffix}.${format}`);

  if (!target.changed) {
    return { input: file, output: file, before: [metadata.width, metadata.height], after: [metadata.width, metadata.height], skipped: true };
  }

  const tempPath = options.replace ? join(dirname(file), `.${stem}.upscale-${process.pid}.${format}`) : finalPath;
  await mkdir(dirname(tempPath), { recursive: true });

  let pipeline = image
    .resize(target.width, target.height, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .sharpen({ sigma: options.sharpen });

  if (format === 'jpg') pipeline = pipeline.jpeg({ quality: options.quality, mozjpeg: true, chromaSubsampling: '4:4:4' });
  else if (format === 'png') pipeline = pipeline.png({ compressionLevel: 9, adaptiveFiltering: true });
  else pipeline = pipeline.webp({ quality: options.quality, smartSubsample: true, effort: 6 });

  await pipeline.toFile(tempPath);
  if (options.replace) await rename(tempPath, finalPath);

  return {
    input: file,
    output: finalPath,
    before: [metadata.width, metadata.height],
    after: [target.width, target.height],
    skipped: false,
  };
}

export async function upscaleInputs(inputs, rawOptions = {}) {
  const options = normalizeOptions(rawOptions);
  const nested = await Promise.all(inputs.map(filesFor));
  const files = [...new Set(nested.flat())];
  if (!files.length) throw new Error('no supported JPG, PNG, or WebP files found');
  const results = [];
  for (const file of files) results.push(await upscaleFile(file, options));
  return results;
}
