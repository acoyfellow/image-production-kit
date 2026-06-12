<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';

  type ImageItem = {
    preview: string;
    full: string;
    alt: string;
    title: string;
    group?: string;
    dimensions?: string;
  };

  export let images: ImageItem[] = [];

  let current = 0;
  let open = false;
  let playing = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  let previousOverflow = '';
  let previousFocus: HTMLElement | null = null;
  let lightbox: HTMLElement;
  let closeButton: HTMLButtonElement;
  $: active = images[current];

  function safeUrl(value: string) {
    try {
      const url = new URL(value, 'https://example.invalid');
      return url.protocol === 'http:' || url.protocol === 'https:' ? value : '';
    } catch {
      return '';
    }
  }

  function select(index: number, show = false) {
    if (!images.length) return;
    current = (index + images.length) % images.length;
    if (show) showLightbox();
  }

  async function showLightbox() {
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    open = true;
    await tick();
    closeButton?.focus();
  }

  function stop() {
    playing = false;
    if (timer) clearInterval(timer);
    timer = undefined;
  }

  async function close() {
    stop();
    open = false;
    document.body.style.overflow = previousOverflow;
    await tick();
    previousFocus?.focus();
  }

  function toggle() {
    if (playing) return stop();
    playing = true;
    timer = setInterval(() => select(current + 1), 3200);
  }

  function keydown(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === 'ArrowLeft') select(current - 1);
    if (event.key === 'ArrowRight') select(current + 1);
    if (event.key === 'Escape') close();
    if (event.key === 'Tab') {
      const focusable = [...lightbox.querySelectorAll<HTMLElement>('button, a[href]')];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }

  onMount(() => window.addEventListener('keydown', keydown));
  onDestroy(() => {
    window.removeEventListener('keydown', keydown);
    document.body.style.overflow = previousOverflow;
    if (timer) clearInterval(timer);
  });
</script>

{#if images.length}
<div class="contact-sheet" aria-label="Image contact sheet">
  {#each images as image, index}
    <button class:active={index === current} on:click={() => select(index, true)} aria-label={`Open ${image.title}`}>
      <img src={safeUrl(image.preview)} alt="" loading="lazy" decoding="async" />
      <span>{image.group ?? 'Image'} · {String(index + 1).padStart(2, '0')}</span>
    </button>
  {/each}
</div>

{#if open && active}
  <div class="lightbox" bind:this={lightbox} role="dialog" aria-modal="true" aria-label="Image lightbox">
    <header>
      <div><small>{active.group}{active.dimensions ? ` · ${active.dimensions}` : ''}</small><strong>{active.title}</strong></div>
      <nav><button on:click={toggle}>{playing ? 'Pause' : 'Slideshow'}</button><a href={safeUrl(active.full)} download>Download ↓</a><button bind:this={closeButton} on:click={close} aria-label="Close">×</button></nav>
    </header>
    <main>
      <button on:click={() => select(current - 1)} aria-label="Previous">←</button>
      <img src={safeUrl(active.full)} alt={active.alt} />
      <button on:click={() => select(current + 1)} aria-label="Next">→</button>
    </main>
    <footer>{current + 1} / {images.length}</footer>
  </div>
{/if}
{:else}
  <p class="empty">No images to display.</p>
{/if}

<style>
  .empty { padding:2rem; color:var(--image-muted,#64717c); text-align:center; border:1px dashed var(--image-border,#d7dde2); border-radius:.5rem; }
  .contact-sheet { display:grid; grid-template-columns:repeat(auto-fit,minmax(14rem,1fr)); gap:.6rem; }
  .contact-sheet button { position:relative; aspect-ratio:1.25; overflow:hidden; padding:0; border:1px solid var(--image-border,#d7dde2); border-radius:.5rem; background:#111; cursor:zoom-in; }
  .contact-sheet button.active { border-color:var(--image-accent,#f6821f); box-shadow:0 0 0 1px var(--image-accent,#f6821f); }
  .contact-sheet img { width:100%; height:100%; object-fit:cover; }
  .contact-sheet span { position:absolute; left:.5rem; bottom:.5rem; padding:.3rem .4rem; color:#fff; background:rgba(0,0,0,.7); border-radius:.25rem; font:600 .65rem/1 ui-monospace,monospace; }
  .lightbox { position:fixed; z-index:1000; inset:0; display:grid; grid-template-rows:auto 1fr auto; color:#fff; background:rgba(4,9,14,.97); backdrop-filter:blur(12px); }
  header { display:flex; align-items:center; justify-content:space-between; gap:2rem; min-height:4rem; padding:.7rem 1rem; border-bottom:1px solid rgba(255,255,255,.13); }
  header > div { display:grid; gap:.25rem; } small { color:#aebbc5; } nav { display:flex; gap:.4rem; }
  button,a { min-height:2rem; padding:0 .7rem; border:1px solid rgba(255,255,255,.22); border-radius:.25rem; color:inherit; background:rgba(255,255,255,.06); font:600 .7rem/1 ui-monospace,monospace; text-decoration:none; cursor:pointer; }
  a { display:inline-flex; align-items:center; }
  main { display:grid; grid-template-columns:auto minmax(0,1fr) auto; align-items:center; gap:1rem; min-height:0; padding:1rem; }
  main img { justify-self:center; max-width:100%; max-height:calc(100vh - 8rem); object-fit:contain; }
  main button { width:2.7rem; height:2.7rem; padding:0; border-radius:50%; }
  footer { padding:.55rem; color:#aebbc5; text-align:center; font:600 .65rem/1 ui-monospace,monospace; border-top:1px solid rgba(255,255,255,.1); }
  @media (max-width:600px) { header > div { display:none; } header { justify-content:flex-end; } main { grid-template-columns:2.5rem minmax(0,1fr) 2.5rem; padding:.5rem; } }
</style>
