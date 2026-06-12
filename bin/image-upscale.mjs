#!/usr/bin/env node
import { upscaleInputs } from '../src/upscale.mjs';

function usage() {
  console.error(`usage: image-upscale <file-or-directory> [more inputs]
  [--out-dir directory] [--scale 2] [--max 4096] [--quality 94]
  [--format source|jpg|png|webp] [--suffix @2x] [--sharpen 0.45] [--replace]

Examples:
  image-upscale image.jpg --scale 2 --out-dir ./upscaled
  image-upscale ./campaign --scale 2 --max 4096 --format jpg
  image-upscale ./campaign --scale 2 --replace
`);
}

function parse(argv) {
  const options = { inputs: [], replace: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') return { help: true };
    if (arg === '--replace') { options.replace = true; continue; }
    if (arg.startsWith('--')) {
      const [rawKey, inlineValue] = arg.slice(2).split('=', 2);
      const key = rawKey.replace(/-([a-z])/g, (_, character) => character.toUpperCase());
      const value = inlineValue ?? argv[++i];
      if (value === undefined) throw new Error(`missing value for --${rawKey}`);
      options[key] = value;
    } else options.inputs.push(arg);
  }
  if (!options.inputs.length) throw new Error('at least one input file or directory is required');
  return options;
}

try {
  const parsed = parse(process.argv.slice(2));
  if (parsed.help) { usage(); process.exit(0); }
  const { inputs, ...options } = parsed;
  const results = await upscaleInputs(inputs, options);
  for (const result of results) {
    const before = result.before.join('x');
    const after = result.after.join('x');
    console.log(result.skipped
      ? `${result.input} skipped (${before}; max dimension reached)`
      : `${result.input} -> ${result.output} (${before} -> ${after}, Lanczos3)`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  usage();
  process.exit(1);
}
