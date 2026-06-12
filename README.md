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
