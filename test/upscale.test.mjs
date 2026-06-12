import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { normalizeOptions, targetDimensions, upscaleFile } from '../src/upscale.mjs';

test('targetDimensions preserves aspect ratio and respects max', () => {
  assert.deepEqual(targetDimensions(1000, 500, 4, 2000), { width: 2000, height: 1000, changed: true });
  assert.deepEqual(targetDimensions(4096, 2048, 2, 4096), { width: 4096, height: 2048, changed: false });
});

test('normalizeOptions rejects unsafe ranges', () => {
  assert.throws(() => normalizeOptions({ scale: 1 }), /scale/);
  assert.throws(() => normalizeOptions({ max: 999 }), /max/);
  assert.throws(() => normalizeOptions({ replace: true, outDir: '/tmp/out' }), /cannot be combined/);
});

test('upscaleFile creates a two-times image', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'image-production-kit-'));
  const input = join(directory, 'input.png');
  await sharp({ create: { width: 32, height: 16, channels: 4, background: '#f6821f' } }).png().toFile(input);
  const result = await upscaleFile(input, { scale: 2, max: 1024, suffix: '@2x' });
  assert.deepEqual(result.after, [64, 32]);
  const metadata = await sharp(await readFile(result.output)).metadata();
  assert.equal(metadata.width, 64);
  assert.equal(metadata.height, 32);
});
