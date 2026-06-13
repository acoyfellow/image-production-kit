# Image Production Kit

Small, deterministic tools for turning generated image outputs into production-ready web assets.

This repository currently includes:

- A batch image upscaling CLI built on Sharp
- Aspect-ratio-preserving maximum dimension controls
- High-quality Lanczos3 resizing and restrained sharpening
- JPEG, PNG, and WebP output
- A framework-light Svelte image lightbox example with keyboard navigation, slideshow, and downloads

## Important limitation

The upscaler prevents browsers from stretching small source files and produces consistent high-resolution masters. It does **not** hallucinate real detail. Preserve original high-resolution source files whenever they exist. Use a generative image-to-image model only when re-authoring the image is acceptable.

## Install

```bash
npm install
```

Requires Node.js 20 or newer.

## Upscale images

```bash
# One image → image@2x.jpg
npm run upscale -- image.jpg --scale=2

# A directory → 2× masters in another directory
npm run upscale -- ./images \
  --scale=2 \
  --max=4096 \
  --quality=94 \
  --out-dir=./images/hires

# Custom suffix and format
npm run upscale -- ./images \
  --scale=2 \
  --format=webp \
  --suffix=-hires \
  --out-dir=./dist

# Replace source files deliberately
npm run upscale -- ./images --scale=2 --replace
```

### Options

| Option | Default | Description |
| --- | ---: | --- |
| `--scale` | `2` | Scale factor, greater than 1 and at most 8 |
| `--max` | `4096` | Maximum width or height |
| `--quality` | `94` | JPEG/WebP quality |
| `--format` | `source` | `source`, `jpg`, `png`, or `webp` |
| `--suffix` | `@2x` | Output filename suffix |
| `--sharpen` | `0.45` | Sharp sigma after resizing; use `0` to disable |
| `--out-dir` | source directory | Destination directory |
| `--replace` | false | Atomically replace the input; cannot be used with `--out-dir` |

Directories are intentionally non-recursive so an output folder inside an input folder cannot be processed again accidentally.

## Production recipes

The commands below use `npm run upscale --`. If you install or link the package as a CLI, the equivalent command is `image-upscale`.

### Create a high-density companion without touching the original

`photo.jpg` becomes `photo@2x.jpg` beside the source. The original remains unchanged.

```bash
npm run upscale -- photo.jpg
```

For a 1200 × 800 source, the result is 2400 × 1600. EXIF orientation is applied before dimensions are calculated.

### Process several files and directories together

Inputs may be individual files, directories, or a mixture of both:

```bash
npm run upscale -- \
  ./images/hero.jpg \
  ./images/portraits \
  ./images/product/render.png \
  --out-dir=./public/images/hires
```

Supported files are JPG, PNG, and WebP. Directory scanning is deliberately non-recursive, and duplicate inputs are processed only once.

### Cap large outputs while preserving aspect ratio

`--max` limits the longest edge. It never crops or distorts an image:

```bash
npm run upscale -- panorama.jpg --scale=4 --max=4096
```

Examples of the resulting dimensions:

| Source | Requested | Result |
| --- | --- | --- |
| 1000 × 500 | `--scale=4 --max=4096` | 4000 × 2000 |
| 1800 × 1200 | `--scale=4 --max=4096` | 4096 × 2731 |
| 4096 × 2048 | `--scale=2 --max=4096` | Skipped; already at the cap |

A file is skipped when the maximum would prevent any enlargement.

### Normalize mixed sources to WebP

Use one output format and naming convention for a directory containing JPG, PNG, and WebP sources:

```bash
npm run upscale -- ./incoming \
  --scale=2 \
  --max=4096 \
  --format=webp \
  --quality=88 \
  --suffix=-master \
  --out-dir=./public/images/masters
```

This produces names such as `portrait-master.webp`. JPEG and WebP honor `--quality`; PNG uses lossless compression settings.

> Converting a transparent PNG to JPEG removes the alpha-friendly output format. Prefer PNG or WebP when transparency matters.

### Produce separate preview and full-resolution sets

Keep source files in one directory and generate two deployment sets:

```bash
mkdir -p public/images/previews public/images/full

# Compact gallery assets
npm run upscale -- ./sources \
  --scale=1.5 \
  --max=1600 \
  --format=webp \
  --quality=82 \
  --suffix=-preview \
  --out-dir=./public/images/previews

# Larger lightbox/download assets
npm run upscale -- ./sources \
  --scale=3 \
  --max=6144 \
  --format=webp \
  --quality=94 \
  --suffix=-full \
  --out-dir=./public/images/full
```

The scale must be greater than 1. If you need true downscaled thumbnails, use Sharp or your framework's image pipeline for that step; this tool is intentionally an upscaler.

### Tune sharpening for different artwork

The default restrained sharpening works well for many generated images. Adjust it by subject:

```bash
# Preserve soft gradients or painterly work
npm run upscale -- painting.png --scale=2 --sharpen=0

# Add a little more edge definition to a graphic
npm run upscale -- diagram.png --scale=2 --sharpen=0.8
```

Inspect the output at 100% before publishing. Strong sharpening can create halos, especially around text and high-contrast edges.

### Replace files only in a deliberate pipeline

`--replace` writes a temporary file and then atomically replaces each source:

```bash
cp -R ./generated ./generated-production
npm run upscale -- ./generated-production --scale=2 --max=4096 --replace
```

Use it on a copy or on version-controlled files. It cannot be combined with `--out-dir`, and the original pixels cannot be recovered from the replaced file unless you have another copy.

### Use the JavaScript API in a build script

The same deterministic pipeline is available from `src/upscale.mjs`:

```js
import { upscaleInputs } from './src/upscale.mjs';

const results = await upscaleInputs(
  ['./art/hero.png', './art/gallery'],
  {
    scale: 2,
    max: 4096,
    quality: 90,
    format: 'webp',
    suffix: '-production',
    outDir: './public/images'
  }
);

for (const result of results) {
  const [beforeWidth, beforeHeight] = result.before;
  const [afterWidth, afterHeight] = result.after;
  console.log(
    result.skipped
      ? `Skipped \${result.input} at \${beforeWidth}×\${beforeHeight}`
      : `Wrote \${result.output}: \${beforeWidth}×\${beforeHeight} → \${afterWidth}×\${afterHeight}`
  );
}
```

`upscaleInputs` processes files in a stable order and resolves after every output has been written, which makes it straightforward to use in release scripts.

### Add a repeatable package script

```json
{
  "scripts": {
    "images:production": "image-upscale ./art --scale=2 --max=4096 --format=webp --quality=90 --suffix=-production --out-dir=./public/images"
  }
}
```

Then run the same image build locally or in CI:

```bash
npm run images:production
```

## Responsive image pattern

Keep a smaller preview and point high-density displays at the production master:

```html
<img
  src="/images/example.jpg"
  srcset="/images/example.jpg 1024w, /images/hires/example@2x.jpg 2048w"
  sizes="(max-width: 900px) 100vw, 76rem"
  alt="Describe the image"
/>
```

## Svelte lightbox

Copy [`examples/svelte/ImageLightbox.svelte`](./examples/svelte/ImageLightbox.svelte) into a Svelte project and pass image records:

```svelte
<script lang="ts">
  import ImageLightbox from './ImageLightbox.svelte';

  const images = [{
    preview: '/images/example.jpg',
    full: '/images/hires/example@2x.jpg',
    alt: 'A useful description',
    title: 'Example image',
    group: 'Campaign',
    dimensions: '2048 × 2048'
  }];
</script>

<ImageLightbox {images} />
```

### A complete gallery

Each item can use a lightweight preview in the contact sheet and a larger asset in the full-screen viewer:

```svelte
<script lang="ts">
  import ImageLightbox from './ImageLightbox.svelte';

  const images = [
    {
      preview: '/images/previews/dunes-preview.webp',
      full: '/images/full/dunes-full.webp',
      alt: 'Wind-shaped orange dunes beneath a pale sky',
      title: 'Dunes at first light',
      group: 'Landscapes',
      dimensions: '4096 × 2731'
    },
    {
      preview: '/images/previews/coast-preview.webp',
      full: '/images/full/coast-full.webp',
      alt: 'Dark cliffs meeting a bright blue sea',
      title: 'North coast',
      group: 'Landscapes',
      dimensions: '4096 × 2731'
    },
    {
      preview: '/images/previews/study-preview.webp',
      full: '/images/full/study-full.webp',
      alt: 'An abstract study in blue and ochre',
      title: 'Color study 03',
      group: 'Studio',
      dimensions: '3200 × 3200'
    }
  ];
</script>

<section aria-labelledby="gallery-title">
  <h2 id="gallery-title">Selected work</h2>
  <ImageLightbox {images} />
</section>
```

Use meaningful `alt` text for the full image. The contact-sheet thumbnail is intentionally decorative because its button already has an accessible name derived from `title`.

### Theme the lightbox

The component exposes a small set of CSS custom properties. Set them on a wrapper or globally:

```svelte
<div class="portfolio-gallery">
  <ImageLightbox {images} />
</div>

<style>
  .portfolio-gallery {
    --image-accent: #7c3aed;
    --image-border: #d8d3e5;
    --image-muted: #6b6478;
  }
</style>
```

### Build records from imported assets

For a small static collection, keep the image metadata in a module and pass it directly to the component:

```ts
// src/lib/gallery.ts
export const gallery = [
  {
    preview: '/images/previews/launch-preview.webp',
    full: '/images/full/launch-full.webp',
    alt: 'A silver spacecraft above a cloud layer',
    title: 'Launch concept',
    group: 'Campaign',
    dimensions: '4096 × 2304'
  }
];
```

```svelte
<script lang="ts">
  import ImageLightbox from '$lib/ImageLightbox.svelte';
  import { gallery } from '$lib/gallery';
</script>

<ImageLightbox images={gallery} />
```

The component accepts HTTP(S), root-relative, and ordinary relative image URLs. Avoid untrusted URL schemes; unsafe values are rejected by the example's URL guard.

The example includes:

- A responsive contact sheet
- Full-screen viewing
- Left/right arrow navigation
- Escape to close
- Optional slideshow
- Original/full-resolution download links
- Body scroll locking while open
- CSS custom properties for border and accent colors

## Validation

```bash
npm run check
npm test
npm audit
```

## Security and privacy

The CLI is local-only. It performs no network requests, telemetry, uploads, or model inference. Images never leave the machine unless another tool publishes the output.

Please report security issues according to [SECURITY.md](./SECURITY.md).

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
